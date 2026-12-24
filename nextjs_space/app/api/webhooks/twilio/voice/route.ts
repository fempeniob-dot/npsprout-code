export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { readTwilioWebhook, EMPTY_TWIML } from '@/lib/messaging/webhook';
import { claimWebhookEvent, recordMissedCall, resolvePracticeByNumber } from '@/lib/messaging/inbound';

const MISSED: Record<string, 'missed' | 'declined' | 'abandoned'> = {
  'no-answer': 'missed',
  busy: 'declined',
  failed: 'missed',
  canceled: 'abandoned',
};

/**
 * POST /api/webhooks/twilio/voice — Twilio call status callback (or <Dial> action).
 * Records unanswered calls so the caller's next text opens a "Missed call" thread.
 */
export async function POST(req: NextRequest) {
  const parsed = await readTwilioWebhook(req);
  if (!parsed.ok) {
    console.warn('[twilio/voice] rejected', parsed.reason);
    return NextResponse.json({ error: parsed.reason }, { status: 403 });
  }
  const p = parsed.params;
  const status = (p.DialCallStatus || p.CallStatus || '').toLowerCase();
  const outcome = MISSED[status];
  const sid = p.CallSid;
  if (!outcome || !sid) return new NextResponse(EMPTY_TWIML, { headers: { 'Content-Type': 'text/xml' } });
  if (!(await claimWebhookEvent(`call:${sid}:${status}`, 'voice', { From: p.From, To: p.To, status }))) {
    return new NextResponse(EMPTY_TWIML, { headers: { 'Content-Type': 'text/xml' } });
  }
  const practice = await resolvePracticeByNumber(p.To || '');
  if (practice) {
    try {
      await recordMissedCall({ userId: practice.userId, fromNumber: p.From || '', toNumber: p.To || '', providerSid: sid, outcome });
    } catch (e) {
      console.error('[twilio/voice] failed', e);
      return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
  }
  return new NextResponse(EMPTY_TWIML, { headers: { 'Content-Type': 'text/xml' } });
}
