/**
 * Inbound bridge: Mailgun inbound message → user-facing Outreach Inbox.
 *
 * Runs AFTER an inbound Mailgun message has been persisted and routed to a
 * provisioned mailbox (routing = 'matched'). It replays the message through the
 * existing Outreach inbox ingest pipeline (`ingestOutreachReply`), which handles
 * contact matching (plus-tag → thread → sender → domain), intent detection,
 * pipeline moves (warm / opt-out suppression / sequence stops) and the optional
 * forward-a-copy email — exactly as the legacy Cloudflare/Forward-Email path.
 *
 * Purely additive and best-effort: it NEVER changes the webhook's HTTP status,
 * never throws to the caller, and is idempotent (dedupes on the provider
 * Message-Id via the OutreachReply.messageId unique key).
 */
import { prisma } from '@/lib/db';
import { htmlToText } from '@/lib/listings/mailbox';
import { ensureOutreachMailbox } from '@/lib/outreach/reply-address';
import { ingestOutreachReply } from '@/lib/outreach/inbox';

export type BridgeResult =
  | { bridged: true; replyId: string; duplicate: boolean }
  | { bridged: false; reason: string };

/**
 * Bridge a single persisted, routed-as-matched Mailgun inbound message into the
 * member's Outreach Inbox. Safe to call more than once for the same message.
 */
export async function bridgeInboundToOutreachInbox(messageId: string): Promise<BridgeResult> {
  const msg = await prisma.mailgunInboundMessage.findUnique({
    where: { id: messageId },
    select: {
      id: true,
      outreachRouting: true,
      outreachMailboxId: true,
      senderEmail: true,
      senderName: true,
      recipientEmail: true,
      originalRecipient: true,
      subject: true,
      bodyText: true,
      bodyHtml: true,
      inReplyTo: true,
      references: true,
      providerMessageId: true,
      outreachMailbox: { select: { userId: true, status: true } },
    },
  });
  if (!msg) return { bridged: false, reason: 'message_not_found' };
  if (msg.outreachRouting !== 'matched' || !msg.outreachMailbox) return { bridged: false, reason: 'not_matched' };
  if (msg.outreachMailbox.status !== 'active') return { bridged: false, reason: 'mailbox_inactive' };

  const userId = msg.outreachMailbox.userId;
  // The member's legacy Outreach mailbox row is reused purely as the storage
  // owner for the reply (the Inbox queries replies by userId, not by mailbox).
  const box = await ensureOutreachMailbox(userId);

  const html = msg.bodyHtml || '';
  const text = msg.bodyText || (html ? htmlToText(html) : '');
  // The recipient carries the +<outreachEmailId> tag when the office replied to
  // our tagged Reply-To, which lets ingest match the exact email answered.
  const to = msg.originalRecipient || msg.recipientEmail || (box.address);

  const { reply, duplicate } = await ingestOutreachReply(
    { id: box.id, userId, forwardCopy: box.forwardCopy },
    {
      from: msg.senderEmail || '',
      fromName: msg.senderName || null,
      to,
      subject: msg.subject || '',
      text,
      html,
      messageId: msg.providerMessageId || msg.id,
      inReplyTo: msg.inReplyTo || null,
      references: msg.references || null,
      source: 'mailgun',
    },
  );
  return { bridged: true, replyId: reply.id, duplicate };
}
