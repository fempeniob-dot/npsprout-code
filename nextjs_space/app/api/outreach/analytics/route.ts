export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';
import { auth } from '@/auth';
import { freeUserPreviewActive } from '@/lib/preview-actor';

const SENT_STATUSES = ['sent', 'delivered', 'opened', 'clicked', 'replied', 'bounced', 'unsubscribed'];

function pct(n: number, d: number): number | null {
  return d > 0 ? Math.round((n / d) * 1000) / 10 : null;
}

/**
 * GET /api/outreach/analytics?days=90
 * Aggregates for the member's real (non-test) emails. Opens are directional only:
 * many inboxes block or prefetch images, so replies and clicks are the numbers to trust.
 */
export async function GET(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const days = Math.min(Math.max(Number(req.nextUrl.searchParams.get('days') || 90), 7), 365);
  const since = new Date(Date.now() - days * 86_400_000);

  const rows = freeUserPreviewActive(await auth()) ? [] : await prisma.outreachEmail.findMany({
    where: { userId: user.id, createdAt: { gte: since } },
    select: { status: true, format: true, layout: true, stepIndex: true, sentAt: true, openedAt: true, firstClickAt: true, repliedAt: true, bouncedAt: true, unsubscribedAt: true, isTest: true, contactId: true, skipReason: true },
    take: 5000,
  });

  const real = rows.filter((r) => !r.isTest && r.status !== 'test');
  const sent = real.filter((r) => SENT_STATUSES.includes(r.status));
  const tests = rows.length - real.length;

  const count = (pred: (r: (typeof real)[number]) => boolean) => real.filter(pred).length;
  const totals = {
    sent: sent.length,
    delivered: count((r) => ['delivered', 'opened', 'clicked', 'replied'].includes(r.status)),
    opened: count((r) => Boolean(r.openedAt)),
    clicked: count((r) => Boolean(r.firstClickAt)),
    replied: count((r) => Boolean(r.repliedAt)),
    bounced: count((r) => Boolean(r.bouncedAt) || r.status === 'bounced'),
    unsubscribed: count((r) => Boolean(r.unsubscribedAt) || r.status === 'unsubscribed'),
    skipped: count((r) => r.status === 'skipped'),
    failed: count((r) => r.status === 'failed'),
    scheduled: count((r) => r.status === 'scheduled'),
    tests,
  };
  const rates = {
    open: pct(totals.opened, sent.length),
    click: pct(totals.clicked, sent.length),
    reply: pct(totals.replied, sent.length),
    bounce: pct(totals.bounced, sent.length),
    unsubscribe: pct(totals.unsubscribed, sent.length),
  };

  const byFormat = (['plain', 'branded'] as const).map((f) => {
    const s = sent.filter((r) => r.format === f);
    return { format: f, sent: s.length, reply: pct(s.filter((r) => r.repliedAt).length, s.length), click: pct(s.filter((r) => r.firstClickAt).length, s.length), open: pct(s.filter((r) => r.openedAt).length, s.length) };
  });

  const stepMap = new Map<number, { sent: number; replied: number; clicked: number }>();
  for (const r of sent) {
    const k = r.stepIndex ?? -1;
    const e = stepMap.get(k) ?? { sent: 0, replied: 0, clicked: 0 };
    e.sent++;
    if (r.repliedAt) e.replied++;
    if (r.firstClickAt) e.clicked++;
    stepMap.set(k, e);
  }
  const byStep = Array.from(stepMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([stepIndex, v]) => ({ stepIndex: stepIndex === -1 ? null : stepIndex, label: stepIndex === -1 ? 'Single emails' : `Step ${stepIndex + 1}`, sent: v.sent, reply: pct(v.replied, v.sent), click: pct(v.clicked, v.sent) }));

  // Weekday × hour heatmap (sender-local approximation via UTC offset of the server is misleading, so
  // we use the member's send window buckets in UTC and label it clearly in the UI).
  const heat: Record<string, { sent: number; engaged: number }> = {};
  for (const r of sent) {
    if (!r.sentAt) continue;
    const d = new Date(r.sentAt);
    const key = `${d.getUTCDay()}-${d.getUTCHours()}`;
    const e = heat[key] ?? { sent: 0, engaged: 0 };
    e.sent++;
    if (r.repliedAt || r.firstClickAt) e.engaged++;
    heat[key] = e;
  }

  const skipReasons: Record<string, number> = {};
  for (const r of real) if (r.status === 'skipped' && r.skipReason) skipReasons[r.skipReason] = (skipReasons[r.skipReason] ?? 0) + 1;

  const contactsReached = new Set(sent.map((r) => r.contactId).filter(Boolean)).size;

  return NextResponse.json({
    days,
    totals,
    rates,
    byFormat,
    byStep,
    heat,
    skipReasons,
    contactsReached,
    caveats: {
      opens: 'Open counts are directional. Inboxes that block or prefetch images make them unreliable; trust replies and clicks.',
      sample: sent.length < 30 ? 'Fewer than thirty emails sent, so rates will swing a lot. Compare formats only after a larger sample.' : null,
    },
  });
}
