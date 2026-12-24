export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';
import { getLandingMode } from '@/lib/landing-variant';

// Split-test readout: homepage exposures (one per visitor session per variant)
// and signups attributed to each variant, last 90 days.
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const admin = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true, email: true } });
    if (!admin || (admin.role !== 'admin' || !isInternalEmail(admin.email))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const [views, signups, mode] = await Promise.all([
      prisma.userEvent.findMany({ where: { eventName: 'landing_variant_view', createdAt: { gte: since } }, select: { metadata: true } }),
      prisma.userEvent.findMany({ where: { eventName: 'signup_attributed', createdAt: { gte: since } }, select: { metadata: true } }),
      getLandingMode(),
    ]);

    const tally = (rows: Array<{ metadata: string | null }>, key: string) => {
      const out: Record<string, number> = { original: 0, 'original-enhanced': 0, ownership: 0 };
      for (const r of rows) {
        try {
          const m = JSON.parse(r.metadata || '{}');
          const v = String(m[key] || '');
          if (v in out) out[v] += 1;
        } catch { /* ignore malformed */ }
      }
      return out;
    };

    return NextResponse.json({ mode, since: since.toISOString(), exposures: tally(views, 'variant'), signups: tally(signups, 'landingVariant') });
  } catch (error) {
    console.error('landing-variant-stats error:', error);
    return NextResponse.json({ error: 'Failed to load stats' }, { status: 500 });
  }
}
