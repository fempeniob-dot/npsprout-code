export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { DAY_MS, taskDay } from '@/lib/member-tasks';
import { reviewTaskFor } from '@/lib/task-links';
import type { Prisma } from '@prisma/client';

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
      const milestones = await checkAndAwardStreakMilestones(prisma, user.id).catch((err) => {
        console.error('Streak milestone check error:', err);
        return [] as string[];
      });

      return NextResponse.json({ success: true, milestones });
    }

    // --- Handle standard move completion ---
    if (!moveId || typeof moveId !== 'string') return NextResponse.json({ error: 'Move ID required' }, { status: 400 });

    const template = await prisma.moveTemplate.findUnique({ where: { id: moveId } });
    if (!template) return NextResponse.json({ error: 'Move not found' }, { status: 404 });

    // Check and save in one step. Points, streak and freezes belong to the member, so one lock per member
    // also keeps two different tasks apart. It is released when the transaction ends.
    const saved = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`daily-move:${user.id}`}))`;
      const day = taskDay(); // after the wait: the same day the list shows
      const doneToday = await tx.moveInteraction.findMany({
        where: { userId: user.id, event: 'completed', moveDate: day.key },
        select: { templateId: true },
      });
      if (doneToday.some((d) => d.templateId === template.id)) return null;

      // Calculate streak-based multiplier
      const streakInfo = quickStreak(await activeDays(tx, user.id, day.start), day.start);
      const multiplierTier = getStreakMultiplier(streakInfo);
      const basePoints = template.points;
      const multipliedPoints = multiplierTier
        ? Math.round(basePoints * multiplierTier.multiplier)
        : basePoints;

      // Roll for surprise reward
      const surprise = rollSurpriseReward();
      const totalPoints = multipliedPoints + (surprise?.points || 0);
      const review = reviewTaskFor(template); // log the text the member saw

      const log = await tx.actionLog.create({
        data: {
          userId: user.id,
          actionType: template.actionType,
          category: template.category,
          title: review?.title ?? template.title,
          description: review?.text ?? template.description,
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

      // This record is what makes the task count as done today, for this route and for the list.
      await tx.moveInteraction.create({
        data: {
          userId: user.id,
          templateId: template.id,
          actionType: template.actionType,
          event: 'completed',
          moveDate: day.key,
          metadata: JSON.stringify({ points: totalPoints }),
        },
      });

      const milestones = await checkAndAwardStreakMilestones(tx, user.id);

      // Award streak freeze at every 7-day milestone, with the first task of the day only
      const newStreak = streakInfo + 1; // +1 for the move just completed
      const freezeAwarded = doneToday.length === 0 && newStreak % 7 === 0;
      if (freezeAwarded || user.streakBrokenAt) {
        await tx.user.update({
          where: { id: user.id },
          data: {
            ...(freezeAwarded ? { streakFreezes: { increment: 1 } } : {}),
            ...(user.streakBrokenAt ? { streakBrokenAt: null } : {}), // Clear any streak repair state
          },
        });
      }

      return {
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
      };
    }, { maxWait: 10_000, timeout: 15_000 });

    if (!saved) return NextResponse.json({ success: true, alreadyDone: true });
    return NextResponse.json({ success: true, ...saved });
  } catch (error) {
    console.error('Complete move error:', error);
    return NextResponse.json({ error: 'Failed to complete move' }, { status: 500 });
  }
}

type Db = typeof prisma | Prisma.TransactionClient;

/** The days (as their start in ms) with something completed, for the last 91 days. One query, so the lock is short. */
async function activeDays(db: Db, userId: string, today: Date): Promise<Set<number>> {
  const logs = await db.actionLog.findMany({
    where: { userId, completed: true, createdAt: { gte: new Date(today.getTime() - 91 * DAY_MS) } },
    select: { createdAt: true },
  });
  return new Set(logs.map((l) => taskDay(l.createdAt).start.getTime()));
}

function daysBefore(days: Set<number>, today: Date): number {
  let n = 0;
  while (n < 90 && days.has(today.getTime() - (n + 1) * DAY_MS)) n++;
  return n;
}

/** Quick streak count for the multiplier. 0 when neither today nor yesterday has an action. */
function quickStreak(days: Set<number>, today: Date): number {
  const before = daysBefore(days, today);
  return days.has(today.getTime()) || before > 0 ? 1 + before : 0;
}

async function checkAndAwardStreakMilestones(db: Db, userId: string) {
  const awarded: string[] = [];
  const today = taskDay().start;
  const days = await activeDays(db, userId, today);
  if (!days.has(today.getTime())) return awarded; // No activity today, no streak to award
  const streak = 1 + daysBefore(days, today);

  for (const threshold of STREAK_MILESTONES) {
    if (streak < threshold) break;
    const milestone = `streak_${threshold}`;
    // Home may save the same milestone at the same moment; that must not undo the member's task.
    const { count } = await db.userMilestone.createMany({ data: [{ userId, milestone }], skipDuplicates: true });
    if (count) awarded.push(milestone);
  }
  return awarded;
}
