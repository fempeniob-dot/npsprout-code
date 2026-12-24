import { prisma } from '@/lib/db';

/**
 * NP Inbox — the practice owner's own view of the mail that arrives at their
 * provisioned mailbox (lynkaro.com), rendered Gmail-style in-app.
 *
 * Source of truth is MailgunInboundMessage routed to the user's
 * OutreachProvisionedMailbox. NP read/archive/reply state lives in the
 * npReadAt / npArchivedAt / npRepliedAt columns so it is independent of the
 * admin processing trail.
 */

export type NpInboxFilter = 'all' | 'unread' | 'archived';

export interface NpMailbox {
  id: string;
  address: string | null;
  status: string;
  live: boolean; // domain receiving + inbound route proven
}

export interface NpInboxMessage {
  id: string;
  fromName: string | null;
  fromEmail: string;
  toAddress: string;
  subject: string;
  snippet: string;
  body: string;
  html: string | null;
  receivedAt: string;
  readAt: string | null;
  archivedAt: string | null;
  repliedAt: string | null;
  attachmentCount: number;
}

const snippet = (s: string) => (s || '').replace(/\s+/g, ' ').trim().slice(0, 200);

/** Resolve the user's provisioned mailbox and whether it can actually receive mail. */
export async function getNpMailbox(userId: string): Promise<NpMailbox | null> {
  const box = await prisma.outreachProvisionedMailbox.findUnique({
    where: { userId },
    include: { domain: true },
  });
  if (!box) return null;
  const live = !!(
    box.status === 'active' &&
    box.emailAddress &&
    box.domain &&
    box.domain.status === 'active' &&
    box.domain.receivingEnabled &&
    box.domain.inboundRouteVerified
  );
  return { id: box.id, address: box.emailAddress, status: box.status, live };
}

/**
 * The address generated websites should publish as the practice's contact email:
 * the provisioned mailbox when it can actually receive mail, otherwise null so
 * callers fall back to the member's own email. Keeps all public contact flowing
 * into the NP Inbox.
 */
export async function getPublicPracticeEmail(userId: string): Promise<string | null> {
  const box = await getNpMailbox(userId);
  return box && box.live && box.address ? box.address : null;
}

function toMsg(m: {
  id: string;
  senderName: string | null;
  senderEmail: string;
  recipientEmail: string;
  subject: string;
  strippedText: string | null;
  bodyText: string;
  bodyHtmlSanitized: string | null;
  receivedAt: Date;
  npReadAt: Date | null;
  npArchivedAt: Date | null;
  npRepliedAt: Date | null;
  attachmentCount: number;
}, fallbackTo: string | null): NpInboxMessage {
  const text = m.strippedText || m.bodyText || '';
  return {
    id: m.id,
    fromName: m.senderName,
    fromEmail: m.senderEmail,
    toAddress: m.recipientEmail || fallbackTo || '',
    subject: m.subject || '(no subject)',
    snippet: snippet(text),
    body: text.slice(0, 40000),
    html: m.bodyHtmlSanitized || null,
    receivedAt: m.receivedAt.toISOString(),
    readAt: m.npReadAt ? m.npReadAt.toISOString() : null,
    archivedAt: m.npArchivedAt ? m.npArchivedAt.toISOString() : null,
    repliedAt: m.npRepliedAt ? m.npRepliedAt.toISOString() : null,
    attachmentCount: m.attachmentCount || 0,
  };
}

const MSG_SELECT = {
  id: true,
  senderName: true,
  senderEmail: true,
  recipientEmail: true,
  subject: true,
  strippedText: true,
  bodyText: true,
  bodyHtmlSanitized: true,
  receivedAt: true,
  npReadAt: true,
  npArchivedAt: true,
  npRepliedAt: true,
  attachmentCount: true,
} as const;

/** List the user's inbox messages, newest first. */
export async function listNpInbox(
  userId: string,
  opts: { filter?: NpInboxFilter; q?: string; limit?: number } = {},
): Promise<{ mailbox: NpMailbox | null; messages: NpInboxMessage[] }> {
  const mailbox = await getNpMailbox(userId);
  if (!mailbox) return { mailbox: null, messages: [] };

  const filter = opts.filter || 'all';
  const q = (opts.q || '').trim();
  const where: Record<string, unknown> = { outreachMailboxId: mailbox.id };
  if (filter === 'unread') { where.npReadAt = null; where.npArchivedAt = null; }
  else if (filter === 'archived') where.npArchivedAt = { not: null };
  else where.npArchivedAt = null;

  if (q) {
    where.OR = [
      { senderEmail: { contains: q.toLowerCase() } },
      { senderName: { contains: q, mode: 'insensitive' } },
      { subject: { contains: q, mode: 'insensitive' } },
      { bodyText: { contains: q, mode: 'insensitive' } },
    ];
  }

  const rows = await prisma.mailgunInboundMessage.findMany({
    where: where as never,
    orderBy: { receivedAt: 'desc' },
    take: Math.min(opts.limit || 60, 100),
    select: MSG_SELECT,
  });
  return { mailbox, messages: rows.map((r) => toMsg(r, mailbox.address)) };
}

/** One message by id, scoped to the user's mailbox. Returns null if not theirs. */
export async function getNpMessage(userId: string, id: string): Promise<NpInboxMessage | null> {
  const mailbox = await getNpMailbox(userId);
  if (!mailbox) return null;
  const row = await prisma.mailgunInboundMessage.findFirst({
    where: { id, outreachMailboxId: mailbox.id },
    select: MSG_SELECT,
  });
  return row ? toMsg(row, mailbox.address) : null;
}

/** Count messages the owner has not yet opened (for the notification bell). */
export async function npUnreadCount(userId: string): Promise<number> {
  const mailbox = await getNpMailbox(userId);
  if (!mailbox) return 0;
  return prisma.mailgunInboundMessage.count({
    where: { outreachMailboxId: mailbox.id, npReadAt: null, npArchivedAt: null },
  });
}

/** Mark a message read (idempotent). */
export async function markNpRead(userId: string, id: string): Promise<boolean> {
  const mailbox = await getNpMailbox(userId);
  if (!mailbox) return false;
  const res = await prisma.mailgunInboundMessage.updateMany({
    where: { id, outreachMailboxId: mailbox.id, npReadAt: null },
    data: { npReadAt: new Date() },
  });
  return res.count > 0 || true;
}
