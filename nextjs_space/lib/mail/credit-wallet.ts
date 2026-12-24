import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getPlanLimits } from '@/lib/plan-limits';
import { currentQuarter, quarterRange } from './handwrite';
import { WELCOME_MAIL_KEY } from './welcome';

type Tx = Prisma.TransactionClient;
export class MailCreditError extends Error {
  constructor(message: string, public status = 409) { super(message); }
}
/** Serialize all changes for one wallet, including payment grants. Never hold during network calls. */
export async function lockMailWallet(tx: Tx, userId: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
  if (!rows.length) throw new MailCreditError('Account not found', 404);
  return tx.user.findUniqueOrThrow({ where: { id: userId } });
}
async function priorQuarterUsage(tx: Tx, userId: string, quarter: string) {
  const { start, end } = quarterRange(quarter);
  return tx.mailCampaign.count({ where: { userId, provider: 'handwriteio', creditsUsed: 0,
    status: { notIn: ['draft', 'test', 'failed', 'cancelled'] }, createdAt: { gte: start, lt: end }, creditReservation: { is: null } } });
}
async function period(tx: Tx, userId: string, quarter: string) {
  const existing = await tx.mailCreditPeriod.findUnique({ where: { userId_quarter: { userId, quarter } } });
  if (existing) return existing;
  // Import only at the first real reservation. Preview balance reads must not freeze legacy live usage.
  const allocated = await priorQuarterUsage(tx, userId, quarter);
  return tx.mailCreditPeriod.create({ data: { userId, quarter, allocated } });
}
async function state(tx: Tx, userId: string) {
  return tx.mailCreditState.upsert({ where: { userId }, create: { userId }, update: {} });
}
export async function mailWalletSummary(userId: string, now = new Date()) {
  return prisma.$transaction(async tx => {
    const user = await lockMailWallet(tx, userId);
    const quarter = currentQuarter(now), quota = getPlanLimits(user.plan).cardsPerQuarter;
    const usage = quota ? (await tx.mailCreditPeriod.findUnique({ where: { userId_quarter: { userId, quarter } } }) ?? { allocated: await priorQuarterUsage(tx, userId, quarter) }) : null;
    const welcome = user.plan === 'free' && !await tx.userMilestone.findUnique({ where: { userId_milestone: { userId, milestone: WELCOME_MAIL_KEY } } }) ? 1 : 0;
    const counters = await tx.mailCreditState.findUnique({ where: { userId } }) ?? { pending: 0, used: 0 };
    return { plan: user.plan, purchased: user.cardCredits, included: welcome + Math.max(0, quota - (usage?.allocated ?? 0)),
      welcome, quarter, quarterlyAllowance: quota, quarterlyUsed: usage?.allocated ?? 0,
      renewsAt: quota ? quarterRange(quarter).end.toISOString() : null,
      pending: counters.pending, used: counters.used };
  });
}
export type MailCampaignInput = Omit<Prisma.MailCampaignCreateManyInput, 'id' | 'userId'>;
export async function reserveMailCredits(input: { userId: string; requestKey: string; fingerprint: string; campaigns: MailCampaignInput[]; approvedCredits: number }, now = new Date()) {
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(input.requestKey) || !input.campaigns.length || input.campaigns.length > 100) throw new MailCreditError('Refresh the review and confirm your mail order.', 400);
  return prisma.$transaction(async tx => {
    const user = await lockMailWallet(tx, input.userId);
    if (user.role === 'fulfillment_disabled') throw new MailCreditError('This account cannot send mail.', 403);
    const old = await tx.mailSendAttempt.findUnique({ where: { userId_requestKey: { userId: user.id, requestKey: input.requestKey } } });
    if (old) throw new MailCreditError(old.fingerprint !== input.fingerprint ? 'This confirmation belongs to a different order. Review again.' : 'This order was already recorded. Check mail history before sending again.');
    const recent = await tx.mailCampaign.findFirst({ where: { userId: user.id, contactId: { in: input.campaigns.map(c => c.contactId).filter((id): id is string => !!id) }, content: input.campaigns[0].content,
      OR: [{ status: { in: ['reserved', 'review_required'] } }, { createdAt: { gte: new Date(now.getTime() - 600000) }, status: { notIn: ['draft', 'test', 'failed', 'cancelled'] } }] }, select: { id: true } });
    if (recent) throw new MailCreditError('An identical mail is pending or was just sent. Check mail history; no second order was submitted.');
    const quarter = currentQuarter(now), quota = getPlanLimits(user.plan).cardsPerQuarter;
    const usage = quota ? await period(tx, user.id, quarter) : null;
    const welcome = user.plan === 'free' && !await tx.userMilestone.findUnique({ where: { userId_milestone: { userId: user.id, milestone: WELCOME_MAIL_KEY } } }) ? 1 : 0;
    const included = Math.min(input.campaigns.length, welcome + Math.max(0, quota - (usage?.allocated ?? 0)));
    const purchased = input.campaigns.length - included;
    if (!Number.isInteger(input.approvedCredits) || input.approvedCredits < purchased) throw new MailCreditError('Your included allowance changed. Refresh and approve the updated credit total.');
    if (user.cardCredits < purchased) throw new MailCreditError(`You need ${purchased} purchased mail credits and have ${user.cardCredits}. Buy a package before sending.`, 402);
    const attempt = await tx.mailSendAttempt.create({ data: { userId: user.id, requestKey: input.requestKey, fingerprint: input.fingerprint } });
    const campaignIds = input.campaigns.map(() => randomUUID());
    if (welcome && included) await tx.userMilestone.create({ data: { userId: user.id, milestone: WELCOME_MAIL_KEY, dismissed: true, metadata: { status: 'reserved', attemptId: attempt.id } } });
    if (usage && included) await tx.mailCreditPeriod.update({ where: { id: usage.id }, data: { allocated: { increment: included } } });
    const balance = user.cardCredits - purchased;
    if (purchased) {
      await tx.user.update({ where: { id: user.id }, data: { cardCredits: { decrement: purchased } } });
      await tx.creditTransaction.create({ data: { userId: user.id, amount: -purchased, type: 'reserve', description: `Reserved for ${purchased} handwritten mail pieces`, balanceAfter: balance, orderId: attempt.id } });
    }
    await state(tx, user.id);
    await tx.mailCreditState.update({ where: { userId: user.id }, data: { pending: { increment: input.campaigns.length } } });
    await tx.mailCampaign.createMany({ data: input.campaigns.map((c, i) => ({ ...c, id: campaignIds[i], userId: user.id, status: 'reserved', batchId: attempt.id, creditsUsed: i < included ? 0 : 1, createdAt: now })) });
    await tx.mailCreditReservation.createMany({ data: campaignIds.map((campaignId, i) => ({ attemptId: attempt.id, campaignId, source: i < included ? (welcome ? 'welcome' : 'quarterly') : 'purchased', quarter: i < included && !welcome ? quarter : null })) });
    return { attemptId: attempt.id, campaignIds, included, purchased, balance };
  }, { timeout: 15000 });
}
/** Release only a confirmed rejection/cancellation; network timeouts must stay reserved. */
export async function releaseMailCredits(campaignIds: string[], reason: string) {
  if (!campaignIds.length) return;
  const owner = await prisma.mailCampaign.findUnique({ where: { id: campaignIds[0] }, select: { userId: true } });
  if (!owner) return;
  await prisma.$transaction(async tx => {
    await lockMailWallet(tx, owner.userId);
    const rows = await tx.mailCreditReservation.findMany({ where: { campaignId: { in: campaignIds }, status: { in: ['reserved', 'charged'] }, campaign: { userId: owner.userId } } });
    if (!rows.length) return;
    let purchased = 0, pending = 0, used = 0;
    for (const row of rows) {
      if (row.source === 'purchased') purchased++;
      if (row.source === 'quarterly' && row.quarter) await tx.mailCreditPeriod.update({ where: { userId_quarter: { userId: owner.userId, quarter: row.quarter } }, data: { allocated: { decrement: 1 } } });
      if (row.source === 'welcome') await tx.userMilestone.deleteMany({ where: { userId: owner.userId, milestone: WELCOME_MAIL_KEY } });
      if (row.status === 'reserved') pending++; else used++;
    }
    if (purchased) {
      const updated = await tx.user.update({ where: { id: owner.userId }, data: { cardCredits: { increment: purchased } } });
      await tx.creditTransaction.create({ data: { userId: owner.userId, amount: purchased, type: 'refund', description: `Mail credits restored: ${reason}`, balanceAfter: updated.cardCredits } });
    }
    await tx.mailCreditState.update({ where: { userId: owner.userId }, data: { pending: { decrement: pending }, used: { decrement: used } } });
    await tx.mailCreditReservation.updateMany({ where: { id: { in: rows.map(r => r.id) } }, data: { status: 'released' } });
    await tx.mailCampaign.updateMany({ where: { id: { in: rows.map(r => r.campaignId) } }, data: { status: 'cancelled' } });
    for (const id of [...new Set(rows.map(r => r.attemptId))]) {
      if (!await tx.mailCreditReservation.count({ where: { attemptId: id, status: { not: 'released' } } })) await tx.mailSendAttempt.update({ where: { id }, data: { status: 'released' } });
    }
  }, { timeout: 15000 });
}
export async function confirmMailCredits(campaignIds: string[], externalIds: string[], chunkSize: number) {
  const owner = await prisma.mailCampaign.findUniqueOrThrow({ where: { id: campaignIds[0] }, select: { userId: true } });
  await prisma.$transaction(async tx => {
    await lockMailWallet(tx, owner.userId);
    const rows = await tx.mailCreditReservation.findMany({ where: { campaignId: { in: campaignIds }, campaign: { userId: owner.userId }, status: 'reserved' } });
    if (!rows.length) return;
    for (let i = 0; i < campaignIds.length; i++) {
      await tx.mailCampaign.updateMany({ where: { id: campaignIds[i], userId: owner.userId, creditReservation: { status: 'reserved' } }, data: { externalId: externalIds[Math.floor(i / chunkSize)], status: 'submitted', submittedAt: new Date() } });
    }
    await tx.mailCreditReservation.updateMany({ where: { id: { in: rows.map(r => r.id) } }, data: { status: 'charged' } });
    await tx.mailCreditState.update({ where: { userId: owner.userId }, data: { pending: { decrement: rows.length }, used: { increment: rows.length } } });
    await tx.mailSendAttempt.updateMany({ where: { id: { in: rows.map(r => r.attemptId) } }, data: { status: 'submitted' } });
    const paid = rows.filter(r => r.source === 'purchased').length;
    if (paid) {
      const user = await tx.user.findUniqueOrThrow({ where: { id: owner.userId } });
      await tx.creditTransaction.create({ data: { userId: owner.userId, amount: 0, type: 'confirmed', description: `${paid} reserved mail credits confirmed; not charged again`, balanceAfter: user.cardCredits } });
    }
  }, { timeout: 15000 });
}
export async function holdMailForReview(campaignIds: string[]) {
  await prisma.mailCampaign.updateMany({ where: { id: { in: campaignIds }, status: 'reserved' }, data: { status: 'review_required' } });
}
