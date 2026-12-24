export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';
import { computeActivationFunnel } from '@/lib/analytics/funnel';
import { classifyLifecycle, streakFromActionDates } from '@/lib/health-score';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!admin || (admin.role !== 'admin' || !isInternalEmail(admin.email))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);
    const oneDayAgo = new Date(now.getTime() - 86400000);

    // Totals
    const totalUsers = await prisma.user.count();
    const proUsers = await prisma.user.count({ where: { plan: 'pro' } });
    const newUsersThisMonth = await prisma.user.count({ where: { createdAt: { gte: thirtyDaysAgo } } });
    const activeLastWeek = await prisma.user.count({ where: { lastActiveAt: { gte: sevenDaysAgo } } });
    const activeToday = await prisma.user.count({ where: { lastActiveAt: { gte: oneDayAgo } } });

    // Onboarding funnel
    const onboardingStages = await prisma.user.groupBy({
      by: ['onboardingStage'],
      _count: true,
    });

    // Signup sources
    const signupSources = await prisma.user.groupBy({
      by: ['signupSource'],
      _count: true,
    });

    // Course completion rates
    const courses = await prisma.course.findMany({
      select: { id: true, title: true, slug: true },
    });
    const courseStats = await Promise.all(
      courses.map(async (course) => {
        const started = await prisma.userCourseProgress.count({ where: { courseId: course.id } });
        const completed = await prisma.userCourseProgress.count({
          where: { courseId: course.id, completedAt: { not: null } },
        });
        return { title: course.title, slug: course.slug, started, completed, rate: started > 0 ? Math.round((completed / started) * 100) : 0 };
      })
    );

    // Feature adoption (distinct action categories per user)
    const featureUsage = await prisma.actionLog.groupBy({
      by: ['category'],
      _count: true,
      orderBy: { _count: { category: 'desc' } },
    });
    // Distinct users per category
    const featureAdoption = await Promise.all(
      (featureUsage || []).filter(f => f.category).map(async (f) => {
        const distinctUsers = await prisma.actionLog.findMany({
          where: { category: f.category! },
          select: { userId: true },
          distinct: ['userId'],
        });
        return {
          category: f.category,
          totalActions: f._count,
          uniqueUsers: distinctUsers.length,
          adoptionRate: totalUsers > 0 ? Math.round((distinctUsers.length / totalUsers) * 100) : 0,
        };
      })
    );

    // Daily active users (last 30 days)
    const allUsers = await prisma.user.findMany({
      where: { lastActiveAt: { not: null } },
      select: { lastActiveAt: true },
    });
    const dauMap: Record<string, number> = {};
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000).toISOString().split('T')[0];
      dauMap[d] = 0;
    }
    // Count actions per day as proxy for DAU
    const recentActions = await prisma.actionLog.findMany({
      where: { createdAt: { gte: thirtyDaysAgo } },
      select: { userId: true, createdAt: true },
    });
    const dayUserSets: Record<string, Set<string>> = {};
    recentActions.forEach(a => {
      const day = a.createdAt.toISOString().split('T')[0];
      if (!dayUserSets[day]) dayUserSets[day] = new Set();
      dayUserSets[day].add(a.userId);
    });
    const dauTrend = Object.keys(dauMap).sort().map(day => ({
      date: day,
      users: dayUserSets[day]?.size || 0,
    }));

    // Retention: Day 1, 7, 30
    const retentionCohorts = await Promise.all(
      [1, 7, 30].map(async (day) => {
        const cutoff = new Date(now.getTime() - day * 86400000);
        const eligibleUsers = await prisma.user.count({ where: { createdAt: { lte: cutoff } } });
        const retainedUsers = await prisma.user.count({
          where: {
            createdAt: { lte: cutoff },
            lastActiveAt: { gte: cutoff },
          },
        });
        return { day, eligible: eligibleUsers, retained: retainedUsers, rate: eligibleUsers > 0 ? Math.round((retainedUsers / eligibleUsers) * 100) : 0 };
      })
    );

    // Re-engagement effectiveness
    const reengagementStats = await prisma.reengagementEmail.groupBy({
      by: ['dayTrigger'],
      _count: true,
    });
    const reengagementEffectiveness = await Promise.all(
      reengagementStats.map(async (stage) => {
        const reactivated = await prisma.reengagementEmail.count({
          where: { dayTrigger: stage.dayTrigger, reactivatedAt: { not: null } },
        });
        return {
          stage: stage.dayTrigger,
          sent: stage._count,
          reactivated,
          rate: stage._count > 0 ? Math.round((reactivated / stage._count) * 100) : 0,
        };
      })
    );

    // Content generation by platform
    const contentPlatforms = await prisma.generatedContent.groupBy({
      by: ['platform'],
      _count: true,
    });

    // Plan conversion funnel
    const plans = await prisma.user.groupBy({ by: ['plan'], _count: true });

    // Lifecycle distribution — uses the SAME classifier as the People → Health list
    // (lib/health-score.ts classifyLifecycle) so both tabs agree member-for-member.
    const lifecycleDist: Record<string, number> = { new: 0, activated: 0, engaged: 0, cooling: 0, at_risk: 0, churned: 0 };
    const allUsersForLifecycle = await prisma.user.findMany({
      select: { id: true, lastActiveAt: true, createdAt: true },
    });
    const [completedCourseRows, categoryRows, recentActionRows] = await Promise.all([
      prisma.userCourseProgress.groupBy({ by: ['userId'], where: { completedAt: { not: null } }, _count: true }),
      prisma.actionLog.findMany({ select: { userId: true, category: true }, distinct: ['userId', 'category'] }),
      prisma.actionLog.findMany({
        where: { completed: true, createdAt: { gte: new Date(now.getTime() - 90 * 86400000) } },
        select: { userId: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    const coursesByUser = new Map(completedCourseRows.map((r) => [r.userId, r._count]));
    const featuresByUser = new Map<string, number>();
    categoryRows.forEach((r) => featuresByUser.set(r.userId, (featuresByUser.get(r.userId) || 0) + 1));
    const actionDatesByUser = new Map<string, Date[]>();
    recentActionRows.forEach((r) => { const arr = actionDatesByUser.get(r.userId) || []; arr.push(r.createdAt); actionDatesByUser.set(r.userId, arr); });
    allUsersForLifecycle.forEach((u) => {
      const stage = classifyLifecycle({
        lastActiveAt: u.lastActiveAt,
        createdAt: u.createdAt,
        coursesCompleted: coursesByUser.get(u.id) || 0,
        streakDays: streakFromActionDates(actionDatesByUser.get(u.id) || [], now),
        distinctFeatures: featuresByUser.get(u.id) || 0,
      }, now);
      lifecycleDist[stage]++;
    });

    const activationFunnel = await computeActivationFunnel().catch(() => ({ totalUsers: 0, steps: [] }));

    return NextResponse.json({
      activationFunnel,
      overview: { totalUsers, proUsers, newUsersThisMonth, activeLastWeek, activeToday },
      onboardingStages,
      signupSources,
      courseStats,
      featureAdoption,
      dauTrend,
      retentionCohorts,
      reengagementEffectiveness,
      contentPlatforms,
      plans,
      lifecycleDist,
    });
  } catch (error) {
    console.error('Admin analytics error:', error);
    return NextResponse.json({ error: 'Failed to fetch analytics' }, { status: 500 });
  }
}
