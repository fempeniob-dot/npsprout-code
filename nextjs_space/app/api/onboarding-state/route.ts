export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getOnboardingState } from '@/lib/onboarding/state';
import { isOnboardingV2Enabled } from '@/lib/onboarding/flag';

// Single source of truth for setup progress + locks. Returns the computed state
// plus whether the onboarding_v2 flag is on, so clients can decide to use it.
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const [state, enabled] = await Promise.all([
      getOnboardingState(session.user.id),
      isOnboardingV2Enabled().catch(() => false),
    ]);
    return NextResponse.json({ enabled, state });
  } catch (error) {
    console.error('Onboarding state error:', error);
    return NextResponse.json({ error: 'Failed to get onboarding state' }, { status: 500 });
  }
}
