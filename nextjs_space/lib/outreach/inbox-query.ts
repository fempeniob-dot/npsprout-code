import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';

export const INBOX_FILTERS = ['unread', 'all', 'needs_reply', 'archived'] as const;
export type InboxFilter = (typeof INBOX_FILTERS)[number];

export function asInboxFilter(v: string | null | undefined): InboxFilter {
  return (INBOX_FILTERS as readonly string[]).includes(v || '') ? (v as InboxFilter) : 'all';
}

/** Unread = not read, not archived, not ignored. Needs reply = a real reply the member has not answered yet. */
export function inboxWhere(userId: string, filter: InboxFilter): Prisma.OutreachReplyWhereInput {
  switch (filter) {
    case 'unread':
      return { userId, readAt: null, archivedAt: null, ignoredAt: null };
    case 'needs_reply':
      return { userId, intent: 'reply', repliedBackAt: null, archivedAt: null, ignoredAt: null };
    case 'archived':
      return { userId, OR: [{ archivedAt: { not: null } }, { ignoredAt: { not: null } }] };
    default:
      return { userId, archivedAt: null, ignoredAt: null };
  }
}

export async function inboxCounts(userId: string) {
  const [unread, all, needsReply, archived] = await Promise.all(
    (['unread', 'all', 'needs_reply', 'archived'] as const).map((f) => prisma.outreachReply.count({ where: inboxWhere(userId, f) })),
  );
  return { unread, all, needs_reply: needsReply, archived };
}

export async function unreadSummary(userId: string) {
  const where = inboxWhere(userId, 'unread');
  const [unread, latest] = await Promise.all([
    prisma.outreachReply.count({ where }),
    prisma.outreachReply.findFirst({
      where,
      orderBy: { receivedAt: 'desc' },
      select: { id: true, fromName: true, fromEmail: true, trusted: true, source: true, receivedAt: true, contact: { select: { name: true, practiceName: true } } },
    }),
  ]);
  return {
    unread,
    latest: latest
      ? { id: latest.id, from: latest.contact?.name || latest.fromName || latest.fromEmail, practice: latest.contact?.practiceName ?? null, trusted: latest.trusted, demo: latest.source === 'demo', receivedAt: latest.receivedAt }
      : null,
  };
}
