export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

// POST: use a streak freeze or mark streak as broken
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { action } = await req.json();
    const userId = session.user.id;

    if (action === 'use_freeze') {
      // Auto-called when streak is about to break and user has freezes
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { streakFreezes: true },
      });
      if (!user || user.streakFreezes <= 0) {
        return NextResponse.json({ error: 'No freezes available' }, { status: 400 });
      }

      await prisma.user.update({
        where: { id: userId },
        data: {
          streakFreezes: { decrement: 1 },
          streakFreezeUsedAt: new Date(),
        },
      });

      return NextResponse.json({ success: true, message: 'Streak freeze activated!' });
    }

    if (action === 'check_break') {
      // Called on dashboard load to check if streak needs to break
      // Finds if user missed yesterday AND today (no actions) with no freeze used
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      const todayCount = await prisma.actionLog.count({
        where: { userId, completed: true, createdAt: { gte: today } },
      });
      const yesterdayCount = await prisma.actionLog.count({
        where: { userId, completed: true, createdAt: { gte: yesterday, lt: today } },
      });

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { streakFreezes: true, streakBrokenAt: true, streakFreezeUsedAt: true, createdAt: true },
      });

      // Grace period: a brand-new account has no streak to break yet. Never show
      // "streak at risk" on day zero/one, and never before the user has actually
      // completed at least one action (i.e. actually started a streak).
      const accountAgeDays = user?.createdAt
        ? (Date.now() - new Date(user.createdAt).getTime()) / 86400000
        : 999;
      if (accountAgeDays < 2) {
        return NextResponse.json({ status: 'active' });
      }
      const lifetimeActions = await prisma.actionLog.count({
        where: { userId, completed: true },
      });
      if (lifetimeActions === 0) {
        return NextResponse.json({ status: 'active' });
      }

      // If yesterday had no activity but today does, streak is fine
      if (todayCount > 0) return NextResponse.json({ status: 'active' });

      // Already marked as broken
      if (user?.streakBrokenAt) {
        const hoursAgo = (Date.now() - new Date(user.streakBrokenAt).getTime()) / (1000 * 60 * 60);
        if (hoursAgo <= 24) {
          return NextResponse.json({ status: 'repairable', hoursLeft: Math.round(24 - hoursAgo) });
        }
        return NextResponse.json({ status: 'broken' });
      }

      if (yesterdayCount === 0) {
        // Check if freeze was used for yesterday
        const freezeUsedAt = user?.streakFreezeUsedAt;
        if (freezeUsedAt) {
          const freezeDate = new Date(freezeUsedAt);
          freezeDate.setHours(0, 0, 0, 0);
          if (freezeDate.getTime() === yesterday.getTime()) {
            return NextResponse.json({ status: 'frozen' }); // Freeze covers yesterday
          }
        }

        // Auto-use a freeze if available
        if (user && user.streakFreezes > 0) {
          await prisma.user.update({
            where: { id: userId },
            data: {
              streakFreezes: { decrement: 1 },
              streakFreezeUsedAt: new Date(),
            },
          });
          return NextResponse.json({ status: 'freeze_used', freezesRemaining: user.streakFreezes - 1 });
        }

        // No freeze, mark streak as broken with 24h repair window
        await prisma.user.update({
          where: { id: userId },
          data: { streakBrokenAt: new Date() },
        });
        return NextResponse.json({ status: 'repairable', hoursLeft: 24 });
      }

      return NextResponse.json({ status: 'active' });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Streak API error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
