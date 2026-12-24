export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requestOrigin } from '@/lib/listings/origin';
import { logListingEvents, type ListingEventInput } from '@/lib/listings/events';
import {
  ASSIST_STATUSES, DAY, QUEUE_ROW_INCLUDE,
  buildQueueUpdate, buildRepView, notifyPracticeForChange, readPaused, readSettings, regenerateListingCopy, toQueueRow, verifyListingRow,
} from '@/lib/listings/fulfillment';
import { autoAssignOpenRequests, readAutoAssign } from '@/lib/listings/auto-assign';
import { requireTeam } from '@/lib/listings/require-team';

/** Statuses a rep may set. Resetting or pausing a request stays with the admin. */
const REP_STATUSES = ['assist_in_progress', 'needs_np_action', 'submitted', 'live'];

const isUnassigned = (r: { assistAssignee: string | null; assigneeUserId: string | null }) => !r.assistAssignee && !r.assigneeUserId;

/** The shared list: every open request, plus what I finished in the last 14 days. */
export async function GET(req: NextRequest) {
  const auth = await requireTeam();
  if (auth.response) return auth.response;
  const { me } = auth;
  try {
    await autoAssignOpenRequests();
    // Requests delegated to my name before my login existed count as mine.
    await prisma.listingStatus.updateMany({ where: { status: { in: ASSIST_STATUSES }, assigneeUserId: null, assistAssignee: { equals: me.name, mode: 'insensitive' } }, data: { assigneeUserId: me.id } });
    const now = Date.now();
    const [settings, paused, autoAssign] = await Promise.all([readSettings(), readPaused(), readAutoAssign()]);
    const records = await prisma.listingStatus.findMany({
      where: { OR: [{ status: { in: ASSIST_STATUSES } }, { assigneeUserId: me.id, updatedAt: { gte: new Date(now - 14 * DAY) } }] },
      orderBy: [{ assistRequestedAt: 'asc' }],
      include: QUEUE_ROW_INCLUDE,
      take: 500,
    });
    const origin = requestOrigin(req);
    const kept = records.filter((q) => ASSIST_STATUSES.includes(q.status) || q.status === 'live' || q.status === 'paused');
    // Unread verification mail on my open tasks (designated listings inbox), so a waiting code is visible from the list.
    const unread = await prisma.listingMailMessage.findMany({
      where: { readAt: null, receivedAt: { gte: new Date(now - 7 * DAY) }, mailbox: { userId: { in: [...new Set(kept.filter((q) => ASSIST_STATUSES.includes(q.status)).map((q) => q.userId))] } } },
      select: { publisher: true, mailbox: { select: { userId: true } } },
      take: 500,
    });
    const rows = kept.map((q) => ({
      ...toQueueRow(q, { now, slaDays: settings.slaDays, paused, origin }),
      mine: q.assigneeUserId === me.id,
      newMail: ASSIST_STATUSES.includes(q.status) ? unread.filter((m) => m.mailbox?.userId === q.userId && (m.publisher === q.platform || !m.publisher)).length : 0,
    }));
    const open = rows.filter((r) => ASSIST_STATUSES.includes(r.status));
    return NextResponse.json({
      me: { id: me.id, name: me.name, isAdmin: me.isAdmin },
      sla: settings.slaDays,
      autoAssign,
      rows,
      stats: {
        mine: open.filter((r) => r.mine).length,
        unassigned: open.filter((r) => isUnassigned(r)).length,
        overdueMine: open.filter((r) => r.mine && r.overdue).length,
        team: open.length,
      },
    });
  } catch (e: any) {
    console.error('[fulfillment GET]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}

/** Paste-ready fields + steps for one request (mine, unassigned, or any for admins). */
export async function POST(req: NextRequest) {
  const auth = await requireTeam();
  if (auth.response) return auth.response;
  const { me } = auth;
  try {
    const body = await req.json().catch(() => ({}));
    const row = body?.id
      ? await prisma.listingStatus.findUnique({ where: { id: String(body.id) } })
      : await prisma.listingStatus.findUnique({ where: { userId_platform: { userId: String(body?.userId || ''), platform: String(body?.publisher || '') } } });
    if (!row) return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    if (!me.isAdmin && row.assigneeUserId !== me.id && !isUnassigned(row)) return NextResponse.json({ error: 'This request is assigned to someone else' }, { status: 403 });
    const view = await buildRepView(row.userId, row.platform, requestOrigin(req), { tailored: body?.tailored === true });
    if (!view) return NextResponse.json({ error: 'Unknown directory' }, { status: 400 });
    return NextResponse.json(view);
  } catch (e: any) {
    console.error('[fulfillment POST]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}

/** claim | release | queue (status, notes, practice update, live URL) | verify | regenerate_copy */
export async function PATCH(req: NextRequest) {
  const auth = await requireTeam();
  if (auth.response) return auth.response;
  const { me } = auth;
  try {
    const body = await req.json().catch(() => ({}));
    const kind = String(body?.kind || '');
    const id = String(body?.id || '');
    const row = await prisma.listingStatus.findUnique({ where: { id } });
    if (!row) return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    const base = { userId: row.userId, publisher: row.platform, actor: me.name, actorType: 'rep' as const };

    if (kind === 'claim') {
      if (!isUnassigned(row) && row.assigneeUserId !== me.id) return NextResponse.json({ error: 'Someone else already has this one' }, { status: 409 });
      const toStatus = row.status === 'assist_requested' ? 'assist_in_progress' : row.status;
      const res = await prisma.listingStatus.updateMany({
        where: { id, OR: [{ assistAssignee: null, assigneeUserId: null }, { assigneeUserId: me.id }] },
        data: { assistAssignee: me.name, assigneeUserId: me.id, assignedAt: new Date(), status: toStatus },
      });
      if (!res.count) return NextResponse.json({ error: 'Someone else just took this one' }, { status: 409 });
      const events: ListingEventInput[] = [];
      if (row.assigneeUserId !== me.id) events.push({ ...base, kind: 'assigned', note: me.name });
      if (toStatus !== row.status) events.push({ ...base, kind: 'status', fromStatus: row.status, toStatus });
      await logListingEvents(events);
      return NextResponse.json({ ok: true });
    }

    const mineOrAdmin = me.isAdmin || row.assigneeUserId === me.id;
    if (!mineOrAdmin) return NextResponse.json({ error: 'Claim this request first' }, { status: 403 });

    if (kind === 'release') {
      await prisma.listingStatus.update({ where: { id }, data: { assistAssignee: null, assigneeUserId: null, assignedAt: null } });
      await logListingEvents([{ ...base, kind: 'assigned', note: 'Unassigned' }]);
      return NextResponse.json({ ok: true });
    }

    if (kind === 'queue') {
      const clean: Record<string, unknown> = {};
      if (typeof body.status === 'string') {
        if (!REP_STATUSES.includes(body.status) && body.status !== row.status) return NextResponse.json({ error: 'Only your admin can reset or pause a request' }, { status: 403 });
        clean.status = body.status;
      }
      for (const k of ['assistNotes', 'npUpdate', 'profileUrl', 'overrideNote'] as const) if (typeof body[k] === 'string') clean[k] = body[k];
      clean.liveConfirmed = body.liveConfirmed === true;
      const { data, events } = buildQueueUpdate(row, clean, me.name, 'rep');
      const updated = Object.keys(data).length ? await prisma.listingStatus.update({ where: { id }, data }) : row;
      await logListingEvents(events);
      if (Object.keys(data).length) await notifyPracticeForChange(row, data);
      return NextResponse.json({ ok: true, row: updated });
    }

    if (kind === 'verify') {
      const { updated, ev } = await verifyListingRow(row, me.name, 'rep');
      return NextResponse.json({ ok: true, row: updated, evidence: ev });
    }

    if (kind === 'regenerate_copy') {
      try { await regenerateListingCopy(row, me.name, 'rep'); }
      catch (e: any) { return NextResponse.json({ error: e?.message || 'Could not rewrite the copy' }, { status: 400 }); }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e: any) {
    console.error('[fulfillment PATCH]', e);
    const msg = e?.message || 'Failed';
    return NextResponse.json({ error: msg }, { status: /Live listings need/.test(msg) ? 400 : 500 });
  }
}
