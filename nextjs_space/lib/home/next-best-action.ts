import { prisma } from '@/lib/db';
import { getMvpMode, isComingSoonHref } from '@/lib/feature-access';

/**
 * Next Best Action engine.
 * Reads progress across the member's key growth channels and returns the single
 * most valuable next step, plus a short ranked list of alternates. The ordering
 * is a priority rules engine tuned for momentum + leverage, with HIPAA-safe,
 * conservative framing (no guarantees, no invented outcomes).
 * Shared by /api/next-best-action and the /api/home aggregate.
 */

export interface NBA {
  key: string;
  label: string;        // short headline — "your next move"
  detail: string;       // one-line plain-language why
  href: string;
  actionLabel: string;
  iconKey: string;      // mapped to a lucide icon on the client
  tone: string;         // color intent: primary | amber | blue | green | purple | indigo
}

export async function computeNextBestAction(userId: string, opts?: { empty?: boolean }) {
  const now = new Date();

  const [user, contactCount, followUpsDue, staleContacts, todayCompleted, firstBioMilestone] = opts?.empty
    ? [null, 0, 0, 0, 0, null] as const
    : await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        preferredGoal: true,
        practiceProfile: { select: { bio: true, ptProfileUrl: true, lastPtRefreshAt: true } },
        websiteSettings: { select: { published: true } },
      },
    }),
    prisma.referralContact.count({ where: { userId, isSample: false } }),
    prisma.referralContact.count({
      where: {
        userId,
        OR: [
          { nextFollowUpAt: { lte: now } },
          {
            nextFollowUpAt: null,
            activities: { none: {} },
            createdAt: { lte: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000) },
          },
        ],
      },
    }),
    prisma.referralContact.count({
      where: {
        userId,
        stage: { not: 'referring' },
        OR: [
          { activities: { every: { createdAt: { lt: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000) } } }, updatedAt: { lt: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000) } },
          { activities: { none: {} }, createdAt: { lt: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000) } },
        ],
      },
    }),
    (async () => {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      return prisma.actionLog.count({ where: { userId, completed: true, completedAt: { gte: todayStart } } });
    })(),
    prisma.userMilestone.findFirst({ where: { userId, milestone: 'first_bio_generated' }, select: { id: true } }),
  ]);

  const hasBio = !!user?.practiceProfile?.bio || !!firstBioMilestone;
  const hasPT = !!user?.practiceProfile?.ptProfileUrl;
  const websitePublished = !!user?.websiteSettings?.published;
  const ptDaysSinceRefresh = user?.practiceProfile?.ptProfileUrl && user?.practiceProfile?.lastPtRefreshAt
    ? Math.floor((Date.now() - new Date(user.practiceProfile.lastPtRefreshAt).getTime()) / 86400000)
    : null;
  const ptNeedsRefresh = ptDaysSinceRefresh !== null && ptDaysSinceRefresh >= 25;

  // Build a prioritized candidate list. First matching, highest-leverage item wins.
  const candidates: (NBA | null)[] = [
    // Time-sensitive relationship work protects momentum already built
    followUpsDue > 0 ? {
      key: 'follow_ups',
      label: `Follow up with ${followUpsDue} contact${followUpsDue !== 1 ? 's' : ''}`,
      detail: 'These referral partners are due for a touch — a quick note keeps the relationship warm.',
      href: '/referrals', actionLabel: 'Open queue', iconKey: 'users', tone: 'blue',
    } : null,
    // Foundational assets unlock everything else
    !hasBio ? {
      key: 'first_bio',
      label: 'Generate your professional bio',
      detail: 'Your bio powers your profiles, website, and outreach. It takes about 3 minutes.',
      href: '/bio-generator', actionLabel: 'Start', iconKey: 'sparkles', tone: 'purple',
    } : null,
    contactCount === 0 ? {
      key: 'first_contact',
      label: 'Add your first referral partner',
      detail: 'Referral relationships are the top driver of steady patient volume. Start with one name.',
      href: '/referrals', actionLabel: 'Add contact', iconKey: 'userplus', tone: 'blue',
    } : null,
    staleContacts > 0 ? {
      key: 'stale',
      label: `Re-engage ${staleContacts} cooling contact${staleContacts !== 1 ? 's' : ''}`,
      detail: 'A few relationships have gone quiet for 2+ weeks. A short check-in brings them back.',
      href: '/referrals', actionLabel: 'Re-engage', iconKey: 'refresh', tone: 'amber',
    } : null,
    // Daily habit keeps the streak and momentum alive
    todayCompleted === 0 ? {
      key: 'daily_move',
      label: "Complete today's marketing move",
      detail: 'One small action a day compounds. Keep your streak — and your momentum — going.',
      href: '/dashboard', actionLabel: 'View moves', iconKey: 'zap', tone: 'primary',
    } : null,
    ptNeedsRefresh ? {
      key: 'pt_refresh',
      label: 'Refresh your Psychology Today profile',
      detail: `It's been ${ptDaysSinceRefresh} days. A seasonal refresh keeps your listing surfacing to searchers.`,
      href: '/psych-today', actionLabel: 'Refresh', iconKey: 'star', tone: 'amber',
    } : null,
    !hasPT ? {
      key: 'connect_pt',
      label: 'Optimize your Psychology Today listing',
      detail: 'For most PMHNPs this is the #1 source of new-patient inquiries. Set it up once.',
      href: '/psych-today', actionLabel: 'Optimize', iconKey: 'star', tone: 'amber',
    } : null,
    !websitePublished ? {
      key: 'website',
      label: 'Publish your practice website',
      detail: 'A simple, professional site gives referrers and patients somewhere to land. Webster makes the first draft with you.',
      href: '/my-website', actionLabel: 'Open My Website', iconKey: 'globe', tone: 'green',
    } : null,
    contactCount > 0 && contactCount < 5 ? {
      key: 'grow_pipeline',
      label: 'Grow your referral pipeline to 5',
      detail: `You have ${contactCount}. Momentum builds fast once a few partners are referring.`,
      href: '/referrals', actionLabel: 'Add more', iconKey: 'users', tone: 'blue',
    } : null,
  ];

  // Focused release: never recommend a tool that is parked as "Coming soon"
  const mvpMode = await getMvpMode();
  let ranked = (candidates.filter(Boolean) as NBA[]).filter((c) => !isComingSoonHref(c.href, mvpMode));

  // All channels healthy — reinforce the win and point at compounding work
  if (ranked.length === 0) {
    ranked = [{
      key: 'all_caught_up',
      label: "You're all caught up — nice work",
      detail: mvpMode === 'focused'
        ? 'Your website and referral network are both active. Nurture a partner to keep the pipeline warm.'
        : 'Every core channel is active. Generate fresh content or nurture a partner to keep growing.',
      href: mvpMode === 'focused' ? '/referrals' : '/social-content',
      actionLabel: mvpMode === 'focused' ? 'Nurture a partner' : 'Create content',
      iconKey: 'check', tone: 'green',
    }];
  }

  return {
    primary: ranked[0],
    alternates: ranked.slice(1, 4),
    caughtUp: ranked[0].key === 'all_caught_up',
  };
}
