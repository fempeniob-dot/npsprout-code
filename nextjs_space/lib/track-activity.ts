import { prisma } from '@/lib/db';

/**
 * Lightweight activity tracker — updates lastActiveAt at most once per hour
 * to avoid hammering the DB on every request.
 */
export async function trackUserActivity(userId: string) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { lastActiveAt: true },
    });

    const lastActive = user?.lastActiveAt;
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    // Only update if never tracked or more than 1 hour since last update
    if (!lastActive || lastActive < oneHourAgo) {
      await prisma.user.update({
        where: { id: userId },
        data: { lastActiveAt: new Date() },
      });
    }
  } catch (error) {
    // Non-critical — don't let activity tracking break the request
    console.error('Activity tracking error:', error);
  }
}
