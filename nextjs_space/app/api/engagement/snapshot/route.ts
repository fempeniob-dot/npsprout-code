export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getStreak, getWeeklyStats } from '@/lib/engagement/streak';

/**
 * GET /api/engagement/snapshot
 * Get current week's engagement data + streak info.
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const [streak, weeklyStats, totalPoints, milestones] = await Promise.all([
      getStreak(user.id),
      getWeeklyStats(user.id),
      prisma.actionLog.aggregate({
        where: { userId: user.id, completed: true },
        _sum: { points: true },
      }),
      prisma.userMilestone.findMany({
        where: { userId: user.id },
        orderBy: { achievedAt: 'desc' },
        take: 5,
      }),
    ]);

    return NextResponse.json({
      streak,
      weeklyStats,
      totalPoints: totalPoints._sum.points || 0,
      recentMilestones: milestones,
    });
  } catch (error) {
    console.error('[Engagement Snapshot] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
