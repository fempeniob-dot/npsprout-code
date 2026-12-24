/**
 * Event Subscribers
 * 
 * Register all engagement-related side effects here.
 * Each subscriber reacts to events and updates the relevant data.
 */

import { eventBus, EngagementEvent } from './index';
import { prisma } from '@/lib/db';

/**
 * Milestone Checker
 * Checks if an event triggers any new milestones for the user.
 */
async function checkMilestones(event: EngagementEvent): Promise<void> {
  const { userId, type, metadata } = event;

  const milestoneMap: Record<string, () => Promise<boolean>> = {
    // First move completed
    move_completed: async () => {
      const count = await prisma.actionLog.count({
        where: { userId, completed: true },
      });
      if (count === 1) {
        await upsertMilestone(userId, 'first_move_completed');
        return true;
      }
      return false;
    },

    // Contact milestones
    contact_added: async () => {
      const count = await prisma.referralContact.count({ where: { userId } });
      if (count === 1) {
        await upsertMilestone(userId, 'first_referral_added');
        return true;
      }
      if (count === 5) {
        await upsertMilestone(userId, 'referrals_5');
        return true;
      }
      if (count === 10) {
        await upsertMilestone(userId, 'referrals_10');
        return true;
      }
      return false;
    },

    // First letter mailed
    letter_mailed: async () => {
      const count = await prisma.mailCampaign.count({
        where: { userId, status: { not: 'draft' } },
      });
      if (count === 1) {
        await upsertMilestone(userId, 'first_letter_mailed');
        return true;
      }
      return false;
    },

    // First bio generated
    bio_generated: async () => {
      await upsertMilestone(userId, 'first_bio_generated');
      return true;
    },

    // First review requested
    review_requested: async () => {
      await upsertMilestone(userId, 'first_review_requested');
      return true;
    },

    // Contact moved to "referring" stage
    contact_stage_changed: async () => {
      if (metadata?.newStage === 'referring') {
        const referringCount = await prisma.referralContact.count({
          where: { userId, stage: 'referring' },
        });
        if (referringCount === 1) {
          await upsertMilestone(userId, 'first_active_referrer');
          return true;
        }
      }
      return false;
    },
  };

  const checker = milestoneMap[type];
  if (checker) {
    await checker();
  }
}

/**
 * Streak Tracker
 * Updates streak information when moves are completed.
 */
async function trackStreak(event: EngagementEvent): Promise<void> {
  if (event.type !== 'move_completed') return;

  const { userId } = event;

  // Calculate current streak
  const streak = await calculateStreak(userId);

  // Check streak milestones
  if (streak === 7) {
    await upsertMilestone(userId, 'streak_7_days');
  } else if (streak === 14) {
    await upsertMilestone(userId, 'streak_14_days');
  } else if (streak === 30) {
    await upsertMilestone(userId, 'streak_30_days');
  }
}

/**
 * Activity Logger
 * Logs all events for the engagement audit trail.
 */
async function logActivity(event: EngagementEvent): Promise<void> {
  // Don't double-log move_completed (already logged by the moves API)
  if (event.type === 'move_completed') return;

  try {
    // Log as a general activity for analytics
    console.log(`[Engagement] ${event.type} for user ${event.userId}`, event.metadata || '');
  } catch (error) {
    console.error('[Engagement] Failed to log activity:', error);
  }
}

// ===== Utility Functions =====

async function upsertMilestone(userId: string, milestone: string): Promise<void> {
  try {
    await prisma.userMilestone.upsert({
      where: { userId_milestone: { userId, milestone } },
      update: {},
      create: { userId, milestone },
    });
    console.log(`[Milestone] ${milestone} achieved for user ${userId}`);
  } catch (error) {
    console.error(`[Milestone] Failed to upsert ${milestone}:`, error);
  }
}

export async function calculateStreak(userId: string): Promise<number> {
  // Get all distinct dates with completed actions, ordered descending
  const logs = await prisma.actionLog.findMany({
    where: { userId, completed: true },
    select: { createdAt: true },
    orderBy: { createdAt: 'desc' },
  });

  if (logs.length === 0) return 0;

  // Extract unique dates (YYYY-MM-DD)
  const uniqueDates: string[] = [...new Set(
    logs.map((l: { createdAt: Date }) => l.createdAt.toISOString().split('T')[0])
  )].sort().reverse();

  if (uniqueDates.length === 0) return 0;

  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  // Streak must include today or yesterday
  if (uniqueDates[0] !== today && uniqueDates[0] !== yesterday) return 0;

  let streak = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const current = new Date(uniqueDates[i - 1]);
    const prev = new Date(uniqueDates[i]);
    const diff = (current.getTime() - prev.getTime()) / 86400000;

    if (diff === 1) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}

// ===== Register All Subscribers =====

export function registerSubscribers(): void {
  eventBus.on('move_completed', checkMilestones);
  eventBus.on('move_completed', trackStreak);
  eventBus.on('contact_added', checkMilestones);
  eventBus.on('contact_stage_changed', checkMilestones);
  eventBus.on('letter_mailed', checkMilestones);
  eventBus.on('bio_generated', checkMilestones);
  eventBus.on('review_requested', checkMilestones);
  eventBus.onAll(logActivity);
}

// Auto-register on import
registerSubscribers();
