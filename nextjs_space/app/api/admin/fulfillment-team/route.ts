export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { randomInt } from 'crypto';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { logListingEvents, type ListingEventInput } from '@/lib/listings/events';
import { OPEN_ASSIST_STATUSES, TEAM_ROLE, TEAM_ROLE_DISABLED, autoAssignOpenRequests, listTeam } from '@/lib/listings/auto-assign';
import { RETURN_TTL_MS, SWITCH_TTL_MS, TEAM_RETURN_COOKIE, makeSwitchToken, returnCookieOptions } from '@/lib/team-switch';

const PW_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

function tempPassword(len = 12) {
  let out = '';
  for (let i = 0; i < len; i++) out += PW_CHARS[randomInt(PW_CHARS.length)];
  return out;
}

function splitName(name: string) {
  const parts = name.trim().split(/\s+/);
  return { firstName: parts[0] || null, lastName: parts.length > 1 ? parts.slice(1).join(' ') : null };
}

async function teamWithLoad() {
  const team = await listTeam(true);
  if (!team.length) return [];
  const loads = await prisma.listingStatus.groupBy({ by: ['assigneeUserId'], where: { status: { in: OPEN_ASSIST_STATUSES }, assigneeUserId: { in: team.map((t) => t.id) } }, _count: { _all: true } });
  return team.map((t) => ({ ...t, open: loads.find((l) => l.assigneeUserId === t.id)?._count._all || 0 }));
}

/** Directory-fulfillment team logins (role "fulfillment"): list them. */
export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  try {
    return NextResponse.json({ team: await teamWithLoad() });
  } catch (e: any) {
    console.error('[admin fulfillment-team GET]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}

/** Create a team login. The temporary password is returned once and never stored in plain text. */
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  try {
    const body = await req.json().catch(() => ({}));
    const name = String(body?.name || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    const email = String(body?.email || '').trim().toLowerCase().slice(0, 160);
    if (name.length < 2) return NextResponse.json({ error: 'Enter the person’s name' }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email to sign in with' }, { status: 400 });
    const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (exists) return NextResponse.json({ error: 'Someone already signs in with that email' }, { status: 409 });
    const password = tempPassword();
    const user = await prisma.user.create({
      data: { email, name, ...splitName(name), password: await bcrypt.hash(password, 10), role: TEAM_ROLE, plan: 'free', onboardingStage: 'completed', signupSource: 'team' },
      select: { id: true },
    });
    // Requests already delegated to this name (before the login existed) now show under their "My tasks".
    await prisma.listingStatus.updateMany({ where: { status: { in: OPEN_ASSIST_STATUSES }, assigneeUserId: null, assistAssignee: { equals: name, mode: 'insensitive' } }, data: { assigneeUserId: user.id } });
    await logAdminAction(auth.admin, { action: 'team.create', targetType: 'user', targetId: user.id, summary: `Created fulfillment login for ${name} (${email})`, meta: { email, name } });
    return NextResponse.json({ ok: true, id: user.id, email, name, tempPassword: password });
  } catch (e: any) {
    console.error('[admin fulfillment-team POST]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}

/** reset_password | disable | enable | rename | set_email | sign_in_as — only ever touches team logins. */
export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  try {
    const body = await req.json().catch(() => ({}));
    const id = String(body?.id || '');
    const action = String(body?.action || '');
    const user = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true, name: true, role: true } });
    if (!user || (user.role !== TEAM_ROLE && user.role !== TEAM_ROLE_DISABLED)) return NextResponse.json({ error: 'Team member not found' }, { status: 404 });
    const label = user.name || user.email;

    if (action === 'reset_password') {
      const password = tempPassword();
      await prisma.user.update({ where: { id }, data: { password: await bcrypt.hash(password, 10) } });
      await logAdminAction(auth.admin, { action: 'team.reset_password', targetType: 'user', targetId: id, summary: `Reset the password for ${label}` });
      return NextResponse.json({ ok: true, email: user.email, tempPassword: password });
    }

    if (action === 'disable') {
      await prisma.user.update({ where: { id }, data: { role: TEAM_ROLE_DISABLED } });
      // Their open requests go back to the shared list so someone else (or auto-assign) picks them up.
      const open = await prisma.listingStatus.findMany({ where: { assigneeUserId: id, status: { in: OPEN_ASSIST_STATUSES } }, select: { id: true, userId: true, platform: true } });
      if (open.length) {
        await prisma.listingStatus.updateMany({ where: { id: { in: open.map((r) => r.id) } }, data: { assistAssignee: null, assigneeUserId: null, assignedAt: null } });
        const actor = auth.admin.name || auth.admin.email;
        const events: ListingEventInput[] = open.map((r) => ({ userId: r.userId, publisher: r.platform, kind: 'assigned', actor, actorType: 'admin', note: 'Unassigned' }));
        await logListingEvents(events);
        for (const r of open) await autoAssignOpenRequests({ onlyId: r.id });
      }
      await logAdminAction(auth.admin, { action: 'team.disable', targetType: 'user', targetId: id, summary: `Switched off the login for ${label}${open.length ? ` · ${open.length} open request${open.length === 1 ? '' : 's'} returned to the shared list` : ''}`, meta: { released: open.length } });
      return NextResponse.json({ ok: true, released: open.length });
    }

    if (action === 'enable') {
      await prisma.user.update({ where: { id }, data: { role: TEAM_ROLE } });
      await logAdminAction(auth.admin, { action: 'team.enable', targetType: 'user', targetId: id, summary: `Switched on the login for ${label}` });
      return NextResponse.json({ ok: true });
    }

    if (action === 'rename') {
      const name = String(body?.name || '').trim().replace(/\s+/g, ' ').slice(0, 80);
      if (name.length < 2) return NextResponse.json({ error: 'Enter the person’s name' }, { status: 400 });
      await prisma.user.update({ where: { id }, data: { name, ...splitName(name) } });
      await prisma.listingStatus.updateMany({ where: { assigneeUserId: id }, data: { assistAssignee: name } });
      await logAdminAction(auth.admin, { action: 'team.rename', targetType: 'user', targetId: id, summary: `Renamed ${label} to ${name}` });
      return NextResponse.json({ ok: true });
    }

    if (action === 'set_email') {
      const email = String(body?.email || '').trim().toLowerCase().slice(0, 160);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email' }, { status: 400 });
      if (email === user.email) return NextResponse.json({ ok: true, email });
      const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (taken) return NextResponse.json({ error: 'Someone already signs in with that email' }, { status: 409 });
      await prisma.user.update({ where: { id }, data: { email } });
      await logAdminAction(auth.admin, { action: 'team.set_email', targetType: 'user', targetId: id, summary: `Changed ${label}'s email from ${user.email} to ${email}`, meta: { from: user.email, to: email } });
      return NextResponse.json({ ok: true, email });
    }

    if (action === 'sign_in_as') {
      if (user.role !== TEAM_ROLE) return NextResponse.json({ error: 'This login is switched off. Switch it on first.' }, { status: 400 });
      const res = NextResponse.json({ ok: true, switchToken: makeSwitchToken({ k: 'as_rep', sub: id, adm: auth.admin.id, rep: id }, SWITCH_TTL_MS) });
      // httpOnly proof that this browser came from this admin, so the rep view can offer "Back to my admin account".
      res.cookies.set(TEAM_RETURN_COOKIE, makeSwitchToken({ k: 'return', sub: auth.admin.id, adm: auth.admin.id, rep: id }, RETURN_TTL_MS), returnCookieOptions(RETURN_TTL_MS / 1000));
      await logAdminAction(auth.admin, { action: 'team.sign_in_as', targetType: 'user', targetId: id, summary: `Signed in as ${label} to test the fulfillment workspace` });
      return res;
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e: any) {
    console.error('[admin fulfillment-team PATCH]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}
