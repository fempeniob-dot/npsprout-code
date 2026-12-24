// Single feature flag for the onboarding/state-consistency rework (onboarding_v2).
// Default OFF: every real account behaves exactly as it does today until an
// admin flips this to true in Admin Hub → Config. Preview personas turn it on
// client-side (see hooks/use-feature-access + actor-preview) without touching
// this server switch.
import { prisma } from '@/lib/db';

export const ONBOARDING_V2_KEY = 'onboarding_v2';

// Reads the admin switch. Seeds the row (OFF) the first time so it shows up in
// the Admin Hub → Config page where it can be flipped on for a staged rollout.
export async function isOnboardingV2Enabled(): Promise<boolean> {
  try {
    const row = await prisma.adminConfig.findUnique({ where: { key: ONBOARDING_V2_KEY } });
    if (!row) {
      await prisma.adminConfig.upsert({
        where: { key: ONBOARDING_V2_KEY },
        update: {},
        create: {
          key: ONBOARDING_V2_KEY,
          value: false,
          category: 'release',
          label: 'Onboarding v2 (single source of truth for setup progress + locks)',
        },
      });
      return false;
    }
    return row.value === true;
  } catch (err) {
    console.error('isOnboardingV2Enabled failed, defaulting to OFF', err);
    return false;
  }
}
