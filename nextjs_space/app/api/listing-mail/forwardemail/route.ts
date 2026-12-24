export const dynamic = 'force-dynamic';

import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { LISTING_MAIL_DOMAIN, ingestInbound, normalizeAddress, parseRaw, type ParsedMail } from '@/lib/listings/mailbox';
import { routeOutreachInbound } from '@/lib/outreach/inbox';
import { markInboundMailLive } from '@/lib/outreach/reply-address';
import { verifyForwardEmailSignature } from '@/lib/mail/forward-email';

/**
 * Inbound mail for the listings domain from Forward Email (catch-all `*` + named member aliases -> webhook).
 * Body: Forward Email's parsed-message JSON ({ raw, recipients, session, from, subject, text, html, messageId, ... }).
 * Auth: X-Webhook-Signature (HMAC-SHA256 of the body with FORWARD_EMAIL_WEBHOOK_KEY) or ?key=LISTING_MAIL_SECRET.
 * Forward Email retries non-200 responses for days, so unknown recipients still get 200 (they are stored unmatched).
 */
const MAX_BODY = 25 * 1024 * 1024;

function keyOk(given: string | null) {
  const expected = process.env.LISTING_MAIL_SECRET?.trim();
  if (!expected || !given) return false;
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function addressList(v: unknown): string[] {
  if (!v) return [];
  if (Array.isArray(v)) return v.flatMap(addressList);
  if (typeof v === 'string') return v.split(/[\s,]+/).filter(Boolean);
  if (typeof v === 'object' && v && 'address' in v) return [String((v as { address: unknown }).address || '')];
  if (typeof v === 'object' && v && 'value' in v) return addressList((v as { value: unknown }).value);
  return [];
}

/** Uses the raw RFC 822 message when present (same parser as the Cloudflare route), else the parsed fields. */
async function toParsed(body: any): Promise<ParsedMail> {
  if (typeof body?.raw === 'string' && body.raw) {
    try { return await parseRaw(body.raw); } catch (e) { console.warn('[listing-mail forwardemail] raw parse failed, using parsed fields', e); }
  }
  const from = body?.from?.value?.[0] || {};
  const headers = body?.headers && typeof body.headers === 'object' ? body.headers : {};
  return {
    from: String(from.address || ''),
    fromName: from.name ? String(from.name) : null,
    to: addressList(body?.to)[0] || null,
    subject: String(body?.subject || ''),
    text: String(body?.text || ''),
    html: typeof body?.html === 'string' ? body.html : '',
    messageId: body?.messageId ? String(body.messageId) : null,
    inReplyTo: body?.inReplyTo ? String(body.inReplyTo) : null,
    references: Array.isArray(body?.references) ? body.references.join(' ') : (body?.references ? String(body.references) : null),
    autoSubmitted: !!headers['auto-submitted'] && !/^no$/i.test(String(headers['auto-submitted'])),
  };
}

export async function POST(req: NextRequest) {
  const hasWebhookKey = !!process.env.FORWARD_EMAIL_WEBHOOK_KEY?.trim();
  if (!hasWebhookKey && !process.env.LISTING_MAIL_SECRET?.trim()) {
    return NextResponse.json({ error: 'Listings mail is not configured' }, { status: 503 });
  }
  const rawBody = await req.text();
  if (rawBody.length > MAX_BODY) return NextResponse.json({ error: 'Message too large' }, { status: 413 });
  const signed = hasWebhookKey && verifyForwardEmailSignature(rawBody, req.headers.get('x-webhook-signature'));
  if (!signed && !keyOk(req.nextUrl.searchParams.get('key'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: any;
  try { body = JSON.parse(rawBody); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  try {
    const parsed = await toParsed(body);
    // Envelope recipients are authoritative (the To header can list other people). Only our domain is handled.
    const envelope = [...addressList(body?.recipients), ...addressList(body?.session?.recipient)];
    const candidates = envelope.length ? envelope : [parsed.to || ''];
    const recipients = [...new Set(candidates.map(normalizeAddress))].filter((a) => a.endsWith(`@${LISTING_MAIL_DOMAIN}`));
    // Header From (the directory's own domain) beats the envelope sender, which is often a bounce address.
    const from = parsed.from || normalizeAddress(String(body?.session?.sender || ''));

    const results: Array<Record<string, unknown>> = [];
    for (const to of recipients) {
      const outreach = await routeOutreachInbound({ ...parsed, to, from, source: 'forwardemail' });
      if (outreach) {
        results.push({ to, kind: 'outreach', matched: outreach.reply.matchMethod !== 'none', duplicate: outreach.duplicate });
        continue;
      }
      const { message, matched, duplicate } = await ingestInbound({
        to, from, fromName: parsed.fromName, subject: parsed.subject, text: parsed.text, html: parsed.html, messageId: parsed.messageId, source: 'forwardemail',
      }) as Awaited<ReturnType<typeof ingestInbound>> & { duplicate?: boolean };
      if (!matched) console.warn('[listing-mail forwardemail] no mailbox for', message.toAddress);
      results.push({ to, kind: 'listings', matched, duplicate: !!duplicate, codes: message.codes.length });
    }
    if (recipients.length) await markInboundMailLive();
    return NextResponse.json({ ok: true, results });
  } catch (e: any) {
    console.error('[listing-mail forwardemail]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}
