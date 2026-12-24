export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { releaseMailCredits, lockMailWallet } from '@/lib/mail/credit-wallet';

import { ORDER_STATUSES, MAIL_STATUSES, LEAD_STATUSES } from '@/lib/admin/orders-constants';

const ORDER_ATTENTION = ['pending', 'failed'];
const MAIL_ATTENTION = ['problem', 'failed', 'review_required', 'reserved'];

function displayName(u: { name: string | null; firstName?: string | null; lastName?: string | null; email: string }) {
  const full = [u.firstName, u.lastName].filter(Boolean).join(' ').trim();
  return u.name || full || u.email;
}

const userSelect = { id: true, email: true, name: true, firstName: true, lastName: true, plan: true, cardCredits: true, practiceProfile: { select: { practiceName: true } } } as const;

export async function GET(req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    // Lightweight practice lookup for the "Adjust credits" picker (any user, not only credit holders).
    const userSearch = req.nextUrl.searchParams.get('userSearch')?.trim();
    if (userSearch !== undefined && userSearch !== null) {
      if (userSearch.length < 2) return NextResponse.json({ users: [] });
      const users = await prisma.user.findMany({
        where: {
          OR: [
            { email: { contains: userSearch, mode: 'insensitive' } },
            { name: { contains: userSearch, mode: 'insensitive' } },
            { firstName: { contains: userSearch, mode: 'insensitive' } },
            { lastName: { contains: userSearch, mode: 'insensitive' } },
            { practiceProfile: { practiceName: { contains: userSearch, mode: 'insensitive' } } },
          ],
        },
        take: 10,
        orderBy: { createdAt: 'desc' },
        select: userSelect,
      });
      return NextResponse.json({
        users: users.map((u) => ({ userId: u.id, name: displayName(u), email: u.email, plan: u.plan, practiceName: u.practiceProfile?.practiceName || null, cardCredits: u.cardCredits })),
      });
    }

    const since30 = new Date(Date.now() - 30 * 86400000);

    const [orders, mail, ledger, leads] = await Promise.all([
      prisma.cardOrder.findMany({ orderBy: { createdAt: 'desc' }, take: 300, include: { user: { select: userSelect } } }),
      prisma.mailCampaign.findMany({ orderBy: { createdAt: 'desc' }, take: 300, include: { user: { select: userSelect } } }),
      prisma.creditTransaction.findMany({ orderBy: { createdAt: 'desc' }, take: 300, include: { user: { select: userSelect } } }),
      prisma.conciergeLead.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }),
    ]);

    const [balances, creditsOutstanding, spent30, purchased30, audit] = await Promise.all([
      prisma.user.findMany({ where: { cardCredits: { gt: 0 } }, orderBy: { cardCredits: 'desc' }, take: 50, select: userSelect }),
      prisma.user.aggregate({ _sum: { cardCredits: true } }),
      prisma.creditTransaction.aggregate({ _sum: { amount: true }, where: { amount: { lt: 0 }, createdAt: { gte: since30 } } }),
      prisma.creditTransaction.aggregate({ _sum: { amount: true }, where: { amount: { gt: 0 }, type: 'purchase', createdAt: { gte: since30 } } }),
      prisma.adminAuditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    ]);

    // Refund flags: orders that already have a refund transaction
    const refunded = new Set(ledger.filter((t) => t.type === 'refund' && t.orderId).map((t) => t.orderId as string));

    const stats = {
      pendingOrders: orders.filter((o) => o.status === 'pending').length,
      failedOrders: orders.filter((o) => o.status === 'failed').length,
      ordersAttention: orders.filter((o) => ORDER_ATTENTION.includes(o.status)).length,
      mailAttention: mail.filter((m) => MAIL_ATTENTION.includes(m.status)).length,
      mailDrafts: mail.filter((m) => m.status === 'draft').length,
      creditsOutstanding: creditsOutstanding._sum.cardCredits || 0,
      creditsSpent30: Math.abs(spent30._sum.amount || 0),
      creditsPurchased30: purchased30._sum.amount || 0,
      newLeads: leads.filter((l) => l.status === 'new').length,
      orders30: orders.filter((o) => o.createdAt >= since30).length,
      mail30: mail.filter((m) => m.createdAt >= since30).length,
    };

    return NextResponse.json({
      stats,
      orders: orders.map((o) => ({
        id: o.id, userId: o.userId, userName: displayName(o.user), userEmail: o.user.email, practiceName: o.user.practiceProfile?.practiceName || null, plan: o.user.plan,
        service: o.service, tier: o.tier, cardType: o.cardType, recipientName: o.recipientName, status: o.status, creditsUsed: o.creditsUsed,
        trackingInfo: o.trackingInfo, errorMessage: o.errorMessage, serviceOrderId: o.serviceOrderId, proofImageUrl: o.proofImageUrl,
        message: o.message, refunded: refunded.has(o.id), createdAt: o.createdAt, updatedAt: o.updatedAt,
      })),
      mail: mail.map((m) => ({
        id: m.id, userId: m.userId, userName: displayName(m.user), userEmail: m.user.email, practiceName: m.user.practiceProfile?.practiceName || null,
        provider: m.provider, type: m.type, size: m.size, status: m.status, recipientName: m.recipientName, creditsUsed: m.creditsUsed, batchId: m.batchId,
        externalId: m.externalId, trackingNumber: m.trackingNumber, content: m.content, createdAt: m.createdAt, submittedAt: m.submittedAt, deliveredAt: m.deliveredAt,
      })),
      ledger: ledger.map((t) => ({
        id: t.id, userId: t.userId, userName: displayName(t.user), userEmail: t.user.email, amount: t.amount, type: t.type, description: t.description,
        balanceAfter: t.balanceAfter, orderId: t.orderId, createdAt: t.createdAt,
      })),
      balances: balances.map((u) => ({ userId: u.id, name: displayName(u), email: u.email, plan: u.plan, practiceName: u.practiceProfile?.practiceName || null, cardCredits: u.cardCredits })),
      leads: leads.map((l) => ({ id: l.id, name: l.name, email: l.email, phone: l.phone, interest: l.interest, source: l.source, status: l.status, notes: l.notes, hasTranscript: !!l.transcript, createdAt: l.createdAt })),
      audit: audit.map((a) => ({ id: a.id, adminEmail: a.adminEmail, action: a.action, targetType: a.targetType, targetId: a.targetId, summary: a.summary, createdAt: a.createdAt })),
      generatedAt: new Date().toISOString(),
    });
  } catch (e) {
    console.error('[admin/orders] GET failed', e);
    return NextResponse.json({ error: 'Failed to load orders' }, { status: 500 });
  }
}

/** PATCH: update a card order, mail campaign or concierge lead. */
export async function PATCH(req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const admin = gate.admin;
  try {
    const body = await req.json();
    const { kind, id } = body as { kind: string; id: string };
    if (!kind || !id) return NextResponse.json({ error: 'kind and id are required' }, { status: 400 });

    if (kind === 'order') {
      const data: Record<string, unknown> = {};
      if (body.status !== undefined) {
        if (!ORDER_STATUSES.includes(body.status)) return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
        data.status = body.status;
      }
      if (body.trackingInfo !== undefined) data.trackingInfo = String(body.trackingInfo).slice(0, 500) || null;
      if (body.errorMessage !== undefined) data.errorMessage = String(body.errorMessage).slice(0, 1000) || null;
      const before = await prisma.cardOrder.findUnique({ where: { id }, select: { status: true, recipientName: true } });
      if (!before) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      const updated = await prisma.cardOrder.update({ where: { id }, data });
      await logAdminAction(admin, {
        action: 'order.update', targetType: 'cardOrder', targetId: id,
        summary: data.status && data.status !== before.status ? `Card order for ${before.recipientName}: ${before.status} → ${data.status}` : `Card order for ${before.recipientName} updated`,
        meta: data,
      });
      return NextResponse.json({ ok: true, status: updated.status });
    }

    if (kind === 'mail') {
      const data: Record<string, unknown> = {};
      if (body.status !== undefined) {
        if (!MAIL_STATUSES.includes(body.status)) return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
        data.status = body.status;
        if (['mailed', 'complete'].includes(body.status)) data.mailedAt = new Date();
        if (body.status === 'delivered') data.deliveredAt = new Date();
      }
      if (body.trackingNumber !== undefined) data.trackingNumber = String(body.trackingNumber).slice(0, 200) || null;
      const before = await prisma.mailCampaign.findUnique({ where: { id }, select: { status: true, recipientName: true } });
      if (!before) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
      if (['failed', 'cancelled'].includes(body.status)) await releaseMailCredits([id], 'team confirmed failed or cancelled mail');
      await prisma.mailCampaign.update({ where: { id }, data });
      await logAdminAction(admin, {
        action: 'mail.update', targetType: 'mailCampaign', targetId: id,
        summary: data.status && data.status !== before.status ? `Mail to ${before.recipientName}: ${before.status} → ${data.status}` : `Mail to ${before.recipientName} updated`,
        meta: data,
      });
      return NextResponse.json({ ok: true });
    }

    if (kind === 'lead') {
      const data: Record<string, unknown> = {};
      if (body.status !== undefined) {
        if (!LEAD_STATUSES.includes(body.status)) return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
        data.status = body.status;
      }
      if (body.notes !== undefined) data.notes = String(body.notes).slice(0, 4000) || null;
      const before = await prisma.conciergeLead.findUnique({ where: { id }, select: { status: true, name: true } });
      if (!before) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
      await prisma.conciergeLead.update({ where: { id }, data });
      await logAdminAction(admin, {
        action: 'lead.update', targetType: 'conciergeLead', targetId: id,
        summary: data.status && data.status !== before.status ? `Lead ${before.name}: ${before.status} → ${data.status}` : `Lead ${before.name} notes updated`,
        meta: { status: data.status },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown kind' }, { status: 400 });
  } catch (e) {
    console.error('[admin/orders] PATCH failed', e);
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}

/** POST: credit adjustments — grant/deduct credits for a user, or refund a failed card order. */
export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const admin = gate.admin;
  try {
    const body = await req.json();

    if (body.action === 'adjust') {
      const userId = String(body.userId || '');
      const amount = Math.trunc(Number(body.amount));
      const reason = String(body.reason || '').trim().slice(0, 300);
      if (!userId || !Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 1000) return NextResponse.json({ error: 'Enter a non-zero amount between -1000 and 1000' }, { status: 400 });
      if (!reason) return NextResponse.json({ error: 'A reason is required (it appears in the practice\'s credit history)' }, { status: 400 });
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, cardCredits: true } });
      if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
      if (user.cardCredits + amount < 0) return NextResponse.json({ error: `That would take the balance below zero (current ${user.cardCredits})` }, { status: 400 });

      const result = await prisma.$transaction(async (tx) => {
        const current = await lockMailWallet(tx, userId);
        if (current.cardCredits + amount < 0) throw new Error('Insufficient available credits');
        const updated = await tx.user.update({ where: { id: userId }, data: { cardCredits: { increment: amount } }, select: { cardCredits: true } });
        await tx.creditTransaction.create({
          data: { userId, amount, type: amount > 0 ? 'bonus' : 'adjustment', description: `${amount > 0 ? 'Credit from our team' : 'Adjustment by our team'}: ${reason}`, balanceAfter: updated.cardCredits },
        });
        return updated;
      });
      await logAdminAction(admin, {
        action: amount > 0 ? 'credits.grant' : 'credits.deduct', targetType: 'user', targetId: userId,
        summary: `${amount > 0 ? 'Granted' : 'Deducted'} ${Math.abs(amount)} credit${Math.abs(amount) === 1 ? '' : 's'} ${amount > 0 ? 'to' : 'from'} ${user.name || user.email} — ${reason}`,
        meta: { amount, reason, balanceAfter: result.cardCredits },
      });
      return NextResponse.json({ ok: true, balance: result.cardCredits });
    }

    if (body.action === 'refund') {
      const orderId = String(body.orderId || '');
      const order = await prisma.cardOrder.findUnique({ where: { id: orderId }, include: { user: { select: { id: true, email: true, name: true } } } });
      if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      if (order.creditsUsed <= 0) return NextResponse.json({ error: 'This order used no credits' }, { status: 400 });
      const existing = await prisma.creditTransaction.findFirst({ where: { orderId, type: 'refund' } });
      if (existing) return NextResponse.json({ error: 'This order was already refunded' }, { status: 409 });

      const result = await prisma.$transaction(async (tx) => {
        await lockMailWallet(tx, order.userId);
        if (await tx.creditTransaction.findFirst({ where: { orderId, type: 'refund' } })) throw new Error('Already refunded');
        const updated = await tx.user.update({ where: { id: order.userId }, data: { cardCredits: { increment: order.creditsUsed } }, select: { cardCredits: true } });
        await tx.creditTransaction.create({
          data: { userId: order.userId, amount: order.creditsUsed, type: 'refund', description: `Refund: card to ${order.recipientName}`, balanceAfter: updated.cardCredits, orderId },
        });
        if (!['failed', 'cancelled'].includes(order.status)) await tx.cardOrder.update({ where: { id: orderId }, data: { status: 'cancelled' } });
        return updated;
      });
      await logAdminAction(admin, {
        action: 'credits.refund', targetType: 'cardOrder', targetId: orderId,
        summary: `Refunded ${order.creditsUsed} credit${order.creditsUsed === 1 ? '' : 's'} to ${order.user.name || order.user.email} for card to ${order.recipientName}`,
        meta: { amount: order.creditsUsed, balanceAfter: result.cardCredits },
      });
      return NextResponse.json({ ok: true, balance: result.cardCredits });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e) {
    console.error('[admin/orders] POST failed', e);
    return NextResponse.json({ error: 'Action failed' }, { status: 500 });
  }
}
