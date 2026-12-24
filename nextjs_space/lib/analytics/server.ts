import { prisma } from '@/lib/db';
import { ACTIVATION_EVENT_TYPE, type ActivationEventName } from '@/lib/analytics/events';

/**
 * Write an activation event from a server route. Never throws — analytics
 * must not break the action that produced it.
 *
 * `once` makes the write idempotent per user (first occurrence only), which is
 * what the funnel wants for one-time milestones like `profile_completed`.
 */
export async function recordEvent(
  userId: string | null | undefined,
  name: ActivationEventName,
  metadata?: Record<string, unknown>,
  opts: { once?: boolean; page?: string; createdAt?: Date } = {},
): Promise<boolean> {
  if (!userId) return false;
  try {
    if (opts.once) {
      const existing = await prisma.userEvent.findFirst({
        where: { userId, eventType: ACTIVATION_EVENT_TYPE, eventName: name },
        select: { id: true },
      });
      if (existing) return false;
    }
    await prisma.userEvent.create({
      data: {
        userId,
        eventType: ACTIVATION_EVENT_TYPE,
        eventName: name,
        metadata: metadata ? JSON.stringify(metadata) : null,
        page: opts.page ?? 'server',
        ...(opts.createdAt ? { createdAt: opts.createdAt } : {}),
      },
    });
    return true;
  } catch (e) {
    console.error('[analytics] recordEvent failed', name, e);
    return false;
  }
}
