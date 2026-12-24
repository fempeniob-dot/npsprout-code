export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { readTwilioWebhook, EMPTY_TWIML } from '@/lib/messaging/webhook';
import { claimWebhookEvent, recordInboundSms, resolvePracticeByNumber } from '@/lib/messaging/inbound';

/**
 * POST /api/webhooks/twilio/sms — Twilio "A message comes in" webhook.
 * Stores the text on the caller's open thread (tagged "Missed call" when a
 * recent unanswered call from the same number exists). Replies with empty
 * TwiML so Twilio sends nothing automatically.
 */
export async function POST(req: NextRequest) {
  const parsed = await readTwilioWebhook(req);
  if (!parsed.ok) {
    console.warn('[twilio/sms] rejected', parsed.reason);
    return NextResponse.json({ error: parsed.reason }, { status: 403 });
  }
  const p = parsed.params;
  const sid = p.MessageSid || p.SmsSid;
  if (sid && !(await claimWebhookEvent(`sms:${sid}`, 'sms', { From: p.From, To: p.To }))) {
    return new NextResponse(EMPTY_TWIML, { headers: { 'Content-Type': 'text/xml' } });
  }
  const practice = await resolvePracticeByNumber(p.To || '');
  if (!practice) {
    console.warn('[twilio/sms] no practice for number', p.To);
    return new NextResponse(EMPTY_TWIML, { headers: { 'Content-Type': 'text/xml' } });
  }
  try {
    await recordInboundSms({ userId: practice.userId, fromNumber: p.From || '', toNumber: p.To || '', body: p.Body || '', providerSid: sid || null });
  } catch (e) {
    console.error('[twilio/sms] failed', e);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
  return new NextResponse(EMPTY_TWIML, { headers: { 'Content-Type': 'text/xml' } });
}
