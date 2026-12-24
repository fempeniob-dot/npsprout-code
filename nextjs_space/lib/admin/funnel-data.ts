import { prisma } from '@/lib/db';

export interface OnboardingFunnelData {
  funnel: Array<{ stage: string; count: number; color: string }>;
  retention: {
    day7: { retained: number; total: number };
    day14: { retained: number; total: number };
    day30: { retained: number; total: number };
  };
  weeklySignups: number[];
  stageDistribution: Array<{ stage: string; count: number }>;
  planDistribution: Array<{ plan: string; count: number }>;
  totalUsers: number;
}

/**
 * Signup → onboarded → first course → first tool funnel plus 7/14/30-day
 * retention. Shared by the Admin People page API and the legacy /admin/funnel page.
 */
export async function computeOnboardingFunnelData(): Promise<OnboardingFunnelData> {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  // Funnel stages
  const totalSignups = await prisma.user.count();
  const profileCompleted = await prisma.user.count({
    where: { onboardingStage: { not: 'not_started' } },
  });
  const onboardedUsers = await prisma.user.count({
    where: { onboardedAt: { not: null } },
  });

  // Users who completed at least one course
  const usersWithCourse = await prisma.userCourseProgress.findMany({
    where: { completedAt: { not: null } },
    select: { userId: true },
    distinct: ['userId'],
  });
  const firstCourseComplete = usersWithCourse.length;

  // Users who used at least one tool (have ActionLog entries)
  const usersWithAction = await prisma.actionLog.findMany({
    where: { completed: true },
    select: { userId: true },
    distinct: ['userId'],
  });
  const firstToolUse = usersWithAction.length;

  // Retention cohorts
  const retainedAt7 = await prisma.user.count({
    where: {
      createdAt: { lte: sevenDaysAgo },
      lastActiveAt: { gte: sevenDaysAgo },
    },
  });
  const usersOlderThan7 = await prisma.user.count({
    where: { createdAt: { lte: sevenDaysAgo } },
  });

  const retainedAt14 = await prisma.user.count({
    where: {
      createdAt: { lte: fourteenDaysAgo },
      lastActiveAt: { gte: fourteenDaysAgo },
    },
  });
  const usersOlderThan14 = await prisma.user.count({
    where: { createdAt: { lte: fourteenDaysAgo } },
  });

  const retainedAt30 = await prisma.user.count({
    where: {
      createdAt: { lte: thirtyDaysAgo },
      lastActiveAt: { gte: thirtyDaysAgo },
    },
  });
  const usersOlderThan30 = await prisma.user.count({
    where: { createdAt: { lte: thirtyDaysAgo } },
  });

  // Recent signups (last 30 days by week)
  const recentUsers = await prisma.user.findMany({
    where: { createdAt: { gte: thirtyDaysAgo } },
    select: { id: true, createdAt: true, onboardingStage: true, onboardedAt: true, lastActiveAt: true, plan: true },
    orderBy: { createdAt: 'desc' },
  });

  // Weekly signup counts
  const weekBuckets = [0, 0, 0, 0]; // current week, last week, 2 weeks ago, 3 weeks ago
  for (const u of recentUsers) {
    const daysAgo = Math.floor((now.getTime() - new Date(u.createdAt).getTime()) / (1000 * 60 * 60 * 24));
    const weekIndex = Math.min(3, Math.floor(daysAgo / 7));
    weekBuckets[weekIndex]++;
  }

  // Stage distribution
  const stageDistribution = await prisma.user.groupBy({
    by: ['onboardingStage'],
    _count: { id: true },
  });

  // Plan distribution
  const planDistribution = await prisma.user.groupBy({
    by: ['plan'],
    _count: { id: true },
  });

  const data = {
    funnel: [
      { stage: 'Signed Up', count: totalSignups, color: '#23864f' },
      { stage: 'Profile Started', count: profileCompleted, color: '#1c6d41' },
      { stage: 'Onboarded', count: onboardedUsers, color: '#059669' },
      { stage: 'First Course', count: firstCourseComplete, color: '#23864f' },
      { stage: 'First Tool Use', count: firstToolUse, color: '#d97706' },
    ],
    retention: {
      day7: { retained: retainedAt7, total: usersOlderThan7 },
      day14: { retained: retainedAt14, total: usersOlderThan14 },
      day30: { retained: retainedAt30, total: usersOlderThan30 },
    },
    weeklySignups: weekBuckets,
    stageDistribution: stageDistribution.map((s: any) => ({
      stage: s.onboardingStage,
      count: s._count.id,
    })),
    planDistribution: planDistribution.map((p: any) => ({
      plan: p.plan,
      count: p._count.id,
    })),
    totalUsers: totalSignups,
  };

  return data;
}
