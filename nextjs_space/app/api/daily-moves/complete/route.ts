export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

// Streak milestone thresholds
const STREAK_MILESTONES = [3, 7, 14, 21, 30, 60, 90];

// Variable Rewards — streak-based point multipliers
const STREAK_MULTIPLIERS: { threshold: number; multiplier: number; label: string }[] = [
  { threshold: 90, multiplier: 3.0, label: '3× Legend Bonus' },
  { threshold: 60, multiplier: 2.5, label: '2.5× Master Bonus' },
  { threshold: 30, multiplier: 2.0, label: '2× Champion Bonus' },
  { threshold: 21, multiplier: 1.75, label: '1.75× Momentum Bonus' },
  { threshold: 14, multiplier: 1.5, label: '1.5× Dedication Bonus' },
  { threshold: 7, multiplier: 1.25, label: '1.25× Rising Star Bonus' },
  { threshold: 3, multiplier: 1.1, label: '1.1× Habit Bonus' },
];

// Surprise reward pool — random bonus on ~15% of completions
const SURPRISE_REWARDS = [
  { points: 25, message: '🎁 Surprise bonus! +25 points for your dedication' },
  { points: 50, message: '⭐ Lucky streak! +50 bonus points' },
  { points: 15, message: '🌟 Keep it up! +15 bonus points' },
  { points: 35, message: '🎯 Precision bonus! +35 extra points' },
  { points: 100, message: '🏆 Jackpot! +100 bonus points — rare find!' },
];

function getStreakMultiplier(streak: number) {
  for (const tier of STREAK_MULTIPLIERS) {
    if (streak >= tier.threshold) return tier;
  }
  return null;
}

function rollSurpriseReward(): { points: number; message: string } | null {
  // ~15% chance of a surprise reward
  if (Math.random() > 0.15) return null;
  // Weighted random: lower-value rewards more common
  const weights = [35, 25, 25, 10, 5]; // Must sum to 100
  const roll = Math.random() * 100;
  let cumulative = 0;
  for (let i = 0; i < weights.length; i++) {
    cumulative += weights[i];
    if (roll <= cumulative) return SURPRISE_REWARDS[i];
  }
  return SURPRISE_REWARDS[0];
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true, email: true, streakBrokenAt: true, streakFreezes: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json();
    const { moveId, followUpContactId, channel } = body ?? {};

    // --- Handle follow-up completion ---
    if (followUpContactId) {
      const contact = await prisma.referralContact.findFirst({
        where: { id: followUpContactId, userId: user.id },
      });
      if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });

      const followUpDays = body?.followUpDays ?? 14;
      const nextFollowUp = new Date();
      nextFollowUp.setDate(nextFollowUp.getDate() + followUpDays);

      await prisma.referralContact.update({
        where: { id: followUpContactId },
        data: {
          lastContactedAt: new Date(),
          nextFollowUpAt: nextFollowUp,
        },
      });

      // Log as action
      await prisma.actionLog.create({
        data: {
          userId: user.id,
          actionType: 'follow_up',
          category: 'Referral Building',
          title: `Follow-up: ${contact.name}`,
          description: `Contacted via ${channel || 'outreach'}`,
          completed: true,
          completedAt: new Date(),
          points: 15,
          metadata: { contactId: followUpContactId, channel } as any,
        },
      });

      // Check streaks after follow-up
      const milestones = await checkAndAwardStreakMilestones(user.id);

      return NextResponse.json({ success: true, milestones });
    }

    // --- Handle standard move completion ---
    if (!moveId) return NextResponse.json({ error: 'Move ID required' }, { status: 400 });

    const template = await prisma.moveTemplate.findUnique({ where: { id: moveId } });
    if (!template) return NextResponse.json({ error: 'Move not found' }, { status: 404 });

    // Calculate streak-based multiplier
    const streakInfo = await getQuickStreak(user.id);
    const multiplierTier = getStreakMultiplier(streakInfo);
    const basePoints = template.points;
    const multipliedPoints = multiplierTier
      ? Math.round(basePoints * multiplierTier.multiplier)
      : basePoints;

    // Roll for surprise reward
    const surprise = rollSurpriseReward();
    const totalPoints = multipliedPoints + (surprise?.points || 0);

    const log = await prisma.actionLog.create({
      data: {
        userId: user.id,
        actionType: template.actionType,
        category: template.category,
        title: template.title,
        description: template.description,
        completed: true,
        completedAt: new Date(),
        points: totalPoints,
        metadata: {
          basePoints,
          multiplier: multiplierTier?.multiplier || 1,
          multiplierLabel: multiplierTier?.label || null,
          surpriseBonus: surprise?.points || 0,
          surpriseMessage: surprise?.message || null,
          streak: streakInfo,
        } as any,
      },
    });

    // Record a "completed" interaction for the Daily Moves analytics pipeline.
    try {
      await prisma.moveInteraction.create({
        data: {
          userId: user.id,
          templateId: template.id,
          actionType: template.actionType,
          event: 'completed',
          moveDate: new Date().toISOString().slice(0, 10),
          metadata: JSON.stringify({ points: totalPoints }),
        },
      });
    } catch (e) {
      console.error('Failed to record completed interaction:', e);
    }

    // Check and award streak milestones + freezes
    const milestones = await checkAndAwardStreakMilestones(user.id);

    // Award streak freeze at every 7-day milestone
    const newStreak = streakInfo + 1; // +1 for the move just completed
    let freezeAwarded = false;
    if (newStreak > 0 && newStreak % 7 === 0) {
      await prisma.user.update({
        where: { id: user.id },
        data: { streakFreezes: { increment: 1 } },
      });
      freezeAwarded = true;
    }

    // Clear any streak repair state
    if (user.streakBrokenAt) {
      await prisma.user.update({
        where: { id: user.id },
        data: { streakBrokenAt: null },
      });
    }

    return NextResponse.json({
      success: true,
      log,
      milestones,
      freezeAwarded,
      rewards: {
        basePoints,
        multiplier: multiplierTier?.multiplier || 1,
        multiplierLabel: multiplierTier?.label || null,
        totalPoints,
        surprise: surprise || null,
        streak: newStreak,
      },
    });
  } catch (error) {
    console.error('Complete move error:', error);
    return NextResponse.json({ error: 'Failed to complete move' }, { status: 500 });
  }
}

/** Quick streak count — lightweight query for multiplier calc */
async function getQuickStreak(userId: string): Promise<number> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let streak = 0;
  const checkDate = new Date(today);

  // Check today
  const todayEnd = new Date(today);
  todayEnd.setDate(todayEnd.getDate() + 1);
  const todayCount = await prisma.actionLog.count({
    where: { userId, completed: true, createdAt: { gte: today, lt: todayEnd } },
  });
  if (todayCount > 0) streak = 1;
  else {
    // Check yesterday (streak might still be active)
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayCount = await prisma.actionLog.count({
      where: { userId, completed: true, createdAt: { gte: yesterday, lt: today } },
    });
    if (yesterdayCount > 0) streak = 1;
    else return 0;
  }

  // Count backwards
  checkDate.setDate(checkDate.getDate() - 1);
  for (let i = 0; i < 90; i++) {
    const nextDay = new Date(checkDate);
    nextDay.setDate(nextDay.getDate() + 1);
    const count = await prisma.actionLog.count({
      where: { userId, completed: true, createdAt: { gte: checkDate, lt: nextDay } },
    });
    if (count > 0) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else break;
  }

  return streak;
}

async function checkAndAwardStreakMilestones(userId: string) {
  const awarded: string[] = [];

  try {
    // Calculate current streak
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let streak = 0;
    const checkDate = new Date(today);

    // Check today first
    const todayEnd = new Date(today);
    todayEnd.setDate(todayEnd.getDate() + 1);
    const todayCount = await prisma.actionLog.count({
      where: { userId, completed: true, createdAt: { gte: today, lt: todayEnd } },
    });
    if (todayCount > 0) streak = 1;
    else return awarded; // No activity today, no streak to award

    // Check previous days
    checkDate.setDate(checkDate.getDate() - 1);
    for (let i = 0; i < 90; i++) {
      const nextDay = new Date(checkDate);
      nextDay.setDate(nextDay.getDate() + 1);
      const count = await prisma.actionLog.count({
        where: { userId, completed: true, createdAt: { gte: checkDate, lt: nextDay } },
      });
      if (count > 0) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else break;
    }

    // Award milestones for reached thresholds
    for (const threshold of STREAK_MILESTONES) {
      if (streak >= threshold) {
        const milestoneKey = `streak_${threshold}`;
        // Check if already awarded
        const existing = await prisma.userMilestone.findUnique({
          where: { userId_milestone: { userId, milestone: milestoneKey } },
        });
        if (!existing) {
          await prisma.userMilestone.create({
            data: { userId, milestone: milestoneKey },
          });
          awarded.push(milestoneKey);
        }
      }
    }
  } catch (err) {
    console.error('Streak milestone check error:', err);
  }

  return awarded;
}
