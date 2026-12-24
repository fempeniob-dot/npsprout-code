import { prisma } from '@/lib/db';

// Completion signals for the Home "First referral in 10 minutes" rail.
// Everything is derived from data the NP already produced — no extra tracking tables.
// Shared by /api/first-referral-progress and the /api/home aggregate. Null when the user is missing.
export async function computeFirstReferralProgress(userId: string, opts?: { empty?: boolean }) {
  if (opts?.empty) {
    return { hasBrandBasics: false, contactCount: 0, hasSentOutreach: false, sentCount: 0, listingsOn: 0 };
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      practiceProfile: { select: { practiceName: true, specialties: true } },
    },
  });
  if (!user) return null;

  const [contactCount, sentCount, listingsOn] = await Promise.all([
    prisma.referralContact.count({ where: { userId: user.id, isSample: false } }),
    prisma.referralContact.count({
      where: {
        userId: user.id,
        isSample: false,
        OR: [
          { stage: { in: ['contacted', 'referring', 'converted'] } },
          { lastContactedAt: { not: null } },
        ],
      },
    }),
    prisma.directoryListingPref.count({ where: { userId: user.id, visible: true } }),
  ]);

  const p = user.practiceProfile;
  const hasBrandBasics = Boolean(p?.practiceName && (p?.specialties?.length ?? 0) > 0);

  return {
    hasBrandBasics,
    contactCount,
    hasSentOutreach: sentCount > 0,
    sentCount,
    listingsOn,
  };
}
