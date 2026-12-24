export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { LIST_SELECT, serializeListRow, todayStats } from '@/lib/support/agent-query';
import { addSystemMessage, agentPresenceList } from '@/lib/support/conversations';
import { getSupportSettings, saveSupportSettings, type SupportSettings } from '@/lib/support/settings';
import { TEAM_ROLE, teamName } from '@/lib/listings/auto-assign';
import { presenceState } from '@/lib/support/shared';

/** GET /api/admin/support — live board: waiting + active conversations, who is online, today's numbers, settings, team. */
export async function GET() {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const [waiting, active, agents, stats, settings, team] = await Promise.all([
    prisma.supportConversation.findMany({ where: { status: 'waiting' }, select: LIST_SELECT, orderBy: { createdAt: 'asc' }, take: 100 }),
    prisma.supportConversation.findMany({ where: { status: 'active' }, select: LIST_SELECT, orderBy: { lastMessageAt: 'desc' }, take: 200 }),
    agentPresenceList(),
    todayStats(),
    getSupportSettings(),
    prisma.user.findMany({
      where: { OR: [{ role: 'admin' }, { role: TEAM_ROLE }] },
      select: { id: true, name: true, firstName: true, lastName: true, email: true, role: true, supportAgent: true, supportPresence: { select: { lastSeenAt: true } } },
      orderBy: { createdAt: 'asc' },
    }),
  ]);
  return NextResponse.json({
    me: admin.id,
    waiting: waiting.map(serializeListRow),
    active: active.map(serializeListRow),
    agents,
    stats,
    settings,
    team: team.map((u) => ({ id: u.id, name: teamName(u), email: u.email, isAdmin: u.role === 'admin', supportAgent: u.role === 'admin' ? true : u.supportAgent, state: presenceState(u.supportPresence?.lastSeenAt) })),
  });
}

/** POST /api/admin/support — reassign | join | close | set_agent | settings */
export async function POST(req: Request) {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action ?? '');

  if (action === 'set_agent') {
    const userId = String(body?.userId ?? '');
    const enabled = !!body?.enabled;
    const u = await prisma.user.findFirst({ where: { id: userId, role: TEAM_ROLE }, select: { id: true, name: true, firstName: true, lastName: true, email: true } });
    if (!u) return NextResponse.json({ error: 'Only team logins can be switched on for support' }, { status: 400 });
    await prisma.user.update({ where: { id: u.id }, data: { supportAgent: enabled } });
    await logAdminAction(admin, { action: 'support.agent_toggle', targetType: 'user', targetId: u.id, summary: `${enabled ? 'switched on' : 'switched off'} support chat for ${teamName(u)}` });
    return NextResponse.json({ ok: true });
  }

  if (action === 'settings') {
    const patch = (body?.patch ?? {}) as Partial<SupportSettings>;
    await saveSupportSettings(patch);
    await logAdminAction(admin, { action: 'support.settings', targetType: 'config', summary: `updated support settings (${Object.keys(patch).join(', ') || 'nothing'})` });
    return NextResponse.json({ ok: true, settings: await getSupportSettings() });
  }

  const id = String(body?.id ?? '');
  const c = await prisma.supportConversation.findUnique({ where: { id }, select: { id: true, status: true, assigneeId: true, claimedAt: true, user: { select: { name: true, firstName: true, lastName: true, email: true } } } });
  if (!c) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  const memberName = teamName(c.user);

  if (action === 'reassign' || action === 'join') {
    const toId = action === 'join' ? admin.id : String(body?.toAgentId ?? '');
    const to = await prisma.user.findFirst({ where: { id: toId, OR: [{ role: 'admin' }, { role: TEAM_ROLE, supportAgent: true }] }, select: { id: true, name: true, firstName: true, lastName: true, email: true } });
    if (!to) return NextResponse.json({ error: 'Pick a teammate with support switched on' }, { status: 400 });
    if (c.status === 'closed') return NextResponse.json({ error: 'This conversation is closed' }, { status: 409 });
    await prisma.supportConversation.update({ where: { id }, data: { assigneeId: to.id, status: 'active', claimedAt: c.claimedAt ?? new Date(), lastReadByAgentAt: null } });
    await addSystemMessage(id, `${teamName(to)} is now helping you.`);
    await logAdminAction(admin, { action: 'support.reassign', targetType: 'support_conversation', targetId: id, summary: `moved ${memberName}'s chat to ${teamName(to)}` });
    return NextResponse.json({ ok: true });
  }

  if (action === 'close') {
    if (c.status === 'closed') return NextResponse.json({ ok: true });
    await prisma.supportConversation.update({ where: { id }, data: { status: 'closed', closedAt: new Date(), closedById: admin.id, assigneeId: c.assigneeId ?? admin.id, lastMessageAt: new Date() } });
    await addSystemMessage(id, 'This chat was closed by the team. Tap Talk to a human any time to start a new one.');
    await logAdminAction(admin, { action: 'support.close', targetType: 'support_conversation', targetId: id, summary: `closed support chat with ${memberName}` });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
