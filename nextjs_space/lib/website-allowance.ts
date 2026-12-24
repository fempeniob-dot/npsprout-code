import { prisma } from '@/lib/db';
import { auth } from '@/auth';
import { NextRequest, NextResponse } from 'next/server';

const KEY = 'allowance:website-ai';
export const FREE_WEBSITE_AI_PER_MONTH = 5;
/** One bounded counter per account. Account locking makes reservations atomic. */
export async function reserveWebsiteAi(userId: string) {
  const period = new Date().toISOString().slice(0, 7);
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: userId }, select: { plan: true } });
    if (!user) return { allowed: false, reserved: false, period };
    // Website AI editing is free and unlimited for every plan — no monthly cap.
    return { allowed: true, reserved: false, period };
  });
}
export async function refundWebsiteAi(userId: string, period: string) {
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const where = { userId_milestone: { userId, milestone: KEY } };
    const row = await tx.userMilestone.findUnique({ where });
    const meta = row?.metadata as { period?: string; used?: number } | null;
    if (row && meta?.period === period) await tx.userMilestone.update({ where, data: { metadata: { period, used: Math.max(0, Number(meta.used || 0) - 1) } } });
  });
}
export const WEBSITE_AI_LIMIT_MESSAGE = 'Your five monthly website AI credits are used. Manual editing is still available. Credits reset next month, or choose Pro for more capacity.';
export async function withWebsiteAllowance(req: NextRequest, handler: (req: NextRequest) => Promise<Response>, shouldMeter = true) {
  if (!shouldMeter) return handler(req);
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = session.user.id;
  const reservation = await reserveWebsiteAi(userId);
  if (!reservation.allowed) return NextResponse.json({ error: WEBSITE_AI_LIMIT_MESSAGE, limitReached: true }, { status: 429 });
  try {
    const response = await handler(req);
    if (!response.ok && reservation.reserved) await refundWebsiteAi(userId, reservation.period);
    return response;
  } catch (error) {
    if (reservation.reserved) await refundWebsiteAi(userId, reservation.period);
    throw error;
  }
}
