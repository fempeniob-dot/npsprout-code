export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { readTwilioWebhook, EMPTY_TWIML } from '@/lib/messaging/webhook';
import { receiveTwilioSms } from '@/lib/messaging/inbound';

/**
 * POST /api/webhooks/twilio/sms — Twilio "A message comes in" webhook, and the delivery reports for texts we sent.
 * Stores the text on the caller's open thread (tagged "Missed call" when a
 * recent unanswered call from the same number exists). Replies with empty
 * TwiML so Twilio sends nothing automatically. A 500 means nothing is lost: the same delivery can be repeated.
 */
export async function POST(req: NextRequest) {
  const parsed = await readTwilioWebhook(req);
  if (!parsed.ok) {
    console.warn('[twilio/sms] rejected', parsed.reason);
    return NextResponse.json({ error: parsed.reason }, { status: 403 });
  }
  try {
    await receiveTwilioSms(parsed.params);
  } catch (e) {
    // Only the kind of error: a database error can hold the number and the text.
    console.error('[twilio/sms] failed', e instanceof Error ? e.name : 'error');
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
  return new NextResponse(EMPTY_TWIML, { headers: { 'Content-Type': 'text/xml' } });
}
