export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { computeReferralPool, toDTO } from '@/lib/market/referral-pool';

/**
 * Referral Pool (PMHNP Gap Finder — Phase 1).
 * Returns a plain-language read of therapist supply vs. psychiatric prescribers
 * and local mental-health demand, scoped to the member's practice ZIP area.
 * Every number is sourced live (NPPES) or from cached public data
 * (CDC PLACES, Census ACS). Nothing here is generated.
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const profile = user.practiceProfile;
    const zip = (profile?.officeZip || profile?.zipCode || '').trim();

    if (!zip) {
      return NextResponse.json({
        error: 'no_zip',
        message: 'Add your ZIP code in Settings → Practice Profile so we can read your local referral pool.',
      }, { status: 400 });
    }

    const pool = await computeReferralPool(zip);
    const city = profile?.serviceCities?.[0] || null;
    const state = profile?.states?.[0] || null;

    return NextResponse.json({
      ok: true,
      zip,
      city,
      state,
      pool: toDTO(pool),
    });
  } catch (e) {
    console.error('referral-pool route error:', e);
    return NextResponse.json({ error: 'server_error', message: 'Could not read your referral pool right now.' }, { status: 500 });
  }
}
