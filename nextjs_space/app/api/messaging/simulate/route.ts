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
import { connectedAccount } from '@/lib/messaging/channels';
import { metaMessageKey, withCurrentContact } from '@/lib/messaging/member-inbound';
import { pretendMetaEnabled, pretendPersonFor, refuseNextPretendMeta, setPretendTemplates, signPretendMeta } from '@/lib/messaging/providers/simulated-meta';
import { parseWebhook, verifySignature } from '@/lib/brand-voice/meta';
import { receiveMetaEvents } from '@/lib/brand-voice/inbound';
import { attemptKey, receiveWhatsApp, sentKey } from '@/lib/messaging/whatsapp';

type Input = {
  channel?: string; from?: string; body?: string; missedCall?: boolean; hoursAgo?: number; handling?: string; crisis?: boolean;
  failNext?: boolean; rateLimitNext?: boolean; status?: string; fromMetaInbox?: boolean; endToken?: boolean;
  unsureNext?: boolean; hideNumber?: boolean; templates?: string;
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

/** Pretend Messenger and Instagram: any signed-in member, on their own test account. Goes through the same signature check and the same code as a real webhook. */
async function pretendMeta(userId: string, channel: 'fb' | 'ig', input: Input) {
  const kind = channel === 'fb' ? 'facebook' : 'instagram';
  const account = connectedAccount(await prisma.brandVoiceChannel.findMany({ where: { userId, kind }, select: { id: true, kind: true, status: true, externalId: true } }), kind);
  if (!account?.externalId) return refuse('Connect a test account first.', 409);
  if (input.failNext || input.endToken) {
    refuseNextPretendMeta(account.externalId, input.endToken ? 'token_ended' : 'fail');
    return NextResponse.json({ ok: true });
  }
  const person = pretendPersonFor(account.externalId, String(input.from ?? 'first').slice(0, 40));
  const hoursAgo = Number.isFinite(input.hoursAgo) ? Math.min(Math.max(0, Number(input.hoursAgo)), 24 * 365) : 0;
  const typed = input.fromMetaInbox === true, mid = `m_pretend_in_${crypto.randomUUID()}`;
  const text = String(input.body || (input.crisis ? CRISIS : typed ? 'Yes, we do. You can book on our website.' : 'Hi! Are you taking new patients?')).slice(0, 2000);
  const raw = JSON.stringify({
    object: channel === 'fb' ? 'page' : 'instagram',
    entry: [{ id: account.externalId, messaging: [{ sender: { id: typed ? account.externalId : person }, recipient: { id: typed ? person : account.externalId }, timestamp: Date.now() - hoursAgo * 3600 * 1000, message: { mid, text, ...(typed ? { is_echo: true } : {}) } }] }],
  });
  const { header, key } = signPretendMeta(raw);
  if (!verifySignature(raw, header, key)) throw new Error('The pretend signature was refused.');
  const { saved } = await receiveMetaEvents(parseWebhook(JSON.parse(raw)));
  const message = saved ? await prisma.msgMessage.findUnique({ where: { providerSid: metaMessageKey(account.id, person, mid) }, select: { conversationId: true } }) : null;
  return message ? NextResponse.json({ ok: true, conversationId: message.conversationId }) : refuse('The test message was not saved. Try again.', 500);
}

/** Pretend WhatsApp: any signed-in member, on their own test number, through the same signature check and the same code as a real webhook. */
async function pretendWhatsApp(userId: string, from: string, input: Input) {
  const account = connectedAccount(await prisma.brandVoiceChannel.findMany({ where: { userId, kind: 'whatsapp' }, select: { id: true, kind: true, status: true, externalId: true } }), 'whatsapp');
  if (!account?.externalId) return refuse('Connect a test number first.', 409);
  const numberId = account.externalId;
  if (input.failNext || input.endToken || input.unsureNext) {
    refuseNextPretendMeta(numberId, input.endToken ? 'token_ended' : input.unsureNext ? 'unsure' : 'fail');
    return NextResponse.json({ ok: true });
  }
  if (input.templates !== undefined) {
    if (input.templates !== 'all' && input.templates !== 'none' && input.templates !== 'one_withdrawn') return refuse('Unknown template choice.', 400);
    setPretendTemplates(numberId, input.templates);
    return NextResponse.json({ ok: true });
  }
  const play = async (value: Record<string, unknown>) => {
    const raw = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'pretend', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: numberId }, ...value } }] }] });
    const { header, key } = signPretendMeta(raw);
    if (!verifySignature(raw, header, key)) throw new Error('The pretend signature was refused.');
    return receiveWhatsApp(JSON.parse(raw));
  };
  const now = Math.floor(Date.now() / 1000);
  if (input.status !== undefined) {
    if (!['sent', 'delivered', 'read', 'failed'].includes(input.status)) return refuse('Unknown delivery status.', 400);
    const [sent, unclear] = [sentKey(account.id, ''), attemptKey(account.id, '')];
    const last = await prisma.msgMessage.findFirst({
      where: { direction: 'outbound', OR: [{ providerSid: { startsWith: sent } }, { providerSid: { startsWith: unclear } }], conversation: { userId } },
      orderBy: { createdAt: 'desc' },
      select: { providerSid: true, conversationId: true },
    });
    if (!last?.providerSid) return refuse('Send a WhatsApp reply first.', 409);
    const settled = last.providerSid.startsWith(sent);
    const report = { id: settled ? last.providerSid.slice(sent.length) : `wamid.pretend-${crypto.randomUUID()}`, status: input.status, timestamp: String(now), ...(settled ? {} : { biz_opaque_callback_data: `np-reply:${last.providerSid.slice(unclear.length)}` }) };
    const saved = await play({ statuses: [{ ...report, ...(input.status === 'failed' ? { errors: [{ code: 131026 }] } : {}) }] });
    return saved ? NextResponse.json({ ok: true, conversationId: last.conversationId }) : refuse('The test report was not saved. Try again.', 500);
  }
  const hoursAgo = Number.isFinite(input.hoursAgo) ? Math.min(Math.max(0, Number(input.hoursAgo)), 24 * 365) : 0;
  const phone = from.replace(/\D/g, ''), user = pretendPersonFor(numberId, phone), id = `wamid.pretend-in-${crypto.randomUUID()}`;
  const known = input.hideNumber ? {} : { from: phone };
  const text = String(input.body || (input.crisis ? CRISIS : 'Hi! Are you taking new patients?')).slice(0, 4000);
  const saved = await play({
    contacts: [{ profile: { name: 'Taylor' }, user_id: user, ...(input.hideNumber ? {} : { wa_id: phone }) }],
    messages: [{ ...known, from_user_id: user, id, timestamp: String(now - Math.round(hoursAgo * 3600)), type: 'text', text: { body: text } }],
  });
  const message = saved ? await prisma.msgMessage.findUnique({ where: { providerSid: metaMessageKey(account.id, user, id) }, select: { conversationId: true } }) : null;
  return message ? NextResponse.json({ ok: true, conversationId: message.conversationId }) : refuse('The test message was not saved. Try again.', 500);
}

/**
 * POST /api/messaging/simulate { channel?: 'sms'|'fb'|'wa', from?, body?, missedCall?: boolean, hoursAgo?: number }
 * Test hook while no channel is connected. Writes only to the signed-in person's own threads, for made-up 555-01 numbers.
 * Admins only, except sms in pretend mode (`pretendTextsEnabled`), which any member may use after connecting a test number.
 * There, body 'STOP' or 'START' works like the real thing, `failNext` / `rateLimitNext` refuse the next reply,
 * and `status` ('sent' | 'delivered' | 'undelivered' | 'failed') plays a delivery report for the newest text sent.
 * In pretend mode with Messenger and Instagram on, any member may also use channel 'fb' or 'ig' after the "Test sign-in":
 * `body`, `hoursAgo` (0 when left out; 30 is past the 24 hours), `crisis`, `fromMetaInbox` (a reply typed in Meta's inbox), `from` (another
 * made-up person), and `failNext` / `endToken` (the next reply is refused, or the permission has ended).
 * In pretend mode with WhatsApp on, any member may also use channel 'wa' after the "Test sign-in": `body` ('STOP' too), `hoursAgo`, `crisis`,
 * `from` (another made-up number), `hideNumber` (the person hides their number), `failNext` / `endToken` / `unsureNext` (no clear answer),
 * `status` ('sent' | 'delivered' | 'read' | 'failed') for the newest reply, and `templates` ('all' | 'none' | 'one_withdrawn').
 *  - sms (default): plays a missed call followed by the caller's text.
 *  - fb / wa: opens a Messenger / WhatsApp thread whose last inbound message is `hoursAgo` old
 *    (default 30, i.e. past the 24-hour window) so the IN-02 rule can be exercised.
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

  if (pretendMetaEnabled() && getInboxFlags().meta && (input.channel === 'fb' || input.channel === 'ig')) return pretendMeta(userId, input.channel, input);

  if (pretendMetaEnabled() && getInboxFlags().whatsapp && input.channel === 'wa') {
    return madeUp ? pretendWhatsApp(userId, from, input) : refuse('Use a made-up 555-01 number.', 400);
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
    const body = (input.body || (channel === 'wa' ? 'Hola, ¿tienen citas el lunes?' : 'Thanks, see you Tuesday!')).slice(0, 1600);
    // The contact may have been joined into another one.
    const conversation = await withCurrentContact(userId, contact.id, async (tx, current) => {
      const opened = await tx.msgConversation.create({ data: { userId, contactId: current.id, channel, lastMessageAt: receivedAt, lastPreview: body.slice(0, 160), unreadCount: 1 } });
      await tx.msgMessage.create({
        data: { conversationId: opened.id, direction: 'inbound', kind: 'message', body, authorType: 'contact', providerSid: `sim-${channel}-${Date.now()}`, deliveryStatus: 'received', createdAt: receivedAt },
      });
      return opened;
    });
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
