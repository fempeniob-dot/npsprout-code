import { prisma } from '@/lib/db';
import { getPlanLimits } from '@/lib/plan-limits';

export function utcMonthStart(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}
export function brandedUsageWhere(userId: string) {
  return {
    userId, format: 'branded', createdAt: { gte: utcMonthStart() },
    status: { notIn: ['failed', 'skipped', 'scheduled'] },
    OR: [{ isTest: false }, { isTest: true, subject: { startsWith: '[SANDBOX' } }],
  };
}
export async function brandedAllowance(userId: string, plan: string) {
  const limit = getPlanLimits(plan).brandedEmailsPerMonth;
  const used = await prisma.outreachEmail.count({ where: brandedUsageWhere(userId) });
  const start = utcMonthStart();
  return { limit, used, remaining: limit < 0 ? null : Math.max(0, limit - used), resetsAt: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1)).toISOString() };
}
