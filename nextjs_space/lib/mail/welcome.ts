import { prisma } from '@/lib/db';
export const WELCOME_MAIL_KEY = 'allowance:welcome-handwritten-mail';
/** A separate, lifetime welcome credit. Purchased balances are never overwritten. */
export async function welcomeMailRemaining(userId: string, plan: string): Promise<number> {
  if (plan !== 'free') return 0;
  const used = await prisma.userMilestone.findUnique({ where: { userId_milestone: { userId, milestone: WELCOME_MAIL_KEY } }, select: { id: true } });
  return used ? 0 : 1;
}
export async function reserveWelcomeMail(userId: string): Promise<boolean> {
  try {
    await prisma.userMilestone.create({ data: { userId, milestone: WELCOME_MAIL_KEY, dismissed: true, metadata: { status: 'reserved' } } });
    return true;
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002') return false;
    throw e;
  }
}
export async function releaseWelcomeMail(userId: string) {
  await prisma.userMilestone.deleteMany({ where: { userId, milestone: WELCOME_MAIL_KEY } });
}
