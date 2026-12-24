/**
 * Inbound → mailbox routing (spec §11).
 *
 * Runs AFTER an inbound message is persisted by the existing Mailgun webhook.
 * It matches the message's RECIPIENT address to a provisioned mailbox and
 * stamps `outreachMailboxId` + `outreachRouting` on the message. It is purely
 * additive (never alters the existing 200/406/503 webhook semantics), fully
 * idempotent, and NEVER routes by sender.
 */
import { prisma } from '@/lib/db';

/** Lowercase, trim, and expand plus-tagged addresses to their base form. */
export function candidateAddresses(...raws: (string | null | undefined)[]): string[] {
  const out = new Set<string>();
  for (const raw of raws) {
    const s = String(raw || '').trim().toLowerCase();
    if (!s || !s.includes('@')) continue;
    // A persisted recipient may be a bare address; display-name forms are parsed
    // upstream. Guard anyway by extracting the last <...> if present.
    const angle = s.match(/<([^>]+)>/);
    const addr = (angle ? angle[1] : s).trim();
    if (!addr.includes('@')) continue;
    out.add(addr);
    const [local, domain] = addr.split('@');
    if (local.includes('+')) {
      const base = `${local.split('+')[0]}@${domain}`;
      if (base.includes('@') && base[0] !== '@') out.add(base);
    }
  }
  return [...out];
}

export type RoutingResult =
  | { routing: 'matched'; mailboxId: string; address: string }
  | { routing: 'unmatched_recipient' };

/**
 * Resolve and persist the mailbox routing for a single inbound message.
 * `recipientEmail` / `originalRecipient` come from the persisted message row.
 */
export async function routeInboundMessage(
  messageId: string,
  recipientEmail: string | null | undefined,
  originalRecipient?: string | null,
): Promise<RoutingResult> {
  const candidates = candidateAddresses(recipientEmail, originalRecipient);

  let matched: { id: string; emailAddress: string | null } | null = null;
  if (candidates.length > 0) {
    matched = await prisma.outreachProvisionedMailbox.findFirst({
      where: { status: 'active', emailAddress: { in: candidates } },
      select: { id: true, emailAddress: true },
    });
  }

  if (matched) {
    await prisma.mailgunInboundMessage.update({
      where: { id: messageId },
      data: { outreachMailboxId: matched.id, outreachRouting: 'matched' },
    });
    return { routing: 'matched', mailboxId: matched.id, address: matched.emailAddress || '' };
  }

  await prisma.mailgunInboundMessage.update({
    where: { id: messageId },
    data: { outreachMailboxId: null, outreachRouting: 'unmatched_recipient' },
  });
  return { routing: 'unmatched_recipient' };
}

/**
 * Detect a manual inbound delivery test for domain verification. When an admin
 * requests an inbound test for a domain, a token is stored on the domain; the
 * admin then sends a real email whose recipient local part or subject carries
 * that token. If we see it, mark the domain's inbound route proven.
 * Best-effort and idempotent; never throws.
 */
export async function detectInboundTest(message: {
  recipientEmail?: string | null;
  originalRecipient?: string | null;
  subject?: string | null;
}): Promise<{ matchedDomainId: string } | null> {
  try {
    const hay = [message.recipientEmail, message.originalRecipient, message.subject]
      .map((s) => String(s || '').toLowerCase())
      .join(' ');
    if (!hay.trim()) return null;
    const pending = await prisma.outreachDomain.findMany({
      where: { inboundTestToken: { not: null }, inboundTestPassedAt: null },
      select: { id: true, inboundTestToken: true },
    });
    for (const d of pending) {
      const tok = (d.inboundTestToken || '').toLowerCase();
      if (tok && hay.includes(tok)) {
        await prisma.outreachDomain.update({
          where: { id: d.id },
          data: { inboundRouteVerified: true, inboundTestPassedAt: new Date() },
        });
        return { matchedDomainId: d.id };
      }
    }
  } catch {
    /* detection is best-effort */
  }
  return null;
}
