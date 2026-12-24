export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { PUBLISHERS, getPublisher, type Publisher } from '@/lib/listings/registry';
import { DIRECTORY_CHANNELS } from '@/lib/listings/directory-channels';
import { SETUP_CHECKLIST } from '@/lib/listings/setup-checklist';
import { requestOrigin } from '@/lib/listings/origin';
import { logListingEvents, type ListingEventInput } from '@/lib/listings/events';
import { logAdminAction } from '@/lib/admin/audit';
import { isInternalEmail } from '@/lib/internal-access';
import {
  ASSIST_STATUSES, DAY, PAUSED_KEY, QUEUE_ROW_INCLUDE, REPS_KEY, SLA_KEY,
  buildQueueUpdate, buildRepView, notifyPracticeForChange, readSettings, regenerateListingCopy, resolvePublisher, toQueueRow, verifyListingRow,
} from '@/lib/listings/fulfillment';
import { AUTO_ASSIGN_KEY, assigneeLabel, autoAssignOpenRequests, listTeam, matchTeamMember, readAutoAssign } from '@/lib/listings/auto-assign';
import { notifyRepsOfAssignments } from '@/lib/listings/notify';

/** Rep assignment made by this patch (a different team login than before), for the rep's email. */
function newRepAssignment(row: { userId: string; platform: string; assigneeUserId: string | null }, data: any, adminId: string) {
  const next = data?.assigneeUserId;
  if (typeof next !== 'string' || !next || next === row.assigneeUserId || next === adminId) return null;
  return { repUserId: next, task: { userId: row.userId, platform: row.platform } };
}

const CHECKLIST_KEY = 'listings_setup_checklist';

/** Every publisher an NP can request: SOP registry first, then directory channels not already covered by the registry. */
const ALL_PUBLISHERS: Publisher[] = [
  ...PUBLISHERS,
  ...DIRECTORY_CHANNELS.filter((c) => !getPublisher(c.slug)).map((c) => resolvePublisher(c.slug)!).filter(Boolean),
];

/** Which setup-checklist items block which publishers (all assisted when '*'). */
const BLOCKER_MAP: Record<string, string[]> = {
  gbp_org: ['google'],
  gbp_video_kit: ['google'],
  apple_partner: ['apple'],
  bing_agency: ['bing'],
  tos_review: ['*'],
  ownership_clause: ['*'],
  rep_training: ['*'],
};

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const admin = await prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, role: true, name: true, email: true } });
  if (!admin || admin.role !== 'admin' || !isInternalEmail(admin.email)) return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  return { admin };
}

function adminLabel(admin: { name: string | null; email: string | null }) {
  return admin.name || admin.email || 'admin';
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function round1(n: number | null) {
  return n == null ? null : Math.round(n * 10) / 10;
}

/** Open requests per team login, for the Settings → Team card. */
async function teamWithLoad() {
  const team = await listTeam(true);
  if (!team.length) return [];
  const loads = await prisma.listingStatus.groupBy({ by: ['assigneeUserId'], where: { status: { in: ASSIST_STATUSES }, assigneeUserId: { in: team.map((t) => t.id) } }, _count: { _all: true } });
  return team.map((t) => ({ ...t, open: loads.find((l) => l.assigneeUserId === t.id)?._count._all || 0 }));
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;
  try {
    const origin = requestOrigin(req);
    const now = Date.now();
    const monthStart = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1);
    const lastMonthStart = new Date(monthStart.getFullYear(), monthStart.getMonth() - 1, 1);
    const since30 = new Date(now - 30 * DAY);
    const since84 = new Date(now - 84 * DAY);

    // Hand anything still unassigned after the grace window to the least-busy rep before reading the queue.
    await autoAssignOpenRequests();

    // Run in small sequential batches: the shared database pool caps at ~15 sessions.
    const [queue, checklistCfg, pausedCfg, settings] = await Promise.all([
      prisma.listingStatus.findMany({
        where: { OR: [{ lane: 'assisted' }, { status: { in: ASSIST_STATUSES } }] },
        orderBy: [{ assistRequestedAt: 'asc' }],
        include: QUEUE_ROW_INCLUDE,
      }),
      prisma.adminConfig.findUnique({ where: { key: CHECKLIST_KEY } }),
      prisma.adminConfig.findUnique({ where: { key: PAUSED_KEY } }),
      readSettings(),
    ]);
    const [team, autoAssign] = await Promise.all([teamWithLoad(), readAutoAssign()]);
    const activeTeamNames = team.filter((t) => t.active).map((t) => t.name);
    const assigneeNames = [...activeTeamNames, ...settings.reps.filter((r) => !matchTeamMember(team, r))];
    const [audits, counts, liveByPub, recentLive] = await Promise.all([
      prisma.visibilityAudit.findMany({ orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, userId: true, email: true, name: true, credential: true, city: true, state: true, score: true, queries: true, createdAt: true, user: { select: { email: true, name: true } } } }),
      prisma.listingStatus.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.listingStatus.groupBy({ by: ['platform'], where: { status: 'live' }, _count: { _all: true } }),
      prisma.listingStatus.count({ where: { status: 'live', markedLiveAt: { gte: since30 } } }),
    ]);
    const [liveThisMonth, liveLastMonth, assistedLiveRows, events, weeklyLiveEvents] = await Promise.all([
      prisma.listingStatus.count({ where: { status: 'live', lane: 'assisted', markedLiveAt: { gte: monthStart } } }),
      prisma.listingStatus.count({ where: { status: 'live', lane: 'assisted', markedLiveAt: { gte: lastMonthStart, lt: monthStart } } }),
      prisma.listingStatus.findMany({ where: { status: 'live', lane: 'assisted', markedLiveAt: { gte: since30 }, assistRequestedAt: { not: null } }, select: { platform: true, assistRequestedAt: true, markedLiveAt: true } }),
      prisma.listingEvent.findMany({ orderBy: { createdAt: 'desc' }, take: 60 }),
      prisma.listingStatus.findMany({ where: { status: 'live', lane: 'assisted', markedLiveAt: { gte: since84 } }, select: { markedLiveAt: true } }),
    ]);

    const checklist = (checklistCfg?.value as Record<string, { done: boolean; note?: string; at?: string; by?: string }>) || {};
    const envAuto: Record<string, boolean> = { serper: !!process.env.SERPER_API_KEY };
    // Auto-detected items are "done" only when the key really exists. A hand tick never overrides that —
    // it is surfaced as `tickedButMissing` so the screen can say the key is still missing.
    const checklistOut = SETUP_CHECKLIST.map((item) => {
      const manual = !!checklist[item.id]?.done;
      const detected = item.autoKey ? envAuto[item.autoKey] : undefined;
      return { ...item, done: item.autoKey ? !!detected : manual, auto: item.autoKey ? true : undefined, tickedButMissing: item.autoKey ? manual && !detected : false, note: checklist[item.id]?.note || '', at: checklist[item.id]?.at || null, by: checklist[item.id]?.by || null };
    });
    const paused: string[] = Array.isArray(pausedCfg?.value) ? (pausedCfg!.value as unknown[]).map(String) : [];

    const openRows = queue.filter((q) => ASSIST_STATUSES.includes(q.status));

    // Blockers: unchecked checklist items × publishers that currently have open requests.
    const openByPub = new Map<string, number>();
    for (const r of openRows) openByPub.set(r.platform, (openByPub.get(r.platform) || 0) + 1);
    const blockers = checklistOut
      .filter((c) => !c.done && BLOCKER_MAP[c.id])
      .map((c) => {
        const targets = BLOCKER_MAP[c.id].includes('*') ? [...new Set([...ALL_PUBLISHERS.filter((p) => p.lane !== 'self').map((p) => p.slug), ...openByPub.keys()])] : BLOCKER_MAP[c.id];
        const affected = targets.filter((slug) => (openByPub.get(slug) || 0) > 0);
        return { id: c.id, title: c.title, blocks: c.blocks, publishers: targets, affectedPublishers: affected.map((slug) => resolvePublisher(slug)?.name || slug), affectedRequests: affected.reduce((n, s) => n + (openByPub.get(s) || 0), 0) };
      })
      .sort((a, b) => b.affectedRequests - a.affectedRequests);

    // Per-publisher throughput.
    const knownSlugs = new Set(ALL_PUBLISHERS.map((p) => p.slug));
    const unknownSlugs = [...new Set(queue.map((q) => q.platform))].filter((slug) => !knownSlugs.has(slug));
    const statPublishers: Pick<Publisher, 'slug' | 'name' | 'tier' | 'lane'>[] = [...ALL_PUBLISHERS, ...unknownSlugs.map((slug) => ({ slug, name: slug, tier: 'C' as const, lane: 'assisted' as const }))];
    const publisherStats = statPublishers.map((p) => {
      const rows = queue.filter((q) => q.platform === p.slug);
      const days = assistedLiveRows.filter((r) => r.platform === p.slug && r.assistRequestedAt && r.markedLiveAt).map((r) => (r.markedLiveAt!.getTime() - r.assistRequestedAt!.getTime()) / DAY);
      return {
        slug: p.slug, name: p.name, tier: p.tier, lane: p.lane, paused: paused.includes(p.slug),
        queued: rows.filter((r) => r.status === 'assist_requested').length,
        inProgress: rows.filter((r) => r.status === 'assist_in_progress').length,
        submitted: rows.filter((r) => r.status === 'submitted').length,
        needsNp: rows.filter((r) => r.status === 'needs_np_action').length,
        live: liveByPub.find((l) => l.platform === p.slug)?._count._all || 0,
        overdue: rows.filter((r) => ASSIST_STATUSES.includes(r.status) && r.assistRequestedAt && now - r.assistRequestedAt.getTime() > settings.slaDays * DAY).length,
        medianDaysToLive: round1(median(days)),
      };
    });

    // Rep workload.
    const repMap = new Map<string, { open: number; inProgress: number; overdue: number; needsNp: number }>();
    for (const r of openRows) {
      const key = r.assistAssignee?.trim() || 'Unassigned';
      const cur = repMap.get(key) || { open: 0, inProgress: 0, overdue: 0, needsNp: 0 };
      cur.open += 1;
      if (r.status === 'assist_in_progress') cur.inProgress += 1;
      if (r.status === 'needs_np_action') cur.needsNp += 1;
      if (r.assistRequestedAt && now - r.assistRequestedAt.getTime() > settings.slaDays * DAY) cur.overdue += 1;
      repMap.set(key, cur);
    }
    for (const rep of assigneeNames) if (!repMap.has(rep)) repMap.set(rep, { open: 0, inProgress: 0, overdue: 0, needsNp: 0 });
    const reps = [...repMap.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => (a.name === 'Unassigned' ? -1 : b.name === 'Unassigned' ? 1 : b.open - a.open));

    // 12-week live series (assisted lane).
    const weeks: { weekStart: string; live: number }[] = [];
    const weekMs = 7 * DAY;
    const seriesStart = now - 12 * weekMs;
    for (let i = 0; i < 12; i++) {
      const ws = seriesStart + i * weekMs;
      const we = ws + weekMs;
      weeks.push({ weekStart: new Date(ws).toISOString().slice(0, 10), live: weeklyLiveEvents.filter((r) => r.markedLiveAt && r.markedLiveAt.getTime() >= ws && r.markedLiveAt.getTime() < we).length });
    }

    const eventUserIds = [...new Set(events.map((e) => e.userId))].filter((id) => !queue.some((q) => q.userId === id));
    const extraUsers = eventUserIds.length ? await prisma.user.findMany({ where: { id: { in: eventUserIds } }, select: { id: true, name: true, firstName: true, lastName: true, email: true } }) : [];
    const npNameFor = (userId: string) => {
      const u = queue.find((q) => q.userId === userId)?.user || extraUsers.find((x) => x.id === userId);
      return u ? [u.firstName, u.lastName].filter(Boolean).join(' ') || u.name || u.email : 'Unknown NP';
    };

    const allDays = assistedLiveRows.filter((r) => r.assistRequestedAt && r.markedLiveAt).map((r) => (r.markedLiveAt!.getTime() - r.assistRequestedAt!.getTime()) / DAY);
    const oldestOpen = openRows.reduce<number | null>((acc, r) => (r.assistRequestedAt ? Math.max(acc ?? 0, (now - r.assistRequestedAt.getTime()) / DAY) : acc), null);

    return NextResponse.json({
      sla: settings.slaDays,
      reps: assigneeNames,
      repNames: settings.reps,
      team,
      autoAssign,
      queue: queue.map((q) => toQueueRow(q, { now, slaDays: settings.slaDays, paused, origin })),
      events: events.map((e) => ({ id: e.id, userId: e.userId, publisher: e.publisher, publisherName: resolvePublisher(e.publisher)?.name || e.publisher, kind: e.kind, fromStatus: e.fromStatus, toStatus: e.toStatus, actor: e.actor, actorType: e.actorType, note: e.note, createdAt: e.createdAt, npName: npNameFor(e.userId) })),
      checklist: checklistOut,
      blockers,
      registry: ALL_PUBLISHERS.map((p) => ({ slug: p.slug, name: p.name, tier: p.tier, wave: p.wave, lane: p.lane, minPlan: p.minPlan, cost: p.cost, estMinutes: p.estMinutes, tosNote: p.tosNote, live: liveByPub.find((l) => l.platform === p.slug)?._count._all || 0 })),
      paused,
      audits,
      publisherStats,
      repStats: reps,
      series: weeks,
      stats: {
        open: openRows.length,
        queued: openRows.filter((q) => q.status === 'assist_requested').length,
        inProgress: openRows.filter((q) => q.status === 'assist_in_progress').length,
        submitted: openRows.filter((q) => q.status === 'submitted').length,
        needsNp: openRows.filter((q) => q.status === 'needs_np_action').length,
        overdue: openRows.filter((q) => q.assistRequestedAt && now - q.assistRequestedAt.getTime() > settings.slaDays * DAY).length,
        unassigned: openRows.filter((q) => !q.assistAssignee).length,
        oldestOpenDays: round1(oldestOpen),
        liveTotal: counts.find((c) => c.status === 'live')?._count._all || 0,
        liveAssisted: queue.filter((q) => q.status === 'live').length,
        live30d: recentLive,
        liveThisMonth,
        liveLastMonth,
        medianDaysToLive: round1(median(allDays)),
        npsServed: new Set(queue.map((q) => q.userId)).size,
        audits: audits.length,
        publicAudits: audits.filter((a) => !a.userId).length,
      },
    });
  } catch (e: any) {
    console.error('[admin listings GET]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}


export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;
  const actor = adminLabel(auth.admin);
  try {
    const body = await req.json().catch(() => ({}));
    const kind = String(body?.kind || '');

    if (kind === 'queue') {
      const id = String(body?.id || '');
      const row = await prisma.listingStatus.findUnique({ where: { id } });
      if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      const team = await listTeam();
      const { data, events } = buildQueueUpdate(row, body, actor, 'admin', team);
      const updated = Object.keys(data).length ? await prisma.listingStatus.update({ where: { id }, data }) : row;
      await logListingEvents(events);
      if (data.status && data.status !== row.status) {
        await logAdminAction(auth.admin, { action: 'listing.update', targetType: 'listing', targetId: id, summary: `Moved ${row.platform} request ${row.status} → ${data.status}`, meta: { userId: row.userId, platform: row.platform, from: row.status, to: data.status } });
      }
      if (Object.keys(data).length) await notifyPracticeForChange(row, data);
      const repAssignment = newRepAssignment(row, data, auth.admin.id);
      if (repAssignment) await notifyRepsOfAssignments([repAssignment], actor);
      return NextResponse.json({ ok: true, row: updated });
    }

    if (kind === 'verify') {
      const id = String(body?.id || '');
      const row = await prisma.listingStatus.findUnique({ where: { id } });
      if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      const { updated, ev, summary } = await verifyListingRow(row, actor, 'admin');
      await logAdminAction(auth.admin, { action: 'listing.verify', targetType: 'listing', targetId: id, summary: `Verified ${row.platform}: ${summary}`, meta: { userId: row.userId, platform: row.platform, found: ev?.found ?? null, checked: ev?.checked ?? false, napScore: ev?.napScore ?? null, url: ev?.foundUrl ?? null } });
      return NextResponse.json({ ok: true, row: updated, evidence: ev });
    }

    if (kind === 'regenerate_copy') {
      const id = String(body?.id || '');
      const row = await prisma.listingStatus.findUnique({ where: { id } });
      if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      let record;
      try { record = await regenerateListingCopy(row, actor, 'admin'); }
      catch (e: any) { return NextResponse.json({ error: e?.message || 'Could not rewrite the copy' }, { status: 400 }); }
      await logAdminAction(auth.admin, { action: 'listing.copy_regenerate', targetType: 'listing', targetId: id, summary: `Regenerated ${row.platform} copy`, meta: { userId: row.userId, platform: row.platform, model: record.model, retries: record.retries, postFixes: record.postFixes } });
      return NextResponse.json({ ok: true });
    }

    if (kind === 'claim') {
      const id = String(body?.id || '');
      const row = await prisma.listingStatus.findUnique({ where: { id } });
      if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      const patch: any = { assistAssignee: assigneeLabel(auth.admin), assigneeUserId: auth.admin.id };
      if (row.status === 'assist_requested') patch.status = 'assist_in_progress';
      const { data, events } = buildQueueUpdate(row, patch, actor);
      const updated = Object.keys(data).length ? await prisma.listingStatus.update({ where: { id }, data }) : row;
      await logListingEvents(events);
      if (Object.keys(data).length) {
        await logAdminAction(auth.admin, { action: 'listing.claim', targetType: 'listing', targetId: id, summary: `Claimed ${row.platform} request${patch.status ? ` (${row.status} → ${patch.status})` : ''}`, meta: { userId: row.userId, platform: row.platform, assignee: actor, from: row.status, to: patch.status ?? row.status } });
      }
      return NextResponse.json({ ok: true, row: updated });
    }

    if (kind === 'bulk') {
      const ids = Array.isArray(body?.ids) ? (body.ids as unknown[]).map(String).slice(0, 200) : [];
      if (!ids.length) return NextResponse.json({ error: 'No rows selected' }, { status: 400 });
      const rows = await prisma.listingStatus.findMany({ where: { id: { in: ids } } });
      const patch: any = {};
      if (typeof body.status === 'string') patch.status = body.status;
      if (typeof body.assistAssignee === 'string') patch.assistAssignee = body.assistAssignee;
      let changed = 0;
      const allEvents: ListingEventInput[] = [];
      const notifications: Promise<unknown>[] = [];
      const team = patch.assistAssignee !== undefined ? await listTeam() : [];
      const repAssignments: NonNullable<ReturnType<typeof newRepAssignment>>[] = [];
      for (const row of rows) {
        const { data, events } = buildQueueUpdate(row, patch, actor, 'admin', team);
        if (Object.keys(data).length) {
          await prisma.listingStatus.update({ where: { id: row.id }, data }); changed += 1; allEvents.push(...events); notifications.push(notifyPracticeForChange(row, data));
          const a = newRepAssignment(row, data, auth.admin.id);
          if (a) repAssignments.push(a);
        }
      }
      await logListingEvents(allEvents);
      await Promise.all(notifications);
      await notifyRepsOfAssignments(repAssignments, actor);
      if (changed > 0) {
        await logAdminAction(auth.admin, { action: 'listing.update', targetType: 'listing', summary: `Bulk-updated ${changed} listing request${changed === 1 ? '' : 's'}${patch.status ? ` → ${patch.status}` : ''}${patch.assistAssignee ? ` · assigned ${patch.assistAssignee}` : ''}`, meta: { ids: rows.map((r) => r.id), ...patch } });
      }
      return NextResponse.json({ ok: true, changed });
    }

    if (kind === 'settings') {
      const out: { slaDays?: number; reps?: string[]; autoAssign?: { enabled: boolean; delayHours: number } } = {};
      if (body.slaDays !== undefined) {
        const n = Number(body.slaDays);
        if (!Number.isFinite(n) || n < 1 || n > 60) return NextResponse.json({ error: 'SLA must be between 1 and 60 days' }, { status: 400 });
        out.slaDays = Math.round(n);
        await prisma.adminConfig.upsert({ where: { key: SLA_KEY }, update: { value: out.slaDays }, create: { key: SLA_KEY, value: out.slaDays, category: 'listings', label: 'Directory submission SLA (days)' } });
      }
      if (Array.isArray(body.reps)) {
        const reps = [...new Set((body.reps as unknown[]).map((r) => String(r).trim().slice(0, 80)).filter(Boolean))].slice(0, 30);
        out.reps = reps;
        await prisma.adminConfig.upsert({ where: { key: REPS_KEY }, update: { value: reps }, create: { key: REPS_KEY, value: reps, category: 'listings', label: 'Directory submission reps' } });
      }
      if (body.autoAssign && typeof body.autoAssign === 'object') {
        const cur = await readAutoAssign();
        const h = body.autoAssign.delayHours !== undefined ? Number(body.autoAssign.delayHours) : cur.delayHours;
        if (!Number.isFinite(h) || h < 0 || h > 168) return NextResponse.json({ error: 'Wait time must be between 0 and 168 hours' }, { status: 400 });
        const next = { enabled: typeof body.autoAssign.enabled === 'boolean' ? body.autoAssign.enabled : cur.enabled, delayHours: Math.round(h * 10) / 10 };
        out.autoAssign = next;
        await prisma.adminConfig.upsert({ where: { key: AUTO_ASSIGN_KEY }, update: { value: next }, create: { key: AUTO_ASSIGN_KEY, value: next, category: 'listings', label: 'Auto-assign directory requests to reps' } });
      }
      if (out.slaDays !== undefined || out.reps || out.autoAssign) {
        const summary = [
          out.slaDays !== undefined ? `Set directory SLA to ${out.slaDays} day${out.slaDays === 1 ? '' : 's'}` : '',
          out.reps ? `Updated directory reps (${out.reps.length})` : '',
          out.autoAssign ? `Auto-assign ${out.autoAssign.enabled ? `on after ${out.autoAssign.delayHours}h` : 'off'}` : '',
        ].filter(Boolean).join('; ');
        await logAdminAction(auth.admin, { action: 'config.update', targetType: 'config', targetId: out.autoAssign ? AUTO_ASSIGN_KEY : out.slaDays !== undefined ? SLA_KEY : REPS_KEY, summary, meta: out });
      }
      return NextResponse.json({ ok: true, ...out });
    }

    if (kind === 'auto_assign_now') {
      const assigned = await autoAssignOpenRequests({ force: true });
      if (assigned) await logAdminAction(auth.admin, { action: 'listing.auto_assign', targetType: 'listing', summary: `Auto-assigned ${assigned} waiting request${assigned === 1 ? '' : 's'}`, meta: { assigned } });
      return NextResponse.json({ ok: true, assigned });
    }

    if (kind === 'checklist') {
      const itemId = String(body?.itemId || '');
      if (!SETUP_CHECKLIST.some((i) => i.id === itemId)) return NextResponse.json({ error: 'Unknown item' }, { status: 400 });
      const cfg = await prisma.adminConfig.findUnique({ where: { key: CHECKLIST_KEY } });
      const current = ((cfg?.value as any) || {}) as Record<string, any>;
      const prev = current[itemId] || {};
      current[itemId] = {
        done: typeof body.done === 'boolean' ? body.done : !!prev.done,
        note: typeof body.note === 'string' ? body.note.slice(0, 1000) : prev.note || '',
        at: new Date().toISOString(),
        by: actor,
      };
      await prisma.adminConfig.upsert({ where: { key: CHECKLIST_KEY }, update: { value: current }, create: { key: CHECKLIST_KEY, value: current, category: 'listings', label: 'Listings setup checklist' } });
      await logAdminAction(auth.admin, { action: 'listing.checklist', targetType: 'config', targetId: CHECKLIST_KEY, summary: `${current[itemId].done ? 'Checked' : 'Unchecked'} setup item "${SETUP_CHECKLIST.find((i) => i.id === itemId)?.title ?? itemId}"`, meta: { itemId, done: current[itemId].done, note: current[itemId].note } });
      return NextResponse.json({ ok: true, checklist: current });
    }

    if (kind === 'paused') {
      const slugs = Array.isArray(body?.paused) ? (body.paused as unknown[]).map(String).filter((s) => !!resolvePublisher(s)) : [];
      const prevCfg = await prisma.adminConfig.findUnique({ where: { key: PAUSED_KEY } });
      const prev: string[] = Array.isArray(prevCfg?.value) ? (prevCfg!.value as unknown[]).map(String) : [];
      await prisma.adminConfig.upsert({ where: { key: PAUSED_KEY }, update: { value: slugs }, create: { key: PAUSED_KEY, value: slugs, category: 'listings', label: 'Paused directories (hidden from NPs)' } });
      const added = slugs.filter((x) => !prev.includes(x));
      const removed = prev.filter((x) => !slugs.includes(x));
      if (added.length || removed.length) {
        await logAdminAction(auth.admin, { action: 'listing.pause', targetType: 'config', targetId: PAUSED_KEY, summary: `${added.length ? `Paused ${added.join(', ')}` : ''}${added.length && removed.length ? '; ' : ''}${removed.length ? `Resumed ${removed.join(', ')}` : ''}`, meta: { added, removed, paused: slugs } });
      }
      return NextResponse.json({ ok: true, paused: slugs });
    }

    return NextResponse.json({ error: 'Unknown kind' }, { status: 400 });
  } catch (e: any) {
    console.error('[admin listings PATCH]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: /Live listings need/.test(e?.message || '') ? 400 : 500 });
  }
}

/** Rep view of one NP's paste-ready fields for a publisher (+ timeline). */
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;
  try {
    const body = await req.json().catch(() => ({}));
    const view = await buildRepView(String(body?.userId || ''), String(body?.publisher || ''), requestOrigin(req), { tailored: body?.tailored === true });
    if (!view) return NextResponse.json({ error: 'Missing userId/publisher' }, { status: 400 });
    return NextResponse.json(view);
  } catch (e: any) {
    console.error('[admin listings POST]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}
