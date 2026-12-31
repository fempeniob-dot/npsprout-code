export const dynamic = 'force-dynamic';

import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { getInboxFlags } from '@/lib/messaging/flags';
import { receiveTwilioSms, recordInboundSms, recordMissedCall } from '@/lib/messaging/inbound';
import { isMadeUpNumber, pretendTextsEnabled, refuseNextPretendText, signPretendWebhook } from '@/lib/messaging/providers/simulated';
import { toE164, verifyTwilioSignature } from '@/lib/messaging/twilio';

type Input = {
  channel?: string; from?: string; body?: string; missedCall?: boolean; hoursAgo?: number; handling?: string; crisis?: boolean;
  failNext?: boolean; rateLimitNext?: boolean; status?: string;
};
const NEW_PATIENT = 'Hi! Do you take Aetna? I\'m a new patient.', CRISIS = 'I can\'t do this anymore. I don\'t want to be here.';
const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Goes through the same signature check and the same code as a real webhook, for the member's own pretend number. */
async function pretendWebhook(params: Record<string, string>) {
  const url = 'https://pretend.localhost/api/webhooks/twilio/sms';
  if (!verifyTwilioSignature(url, params, signPretendWebhook(url, params))) throw new Error('The pretend signature was refused.');
  return receiveTwilioSms(params);
}

/** Pretend texting: any signed-in member, on their own pretend number. */
async function pretendTexts(userId: string, from: string, input: Input) {
  const number = await prisma.msgPhoneNumber.findUnique({ where: { userId }, select: { number: true, provider: true } });
  if (number?.provider !== 'simulated') return refuse('Connect a test number first.', 409);
  if (input.failNext || input.rateLimitNext) {
    refuseNextPretendText(number.number, input.rateLimitNext ? 'rate_limit' : 'fail');
    return NextResponse.json({ ok: true });
  }
  if (input.status !== undefined) {
    if (!['sent', 'delivered', 'undelivered', 'failed'].includes(input.status)) return refuse('Unknown delivery status.', 400);
    const last = await prisma.msgMessage.findFirst({
      where: { direction: 'outbound', providerSid: { startsWith: 'SMpretend' }, conversation: { userId } },
      orderBy: { createdAt: 'desc' },
      select: { providerSid: true, conversationId: true },
    });
    if (!last?.providerSid) return refuse('Send a text first.', 409);
    const failed = input.status === 'undelivered' || input.status === 'failed';
    await pretendWebhook({ MessageSid: last.providerSid, MessageStatus: input.status, ...(failed ? { ErrorCode: '30008' } : {}) });
    return NextResponse.json({ ok: true, conversationId: last.conversationId });
  }
  const id = crypto.randomUUID();
  if (input.missedCall ?? !(input.body || input.crisis)) {
    await recordMissedCall({ userId, fromNumber: from, toNumber: number.number, providerSid: `sim-call-${id}`, occurredAt: new Date(Date.now() - 60_000) });
  }
  const body = String(input.body || (input.crisis ? CRISIS : NEW_PATIENT)).slice(0, 1600);
  const r = await pretendWebhook({ MessageSid: `SMpretend-in-${id}`, SmsStatus: 'received', From: from, To: number.number, Body: body });
  if (!r.ok) return refuse(r.reason, 400);
  if (input.handling === 'ai') await prisma.msgConversation.update({ where: { id: r.conversationId }, data: { handling: 'ai' } });
  return NextResponse.json({ ok: true, conversationId: r.conversationId });
}

/**
 * POST /api/messaging/simulate { channel?: 'sms'|'fb'|'wa', from?, body?, missedCall?: boolean, hoursAgo?: number }
 * Test hook while no channel is connected. Writes only to the signed-in person's own threads, for made-up 555-01 numbers.
 * Admins only, except sms in pretend mode (`pretendTextsEnabled`), which any member may use after connecting a test number.
 * There, body 'STOP' or 'START' works like the real thing, `failNext` / `rateLimitNext` refuse the next reply,
 * and `status` ('sent' | 'delivered' | 'undelivered' | 'failed') plays a delivery report for the newest text sent.
 *  - sms (default): plays a missed call followed by the caller's text.
 *  - fb / wa: opens a Messenger / WhatsApp thread whose last inbound message is `hoursAgo` old
 *    (default 30, i.e. past the 24-hour window) so the IN-02 rule can be exercised. For WhatsApp a
 *    sample approved template is created if the practice has none yet.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (freeUserPreviewActive(session)) return refuse('Changes cannot be saved in preview mode.', 403);

  const raw: unknown = await req.json().catch(() => null);
  const input = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Input;
  const from = input.from ? toE164(String(input.from)) : '+15550101234';
  const madeUp = !!from && isMadeUpNumber(from);
  if (pretendTextsEnabled() && getInboxFlags().sms && (input.channel ?? 'sms') === 'sms') {
    return madeUp ? pretendTexts(userId, from, input) : refuse('Use a made-up 555-01 number.', 400);
  }

  const me = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (me?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  // A real person's number must never get a made-up message, and above all no made-up START.
  if (!madeUp) return refuse('Use a made-up 555-01 number.', 400);

  if (input.channel === 'fb' || input.channel === 'wa') {
    const channel = input.channel;
    const hoursAgo = Number.isFinite(input.hoursAgo) ? Math.max(0, Number(input.hoursAgo)) : 30;
    const receivedAt = new Date(Date.now() - hoursAgo * 3600 * 1000);
    const phone = channel === 'wa' ? '+15550107788' : `fb:${from.replace(/\D/g, '')}`;
    const contact = await prisma.msgContact.upsert({
      where: { userId_phone: { userId, phone } },
      update: {},
      create: { userId, phone, name: channel === 'wa' ? 'Ana R.' : 'Chris B.', leadSource: channel, smsConsent: 'unknown' },
    });
    const conversation = await prisma.msgConversation.create({
      data: { userId, contactId: contact.id, channel, lastMessageAt: receivedAt, unreadCount: 1 },
    });
    const body = (input.body || (channel === 'wa' ? 'Hola, ¿tienen citas el lunes?' : 'Thanks, see you Tuesday!')).slice(0, 1600);
    await prisma.$transaction([
      prisma.msgMessage.create({
        data: { conversationId: conversation.id, direction: 'inbound', kind: 'message', body, authorType: 'contact', providerSid: `sim-${channel}-${Date.now()}`, deliveryStatus: 'received', createdAt: receivedAt },
      }),
      prisma.msgConversation.update({ where: { id: conversation.id }, data: { lastPreview: body.slice(0, 160) } }),
    ]);
    if (channel === 'wa') {
      const existing = await prisma.msgWaTemplate.count({ where: { userId, status: 'approved' } });
      if (existing === 0) {
        await prisma.msgWaTemplate.create({
          data: {
            userId,
            name: 'appointment_follow_up',
            language: 'en_US',
            category: 'UTILITY',
            body: 'Hi {{1}}, this is {{2}}. We have an opening for you — reply here or book online and we will confirm.',
          },
        });
      }
    }
    return NextResponse.json({ ok: true, conversationId: conversation.id });
  }

  const number = await prisma.msgPhoneNumber.findUnique({ where: { userId }, select: { number: true } });
  const to = number?.number || '+15550100000';
  const stamp = Date.now();

  if (input.missedCall !== false && !input.crisis) {
    await recordMissedCall({ userId, fromNumber: from, toNumber: to, providerSid: `sim-call-${stamp}`, occurredAt: new Date(stamp - 60_000) });
  }
  const r = await recordInboundSms({
    userId,
    fromNumber: from,
    toNumber: to,
    body: (input.body || (input.crisis ? CRISIS : NEW_PATIENT)).slice(0, 1600),
    providerSid: `sim-sms-${stamp}`,
  });
  if (!r.ok) return NextResponse.json({ error: r.reason }, { status: 400 });
  // IN-06 test hook: open the thread as AI-handled so the take-over switch can be exercised.
  if (input.handling === 'ai') await prisma.msgConversation.update({ where: { id: r.conversationId }, data: { handling: 'ai' } });
  return NextResponse.json({ ok: true, conversationId: r.conversationId });
}
