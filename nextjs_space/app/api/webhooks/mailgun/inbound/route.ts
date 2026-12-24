import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  mailgunConfig,
  verifyMailgunSignature,
  processInbound,
  recordEvent,
  maxSizeBytes,
  type InboundAttachment,
} from '@/lib/mailgun/inbound';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Mailgun inbound email webhook.
 *
 * POST /api/webhooks/mailgun/inbound  (multipart/form-data from Mailgun routes)
 *
 * No login/JWT — authenticated by the Mailgun signature only (allow-listed in
 * proxy.ts). HTTP semantics follow Mailgun's retry rules:
 *   200 → durably persisted (stop retrying)
 *   406 → permanent reject (bad signature / disabled) — stop retrying
 *   503 → not configured (transient) — Mailgun may retry
 *   500 → transient processing failure — Mailgun retries
 */
export async function POST(req: NextRequest) {
  const correlationId = crypto.randomUUID();
  const cfg = mailgunConfig();

  // Ingestion disabled or no signing key → cannot validate; transient 503.
  if (!cfg.enabled || !cfg.signingKeyConfigured) {
    await recordEvent({
      correlationId,
      eventType: 'rejected',
      stage: 'ingest',
      status: 'warning',
      errorCode: 'not_configured',
      meta: { enabled: cfg.enabled, signingKeyConfigured: cfg.signingKeyConfigured },
    });
    return NextResponse.json({ error: 'Inbound email receiving is not configured.' }, { status: 503 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch (err) {
    await recordEvent({
      correlationId,
      eventType: 'rejected',
      stage: 'ingest',
      status: 'error',
      errorCode: 'bad_payload',
      errorMessage: err instanceof Error ? err.message : 'could not parse multipart body',
    });
    // Malformed payload is a permanent reject — retrying will not help.
    return NextResponse.json({ error: 'Invalid payload.' }, { status: 406 });
  }

  const field = (name: string): string | null => {
    const v = form.get(name);
    return typeof v === 'string' ? v : null;
  };

  await recordEvent({ correlationId, eventType: 'received', stage: 'ingest', status: 'info', meta: { recipient: field('recipient') || field('To') || null } });

  // Verify signature (constant-time) + freshness/replay window.
  const sig = verifyMailgunSignature({
    timestamp: field('timestamp'),
    token: field('token'),
    signature: field('signature'),
  });
  if (!sig.ok) {
    await recordEvent({
      correlationId,
      eventType: 'signature_failed',
      stage: 'validate',
      status: 'error',
      errorCode: sig.reason,
    });
    // Bad signature / stale / missing are permanent rejects for this request.
    const code = sig.reason === 'no_key' ? 503 : 406;
    return NextResponse.json({ error: 'Signature verification failed.' }, { status: code });
  }
  await recordEvent({ correlationId, eventType: 'signature_ok', stage: 'validate', status: 'success' });

  // Collect attachments as File entries; enforce aggregate + per-file size caps.
  const cap = maxSizeBytes();
  const attachments: InboundAttachment[] = [];
  let totalBytes = 0;
  try {
    for (const [key, value] of form.entries()) {
      // Mailgun names attachments 'attachment-1', 'attachment-2', ...
      const isAttachment = (key.startsWith('attachment-') || key === 'attachment') && typeof value !== 'string';
      if (!isAttachment) continue;
      const file = value as File;
      const buffer = Buffer.from(await file.arrayBuffer());
      totalBytes += buffer.length;
      if (totalBytes > cap * 4) {
        // Hard ceiling to protect memory; reject obviously oversized posts.
        await recordEvent({ correlationId, eventType: 'rejected', stage: 'ingest', status: 'error', errorCode: 'too_large', meta: { totalBytes } });
        return NextResponse.json({ error: 'Payload too large.' }, { status: 406 });
      }
      attachments.push({
        filename: file.name || 'attachment',
        mimeType: file.type || 'application/octet-stream',
        buffer,
      });
    }
  } catch (err) {
    await recordEvent({ correlationId, eventType: 'failed', stage: 'ingest', status: 'error', errorMessage: err instanceof Error ? err.message : 'attachment read failed' });
    return NextResponse.json({ error: 'Could not read attachments.' }, { status: 500 });
  }

  // Persist. Only a durable success returns 200.
  try {
    const result = await processInbound({ correlationId, field, attachments });
    return NextResponse.json(
      { ok: true, status: result.status, id: result.messageId, correlationId: result.correlationId },
      { status: 200 },
    );
  } catch (err) {
    await recordEvent({
      correlationId,
      eventType: 'failed',
      stage: 'persist',
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'processing failed',
    });
    // Transient — let Mailgun retry.
    return NextResponse.json({ error: 'Processing failed.' }, { status: 500 });
  }
}

// Convenience GET for a quick reachability check (no secrets revealed).
export async function GET() {
  const cfg = mailgunConfig();
  return NextResponse.json({
    endpoint: 'mailgun-inbound',
    method: 'POST',
    enabled: cfg.enabled,
    signingKeyConfigured: cfg.signingKeyConfigured,
    maxSizeMb: cfg.maxSizeMb,
  });
}
