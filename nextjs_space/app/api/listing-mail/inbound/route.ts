export const dynamic = 'force-dynamic';

import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { ingestInbound, parseRaw } from '@/lib/listings/mailbox';
import { routeOutreachInbound } from '@/lib/outreach/inbox';
import { markInboundMailLive } from '@/lib/outreach/reply-address';

/**
 * Inbound mail for the listings domain, posted by the Cloudflare Email Worker (catch-all route).
 * Body: { to, from, raw, encoding?: 'base64' | 'text' }  Header: x-listing-mail-secret.
 */
const MAX_RAW = 12 * 1024 * 1024;

function secretOk(given: string | null) {
  const expected = process.env.LISTING_MAIL_SECRET;
  if (!expected || !given) return false;
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  if (!process.env.LISTING_MAIL_SECRET) return NextResponse.json({ error: 'Listings mail is not configured' }, { status: 503 });
  if (!secretOk(req.headers.get('x-listing-mail-secret'))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const body = await req.json().catch(() => null);
    const raw = typeof body?.raw === 'string' ? body.raw : '';
    if (!raw) return NextResponse.json({ error: 'raw is required' }, { status: 400 });
    if (raw.length > MAX_RAW) return NextResponse.json({ error: 'Message too large' }, { status: 413 });
    const bytes = body?.encoding === 'text' ? raw : new Uint8Array(Buffer.from(raw, 'base64'));
    const parsed = await parseRaw(bytes);
    // The envelope recipient from Cloudflare is authoritative (the To header can list other people).
    const to = String(body?.to || parsed.to || '');
    const from = String(body?.from || parsed.from || '');
    // Outreach reply addresses share the catch-all domain; they are routed to the member's Inbox.
    const outreach = await routeOutreachInbound({ ...parsed, to, from, source: 'cloudflare' });
    if (outreach) {
      return NextResponse.json({ ok: true, kind: 'outreach', matched: outreach.reply.matchMethod !== 'none', duplicate: outreach.duplicate });
    }
    const { message, matched, duplicate } = await ingestInbound({
      to, from: String(body?.from || parsed.from || ''), fromName: parsed.fromName, subject: parsed.subject, text: parsed.text, html: parsed.html, messageId: parsed.messageId, source: 'cloudflare',
    }) as Awaited<ReturnType<typeof ingestInbound>> & { duplicate?: boolean };
    if (!matched) console.warn('[listing-mail] no mailbox for', message.toAddress);
    // Any real message through the worker proves the catch-all delivers: outreach Reply-To can switch over.
    await markInboundMailLive();
    return NextResponse.json({ ok: true, matched, duplicate: !!duplicate, codes: message.codes.length });
  } catch (e: any) {
    console.error('[listing-mail inbound]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}
