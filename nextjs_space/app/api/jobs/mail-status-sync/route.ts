/**
 * GET /api/jobs/mail-status-sync
 * Polls Handwrite.io for every open handwritten card and mirrors the provider status
 * onto MailCampaign rows, logging card_mailed / card_delivered / card_returned activities
 * and moving contacts from `to_contact` to `contacted` once a card is in the mail.
 *
 * Auth: x-jobs-secret (lib/jobs/auth). `?dryRun=1` reports the mapping without writing.
 * Handwrite has no delivery scan, so `delivered` is estimated at `complete` + 6 days.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isJobAuthorized } from '@/lib/jobs/auth';
import { fetchOrder, keyIsTest, mapHandwriteStatus } from '@/lib/mail/handwrite';
import { releaseMailCredits, confirmMailCredits } from '@/lib/mail/credit-wallet';

const OPEN_STATUSES = ['submitted', 'processing', 'written', 'test', 'review_required', 'reserved', 'problem'];
const DELIVERY_ESTIMATE_DAYS = 6;

export async function GET(req: Request) {
  if (!isJobAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const dryRun = url.searchParams.get('dryRun') === '1';
  const limit = Math.min(Number(url.searchParams.get('limit') || 200), 500);

  const liveKey = process.env.HANDWRITE_API_KEY;
  const testKey = process.env.HANDWRITE_TEST_API_KEY || (keyIsTest(liveKey) ? liveKey : undefined);

  const rows = await prisma.mailCampaign.findMany({
    where: { provider: 'handwriteio', status: { in: OPEN_STATUSES }, externalId: { not: null } },
    orderBy: { createdAt: 'asc' },
    take: limit,
    select: { id: true, contactId: true, externalId: true, status: true, recipientName: true, mailedAt: true, submittedAt: true },
  });

  const byOrder = new Map<string, typeof rows>();
  for (const r of rows) {
    const list = byOrder.get(r.externalId!) ?? [];
    list.push(r);
    byOrder.set(r.externalId!, list);
  }

  const changes: { orderId: string; from: string; to: string; rows: number }[] = [];
  const deliveredEstimates: { orderId: string; rows: number }[] = [];
  let lookups = 0;
  let missing = 0;
  const now = new Date();

  for (const [orderId, group] of byOrder) {
    const currentStatus = group[0].status;
    // Test rows are polled with the test key; everything else with the live key.
    const key = currentStatus === 'test' ? testKey : liveKey;
    if (!key) {
      missing += group.length;
      continue;
    }
    lookups += 1;
    const order = await fetchOrder(orderId, key);
    if (!order) {
      missing += group.length;
      continue;
    }
    const mapped = mapHandwriteStatus(order.status, order.environment);
    if (!mapped) continue;

    // Sandbox rows stay "test" no matter what the provider says (nothing was mailed).
    const target = currentStatus === 'test' ? (mapped === 'problem' || mapped === 'cancelled' ? mapped : 'test') : mapped;

    if (target !== currentStatus) {
      changes.push({ orderId, from: currentStatus, to: target, rows: group.length });
      if (!dryRun) {
        const ids = group.map(g => g.id);
        if (target === 'cancelled') await releaseMailCredits(ids, 'provider confirmed cancellation');
        else if (['processing', 'written', 'mailed'].includes(target) && currentStatus !== 'test') await confirmMailCredits(ids, [orderId], ids.length);
        await prisma.mailCampaign.updateMany({
          where: { id: { in: group.map((g) => g.id) } },
          data: {
            status: target,
            ...(target === 'mailed' ? { mailedAt: now } : {}),
            ...(order.trackingNumber ? { trackingNumber: order.trackingNumber } : {}),
          },
        });
        const contactIds = group.map((g) => g.contactId).filter((c): c is string => Boolean(c));
        if (target === 'mailed' && contactIds.length) {
          await prisma.contactActivity.createMany({
            data: group
              .filter((g) => g.contactId)
              .map((g) => ({
                contactId: g.contactId!,
                type: 'card_mailed',
                description: `Handwritten introduction to ${g.recipientName} is in the mail`,
                metadata: { orderId, campaignId: g.id },
              })),
          });
          await prisma.referralContact.updateMany({
            where: { id: { in: contactIds }, stage: 'to_contact' },
            data: { stage: 'contacted', lastContactedAt: now },
          });
        }
        if ((target === 'problem' || target === 'cancelled') && contactIds.length) {
          await prisma.contactActivity.createMany({
            data: group
              .filter((g) => g.contactId)
              .map((g) => ({
                contactId: g.contactId!,
                type: 'card_returned',
                description: `Handwritten introduction to ${g.recipientName} could not be completed (${order.status})`,
                metadata: { orderId, campaignId: g.id, providerStatus: order.status },
              })),
          });
        }
      }
    }
  }

  // Estimated delivery: mailed rows older than the USPS first-class window.
  const dueForDelivery = await prisma.mailCampaign.findMany({
    where: { provider: 'handwriteio', status: 'mailed', mailedAt: { lte: new Date(now.getTime() - DELIVERY_ESTIMATE_DAYS * 86400000) } },
    select: { id: true, contactId: true, recipientName: true, externalId: true },
    take: limit,
  });
  if (dueForDelivery.length) {
    deliveredEstimates.push({ orderId: 'estimated', rows: dueForDelivery.length });
    if (!dryRun) {
      await prisma.mailCampaign.updateMany({ where: { id: { in: dueForDelivery.map((d) => d.id) } }, data: { status: 'delivered', deliveredAt: now } });
      await prisma.contactActivity.createMany({
        data: dueForDelivery
          .filter((d) => d.contactId)
          .map((d) => ({
            contactId: d.contactId!,
            type: 'card_delivered',
            description: `Handwritten introduction to ${d.recipientName} should have arrived`,
            metadata: { campaignId: d.id, orderId: d.externalId, estimated: true },
          })),
      });
    }
  }

  return NextResponse.json({
    ok: true,
    dryRun,
    openRows: rows.length,
    orders: byOrder.size,
    lookups,
    unresolved: missing,
    changes,
    deliveredEstimates,
  });
}
