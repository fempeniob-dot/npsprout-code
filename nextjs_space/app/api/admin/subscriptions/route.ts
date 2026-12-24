export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { stripeConfigStatus } from '@/lib/stripe-config';

// Status values a subscription can hold (mirrors Stripe subscription statuses we track).
export const SUB_STATUSES = ['active', 'trialing', 'past_due', 'canceled', 'unpaid', 'incomplete'] as const;
export const SUB_PLANS = ['free', 'starter', 'pro'] as const;
// A subscription is "live revenue" when it is active or trialing.
const LIVE = ['active', 'trialing'];
const ATTENTION = ['past_due', 'unpaid', 'incomplete'];

function displayName(u: { name: string | null; firstName?: string | null; lastName?: string | null; email: string }) {
  const full = [u.firstName, u.lastName].filter(Boolean).join(' ').trim();
  return u.name || full || u.email;
}

const userSelect = { id: true, email: true, name: true, firstName: true, lastName: true, plan: true, practiceProfile: { select: { practiceName: true } } } as const;

export async function GET(_req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const since30 = new Date(Date.now() - 30 * 86400000);

    const [subs, payments, audit, stripeStatus] = await Promise.all([
      prisma.subscription.findMany({ orderBy: { createdAt: 'desc' }, take: 500, include: { user: { select: userSelect } } }),
      prisma.subscriptionPayment.findMany({ orderBy: { createdAt: 'desc' }, take: 500, include: { subscription: { select: { plan: true, user: { select: userSelect } } } } }),
      prisma.adminAuditLog.findMany({ where: { targetType: 'subscription' }, orderBy: { createdAt: 'desc' }, take: 60 }),
      stripeConfigStatus().catch(() => ({ configured: false })),
    ]);

    // MRR: sum of per-month revenue of live subscriptions (normalise yearly to monthly).
    const liveSubs = subs.filter((sub) => LIVE.includes(sub.status));
    const mrrCents = liveSubs.reduce((acc, sub) => acc + (sub.interval === 'year' ? Math.round(sub.amountCents / 12) : sub.amountCents), 0);

    const byTier: Record<string, { total: number; live: number; mrrCents: number }> = {};
    for (const p of SUB_PLANS) byTier[p] = { total: 0, live: 0, mrrCents: 0 };
    for (const sub of subs) {
      const t = byTier[sub.plan] || (byTier[sub.plan] = { total: 0, live: 0, mrrCents: 0 });
      t.total += 1;
      if (LIVE.includes(sub.status)) {
        t.live += 1;
        t.mrrCents += sub.interval === 'year' ? Math.round(sub.amountCents / 12) : sub.amountCents;
      }
    }

    const paid30 = payments.filter((pay) => pay.status === 'paid' && pay.createdAt >= since30);
    const revenue30Cents = paid30.reduce((acc, pay) => acc + pay.amountCents, 0);

    const stats = {
      mrrCents,
      activeCount: subs.filter((s) => s.status === 'active').length,
      trialingCount: subs.filter((s) => s.status === 'trialing').length,
      liveCount: liveSubs.length,
      attentionCount: subs.filter((s) => ATTENTION.includes(s.status)).length,
      pastDueCount: subs.filter((s) => s.status === 'past_due').length,
      canceledCount: subs.filter((s) => s.status === 'canceled').length,
      cancelScheduledCount: subs.filter((s) => s.cancelAtPeriodEnd && s.status !== 'canceled').length,
      memberRateCount: liveSubs.filter((s) => s.isMemberRate).length,
      failedPayments: payments.filter((p) => p.status === 'failed').length,
      revenue30Cents,
      payments30: paid30.length,
      total: subs.length,
      byTier,
    };

    return NextResponse.json({
      stats,
      subscriptions: subs.map((sub) => ({
        id: sub.id, userId: sub.userId, userName: displayName(sub.user), userEmail: sub.user.email,
        practiceName: sub.user.practiceProfile?.practiceName || null, accountPlan: sub.user.plan,
        plan: sub.plan, status: sub.status, interval: sub.interval, amountCents: sub.amountCents, currency: sub.currency,
        isMemberRate: sub.isMemberRate, currentPeriodStart: sub.currentPeriodStart, currentPeriodEnd: sub.currentPeriodEnd,
        cancelAtPeriodEnd: sub.cancelAtPeriodEnd, canceledAt: sub.canceledAt, startedAt: sub.startedAt,
        stripeSubscriptionId: sub.stripeSubscriptionId, stripeCustomerId: sub.stripeCustomerId,
        createdAt: sub.createdAt, updatedAt: sub.updatedAt,
      })),
      payments: payments.map((pay) => ({
        id: pay.id, subscriptionId: pay.subscriptionId, userId: pay.userId,
        userName: pay.subscription ? displayName(pay.subscription.user) : '—', userEmail: pay.subscription?.user.email || '—',
        practiceName: pay.subscription?.user.practiceProfile?.practiceName || null, plan: pay.subscription?.plan || '—',
        amountCents: pay.amountCents, currency: pay.currency, status: pay.status, periodStart: pay.periodStart, periodEnd: pay.periodEnd,
        paidAt: pay.paidAt, description: pay.description, stripeInvoiceId: pay.stripeInvoiceId, createdAt: pay.createdAt,
      })),
      audit: audit.map((a) => ({ id: a.id, adminEmail: a.adminEmail, action: a.action, targetId: a.targetId, summary: a.summary, createdAt: a.createdAt })),
      stripeConnected: !!stripeStatus?.configured,
      generatedAt: new Date().toISOString(),
    });
  } catch (e) {
    console.error('[admin/subscriptions] GET failed', e);
    return NextResponse.json({ error: 'Failed to load subscriptions' }, { status: 500 });
  }
}

/** PATCH: manage a subscription — change status, plan, or schedule/undo cancellation. */
export async function PATCH(req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const admin = gate.admin;
  try {
    const body = await req.json();
    const id = String(body.id || '');
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

    const before = await prisma.subscription.findUnique({ where: { id }, include: { user: { select: { email: true, name: true } } } });
    if (!before) return NextResponse.json({ error: 'Subscription not found' }, { status: 404 });

    const data: Record<string, unknown> = {};
    const changes: string[] = [];

    if (body.status !== undefined) {
      if (!SUB_STATUSES.includes(body.status)) return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
      data.status = body.status;
      if (body.status === 'canceled' && !before.canceledAt) data.canceledAt = new Date();
      if (body.status !== 'canceled' && before.canceledAt) data.canceledAt = null;
      if (body.status !== before.status) changes.push(`status ${before.status} \u2192 ${body.status}`);
    }
    if (body.plan !== undefined) {
      if (!SUB_PLANS.includes(body.plan)) return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });
      data.plan = body.plan;
      if (body.plan !== before.plan) changes.push(`plan ${before.plan} \u2192 ${body.plan}`);
    }
    if (body.cancelAtPeriodEnd !== undefined) {
      data.cancelAtPeriodEnd = !!body.cancelAtPeriodEnd;
      if (!!body.cancelAtPeriodEnd !== before.cancelAtPeriodEnd) changes.push(body.cancelAtPeriodEnd ? 'set to cancel at period end' : 'cancellation removed');
    }
    if (body.isMemberRate !== undefined) {
      data.isMemberRate = !!body.isMemberRate;
      if (!!body.isMemberRate !== before.isMemberRate) changes.push(`member rate ${body.isMemberRate ? 'on' : 'off'}`);
    }
    if (body.amountCents !== undefined) {
      const cents = Math.trunc(Number(body.amountCents));
      if (!Number.isFinite(cents) || cents < 0 || cents > 10_000_00) return NextResponse.json({ error: 'Invalid amount' }, { status: 400 });
      data.amountCents = cents;
      if (cents !== before.amountCents) changes.push(`amount $${(before.amountCents / 100).toFixed(2)} \u2192 $${(cents / 100).toFixed(2)}`);
    }

    if (Object.keys(data).length === 0) return NextResponse.json({ error: 'No changes provided' }, { status: 400 });

    const updated = await prisma.subscription.update({ where: { id }, data });
    await logAdminAction(admin, {
      action: 'subscription.update', targetType: 'subscription', targetId: id,
      summary: `Subscription for ${before.user.name || before.user.email}: ${changes.length ? changes.join(', ') : 'updated'}`,
      meta: data,
    });
    return NextResponse.json({ ok: true, status: updated.status });
  } catch (e) {
    console.error('[admin/subscriptions] PATCH failed', e);
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}
