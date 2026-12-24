import { prisma } from '@/lib/db';
import { appUrl, sendEmail } from '@/lib/jobs/auth';
import { teamName } from '@/lib/listings/auto-assign';
import { initials, presenceState, TYPING_WINDOW_MS } from './shared';
import { listSupportAgents } from './require-agent';

export const MESSAGE_SELECT = {
  id: true,
  senderId: true,
  senderType: true,
  body: true,
  isInternalNote: true,
  createdAt: true,
  sender: { select: { name: true, firstName: true, lastName: true, email: true } },
} as const;

export function serializeMessage(m: {
  id: string;
  senderId: string | null;
  senderType: string;
  body: string;
  isInternalNote: boolean;
  createdAt: Date;
  sender: { name: string | null; firstName: string | null; lastName: string | null; email: string } | null;
}) {
  const senderName = m.sender ? teamName(m.sender) : m.senderType === 'system' ? 'NP Collaborator' : 'Member';
  return {
    id: m.id,
    senderId: m.senderId,
    senderType: m.senderType as 'member' | 'agent' | 'system',
    senderName,
    senderInitials: initials(senderName),
    body: m.body,
    isInternalNote: m.isInternalNote,
    createdAt: m.createdAt.toISOString(),
  };
}

export type SerializedMessage = ReturnType<typeof serializeMessage>;

export function isTyping(at: Date | null | undefined): boolean {
  return !!at && Date.now() - at.getTime() < TYPING_WINDOW_MS;
}

/** Who is currently typing in a conversation, from the agent side (presence rows). */
export async function agentTypingIn(conversationId: string): Promise<string | null> {
  const since = new Date(Date.now() - TYPING_WINDOW_MS);
  const p = await prisma.supportPresence.findFirst({
    where: { typingInConversationId: conversationId, typingAt: { gte: since } },
    select: { user: { select: { name: true, firstName: true, lastName: true, email: true } } },
  });
  return p ? teamName(p.user) : null;
}

export async function addSystemMessage(conversationId: string, body: string) {
  return prisma.supportMessage.create({ data: { conversationId, senderType: 'system', body } });
}

/** Email the member about a new agent reply if they have not seen it within 5 minutes (called by the cleanup/poll job and after replies). */
export async function emailUnseenReplies(): Promise<number> {
  const cutoff = new Date(Date.now() - 5 * 60_000);
  const pending = await prisma.supportMessage.findMany({
    where: { senderType: 'agent', isInternalNote: false, emailedAt: null, createdAt: { lte: cutoff } },
    select: {
      id: true,
      body: true,
      createdAt: true,
      sender: { select: { name: true, firstName: true, lastName: true, email: true } },
      conversation: { select: { id: true, lastReadByUserAt: true, user: { select: { email: true, firstName: true, name: true } } } },
    },
    orderBy: { createdAt: 'asc' },
    take: 50,
  });
  let sent = 0;
  const perConversation = new Map<string, typeof pending>();
  for (const m of pending) {
    const arr = perConversation.get(m.conversation.id) ?? [];
    arr.push(m);
    perConversation.set(m.conversation.id, arr);
  }
  for (const [conversationId, msgs] of perConversation) {
    const seen = msgs[0].conversation.lastReadByUserAt;
    const unseen = msgs.filter((m) => !seen || m.createdAt > seen);
    const ids = msgs.map((m) => m.id);
    if (!unseen.length) {
      await prisma.supportMessage.updateMany({ where: { id: { in: ids } }, data: { emailedAt: new Date() } });
      continue;
    }
    const member = msgs[0].conversation.user;
    const agentName = msgs[0].sender ? teamName(msgs[0].sender) : 'The NP Collaborator team';
    const link = `${appUrl()}/dashboard?support=1`;
    const html = `<p>Hi ${member.firstName || member.name || 'there'},</p><p>${agentName} replied to your support chat:</p>${unseen
      .map((m) => `<blockquote style="border-left:3px solid #23864f;margin:12px 0;padding:6px 12px;color:#333">${escapeHtml(m.body).replace(/\n/g, '<br>')}</blockquote>`)
      .join('')}<p><a href="${link}" style="background:#23864f;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Open the chat</a></p><p style="color:#777;font-size:12px">Reply inside the app so your teammate sees it right away.</p>`;
    const r = await sendEmail({ notificationId: process.env.NOTIF_ID_SUPPORT_REPLY, to: member.email, subject: `${agentName} replied to your support chat`, html });
    await prisma.supportMessage.updateMany({ where: { id: { in: ids } }, data: { emailedAt: new Date() } });
    if (r.ok) sent += 1;
    void conversationId;
  }
  return sent;
}

/** Email admins + agents about conversations waiting more than 10 minutes with no agent. Once per conversation. */
export async function emailWaitingTooLong(): Promise<number> {
  const cutoff = new Date(Date.now() - 10 * 60_000);
  const waiting = await prisma.supportConversation.findMany({
    where: { status: 'waiting', waitingEmailAt: null, createdAt: { lte: cutoff } },
    select: { id: true, subject: true, createdAt: true, user: { select: { name: true, firstName: true, lastName: true, email: true } } },
    take: 20,
  });
  if (!waiting.length) return 0;
  const agents = await listSupportAgents();
  let sent = 0;
  for (const c of waiting) {
    const member = teamName(c.user);
    const mins = Math.round((Date.now() - c.createdAt.getTime()) / 60_000);
    const html = `<p><strong>${escapeHtml(member)}</strong> has been waiting ${mins} minutes for a support reply.</p><blockquote style="border-left:3px solid #d97706;margin:12px 0;padding:6px 12px">${escapeHtml(c.subject)}</blockquote><p><a href="${appUrl()}/support?c=${c.id}" style="background:#23864f;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Open the support inbox</a></p>`;
    for (const a of agents) {
      if (a.email.endsWith('.local')) continue;
      const r = await sendEmail({ notificationId: process.env.NOTIF_ID_SUPPORT_WAITING, to: a.email, subject: `Support chat waiting ${mins} min: ${c.subject.slice(0, 60)}`, html });
      if (r.ok) sent += 1;
    }
    await prisma.supportConversation.update({ where: { id: c.id }, data: { waitingEmailAt: new Date() } });
  }
  return sent;
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Auto-delegate a brand-new chat: support reps first (online, then away, then offline; fewest active chats wins),
 * admins only when no rep is switched on. Returns the assignee or null when nobody is available.
 */
export async function autoAssignConversation(conversationId: string): Promise<{ id: string; name: string } | null> {
  const agents = await agentPresenceList();
  if (!agents.length) return null;
  const rank = { online: 0, away: 1, offline: 2 } as const;
  const pool = agents.filter((a) => !a.isAdmin).length ? agents.filter((a) => !a.isAdmin) : agents;
  pool.sort((a, b) => rank[a.state] - rank[b.state] || a.activeCount - b.activeCount);
  const pick = pool[0];
  if (!pick) return null;
  const updated = await prisma.supportConversation.updateMany({
    where: { id: conversationId, status: 'waiting', assigneeId: null },
    data: { status: 'active', assigneeId: pick.id, claimedAt: new Date(), lastReadByAgentAt: null },
  });
  if (!updated.count) return null;
  await addSystemMessage(conversationId, `${pick.name} is now helping you.`);
  return { id: pick.id, name: pick.name };
}

export async function agentPresenceList() {
  const agents = await listSupportAgents();
  const active = await prisma.supportConversation.groupBy({ by: ['assigneeId'], where: { status: 'active' }, _count: { _all: true } });
  const counts = new Map(active.map((a) => [a.assigneeId, a._count._all]));
  return agents.map((a) => ({ ...a, state: presenceState(a.lastSeenAt), activeCount: counts.get(a.id) ?? 0 }));
}
