/**
 * Notification Governor
 * Controls notification frequency per user with a weekly cap and priority queue.
 * All PT module notifications route through this before delivery.
 */
import { prisma } from '@/lib/db';

export type NotificationPriority = 'critical' | 'high' | 'medium' | 'low';

const PRIORITY_ORDER: Record<NotificationPriority, number> = {
  critical: 4, // Always sent (e.g., security, account)
  high: 3,     // Cadence reminders, significant market changes
  medium: 2,   // Competition intel reminders, inquiry pulse prompts
  low: 1,      // Tips, educational nudges
};

interface NotificationRequest {
  userId: string;
  type: string;       // e.g. 'cadence_reminder', 'market_alert', 'capture_reminder'
  priority: NotificationPriority;
  title: string;
  body: string;
  metadata?: Record<string, any>;
}

interface GovernorResult {
  allowed: boolean;
  reason?: string;
  remainingThisWeek: number;
}

/**
 * Check if a notification can be sent, respecting the user's weekly cap.
 * Critical notifications always go through.
 */
export async function canSendNotification(userId: string, priority: NotificationPriority): Promise<GovernorResult> {
  const prefs = await prisma.notificationPreference.findUnique({
    where: { userId },
  });

  if (!prefs) {
    // No preferences = use defaults (5/week)
    return { allowed: true, remainingThisWeek: 5 };
  }

  // Critical always goes through
  if (priority === 'critical') {
    return { allowed: true, remainingThisWeek: Math.max(0, prefs.maxWeeklyNotifications - prefs.weeklyNotificationCount) };
  }

  // Check if we need to reset the weekly counter
  const now = new Date();
  const resetAt = new Date(prefs.weeklyCountResetAt);
  const daysSinceReset = (now.getTime() - resetAt.getTime()) / (1000 * 60 * 60 * 24);

  if (daysSinceReset >= 7) {
    // Reset counter
    await prisma.notificationPreference.update({
      where: { userId },
      data: { weeklyNotificationCount: 0, weeklyCountResetAt: now },
    });
    return { allowed: true, remainingThisWeek: prefs.maxWeeklyNotifications };
  }

  const remaining = Math.max(0, prefs.maxWeeklyNotifications - prefs.weeklyNotificationCount);

  if (remaining <= 0) {
    return {
      allowed: false,
      reason: `Weekly notification cap (${prefs.maxWeeklyNotifications}) reached. Resets in ${Math.ceil(7 - daysSinceReset)} day(s).`,
      remainingThisWeek: 0,
    };
  }

  return { allowed: true, remainingThisWeek: remaining };
}

/**
 * Record that a notification was sent (increment counter).
 */
export async function recordNotificationSent(userId: string): Promise<void> {
  try {
    await prisma.notificationPreference.update({
      where: { userId },
      data: { weeklyNotificationCount: { increment: 1 } },
    });
  } catch (e) {
    // If no prefs exist yet, create with count 1
    await prisma.notificationPreference.upsert({
      where: { userId },
      update: { weeklyNotificationCount: { increment: 1 } },
      create: { userId, weeklyNotificationCount: 1 },
    });
  }
}

/**
 * Send a notification through the governor.
 * Returns whether it was sent or queued/dropped.
 */
export async function governedNotification(req: NotificationRequest): Promise<{ sent: boolean; reason?: string }> {
  const check = await canSendNotification(req.userId, req.priority);

  if (!check.allowed) {
    // Could queue for later, but for now just log and skip
    console.log(`[NotifGovernor] Blocked ${req.type} for user ${req.userId}: ${check.reason}`);
    return { sent: false, reason: check.reason };
  }

  // Create in-app notification via MarketAlert (existing model)
  try {
    await prisma.marketAlert.create({
      data: {
        userId: req.userId,
        type: req.type,
        title: req.title,
        description: req.body,
        severity: req.priority === 'critical' ? 'critical' : req.priority === 'high' ? 'warning' : 'info',
        metadata: req.metadata ?? {},
      },
    });
    await recordNotificationSent(req.userId);
    return { sent: true };
  } catch (e) {
    console.error('[NotifGovernor] Failed to create notification:', e);
    return { sent: false, reason: 'Internal error' };
  }
}

/**
 * Get the user's notification quota status.
 */
export async function getNotificationQuota(userId: string): Promise<{
  max: number;
  used: number;
  remaining: number;
  resetsIn: number; // days
}> {
  const prefs = await prisma.notificationPreference.findUnique({
    where: { userId },
  });

  if (!prefs) {
    return { max: 5, used: 0, remaining: 5, resetsIn: 7 };
  }

  const now = new Date();
  const daysSinceReset = (now.getTime() - new Date(prefs.weeklyCountResetAt).getTime()) / (1000 * 60 * 60 * 24);

  if (daysSinceReset >= 7) {
    return { max: prefs.maxWeeklyNotifications, used: 0, remaining: prefs.maxWeeklyNotifications, resetsIn: 7 };
  }

  return {
    max: prefs.maxWeeklyNotifications,
    used: prefs.weeklyNotificationCount,
    remaining: Math.max(0, prefs.maxWeeklyNotifications - prefs.weeklyNotificationCount),
    resetsIn: Math.ceil(7 - daysSinceReset),
  };
}
