/**
 * Streak & Engagement Tracking Service
 * 
 * Centralized streak calculation and engagement metric computation.
 * Used by the dashboard, Practice Pulse emails, and milestone checks.
 */

import { prisma } from '@/lib/db';

export interface StreakInfo {
  current: number;
  longest: number;
  level: string;
  nextMilestone: number;
  percentToNext: number;
}

export interface WeeklyStats {
  movesCompleted: number;
  movesAvailable: number;
  pointsEarned: number;
  contactsAdded: number;
  followUpsSent: number;
  lettersMailed: number;
  streakDays: number;
}

/**
 * Calculate the user's current streak (consecutive days with completed moves)
 */
export async function getStreak(userId: string): Promise<StreakInfo> {
  const logs = await prisma.actionLog.findMany({
    where: { userId, completed: true },
    select: { createdAt: true },
    orderBy: { createdAt: 'desc' },
  });

  if (logs.length === 0) {
    return { current: 0, longest: 0, level: 'Getting Started', nextMilestone: 3, percentToNext: 0 };
  }

  // Extract unique dates
  const uniqueDates: string[] = [...new Set(
    logs.map((l: { createdAt: Date }) => l.createdAt.toISOString().split('T')[0])
  )].sort().reverse();

  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  // Current streak must include today or yesterday
  let current = 0;
  if (uniqueDates[0] === today || uniqueDates[0] === yesterday) {
    current = 1;
    for (let i = 1; i < uniqueDates.length; i++) {
      const curr = new Date(uniqueDates[i - 1]).getTime();
      const prev = new Date(uniqueDates[i]).getTime();
      if ((curr - prev) / 86400000 === 1) {
        current++;
      } else {
        break;
      }
    }
  }

  // Calculate longest streak ever
  let longest = 1;
  let tempStreak = 1;
  const sorted = [...uniqueDates].sort();
  for (let i = 1; i < sorted.length; i++) {
    const curr = new Date(sorted[i]).getTime();
    const prev = new Date(sorted[i - 1]).getTime();
    if ((curr - prev) / 86400000 === 1) {
      tempStreak++;
      longest = Math.max(longest, tempStreak);
    } else {
      tempStreak = 1;
    }
  }
  longest = Math.max(longest, current);

  // Determine level and next milestone
  const milestones = [3, 7, 14, 21, 30, 60, 90];
  const nextMilestone = milestones.find(m => m > current) || 90;
  const prevMilestone = [...milestones].reverse().find(m => m <= current) || 0;

  const level = getStreakLevel(current);
  const percentToNext = nextMilestone > prevMilestone
    ? Math.round(((current - prevMilestone) / (nextMilestone - prevMilestone)) * 100)
    : 100;

  return { current, longest, level, nextMilestone, percentToNext };
}

function getStreakLevel(days: number): string {
  if (days >= 90) return 'Marketing Legend';
  if (days >= 60) return 'Growth Master';
  if (days >= 30) return 'Consistency Champion';
  if (days >= 21) return 'Momentum Builder';
  if (days >= 14) return 'Dedicated Marketer';
  if (days >= 7) return 'Rising Star';
  if (days >= 3) return 'Building Habits';
  return 'Getting Started';
}

/**
 * Get weekly engagement stats for a user
 */
export async function getWeeklyStats(userId: string, weekStart?: Date): Promise<WeeklyStats> {
  const start = weekStart || getMonday(new Date());
  const end = new Date(start);
  end.setDate(end.getDate() + 7);

  const [moves, contacts, followups, letters] = await Promise.all([
    // Moves completed this week
    prisma.actionLog.findMany({
      where: {
        userId,
        completed: true,
        createdAt: { gte: start, lt: end },
      },
    }),
    // Contacts added this week
    prisma.referralContact.count({
      where: {
        userId,
        createdAt: { gte: start, lt: end },
      },
    }),
    // Follow-ups sent (contact activities of type 'email', 'call', 'message')
    prisma.contactActivity.count({
      where: {
        contact: { userId },
        type: { in: ['email_sent', 'call_made', 'message_sent', 'letter_sent'] },
        createdAt: { gte: start, lt: end },
      },
    }),
    // Letters mailed
    prisma.mailCampaign.count({
      where: {
        userId,
        status: { not: 'draft' },
        createdAt: { gte: start, lt: end },
      },
    }),
  ]);

  const totalPoints = moves.reduce((sum: number, m: any) => sum + m.points, 0);
  const totalMoveTemplates = await prisma.moveTemplate.count({ where: { isActive: true } });
  // Available = templates × 7 days
  const movesAvailable = totalMoveTemplates * 7;

  const streak = await getStreak(userId);

  return {
    movesCompleted: moves.length,
    movesAvailable,
    pointsEarned: totalPoints,
    contactsAdded: contacts,
    followUpsSent: followups,
    lettersMailed: letters,
    streakDays: streak.current,
  };
}

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}
