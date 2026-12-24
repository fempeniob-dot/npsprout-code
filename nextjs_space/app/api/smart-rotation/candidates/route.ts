export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadSmartZipData } from '@/lib/gap-finder/smart-zip-data';
import { buildRotationCandidates, type RotationContext } from '@/lib/gap-finder/smart-zip';
import { rotationEntitled } from '@/lib/advanced/rotation-access';
import { prisma } from '@/lib/db';

/**
 * POST /api/smart-rotation/candidates
 * Returns a ranked pool of real ZIP candidates for the Smart Rotation feature, computed from the
 * live Gap Finder database (need vs. prescriber supply). Body: { zip, licensedStates, visitMode }.
 * Guardrail: these ZIPs feed directory-listing test areas only — never the business address.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!(await rotationEntitled(session.user as { id?: string; email?: string }))) {
      return NextResponse.json({ error: 'Smart Rotation is a Pro feature.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const zip: string = typeof body.zip === 'string' ? body.zip.trim() : '';
    const visitMode: string = body.visitMode === 'office' || body.visitMode === 'telehealth' || body.visitMode === 'both'
      ? body.visitMode : 'both';
    const licensedStates: string[] = Array.isArray(body.licensedStates)
      ? body.licensedStates.map((s: unknown) => String(s).toUpperCase().trim()).filter(Boolean)
      : [];

    if (licensedStates.length === 0) {
      return NextResponse.json({ candidates: [], source: 'none', reason: 'no_licensed_states' });
    }

    // Build rotation context for enrichment (feedback loop, footprint, personalization)
    const activeZips: string[] = Array.isArray(body.activeZips)
      ? body.activeZips.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];
    const specialties: string[] = Array.isArray(body.specialties)
      ? body.specialties.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];
    const insuranceNetworks: string[] = Array.isArray(body.insuranceNetworks)
      ? body.insuranceNetworks.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];

    // Gather past cycle outcomes from RotationInquiry + ListingClick
    const pastOutcomes: Record<string, { inquiries: number; clicks: number; promoted: boolean }> = {};
    try {
      const userId = (session.user as { id?: string }).id;
      if (userId) {
        const program = await prisma.rotationProgram.findUnique({ where: { userId } });
        if (program?.state) {
          const st = program.state as { history?: { testZip?: string; anchor?: { inquiries?: number }; test?: { inquiries?: number; clicks?: number }; outcome?: string }[] };
          for (const h of st.history ?? []) {
            if (h.testZip) {
              pastOutcomes[h.testZip] = {
                inquiries: h.test?.inquiries ?? 0,
                clicks: h.test?.clicks ?? 0,
                promoted: h.outcome === 'promote',
              };
            }
          }
        }
      }
    } catch { /* ignore — context is optional */ }

    const rotCtx: RotationContext = { activeZips, pastOutcomes, specialties, insuranceNetworks };

    const data = await loadSmartZipData();
    const candidates = buildRotationCandidates(data, {
      zip,
      licensedStates,
      offersTelehealth: visitMode !== 'office',
      inPersonRadiusMi: 30,
    }, 80, rotCtx);

    return NextResponse.json({ candidates, source: 'gap-finder', count: candidates.length });
  } catch (error) {
    console.error('Smart Rotation candidates error:', error);
    return NextResponse.json({ error: 'Failed to build candidates' }, { status: 500 });
  }
}
