import { prisma } from '@/lib/db';
import { teamName } from '@/lib/listings/auto-assign';
import { initials } from './shared';

export const LIST_SELECT = {
  id: true,
  status: true,
  subject: true,
  pageUrl: true,
  createdAt: true,
  claimedAt: true,
  closedAt: true,
  firstReplyAt: true,
  lastMessageAt: true,
  lastReadByAgentAt: true,
  memberTypingAt: true,
  rating: true,
  assigneeId: true,
  assignee: { select: { name: true, firstName: true, lastName: true, email: true } },
  user: { select: { id: true, name: true, firstName: true, lastName: true, email: true, plan: true, practiceProfile: { select: { practiceName: true } } } },
  messages: { where: { isInternalNote: false }, orderBy: { createdAt: 'desc' as const }, take: 1, select: { body: true, senderType: true, createdAt: true } },
} as const;

type Row = {
  id: string;
  status: string;
  subject: string;
  pageUrl: string | null;
  createdAt: Date;
  claimedAt: Date | null;
  closedAt: Date | null;
  firstReplyAt: Date | null;
  lastMessageAt: Date;
  lastReadByAgentAt: Date | null;
  memberTypingAt: Date | null;
  rating: number | null;
  assigneeId: string | null;
  assignee: { name: string | null; firstName: string | null; lastName: string | null; email: string } | null;
  user: { id: string; name: string | null; firstName: string | null; lastName: string | null; email: string; plan: string; practiceProfile: { practiceName: string | null } | null };
  messages: { body: string; senderType: string; createdAt: Date }[];
};

export function serializeListRow(c: Row) {
  const memberName = teamName(c.user);
  const last = c.messages[0];
  const unread = last ? last.senderType === 'member' && (!c.lastReadByAgentAt || last.createdAt > c.lastReadByAgentAt) : false;
  return {
    id: c.id,
    status: c.status as 'waiting' | 'active' | 'closed',
    subject: c.subject,
    pageUrl: c.pageUrl,
    createdAt: c.createdAt.toISOString(),
    claimedAt: c.claimedAt?.toISOString() ?? null,
    closedAt: c.closedAt?.toISOString() ?? null,
    firstReplyAt: c.firstReplyAt?.toISOString() ?? null,
    lastMessageAt: c.lastMessageAt.toISOString(),
    rating: c.rating,
    assigneeId: c.assigneeId,
    agentName: c.assignee ? teamName(c.assignee) : null,
    member: { id: c.user.id, name: memberName, initials: initials(memberName), email: c.user.email, plan: c.user.plan, practice: c.user.practiceProfile?.practiceName ?? null },
    lastMessage: last ? { body: last.body.slice(0, 140), senderType: last.senderType, createdAt: last.createdAt.toISOString() } : null,
    unread,
    memberTyping: !!c.memberTypingAt && Date.now() - c.memberTypingAt.getTime() < 6000,
  };
}

export type ListRow = ReturnType<typeof serializeListRow>;

export async function queueForAgent(agentId: string) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [waiting, mine, closed] = await Promise.all([
    prisma.supportConversation.findMany({ where: { status: 'waiting' }, select: LIST_SELECT, orderBy: { createdAt: 'asc' }, take: 100 }),
    prisma.supportConversation.findMany({ where: { status: 'active', assigneeId: agentId }, select: LIST_SELECT, orderBy: { lastMessageAt: 'desc' }, take: 100 }),
    prisma.supportConversation.findMany({ where: { status: 'closed', closedAt: { gte: startOfDay } }, select: LIST_SELECT, orderBy: { closedAt: 'desc' }, take: 100 }),
  ]);
  return { waiting: waiting.map(serializeListRow), mine: mine.map(serializeListRow), closed: closed.map(serializeListRow) };
}

export async function todayStats() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [answered, rated, waitingOpen, replied] = await Promise.all([
    prisma.supportConversation.count({ where: { closedAt: { gte: startOfDay } } }),
    prisma.supportConversation.findMany({ where: { closedAt: { gte: startOfDay }, rating: { not: null } }, select: { rating: true } }),
    prisma.supportConversation.findMany({ where: { status: 'waiting' }, select: { createdAt: true } }),
    prisma.supportConversation.findMany({ where: { firstReplyAt: { gte: startOfDay } }, select: { createdAt: true, firstReplyAt: true } }),
  ]);
  const firstReplyMins = replied.map((r) => (r.firstReplyAt!.getTime() - r.createdAt.getTime()) / 60_000).sort((a, b) => a - b);
  const median = firstReplyMins.length ? firstReplyMins[Math.floor(firstReplyMins.length / 2)] : null;
  const longestWait = waitingOpen.length ? Math.max(...waitingOpen.map((w) => (Date.now() - w.createdAt.getTime()) / 60_000)) : 0;
  const avgRating = rated.length ? rated.reduce((s, r) => s + (r.rating ?? 0), 0) / rated.length : null;
  return {
    answered,
    medianFirstReplyMin: median === null ? null : Math.round(median * 10) / 10,
    longestWaitMin: Math.round(longestWait),
    avgRating: avgRating === null ? null : Math.round(avgRating * 10) / 10,
    ratedCount: rated.length,
    waitingCount: waitingOpen.length,
  };
}
