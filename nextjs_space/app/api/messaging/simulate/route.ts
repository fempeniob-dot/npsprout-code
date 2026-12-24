export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { recordInboundSms, recordMissedCall } from '@/lib/messaging/inbound';
import { toE164 } from '@/lib/messaging/twilio';

/**
 * POST /api/messaging/simulate { channel?: 'sms'|'fb'|'wa', from?, body?, missedCall?: boolean, hoursAgo?: number }
 * Test hook while no channel is connected. Admins only; writes only to the admin's own threads.
 *  - sms (default): plays a missed call followed by the caller's text.
 *  - fb / wa: opens a Messenger / WhatsApp thread whose last inbound message is `hoursAgo` old
 *    (default 30, i.e. past the 24-hour window) so the IN-02 rule can be exercised. For WhatsApp a
 *    sample approved template is created if the practice has none yet.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (me?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const input = (await req.json().catch(() => ({}))) as { channel?: string; from?: string; body?: string; missedCall?: boolean; hoursAgo?: number; handling?: string; crisis?: boolean };
  const from = toE164(input.from || '') || '+15550101234';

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
    body: (input.body || (input.crisis ? 'I can\'t do this anymore. I don\'t want to be here.' : 'Hi! Do you take Aetna? I\'m a new patient.')).slice(0, 1600),
    providerSid: `sim-sms-${stamp}`,
  });
  if (!r.ok) return NextResponse.json({ error: r.reason }, { status: 400 });
  // IN-06 test hook: open the thread as AI-handled so the take-over switch can be exercised.
  if (input.handling === 'ai') await prisma.msgConversation.update({ where: { id: r.conversationId }, data: { handling: 'ai' } });
  return NextResponse.json({ ok: true, conversationId: r.conversationId });
}
