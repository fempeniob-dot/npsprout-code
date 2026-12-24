export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

const DAY = 86400000;
const SLA_KEY = 'listings_sla_days';
const DEFAULT_SLA_DAYS = 5;
const OPEN_LISTING_STATUSES = ['assist_requested', 'assist_in_progress', 'needs_np_action', 'submitted'];

export type InboxSeverity = 'critical' | 'warning' | 'info';
export type InboxItem = {
  id: string;
  kind: 'listing_overdue' | 'order_failed' | 'order_pending' | 'lead_new' | 'job_failed' | 'health_drop' | 'error_spike';
  title: string;
  detail: string;
  href: string;
  at: string;
  severity: InboxSeverity;
};

function ageLabel(d: Date, now: number) {
  const ms = now - d.getTime();
  if (ms < 3600000) return `${Math.max(1, Math.round(ms / 60000))}m ago`;
  if (ms < DAY) return `${Math.round(ms / 3600000)}h ago`;
  return `${Math.round(ms / DAY)}d ago`;
}

function personLabel(u: { name: string | null; email: string; practiceProfile?: { practiceName: string | null } | null } | null | undefined) {
  return u?.practiceProfile?.practiceName || u?.name || u?.email || 'Unknown practice';
}

/**
 * Admin Overview feed: "what needs me today" + system health.
 * Keeps every Promise.all at <=5 queries (pooler cap).
 */
export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const now = Date.now();
  const since24h = new Date(now - DAY);
  const since14d = new Date(now - 14 * DAY);

  try {
    const userSelect = { name: true, email: true, practiceProfile: { select: { practiceName: true } } } as const;

    const [slaCfg, overdueCandidates, orders, leads, jobs] = await Promise.all([
      prisma.adminConfig.findUnique({ where: { key: SLA_KEY } }),
      prisma.listingStatus.findMany({
        where: { status: { in: OPEN_LISTING_STATUSES } },
        orderBy: { assistRequestedAt: 'asc' },
        take: 200,
        select: { id: true, platform: true, status: true, assistRequestedAt: true, updatedAt: true, assistAssignee: true, user: { select: userSelect } },
      }),
      prisma.cardOrder.findMany({
        where: { status: { in: ['pending', 'failed'] } },
        orderBy: { createdAt: 'asc' },
        take: 50,
        select: { id: true, status: true, cardType: true, recipientName: true, createdAt: true, errorMessage: true, user: { select: userSelect } },
      }),
      prisma.conciergeLead.findMany({
        where: { status: 'new' },
        orderBy: { createdAt: 'asc' },
        take: 50,
        select: { id: true, name: true, email: true, interest: true, createdAt: true },
      }),
      prisma.scheduledJob.findMany({
        where: { status: 'active', OR: [{ errorCount: { gt: 0 } }, { nextRunAt: { lt: new Date(now - 2 * DAY) } }] },
        orderBy: { updatedAt: 'desc' },
        take: 50,
        select: { id: true, userId: true, jobType: true, errorCount: true, lastRunAt: true, nextRunAt: true, updatedAt: true, user: { select: userSelect } },
      }),
    ]);

    const [errorsBySeverity, recentErrors, latestCheck, healthRows, unresolvedCritical] = await Promise.all([
      prisma.errorLog.groupBy({ by: ['severity'], where: { createdAt: { gte: since24h } }, _count: { _all: true } }),
      prisma.errorLog.findMany({
        where: { createdAt: { gte: since24h } },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, errorType: true, message: true, page: true, severity: true, createdAt: true },
      }),
      prisma.healthCheck.findFirst({ orderBy: { createdAt: 'desc' } }),
      prisma.userHealthScore.findMany({
        where: { calculatedAt: { gte: since14d } },
        orderBy: { calculatedAt: 'asc' },
        take: 400,
        select: { userId: true, overallScore: true, segment: true, calculatedAt: true },
      }),
      prisma.errorLog.count({ where: { resolved: false, severity: 'critical', createdAt: { gte: new Date(now - 7 * DAY) } } }),
    ]);

    const slaDays = Number(slaCfg?.value) > 0 ? Number(slaCfg!.value) : DEFAULT_SLA_DAYS;
    const slaMs = slaDays * DAY;
    const items: InboxItem[] = [];

    // 1. Overdue directory-submission requests (FIFO: oldest first).
    for (const r of overdueCandidates) {
      const started = r.assistRequestedAt || r.updatedAt;
      const age = now - started.getTime();
      if (age < slaMs) continue;
      const days = Math.floor(age / DAY);
      items.push({
        id: `listing:${r.id}`,
        kind: 'listing_overdue',
        title: `${personLabel(r.user)} — ${r.platform}`,
        detail: `${days}d in queue (SLA ${slaDays}d) · ${r.status.replace(/_/g, ' ')}${r.assistAssignee ? ` · ${r.assistAssignee}` : ' · unassigned'}`,
        href: '/admin/listings?tab=queue&preset=overdue',
        at: started.toISOString(),
        severity: days >= slaDays * 2 ? 'critical' : 'warning',
      });
    }

    // 2. Card orders stuck or failed.
    for (const o of orders) {
      const failed = o.status === 'failed';
      const stalePending = !failed && now - o.createdAt.getTime() > 2 * DAY;
      if (!failed && !stalePending) continue;
      items.push({
        id: `order:${o.id}`,
        kind: failed ? 'order_failed' : 'order_pending',
        title: `${failed ? 'Failed' : 'Stuck'} card order — ${personLabel(o.user)}`,
        detail: `${o.cardType.replace(/_/g, ' ')} to ${o.recipientName}${o.errorMessage ? ` · ${o.errorMessage.slice(0, 80)}` : ` · pending ${ageLabel(o.createdAt, now)}`}`,
        href: `/admin/orders?tab=orders&open=${o.id}`,
        at: o.createdAt.toISOString(),
        severity: failed ? 'critical' : 'warning',
      });
    }

    // 3. New concierge leads waiting for a first reply.
    for (const l of leads) {
      items.push({
        id: `lead:${l.id}`,
        kind: 'lead_new',
        title: `New concierge lead — ${l.name}`,
        detail: `${l.email}${l.interest ? ` · ${l.interest}` : ''} · waiting ${ageLabel(l.createdAt, now)}`,
        href: `/admin/orders?tab=leads&open=${l.id}`,
        at: l.createdAt.toISOString(),
        severity: now - l.createdAt.getTime() > DAY ? 'warning' : 'info',
      });
    }

    // 4. Scheduled jobs erroring or stale.
    for (const j of jobs) {
      const stale = j.nextRunAt && j.nextRunAt.getTime() < now - 2 * DAY;
      items.push({
        id: `job:${j.id}`,
        kind: 'job_failed',
        title: `${j.errorCount > 0 ? 'Failing' : 'Stale'} job — ${j.jobType.replace(/_/g, ' ')}`,
        detail: `${personLabel(j.user)} · ${j.errorCount} error${j.errorCount === 1 ? '' : 's'}${stale ? ` · due ${ageLabel(j.nextRunAt!, now)}` : ''}${j.lastRunAt ? ` · last run ${ageLabel(j.lastRunAt, now)}` : ''}`,
        href: `/admin/users/${j.userId}`,
        at: j.updatedAt.toISOString(),
        severity: j.errorCount >= 3 ? 'critical' : 'warning',
      });
    }

    // 5. Health-score drops (>=15 points within 14 days).
    const byUser = new Map<string, { first: number; last: number; lastAt: Date; segment: string }>();
    for (const h of healthRows) {
      const cur = byUser.get(h.userId);
      if (!cur) byUser.set(h.userId, { first: h.overallScore, last: h.overallScore, lastAt: h.calculatedAt, segment: h.segment });
      else { cur.last = h.overallScore; cur.lastAt = h.calculatedAt; cur.segment = h.segment; }
    }
    const dropIds = [...byUser.entries()].filter(([, v]) => v.first - v.last >= 15).map(([id]) => id).slice(0, 20);
    if (dropIds.length) {
      const dropUsers = await prisma.user.findMany({ where: { id: { in: dropIds } }, select: { id: true, ...userSelect } });
      for (const u of dropUsers) {
        const v = byUser.get(u.id)!;
        items.push({
          id: `health:${u.id}`,
          kind: 'health_drop',
          title: `Health score dropped — ${personLabel(u)}`,
          detail: `${v.first} → ${v.last} in the last 14 days · segment ${v.segment}`,
          href: `/admin/users/${u.id}`,
          at: v.lastAt.toISOString(),
          severity: v.segment === 'red' ? 'critical' : 'warning',
        });
      }
    }

    // 6. Error spike in the last 24h.
    const errCounts: Record<string, number> = { critical: 0, error: 0, warning: 0 };
    for (const g of errorsBySeverity) errCounts[g.severity] = g._count._all;
    const totalErrors24h = Object.values(errCounts).reduce((a, b) => a + b, 0);
    if (errCounts.critical > 0 || totalErrors24h >= 25) {
      items.push({
        id: 'errors:24h',
        kind: 'error_spike',
        title: errCounts.critical > 0 ? `${errCounts.critical} critical error${errCounts.critical === 1 ? '' : 's'} in 24h` : `${totalErrors24h} errors logged in 24h`,
        detail: recentErrors[0] ? `Latest: ${recentErrors[0].message.slice(0, 90)}${recentErrors[0].page ? ` (${recentErrors[0].page})` : ''}` : 'See system health',
        href: '/admin/config',
        at: recentErrors[0]?.createdAt.toISOString() || new Date(now).toISOString(),
        severity: errCounts.critical > 0 ? 'critical' : 'warning',
      });
    }

    const rank: Record<InboxSeverity, number> = { critical: 0, warning: 1, info: 2 };
    items.sort((a, b) => rank[a.severity] - rank[b.severity] || a.at.localeCompare(b.at));

    let checkResults: unknown = null;
    try { checkResults = latestCheck ? JSON.parse(latestCheck.results) : null; } catch { checkResults = null; }

    return NextResponse.json({
      generatedAt: new Date(now).toISOString(),
      slaDays,
      inbox: {
        items: items.slice(0, 40),
        total: items.length,
        counts: {
          critical: items.filter((i) => i.severity === 'critical').length,
          warning: items.filter((i) => i.severity === 'warning').length,
          info: items.filter((i) => i.severity === 'info').length,
        },
      },
      health: {
        errors24h: { ...errCounts, total: totalErrors24h },
        unresolvedCritical7d: unresolvedCritical,
        recentErrors: recentErrors.map((e) => ({ ...e, createdAt: e.createdAt.toISOString() })),
        latestCheck: latestCheck
          ? { checkType: latestCheck.checkType, status: latestCheck.status, failedCount: latestCheck.failedCount, totalCount: latestCheck.totalCount, duration: latestCheck.duration, createdAt: latestCheck.createdAt.toISOString(), results: checkResults }
          : null,
        jobs: {
          flagged: jobs.length,
          failing: jobs.filter((j) => j.errorCount > 0).length,
          stale: jobs.filter((j) => j.nextRunAt && j.nextRunAt.getTime() < now - 2 * DAY).length,
        },
      },
    });
  } catch (e: any) {
    console.error('[admin/inbox]', e);
    return NextResponse.json({ error: e?.message || 'Failed to load inbox' }, { status: 500 });
  }
}
