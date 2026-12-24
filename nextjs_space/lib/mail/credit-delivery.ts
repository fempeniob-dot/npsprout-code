import { createHash } from 'node:crypto';
import { prisma } from '@/lib/db';
import { HANDWRITE_BASE, HANDWRITE_RECIPIENTS_PER_ORDER } from './handwrite';
import { reserveMailCredits, releaseMailCredits, confirmMailCredits, holdMailForReview, MailCreditError, type MailCampaignInput } from './credit-wallet';

/** Network transport is injectable for tests only; production always uses the documented provider. */
export async function deliverCreditMail(input: { userId: string; apiKey: string; sandbox: boolean; requestKey: string; approvedCredits: number; orders: unknown[]; campaigns: MailCampaignInput[] }, fetchImpl: typeof fetch = fetch) {
  const fingerprint = createHash('sha256').update(JSON.stringify({ orders: input.orders, contacts: input.campaigns.map(c => c.contactId) })).digest('hex');
  const reservation = input.sandbox ? null : await reserveMailCredits({ ...input, fingerprint });
  let response: Response;
  try {
    response = await fetchImpl(`${HANDWRITE_BASE}/send`, { method: 'POST', headers: { authorization: input.apiKey, 'content-type': 'application/json' },
      body: JSON.stringify(input.orders.length === 1 ? input.orders[0] : input.orders), signal: AbortSignal.timeout(30000) });
  } catch {
    if (reservation) await holdMailForReview(reservation.campaignIds);
    throw new MailCreditError('The mail provider has not confirmed this order. Credits remain reserved; check history or contact the team before retrying.', 503);
  }
  const data: any = await response.json().catch(() => null);
  if (!response.ok) {
    // 5xx / timeouts may occur AFTER acceptance. Never refund or resend those automatically.
    const rejected = response.status >= 400 && response.status < 500 && ![408, 409].includes(response.status);
    if (reservation) {
      if (rejected) await releaseMailCredits(reservation.campaignIds, 'provider rejected the order');
      else await holdMailForReview(reservation.campaignIds);
    }
    throw new MailCreditError(rejected ? 'The provider rejected this order. Reserved credits were restored. Review the order before trying again.' : 'Provider confirmation is pending. Credits are reserved; do not resend until the team reconciles the order.', 502);
  }
  const orderList: any[] = Array.isArray(data) ? data : data ? [data] : [];
  const orderIds = orderList.map(o => String(o?._id ?? o?.id ?? ''));
  const valid = orderIds.length === input.orders.length && orderIds.every(Boolean);
  const isTest = input.sandbox || orderList.every(o => o?.environment === 'test');
  if (!valid) {
    if (reservation) {
      for (let i = 0; i < orderIds.length; i++) if (orderIds[i]) await prisma.mailCampaign.updateMany({ where: { id: { in: reservation.campaignIds.slice(i * HANDWRITE_RECIPIENTS_PER_ORDER, (i + 1) * HANDWRITE_RECIPIENTS_PER_ORDER) } }, data: { externalId: orderIds[i] } });
      await holdMailForReview(reservation.campaignIds);
    }
    throw new MailCreditError('The provider returned an incomplete confirmation. The team must reconcile this order before you retry.', 502);
  }
  const batchId = reservation?.attemptId || `hw_${orderIds[0]}`;
  if (isTest) {
    if (reservation) {
      await releaseMailCredits(reservation.campaignIds, 'provider confirmed test mode');
      await prisma.mailCampaign.updateMany({ where: { id: { in: reservation.campaignIds } }, data: { status: 'test', creditsUsed: 0, cost: 0 } });
    } else {
      await prisma.mailCampaign.createMany({ data: input.campaigns.map((c, i) => ({ ...c, userId: input.userId, status: 'test', creditsUsed: 0, cost: 0, batchId,
        externalId: orderIds[Math.floor(i / HANDWRITE_RECIPIENTS_PER_ORDER)], submittedAt: new Date() })) });
    }
  } else if (reservation) {
    // Persist provider IDs before settlement so status sync can recover a database failure.
    for (let i = 0; i < orderIds.length; i++) await prisma.mailCampaign.updateMany({ where: { id: { in: reservation.campaignIds.slice(i * HANDWRITE_RECIPIENTS_PER_ORDER, (i + 1) * HANDWRITE_RECIPIENTS_PER_ORDER) } }, data: { externalId: orderIds[i] } });
    try { await confirmMailCredits(reservation.campaignIds, orderIds, HANDWRITE_RECIPIENTS_PER_ORDER); }
    catch (error) { await holdMailForReview(reservation.campaignIds); throw error; }
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: input.userId }, select: { cardCredits: true } });
  return { batchId, orderIds, isTest, newBalance: user.cardCredits, included: isTest ? 0 : reservation?.included ?? 0, creditsNeeded: isTest ? 0 : reservation?.purchased ?? 0 };
}
