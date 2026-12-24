import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { putObject } from '@/lib/s3';
import { getBucketConfig } from '@/lib/aws-config';
import { sanitizeEmailHtml } from '@/lib/outreach/inbox';
import { routeInboundMessage, detectInboundTest } from '@/lib/outreach-mailbox/routing';
import { bridgeInboundToOutreachInbox } from '@/lib/outreach-mailbox/inbox-bridge';

/**
 * Mailgun inbound email ingestion (Phase 1 of the Outreach Email System).
 *
 * Mailgun POSTs inbound mail (multipart/form-data) to the webhook route. We
 * verify the request signature with the account-wide WEBHOOK SIGNING KEY
 * (NOT the outbound sending API key), reject stale/replayed requests, then
 * persist the message, its attachments (bytes to private cloud storage) and a
 * processing event trail. Only durable persistence yields an HTTP 200 so
 * Mailgun's retry behaviour stays correct.
 */

const SIGNATURE_FRESHNESS_SECONDS = 15 * 60; // reject timestamps older than 15 min
const DEFAULT_MAX_SIZE_MB = 25;

export type MailgunConfigStatus = {
  enabled: boolean;
  signingKeyConfigured: boolean;
  maxSizeMb: number;
};

export function mailgunConfig(): MailgunConfigStatus {
  return {
    enabled: (process.env.MAILGUN_INBOUND_ENABLED ?? '').toLowerCase() === 'true',
    signingKeyConfigured: !!(process.env.MAILGUN_WEBHOOK_SIGNING_KEY ?? '').trim(),
    maxSizeMb: maxSizeMb(),
  };
}

/** Ingestion is live only when explicitly enabled AND a signing key is present. */
export function mailgunConfigured(): boolean {
  const c = mailgunConfig();
  return c.enabled && c.signingKeyConfigured;
}

export function maxSizeMb(): number {
  const n = Number(process.env.MAILGUN_INBOUND_MAX_SIZE_MB);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_MAX_SIZE_MB;
}

export function maxSizeBytes(): number {
  return Math.round(maxSizeMb() * 1024 * 1024);
}

export type SignatureResult = { ok: true } | { ok: false; reason: 'missing' | 'stale' | 'mismatch' | 'no_key' };

/**
 * Verify a Mailgun inbound signature: HMAC-SHA256(timestamp + token) keyed by
 * the webhook signing key, hex-encoded, compared in constant time. Also rejects
 * stale timestamps (replay window).
 */
export function verifyMailgunSignature(args: {
  timestamp?: string | null;
  token?: string | null;
  signature?: string | null;
}): SignatureResult {
  const key = (process.env.MAILGUN_WEBHOOK_SIGNING_KEY ?? '').trim();
  if (!key) return { ok: false, reason: 'no_key' };
  const timestamp = (args.timestamp ?? '').trim();
  const token = (args.token ?? '').trim();
  const signature = (args.signature ?? '').trim();
  if (!timestamp || !token || !signature) return { ok: false, reason: 'missing' };

  // Freshness / replay window.
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return { ok: false, reason: 'missing' };
  const skew = Math.abs(Math.floor(Date.now() / 1000) - ts);
  if (skew > SIGNATURE_FRESHNESS_SECONDS) return { ok: false, reason: 'stale' };

  const expected = crypto.createHmac('sha256', key).update(timestamp + token).digest('hex');
  // Constant-time compare; guard against length mismatch (timingSafeEqual throws).
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length) return { ok: false, reason: 'mismatch' };
  if (!crypto.timingSafeEqual(a, b)) return { ok: false, reason: 'mismatch' };
  return { ok: true };
}

/** Strip path components and unsafe characters from an attachment filename. */
export function safeFilename(name: string | null | undefined): string {
  const base = (name ?? '').split(/[\\/]/).pop() ?? '';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '_').slice(0, 180);
  return cleaned || 'attachment';
}

/** Parse the Mailgun 'from' header into display name + bare email. */
export function parseFrom(from: string): { name: string | null; email: string } {
  const raw = (from ?? '').trim();
  const m = raw.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: (m[1] || '').trim() || null, email: m[2].trim().toLowerCase() };
  return { name: null, email: raw.toLowerCase() };
}

export type RecordEventArgs = {
  correlationId: string;
  messageId?: string | null;
  eventType: string;
  stage?: string;
  status?: 'info' | 'success' | 'warning' | 'error';
  meta?: Record<string, unknown>;
  errorCode?: string;
  errorMessage?: string;
};

/** Append a processing event. Never throws — diagnostics must not break ingestion. */
export async function recordEvent(e: RecordEventArgs): Promise<void> {
  try {
    await prisma.mailgunInboundEvent.create({
      data: {
        correlationId: e.correlationId,
        messageId: e.messageId ?? null,
        eventType: e.eventType,
        stage: e.stage ?? '',
        status: e.status ?? 'info',
        meta: e.meta ? JSON.parse(JSON.stringify(e.meta)) : undefined,
        errorCode: e.errorCode ?? null,
        errorMessage: e.errorMessage ?? null,
      },
    });
  } catch (err) {
    console.error('[mailgun/inbound] failed to record event', err);
  }
}

export type InboundField = (name: string) => string | null;

export type InboundAttachment = {
  filename: string;
  mimeType: string;
  buffer: Buffer;
};

export type ProcessResult = {
  status: 'processed' | 'duplicate';
  messageId: string;
  correlationId: string;
  attachmentsStored: number;
  attachmentsSkipped: number;
};

/**
 * Persist a validated inbound message. Dedupes on the Mailgun Message-Id (or,
 * when absent, the webhook token). Stores attachment bytes in private cloud
 * storage. The message row is written first (status 'received') so nothing is
 * lost; status is advanced to 'processed' only after attachments are handled.
 */
export async function processInbound(args: {
  correlationId: string;
  field: InboundField;
  attachments: InboundAttachment[];
}): Promise<ProcessResult> {
  const { correlationId, field, attachments } = args;

  const providerMessageId = (field('Message-Id') || field('message-id') || '').trim() || null;
  const token = (field('token') || '').trim() || null;
  const dedupeKey = providerMessageId;

  // Idempotency: same Message-Id already ingested → duplicate (no re-persist).
  if (dedupeKey) {
    const existing = await prisma.mailgunInboundMessage.findUnique({ where: { providerMessageId: dedupeKey }, select: { id: true } });
    if (existing) {
      await recordEvent({ correlationId, messageId: existing.id, eventType: 'dedupe', stage: 'persist', status: 'warning', meta: { reason: 'duplicate_message_id' } });
      return { status: 'duplicate', messageId: existing.id, correlationId, attachmentsStored: 0, attachmentsSkipped: 0 };
    }
  } else if (token) {
    // No Message-Id: fall back to token replay-dedupe.
    const existing = await prisma.mailgunInboundMessage.findFirst({ where: { mailgunToken: token }, select: { id: true } });
    if (existing) {
      await recordEvent({ correlationId, messageId: existing.id, eventType: 'dedupe', stage: 'persist', status: 'warning', meta: { reason: 'duplicate_token' } });
      return { status: 'duplicate', messageId: existing.id, correlationId, attachmentsStored: 0, attachmentsSkipped: 0 };
    }
  }

  const fromHeader = field('from') || field('From') || '';
  const parsedFrom = parseFrom(fromHeader);
  const senderEmail = (field('sender') || parsedFrom.email || '').toLowerCase();
  const bodyHtml = field('body-html') || field('stripped-html') || null;
  const bodyText = field('body-plain') || field('stripped-text') || '';
  const tsNum = Number(field('timestamp'));

  let messageHeaders: unknown = null;
  const rawHeaders = field('message-headers');
  if (rawHeaders) {
    try { messageHeaders = JSON.parse(rawHeaders); } catch { messageHeaders = rawHeaders; }
  }

  const attTotalBytes = attachments.reduce((s, a) => s + a.buffer.length, 0);

  // Persist the message first (status 'received').
  const msg = await prisma.mailgunInboundMessage.create({
    data: {
      provider: 'mailgun',
      providerMessageId,
      correlationId,
      mailgunToken: token,
      senderEmail,
      senderName: parsedFrom.name,
      recipientEmail: (field('recipient') || field('To') || '').toLowerCase(),
      originalRecipient: field('recipient') || null,
      subject: field('subject') || '',
      bodyText,
      bodyHtml,
      bodyHtmlSanitized: bodyHtml ? sanitizeEmailHtml(bodyHtml) : null,
      strippedText: field('stripped-text') || null,
      messageHeaders: messageHeaders ? JSON.parse(JSON.stringify(messageHeaders)) : undefined,
      inReplyTo: field('In-Reply-To') || null,
      references: field('References') || null,
      attachmentCount: attachments.length,
      attachmentTotalBytes: attTotalBytes,
      mailgunTimestamp: Number.isFinite(tsNum) ? tsNum : null,
      processingStatus: 'received',
    },
    select: { id: true },
  });
  await recordEvent({ correlationId, messageId: msg.id, eventType: 'persisted', stage: 'persist', status: 'success', meta: { providerMessageId: providerMessageId ? 'present' : 'missing', attachmentCount: attachments.length } });

  // Store attachment bytes in private cloud storage.
  let stored = 0;
  let skipped = 0;
  const perFileCap = maxSizeBytes();
  const { folderPrefix } = getBucketConfig();
  for (const att of attachments) {
    const safe = safeFilename(att.filename);
    if (att.buffer.length > perFileCap) {
      skipped++;
      await prisma.mailgunInboundAttachment.create({
        data: { messageId: msg.id, filename: safe, mimeType: att.mimeType, fileSize: att.buffer.length, storagePath: '', scanStatus: 'skipped_too_large' },
      });
      await recordEvent({ correlationId, messageId: msg.id, eventType: 'attachment_stored', stage: 'storage', status: 'warning', meta: { filename: safe, reason: 'too_large', bytes: att.buffer.length } });
      continue;
    }
    const hash = crypto.createHash('sha256').update(att.buffer).digest('hex');
    const key = `${folderPrefix}mailgun-inbound/${msg.id}/${hash.slice(0, 12)}-${safe}`;
    try {
      await putObject(att.buffer, key, att.mimeType);
      await prisma.mailgunInboundAttachment.create({
        data: { messageId: msg.id, filename: safe, mimeType: att.mimeType, fileSize: att.buffer.length, storagePath: key, contentHash: hash, scanStatus: 'stored' },
      });
      stored++;
      await recordEvent({ correlationId, messageId: msg.id, eventType: 'attachment_stored', stage: 'storage', status: 'success', meta: { filename: safe, bytes: att.buffer.length } });
    } catch (err) {
      await prisma.mailgunInboundAttachment.create({
        data: { messageId: msg.id, filename: safe, mimeType: att.mimeType, fileSize: att.buffer.length, storagePath: '', contentHash: hash, scanStatus: 'error' },
      });
      await recordEvent({ correlationId, messageId: msg.id, eventType: 'attachment_stored', stage: 'storage', status: 'error', errorMessage: err instanceof Error ? err.message : 'upload failed', meta: { filename: safe } });
    }
  }

  await prisma.mailgunInboundMessage.update({
    where: { id: msg.id },
    data: { processingStatus: 'processed', processedAt: new Date() },
  });
  await recordEvent({ correlationId, messageId: msg.id, eventType: 'processed', stage: 'finalize', status: 'success', meta: { attachmentsStored: stored, attachmentsSkipped: skipped } });

  // Outreach routing (Phase 2) — additive, best-effort. Resolve the recipient to
  // a provisioned mailbox and detect any pending inbound delivery test. Never
  // affects the webhook's HTTP status or the existing inbound pipeline.
  try {
    const recipientEmail = (field('recipient') || field('To') || '').toLowerCase();
    const originalRecipient = field('recipient') || null;
    const route = await routeInboundMessage(msg.id, recipientEmail, originalRecipient);
    await recordEvent({ correlationId, messageId: msg.id, eventType: 'outreach_routed', stage: 'finalize', status: route.routing === 'matched' ? 'success' : 'info', meta: { routing: route.routing, mailboxId: route.routing === 'matched' ? route.mailboxId : undefined } });
    // Bridge a matched reply into the member's Outreach Inbox (contact matching +
    // pipeline). Best-effort, idempotent; never affects the webhook HTTP status.
    if (route.routing === 'matched') {
      try {
        const bridged = await bridgeInboundToOutreachInbox(msg.id);
        await recordEvent({ correlationId, messageId: msg.id, eventType: 'outreach_inbox_bridged', stage: 'finalize', status: bridged.bridged ? 'success' : 'info', meta: bridged.bridged ? { replyId: bridged.replyId, duplicate: bridged.duplicate } : { reason: bridged.reason } });
      } catch (bridgeErr) {
        await recordEvent({ correlationId, messageId: msg.id, eventType: 'outreach_inbox_bridged', stage: 'finalize', status: 'warning', errorMessage: bridgeErr instanceof Error ? bridgeErr.message : 'bridge_failed' });
      }
    }
    const test = await detectInboundTest({ recipientEmail, originalRecipient, subject: field('subject') || '' });
    if (test) {
      await recordEvent({ correlationId, messageId: msg.id, eventType: 'inbound_test_passed', stage: 'admin', status: 'success', meta: { domainId: test.matchedDomainId } });
    }
  } catch (err) {
    await recordEvent({ correlationId, messageId: msg.id, eventType: 'outreach_routed', stage: 'finalize', status: 'warning', errorMessage: err instanceof Error ? err.message : 'routing_failed' });
  }

  return { status: 'processed', messageId: msg.id, correlationId, attachmentsStored: stored, attachmentsSkipped: skipped };
}
