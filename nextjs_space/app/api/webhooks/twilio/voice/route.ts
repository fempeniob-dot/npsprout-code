export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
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
 * The event is claimed last, so after a failure a repeat finishes the work. `providerSid` is unique, so a call is saved once.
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
  const saved = () => prisma.msgCall.findUnique({ where: { providerSid: sid }, select: { id: true } });
  try {
    const practice = await resolvePracticeByNumber(p.To || '');
    if (practice && !(await saved())) {
      try {
        await recordMissedCall({ userId: practice.userId, fromNumber: p.From || '', toNumber: p.To || '', providerSid: sid, outcome });
      } catch (e) {
        // Another delivery of this call can be a moment earlier.
        if (!(await saved())) throw e;
      }
    }
    await claimWebhookEvent(`call:${sid}:${status}`, 'voice', { status });
  } catch (e) {
    console.error('[twilio/voice] failed', e instanceof Error ? e.name : 'error');
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
  return new NextResponse(EMPTY_TWIML, { headers: { 'Content-Type': 'text/xml' } });
}
