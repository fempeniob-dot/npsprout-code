import { prisma } from '@/lib/db';
import { logListingEvents, type ListingEventInput } from '@/lib/listings/events';
import { notifyRepsOfAssignments, type AssignedTask } from '@/lib/listings/notify';
import { isPlaceholderEmail } from '@/lib/email-audience';

/**
 * Directory-fulfillment team (role 'fulfillment' logins) and automatic delegation.
 * Kept free of lib/listings/server imports so request-creation code can call it without cycles.
 */
export const TEAM_ROLE = 'fulfillment';
export const TEAM_ROLE_DISABLED = 'fulfillment_disabled';
export const AUTO_ASSIGN_KEY = 'listings_auto_assign';
export const OPEN_ASSIST_STATUSES = ['assist_requested', 'assist_in_progress', 'needs_np_action', 'submitted'];

/** `eligible` = switched on AND has a real email, so assignment notices can actually reach them. */
export type TeamMember = { id: string; name: string; email: string; active: boolean; eligible: boolean };
export type AutoAssignSettings = { enabled: boolean; delayHours: number };
export const DEFAULT_AUTO_ASSIGN: AutoAssignSettings = { enabled: true, delayHours: 2 };

const HOUR = 3600000;

export function teamName(u: { name: string | null; firstName?: string | null; lastName?: string | null; email: string }) {
  return u.name?.trim() || [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email;
}

/**
 * Display label stored on a request when an admin claims it. Never an email
 * address: falls back to first/last name, then a neutral "Admin" label.
 */
export function assigneeLabel(u: { name: string | null; firstName?: string | null; lastName?: string | null; email: string | null }) {
  const name = u.name?.trim() || '';
  if (name && !name.includes('@')) return name;
  const parts = [u.firstName, u.lastName].map((p) => p?.trim()).filter(Boolean).join(' ');
  return parts || 'Admin';
}

/** A rep can be delegated to only when their login email can receive mail. */
export function isEligibleRep(u: { email: string | null; active?: boolean }): boolean {
  return (u.active ?? true) && !isPlaceholderEmail(u.email);
}

export async function listTeam(includeDisabled = false): Promise<TeamMember[]> {
  const users = await prisma.user.findMany({
    where: { role: { in: includeDisabled ? [TEAM_ROLE, TEAM_ROLE_DISABLED] : [TEAM_ROLE] } },
    select: { id: true, name: true, firstName: true, lastName: true, email: true, role: true },
    orderBy: { createdAt: 'asc' },
  });
  return users.map((u) => {
    const active = u.role === TEAM_ROLE;
    return { id: u.id, name: teamName(u), email: u.email, active, eligible: isEligibleRep({ email: u.email, active }) };
  });
}

/** Team member whose display name matches an assignee string (case-insensitive). */
export function matchTeamMember(team: TeamMember[], name: string | null | undefined): TeamMember | null {
  const n = (name || '').trim().toLowerCase();
  if (!n) return null;
  return team.find((t) => t.name.trim().toLowerCase() === n) || null;
}

export async function readAutoAssign(): Promise<AutoAssignSettings> {
  const cfg = await prisma.adminConfig.findUnique({ where: { key: AUTO_ASSIGN_KEY } }).catch(() => null);
  const v = (cfg?.value || {}) as { enabled?: unknown; delayHours?: unknown };
  const delay = Number(v.delayHours);
  return {
    enabled: typeof v.enabled === 'boolean' ? v.enabled : DEFAULT_AUTO_ASSIGN.enabled,
    delayHours: v.delayHours !== undefined && Number.isFinite(delay) && delay >= 0 && delay <= 168 ? delay : DEFAULT_AUTO_ASSIGN.delayHours,
  };
}

let lastSweep = 0;

/**
 * Delegate open requests nobody has assigned to the eligible rep with the fewest open requests.
 * Reps whose login email cannot receive mail (placeholder domains) are skipped; with no
 * eligible rep the rows stay unassigned so the SLA digest can flag them.
 * Only touches rows still unassigned after the grace window (admins get first pick).
 * `force` ignores the window and the on/off switch (the admin's "Assign now" button).
 * Sweeps are throttled to one per minute per server; a single-row call is never throttled.
 */
export async function autoAssignOpenRequests(opts: { force?: boolean; onlyId?: string } = {}): Promise<number> {
  try {
    if (!opts.force && !opts.onlyId) {
      if (Date.now() - lastSweep < 60_000) return 0;
      lastSweep = Date.now();
    }
    const settings = await readAutoAssign();
    if (!settings.enabled && !opts.force) return 0;
    const team = (await listTeam()).filter((t) => t.eligible);
    if (!team.length) return 0;
    const cutoff = new Date(Date.now() - (opts.force ? 0 : settings.delayHours * HOUR));
    const rows = await prisma.listingStatus.findMany({
      where: {
        status: { in: OPEN_ASSIST_STATUSES },
        assistAssignee: null,
        assigneeUserId: null,
        ...(opts.onlyId ? { id: opts.onlyId } : {}),
        OR: [{ assistRequestedAt: null }, { assistRequestedAt: { lte: cutoff } }],
      },
      orderBy: { assistRequestedAt: 'asc' },
      take: 200,
      select: { id: true, userId: true, platform: true },
    });
    if (!rows.length) return 0;
    const loads = await prisma.listingStatus.groupBy({
      by: ['assigneeUserId'],
      where: { status: { in: OPEN_ASSIST_STATUSES }, assigneeUserId: { in: team.map((t) => t.id) } },
      _count: { _all: true },
    });
    const load = new Map(team.map((t) => [t.id, 0]));
    for (const l of loads) if (l.assigneeUserId) load.set(l.assigneeUserId, l._count._all);
    const events: ListingEventInput[] = [];
    const assignments: { repUserId: string; task: AssignedTask }[] = [];
    for (const r of rows) {
      const pick = [...team].sort((a, b) => (load.get(a.id)! - load.get(b.id)!) || a.name.localeCompare(b.name))[0];
      // Conditional update: never overwrite a delegation made a moment ago.
      const res = await prisma.listingStatus.updateMany({
        where: { id: r.id, assistAssignee: null, assigneeUserId: null },
        data: { assistAssignee: pick.name, assigneeUserId: pick.id, assignedAt: new Date() },
      });
      if (res.count) {
        load.set(pick.id, load.get(pick.id)! + 1);
        events.push({ userId: r.userId, publisher: r.platform, kind: 'assigned', actor: 'Auto-assign', actorType: 'system', note: pick.name });
        assignments.push({ repUserId: pick.id, task: { userId: r.userId, platform: r.platform } });
      }
    }
    await logListingEvents(events);
    await notifyRepsOfAssignments(assignments, 'Auto-assign');
    return events.length;
  } catch (e) {
    console.error('[listings] auto-assign failed', e);
    return 0;
  }
}

/** Called right after a practice requests a listing: assigns at once when the grace window is 0. Never throws. */
export async function autoAssignNewRequest(userId: string, platform: string): Promise<void> {
  try {
    const row = await prisma.listingStatus.findUnique({ where: { userId_platform: { userId, platform } }, select: { id: true } });
    if (row) await autoAssignOpenRequests({ onlyId: row.id });
  } catch (e) {
    console.error('[listings] auto-assign (new request) failed', e);
  }
}
