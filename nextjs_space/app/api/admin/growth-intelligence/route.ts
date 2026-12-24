export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user || (session.user.role !== 'admin' || !isInternalEmail(session.user.email))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(req.url);
  const tab = url.searchParams.get('tab') || 'overview';
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  try {
    if (tab === 'overview') {
      const [totalUsers, totalEvents7d, totalErrors7d, latestHealthCheck, healthScores, recentEvents] = await Promise.all([
        prisma.user.count(),
        prisma.userEvent.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
        prisma.errorLog.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
        prisma.healthCheck.findFirst({ orderBy: { createdAt: 'desc' } }),
        prisma.userHealthScore.findMany({
          where: { calculatedAt: { gte: thirtyDaysAgo } },
          orderBy: { calculatedAt: 'desc' },
          distinct: ['userId'],
          select: { segment: true, overallScore: true },
        }),
        prisma.userEvent.groupBy({
          by: ['eventType'],
          where: { createdAt: { gte: sevenDaysAgo } },
          _count: true,
          orderBy: { _count: { eventType: 'desc' } },
          take: 10,
        }),
      ]);

      const segmentCounts = { green: 0, yellow: 0, red: 0, unscored: 0 };
      healthScores.forEach(s => {
        if (s.segment === 'green') segmentCounts.green++;
        else if (s.segment === 'yellow') segmentCounts.yellow++;
        else segmentCounts.red++;
      });
      segmentCounts.unscored = totalUsers - healthScores.length;

      return NextResponse.json({
        totalUsers,
        totalEvents7d,
        totalErrors7d,
        systemHealth: latestHealthCheck ? { status: latestHealthCheck.status, checkedAt: latestHealthCheck.createdAt, duration: latestHealthCheck.duration, failedCount: latestHealthCheck.failedCount, totalCount: latestHealthCheck.totalCount } : null,
        segmentCounts,
        eventBreakdown: recentEvents.map(e => ({ type: e.eventType, count: e._count })),
      });
    }

    if (tab === 'events') {
      const page = parseInt(url.searchParams.get('page') || '1');
      const limit = 50;
      const filter = url.searchParams.get('filter') || '';
      const where: any = { createdAt: { gte: sevenDaysAgo } };
      if (filter) where.eventType = filter;

      const [events, total, eventTypes] = await Promise.all([
        prisma.userEvent.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
          include: { user: { select: { email: true, name: true } } },
        }),
        prisma.userEvent.count({ where }),
        prisma.userEvent.groupBy({
          by: ['eventType'],
          _count: true,
          orderBy: { _count: { eventType: 'desc' } },
        }),
      ]);

      return NextResponse.json({ events, total, pages: Math.ceil(total / limit), eventTypes: eventTypes.map(e => ({ type: e.eventType, count: e._count })) });
    }

    if (tab === 'scores') {
      const scores = await prisma.userHealthScore.findMany({
        orderBy: { calculatedAt: 'desc' },
        distinct: ['userId'],
        include: { user: { select: { email: true, name: true, plan: true, lastActiveAt: true, createdAt: true } } },
      });

      return NextResponse.json({ scores });
    }

    if (tab === 'errors') {
      const page = parseInt(url.searchParams.get('page') || '1');
      const limit = 50;
      const unresolvedOnly = url.searchParams.get('unresolved') === 'true';
      const where: any = {};
      if (unresolvedOnly) where.resolved = false;

      const [errors, total, errorSummary] = await Promise.all([
        prisma.errorLog.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
          include: { user: { select: { email: true } } },
        }),
        prisma.errorLog.count({ where }),
        prisma.errorLog.groupBy({
          by: ['errorType'],
          _count: true,
          where: { createdAt: { gte: sevenDaysAgo } },
          orderBy: { _count: { errorType: 'desc' } },
        }),
      ]);

      return NextResponse.json({ errors, total, pages: Math.ceil(total / limit), errorSummary: errorSummary.map(e => ({ type: e.errorType, count: e._count })) });
    }

    if (tab === 'health') {
      const checks = await prisma.healthCheck.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30,
      });
      return NextResponse.json({ checks });
    }

    // ======== NUDGES TAB ========
    if (tab === 'nudges') {
      const [nudges, nudgeStats] = await Promise.all([
        prisma.smartNudge.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: {
            id: true, nudgeType: true, triggerRule: true, title: true, message: true,
            status: true, channel: true, priority: true, createdAt: true,
            dismissedAt: true, clickedAt: true,
            user: { select: { email: true, name: true } },
          },
        }),
        prisma.smartNudge.groupBy({
          by: ['status'],
          _count: true,
        }),
      ]);
      const typeStats = await prisma.smartNudge.groupBy({
        by: ['nudgeType'],
        _count: true,
        where: { createdAt: { gte: thirtyDaysAgo } },
      });
      return NextResponse.json({
        nudges,
        statusBreakdown: nudgeStats.map(s => ({ status: s.status, count: s._count })),
        typeBreakdown: typeStats.map(s => ({ type: s.nudgeType, count: s._count })),
        totalActive: nudgeStats.find(s => s.status === 'active')?._count || 0,
        totalClicked: nudgeStats.find(s => s.status === 'clicked')?._count || 0,
        totalDismissed: nudgeStats.find(s => s.status === 'dismissed')?._count || 0,
      });
    }

    // ======== DIGESTS TAB ========
    if (tab === 'digests') {
      const digests = await prisma.weeklyDigest.findMany({
        orderBy: { weekStart: 'desc' },
        take: 30,
        select: {
          id: true, weekStart: true, weekEnd: true, summary: true,
          highlights: true, recommendations: true, metrics: true,
          status: true, readAt: true, createdAt: true,
          user: { select: { email: true, name: true } },
        },
      });
      const totalDigests = await prisma.weeklyDigest.count();
      const readCount = await prisma.weeklyDigest.count({ where: { status: 'read' } });
      return NextResponse.json({ digests, totalDigests, readCount, readRate: totalDigests > 0 ? Math.round((readCount / totalDigests) * 100) : 0 });
    }

    // ======== RECOMMENDATIONS TAB ========
    if (tab === 'recommendations') {
      const [recs, recStats] = await Promise.all([
        prisma.learningRecommendation.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: {
            id: true, recType: true, targetId: true, targetLabel: true,
            reason: true, score: true, source: true, status: true,
            createdAt: true, completedAt: true, dismissedAt: true,
            user: { select: { email: true, name: true } },
          },
        }),
        prisma.learningRecommendation.groupBy({
          by: ['status'],
          _count: true,
        }),
      ]);
      const typeBreakdown = await prisma.learningRecommendation.groupBy({
        by: ['recType'],
        _count: true,
        where: { createdAt: { gte: thirtyDaysAgo } },
      });
      return NextResponse.json({
        recommendations: recs,
        statusBreakdown: recStats.map(s => ({ status: s.status, count: s._count })),
        typeBreakdown: typeBreakdown.map(s => ({ type: s.recType, count: s._count })),
        completionRate: (() => {
          const total = recStats.reduce((s, r) => s + r._count, 0);
          const completed = recStats.find(s => s.status === 'completed')?._count || 0;
          return total > 0 ? Math.round((completed / total) * 100) : 0;
        })(),
      });
    }

    if (tab === 'activation') {
      // Aha Moment Analytics — activation funnel + retention correlation
      const allUsers = await prisma.user.findMany({
        where: { role: 'user' },
        select: {
          id: true,
          createdAt: true,
          lastActiveAt: true,
          onboardingStage: true,
        },
      });

      // Key activation actions
      const activationActions = [
        { key: 'onboarding_complete', label: 'Completed Onboarding' },
        { key: 'first_bio_generated', label: 'Generated First Bio' },
        { key: 'first_referral_added', label: 'Added First Referral' },
        { key: 'first_move_completed', label: 'Completed First Daily Move' },
        { key: 'streak_3', label: '3-Day Streak' },
        { key: 'streak_7', label: '7-Day Streak' },
      ];

      const allMilestones = await prisma.userMilestone.findMany({
        where: { milestone: { in: activationActions.map(a => a.key) } },
        select: { userId: true, milestone: true, achievedAt: true },
      });

      const milestonesByUser = new Map<string, Set<string>>();
      for (const m of allMilestones) {
        if (!milestonesByUser.has(m.userId)) milestonesByUser.set(m.userId, new Set());
        milestonesByUser.get(m.userId)!.add(m.milestone);
      }

      // 30-day retention: user has lastActiveAt within 30 days of signup
      const retainedUsers = new Set(
        allUsers
          .filter(u => {
            if (!u.lastActiveAt) return false;
            const daysSinceSignup = (new Date(u.lastActiveAt).getTime() - new Date(u.createdAt).getTime()) / (1000 * 60 * 60 * 24);
            return daysSinceSignup >= 30;
          })
          .map(u => u.id)
      );

      const totalUsers = allUsers.length;
      const totalRetained = retainedUsers.size;

      // Funnel: how many users completed each action
      const funnel = activationActions.map(action => {
        const usersWithAction = allUsers.filter(u => milestonesByUser.get(u.id)?.has(action.key));
        const retainedWithAction = usersWithAction.filter(u => retainedUsers.has(u.id));
        const usersWithoutAction = allUsers.filter(u => !milestonesByUser.get(u.id)?.has(action.key));
        const retainedWithoutAction = usersWithoutAction.filter(u => retainedUsers.has(u.id));

        return {
          key: action.key,
          label: action.label,
          totalCompleted: usersWithAction.length,
          completionRate: totalUsers > 0 ? Math.round((usersWithAction.length / totalUsers) * 100) : 0,
          retentionWith: usersWithAction.length > 0 ? Math.round((retainedWithAction.length / usersWithAction.length) * 100) : 0,
          retentionWithout: usersWithoutAction.length > 0 ? Math.round((retainedWithoutAction.length / usersWithoutAction.length) * 100) : 0,
          retentionLift: 0, // calculated below
        };
      });

      // Calculate lift (how much more likely to be retained if action was completed)
      for (const item of funnel) {
        item.retentionLift = item.retentionWithout > 0
          ? Math.round(((item.retentionWith - item.retentionWithout) / item.retentionWithout) * 100)
          : item.retentionWith > 0 ? 100 : 0;
      }

      // Sort by retention lift to find the "Aha Moment"
      const sortedByLift = [...funnel].sort((a, b) => b.retentionLift - a.retentionLift);
      const ahaMoment = sortedByLift[0] || null;

      // First-week activation rate (% of users completing the aha moment in first 7 days)
      let firstWeekActivationRate = 0;
      if (ahaMoment) {
        const newUsersLast30 = allUsers.filter(u => {
          const age = (Date.now() - new Date(u.createdAt).getTime()) / (1000 * 60 * 60 * 24);
          return age >= 7 && age <= 37; // Signed up 7-37 days ago
        });
        if (newUsersLast30.length > 0) {
          const activatedInWeek = newUsersLast30.filter(u => {
            const userMilestones = milestonesByUser.get(u.id);
            return userMilestones?.has(ahaMoment.key);
          });
          firstWeekActivationRate = Math.round((activatedInWeek.length / newUsersLast30.length) * 100);
        }
      }

      return NextResponse.json({
        funnel,
        ahaMoment: ahaMoment ? { ...ahaMoment, firstWeekActivationRate } : null,
        totalUsers,
        totalRetained,
        overallRetention: totalUsers > 0 ? Math.round((totalRetained / totalUsers) * 100) : 0,
      });
    }

    return NextResponse.json({ error: 'Invalid tab' }, { status: 400 });
  } catch (error) {
    console.error('[Growth Intelligence API] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST — trigger actions (calculate scores, resolve errors, run health check)
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user || (session.user.role !== 'admin' || !isInternalEmail(session.user.email))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { action } = body;

  if (action === 'calculate_scores') {
    return await calculateHealthScores();
  }

  if (action === 'resolve_error') {
    const { errorId } = body;
    await prisma.errorLog.update({ where: { id: errorId }, data: { resolved: true } });
    return NextResponse.json({ ok: true });
  }

  if (action === 'generate_all_digests') {
    const users = await prisma.user.findMany({ select: { id: true } });
    let generated = 0;
    for (const u of users) {
      try {
        const now = new Date();
        const dayOfWeek = now.getDay();
        const monday = new Date(now);
        monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7) - 7);
        monday.setHours(0, 0, 0, 0);
        const existing = await prisma.weeklyDigest.findUnique({
          where: { userId_weekStart: { userId: u.id, weekStart: monday } },
        });
        if (!existing) generated++;
      } catch { /* skip */ }
    }
    // Trigger generation via internal POST
    for (const u of users) {
      try {
        const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
        await fetch(`${baseUrl}/api/digest/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', cookie: req.headers.get('cookie') || '' },
          body: JSON.stringify({ userId: u.id }),
        });
      } catch { /* continue */ }
    }
    return NextResponse.json({ ok: true, usersProcessed: users.length });
  }

  if (action === 'generate_all_recommendations') {
    const users = await prisma.user.findMany({ select: { id: true } });
    for (const u of users) {
      try {
        const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
        await fetch(`${baseUrl}/api/recommendations`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', cookie: req.headers.get('cookie') || '' },
          body: JSON.stringify({ userId: u.id }),
        });
      } catch { /* continue */ }
    }
    return NextResponse.json({ ok: true, usersProcessed: users.length });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}

// ============================================
// HEALTH SCORE CALCULATION ENGINE
// ============================================

async function calculateHealthScores() {
  const now = new Date();
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const users = await prisma.user.findMany({
    select: {
      id: true,
      lastActiveAt: true,
      createdAt: true,
      plan: true,
    },
  });

  let calculated = 0;

  for (const user of users) {
    try {
      // 1. RECENCY (30%) — days since last activity
      const lastActive = user.lastActiveAt || user.createdAt;
      const daysSinceActive = Math.max(0, (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60 * 24));
      // Exponential decay: score = 100 * e^(-0.1 * days)
      const recencyScore = Math.round(Math.min(100, Math.max(0, 100 * Math.exp(-0.1 * daysSinceActive))));

      // 2. FREQUENCY (25%) — sessions in last 14 days
      const sessionCount = await prisma.userEvent.groupBy({
        by: ['sessionId'],
        where: {
          userId: user.id,
          createdAt: { gte: fourteenDaysAgo },
          sessionId: { not: null },
        },
      });
      const sessionsPerWeek = (sessionCount.length / 2); // 14 days = 2 weeks
      // 7+ sessions/week = 100, scale linearly
      const frequencyScore = Math.round(Math.min(100, (sessionsPerWeek / 7) * 100));

      // 3. FEATURE BREADTH (20%) — unique event types in last 30 days
      const uniqueFeatures = await prisma.userEvent.groupBy({
        by: ['eventType'],
        where: {
          userId: user.id,
          createdAt: { gte: thirtyDaysAgo },
          eventType: { in: ['feature_use', 'core_action'] },
        },
      });
      // 8+ unique features = 100
      const breadthScore = Math.round(Math.min(100, (uniqueFeatures.length / 8) * 100));

      // 4. FEATURE DEPTH (15%) — total core actions in last 30 days
      const coreActions = await prisma.userEvent.count({
        where: {
          userId: user.id,
          createdAt: { gte: thirtyDaysAgo },
          eventType: 'core_action',
        },
      });
      // 20+ core actions/month = 100
      const depthScore = Math.round(Math.min(100, (coreActions / 20) * 100));

      // 5. STREAK CONSISTENCY (10%) — use ActionLog for daily moves
      const streakDays = await prisma.actionLog.groupBy({
        by: ['createdAt'],
        where: {
          userId: user.id,
          createdAt: { gte: thirtyDaysAgo },
        },
      });
      const activeDays = new Set(streakDays.map(d => new Date(d.createdAt).toISOString().split('T')[0])).size;
      // 20+ active days out of 30 = 100
      const streakScore = Math.round(Math.min(100, (activeDays / 20) * 100));

      // WEIGHTED OVERALL
      const overallScore = Math.round(
        recencyScore * 0.30 +
        frequencyScore * 0.25 +
        breadthScore * 0.20 +
        depthScore * 0.15 +
        streakScore * 0.10
      );

      const segment = overallScore >= 75 ? 'green' : overallScore >= 40 ? 'yellow' : 'red';

      // Risk factors
      const riskFactors: string[] = [];
      if (recencyScore < 30) riskFactors.push('Inactive for extended period');
      if (frequencyScore < 20) riskFactors.push('Very low login frequency');
      if (breadthScore < 20) riskFactors.push('Only using 1-2 features');
      if (depthScore < 20) riskFactors.push('Minimal feature engagement');
      if (streakScore < 20) riskFactors.push('No daily move consistency');

      await prisma.userHealthScore.create({
        data: {
          userId: user.id,
          overallScore,
          recencyScore,
          frequencyScore,
          breadthScore,
          depthScore,
          streakScore,
          segment,
          riskFactors: riskFactors.length > 0 ? JSON.stringify(riskFactors) : null,
        },
      });

      calculated++;
    } catch (err) {
      console.error(`[Score Calc] Failed for user ${user.id}:`, err);
    }
  }

  return NextResponse.json({ ok: true, calculated, total: users.length });
}
