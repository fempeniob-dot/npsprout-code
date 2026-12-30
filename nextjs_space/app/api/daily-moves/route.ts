export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { agentChatOpen } from '@/lib/feature-access';
import { DAY_MS, dailyTasks, taskDay } from '@/lib/member-tasks';

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true, plan: true, preferredGoal: true } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const { start: today, end: tomorrow, key: todayKey } = taskDay();
    const { tasks: moves } = await dailyTasks(user, await agentChatOpen(user.id), { goal: new URL(request.url).searchParams.get('goal') });

    // Record a "shown" interaction once per move per day for the analytics pipeline.
    try {
      const shownToday = await prisma.moveInteraction.findMany({
        where: { userId: user.id, event: 'shown', moveDate: todayKey },
        select: { actionType: true },
      });
      const alreadyShown = new Set(shownToday.map((s) => s.actionType));
      const toRecord = moves.filter((m) => !m.completed && !alreadyShown.has(m.actionType));
      if (toRecord.length > 0) {
        await prisma.moveInteraction.createMany({
          data: toRecord.map((m) => ({
            userId: user.id,
            templateId: m.id || null,
            actionType: m.actionType,
            event: 'shown',
            moveDate: todayKey,
          })),
        });
      }
    } catch (e) {
      console.error('Failed to record shown interactions:', e);
    }

    // Calculate streak
    let streak = 0;
    let checkDate = new Date(today.getTime() - DAY_MS);
    for (let i = 0; i < 30; i++) {
      const count = await prisma.actionLog.count({
        where: {
          userId: user.id,
          completed: true,
          createdAt: { gte: checkDate, lt: new Date(checkDate.getTime() + DAY_MS) },
        },
      });
      if (count > 0) {
        streak++;
        checkDate = new Date(checkDate.getTime() - DAY_MS);
      } else break;
    }
    // Include today if any completed
    if (await prisma.actionLog.count({ where: { userId: user.id, completed: true, createdAt: { gte: today, lt: tomorrow } } })) streak++;

    const totalPoints = await prisma.actionLog.aggregate({
      where: { userId: user.id, completed: true },
      _sum: { points: true },
    });

    return NextResponse.json({
      moves,
      streak,
      totalPoints: totalPoints?._sum?.points ?? 0,
    });
  } catch (error) {
    console.error('Daily moves error:', error);
    return NextResponse.json({ error: 'Failed to load daily moves' }, { status: 500 });
  }
}
