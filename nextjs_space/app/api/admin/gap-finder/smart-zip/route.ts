export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { loadSmartZipData } from '@/lib/gap-finder/smart-zip-data';
import { buildSmartZipPlan, type ClientProfile } from '@/lib/gap-finder/smart-zip';

/**
 * POST /api/admin/gap-finder/smart-zip
 * Body: a partial practice profile. Returns a ZIP-level blue-ocean growth plan
 * (tiers, ad ZIP targeting, satellite/referral/landing/license opportunities,
 * rotation guidance). ZIPs are used for ad targeting only — never a business address.
 */
export async function POST(req: Request) {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;

  let body: Partial<ClientProfile> = {};
  try { body = (await req.json()) as Partial<ClientProfile>; } catch { body = {}; }

  try {
    const data = await loadSmartZipData();
    const plan = buildSmartZipPlan(data, body);
    return NextResponse.json(plan);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Could not build the plan.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
