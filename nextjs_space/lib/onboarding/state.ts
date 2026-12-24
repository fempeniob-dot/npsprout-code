// DB-backed onboarding selector. The pure logic lives in ./compute (unit-tested).
// This file only reads the real data and feeds it to computeOnboardingState().
import { prisma } from '@/lib/db';
import { practiceInformationChecks } from '@/lib/journey';
import { computeOnboardingState } from '@/lib/onboarding/compute';

export type {
  OnboardingState,
  OnboardingStep,
  OnboardingStepStatus,
  OnboardingFacts,
} from '@/lib/onboarding/compute';
export { computeOnboardingState } from '@/lib/onboarding/compute';

// Reads the real data and returns the computed state for a user. Pure DB reads,
// no writes. Mirrors the queries computeJourney() already uses so the two agree.
export async function getOnboardingState(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      websiteSettings: { select: { published: true } },
      practiceProfile: {
        select: { practiceName: true, specialties: true, states: true, licenseStates: true, zipCode: true, bio: true },
      },
    },
  });

  const [milestones, contactCount, listingRequestedRow] = await Promise.all([
    prisma.userMilestone.findMany({
      where: { userId, milestone: { in: ['website_published', 'first_referral_added', 'first_listing_live'] } },
      select: { milestone: true },
    }),
    prisma.referralContact.count({ where: { userId, isSample: false } }),
    prisma.listingStatus.findFirst({
      where: {
        userId,
        OR: [
          { assistRequestedAt: { not: null } },
          { markedLiveAt: { not: null } },
          { status: { in: ['assist_requested', 'in_progress', 'submitted', 'live'] } },
        ],
      },
      select: { id: true },
    }),
  ]);

  const has = (m: string) => milestones.some((row) => row.milestone === m);
  const websitePublishedLive = !!user?.websiteSettings?.published;
  const listingRequestedLive = !!listingRequestedRow;
  const referralAddedLive = contactCount > 0;

  return computeOnboardingState({
    infoChecks: practiceInformationChecks(user?.practiceProfile),
    websitePublishedLive,
    listingRequestedLive,
    referralAddedLive,
    websiteUnlocked: websitePublishedLive || has('website_published'),
    listingUnlocked: listingRequestedLive || has('first_listing_live'),
    referralUnlocked: referralAddedLive || has('first_referral_added'),
  });
}
