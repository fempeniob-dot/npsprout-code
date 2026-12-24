import { NextRequest, NextResponse } from 'next/server';
import { demoteBouncedEmail } from '@/lib/lead-search/found-contacts';
import { prisma } from '@/lib/db';
import { verifyMailgunSignature } from '@/lib/mailgun/inbound';
import { emailHash, normalizeEmail, isValidEmail } from '@/lib/outreach/rules';
import { suppressFactsForEmails, type SuppressionStatus } from '@/lib/coref/verify';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Mailgun delivery-event webhook (permanent failures + spam complaints).
 *
 * POST /api/webhooks/mailgun/events  (JSON: { signature, 'event-data' })
 *
 * Authenticated by the Mailgun signature only (allow-listed in proxy.ts). A hard bounce or a
 * complaint marks the outreach email, adds the address to the GLOBAL do-not-email list and
 * writes the outcome onto every lead fact with that address, so no member emails it again.
 *   200 → handled or ignored · 406 → bad signature/payload (stop retrying) · 503 → no signing key
 */
type EventData = {
  event?: string;
  severity?: string;
  recipient?: string;
  reason?: string;
  message?: { headers?: Record<string, string | undefined> };
  'delivery-status'?: { message?: string; description?: string; code?: number | string };
};

function bounceText(e: EventData): string {
  const d = e['delivery-status'] ?? {};
  const text = [d.code, d.message || d.description || e.reason].filter((x) => x !== undefined && x !== '').join(' ');
  return (text || 'Permanent delivery failure').slice(0, 300);
}

async function markOutreachEmail(recipient: string, messageId: string | null, status: SuppressionStatus, reason: string): Promise<{ isTest: boolean } | null> {
  const ids = messageId ? [...new Set([messageId, `<${messageId.replace(/^<|>$/g, '')}>`, messageId.replace(/^<|>$/g, '')])] : [];
  const row =
    (ids.length ? await prisma.outreachEmail.findFirst({ where: { providerMessageId: { in: ids } }, select: { id: true, isTest: true, bouncedAt: true } }) : null) ??
    (await prisma.outreachEmail.findFirst({ where: { recipientEmail: recipient, sentAt: { not: null } }, orderBy: { sentAt: 'desc' }, select: { id: true, isTest: true, bouncedAt: true } }));
  if (!row) return null;
  if (status === 'bounced') {
    await prisma.outreachEmail.update({ where: { id: row.id }, data: { status: 'bounced', bouncedAt: row.bouncedAt ?? new Date(), bounceReason: reason } });
    // Retire the bounced address on the contact and fall back to the next found one.
    if (!row.isTest) await demoteBouncedEmail(recipient, reason);
  }
  return { isTest: row.isTest };
}

export async function POST(req: NextRequest) {
  let body: { signature?: { timestamp?: string; token?: string; signature?: string }; 'event-data'?: EventData };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid payload.' }, { status: 406 });
  }

  const sig = verifyMailgunSignature({ timestamp: body.signature?.timestamp, token: body.signature?.token, signature: body.signature?.signature });
  if (!sig.ok) {
    if (sig.reason === 'no_key') return NextResponse.json({ error: 'Delivery events are not configured.' }, { status: 503 });
    console.warn('[mailgun/events] rejected', sig.reason);
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 406 });
  }

  const e = body['event-data'] ?? {};
  const event = (e.event ?? '').toLowerCase();
  const status: SuppressionStatus | null =
    event === 'failed' && (e.severity ?? '').toLowerCase() === 'permanent' ? 'bounced' : event === 'complained' ? 'complained' : null;
  const recipient = e.recipient ? normalizeEmail(e.recipient) : '';
  if (!status || !isValidEmail(recipient)) return NextResponse.json({ ok: true, ignored: event || 'unknown' });

  try {
    const reason = status === 'bounced' ? bounceText(e) : 'Marked as spam by the recipient';
    const outreach = await markOutreachEmail(recipient, e.message?.headers?.['message-id'] ?? null, status, reason);
    // A bounce on a member's own test send says nothing about the lead pool.
    if (outreach?.isTest) return NextResponse.json({ ok: true, test: true });

    const hash = emailHash(recipient);
    const existing = await prisma.emailSuppression.findFirst({ where: { userId: null, emailHash: hash }, select: { id: true } });
    if (!existing) {
      await prisma.emailSuppression.create({ data: { userId: null, emailHash: hash, email: recipient, reason: status === 'bounced' ? 'bounce' : 'complaint' } });
    }
    const facts = await suppressFactsForEmails([recipient], status);
    console.info('[mailgun/events]', status, { matchedOutreach: Boolean(outreach), facts });
    return NextResponse.json({ ok: true, status, facts });
  } catch (err) {
    console.error('[mailgun/events] failed', err);
    return NextResponse.json({ error: 'Temporary failure.' }, { status: 500 });
  }
}
