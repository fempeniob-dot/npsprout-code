import { prisma } from '@/lib/db';
import { Prisma } from '@prisma/client';
import { toE164 } from './twilio';
import { detectCrisis, flagCrisis } from './alerts';

/**
 * Inbound side of the messaging core: missed calls and incoming texts.
 * Both entry points are idempotent on the provider's event id so webhook
 * retries never duplicate a message or a call.
 */

const MISSED_CALL_TAG = 'missed_call';
/** A reply within this window of a missed call is treated as the caller texting back. */
const MISSED_CALL_LINK_HOURS = 48;

export type InboundResult = { ok: true; conversationId: string; duplicate?: boolean } | { ok: false; reason: string };

/** Record a provider event once; returns false when it was already processed. */
export async function claimWebhookEvent(eventKey: string, kind: 'sms' | 'voice', payload?: Record<string, unknown>) {
  try {
    await prisma.msgWebhookEvent.create({ data: { eventKey, kind, payload: (payload ?? undefined) as Prisma.InputJsonValue | undefined } });
    return true;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return false;
    throw e;
  }
}

/** Which practice owns the dialed/texted number. */
export async function resolvePracticeByNumber(toNumber: string) {
  const to = toE164(toNumber);
  if (!to) return null;
  return prisma.msgPhoneNumber.findUnique({ where: { number: to }, select: { userId: true, number: true } });
}

async function upsertContact(userId: string, phone: string, leadSource?: string) {
  const existing = await prisma.msgContact.findUnique({ where: { userId_phone: { userId, phone } } });
  if (existing) {
    // A handle merged into another contact (IN-03) routes to the primary contact.
    if (existing.mergedIntoId) {
      const primary = await prisma.msgContact.findUnique({ where: { id: existing.mergedIntoId } });
      if (primary) return primary;
    }
    return existing;
  }
  return prisma.msgContact.create({ data: { userId, phone, leadSource: leadSource ?? 'sms' } });
}

/** Record a consent change on the contact and keep the event (IN-04 / CORE-07). */
export async function setConsent(contactId: string, state: 'opted_in' | 'opted_out', source: 'keyword' | 'first_text' | 'staff' | 'web', at = new Date(), note?: string | null) {
  await prisma.$transaction([
    prisma.msgContact.update({ where: { id: contactId }, data: { smsConsent: state, smsConsentAt: at } }),
    prisma.msgConsentEvent.create({ data: { contactId, channel: 'sms', state, source, note: note ?? null, at } }),
  ]);
}

/**
 * A call the practice did not answer. Creates the Contact and remembers the
 * call so the caller's next text opens a thread tagged "Missed call".
 * Text-back sending itself is MC-04 and is not wired here yet.
 */
export async function recordMissedCall(input: {
  userId: string;
  fromNumber: string;
  toNumber: string;
  providerSid?: string | null;
  outcome?: 'missed' | 'declined' | 'abandoned';
  occurredAt?: Date;
}) {
  const from = toE164(input.fromNumber);
  const to = toE164(input.toNumber) ?? input.toNumber;
  if (!from) return null;
  const contact = await upsertContact(input.userId, from, 'missed_call');
  return prisma.msgCall.create({
    data: {
      userId: input.userId,
      contactId: contact.id,
      fromNumber: from,
      toNumber: to,
      providerSid: input.providerSid ?? null,
      outcome: input.outcome ?? 'missed',
      occurredAt: input.occurredAt ?? new Date(),
    },
  });
}

/**
 * An incoming text. Finds (or opens) the contact's open SMS thread; when a
 * recent unanswered call from the same number exists, the thread is tagged
 * "Missed call" and carries the call time.
 */
export async function recordInboundSms(input: {
  userId: string;
  fromNumber: string;
  toNumber: string;
  body: string;
  providerSid?: string | null;
  receivedAt?: Date;
}): Promise<InboundResult> {
  const from = toE164(input.fromNumber);
  if (!from) return { ok: false, reason: 'Unreadable sender number' };
  const body = (input.body || '').trim();
  const receivedAt = input.receivedAt ?? new Date();

  if (input.providerSid) {
    const dupe = await prisma.msgMessage.findUnique({ where: { providerSid: input.providerSid }, select: { conversationId: true } });
    if (dupe) return { ok: true, conversationId: dupe.conversationId, duplicate: true };
  }

  const contact = await upsertContact(input.userId, from, 'sms');

  // STOP / START keywords (CORE-07 lite): record consent; Twilio handles the carrier reply.
  const kw = body.toUpperCase();
  if (['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT'].includes(kw)) {
    await setConsent(contact.id, 'opted_out', 'keyword', receivedAt, `Texted ${kw}`);
  } else if (['START', 'YES', 'UNSTOP'].includes(kw)) {
    await setConsent(contact.id, 'opted_in', 'keyword', receivedAt, `Texted ${kw}`);
  } else if (contact.smsConsent === 'unknown') {
    // Texting the practice first is the caller's own opt-in to a reply.
    await setConsent(contact.id, 'opted_in', 'first_text', receivedAt, 'Texted the practice first');
  }

  const openThreads = await prisma.msgConversation.findMany({
    where: { userId: input.userId, contactId: contact.id, status: 'open' },
    orderBy: { lastMessageAt: 'desc' },
  });
  // Prefer the open SMS thread; a merged thread that carries SMS counts (IN-03).
  let conversation =
    openThreads.find((t) => t.channel === 'sms') ?? openThreads.find((t) => t.channels.includes('sms')) ?? null;

  if (!conversation) {
    const since = new Date(receivedAt.getTime() - MISSED_CALL_LINK_HOURS * 3600 * 1000);
    const recentCall = await prisma.msgCall.findFirst({
      where: { userId: input.userId, fromNumber: from, outcome: { not: 'answered' }, occurredAt: { gte: since }, conversationId: null },
      orderBy: { occurredAt: 'desc' },
    });
    conversation = await prisma.msgConversation.create({
      data: {
        userId: input.userId,
        contactId: contact.id,
        channel: 'sms',
        tags: recentCall ? [MISSED_CALL_TAG] : [],
        missedCallAt: recentCall?.occurredAt ?? null,
        textBackAt: recentCall?.textBackAt ?? null,
        lastMessageAt: receivedAt,
      },
    });
    if (recentCall) {
      await prisma.msgCall.update({ where: { id: recentCall.id }, data: { conversationId: conversation.id, contactId: contact.id } });
      if (!contact.leadSource || contact.leadSource === 'sms') {
        await prisma.msgContact.update({ where: { id: contact.id }, data: { leadSource: 'missed_call' } });
      }
    }
  }

  await prisma.$transaction([
    prisma.msgMessage.create({
      data: {
        conversationId: conversation.id,
        direction: 'inbound',
        kind: 'message',
        body,
        channel: conversation.channels.length > 0 ? 'sms' : null,
        authorType: 'contact',
        providerSid: input.providerSid ?? null,
        deliveryStatus: 'received',
        createdAt: receivedAt,
      },
    }),
    prisma.msgConversation.update({
      where: { id: conversation.id },
      data: {
        lastMessageAt: receivedAt,
        lastPreview: body.slice(0, 160),
        unreadCount: { increment: 1 },
        status: 'open',
        // Replies follow the latest inbound channel on merged threads.
        ...(conversation.channels.length > 0 && conversation.channel !== 'sms' ? { channel: 'sms' } : {}),
      },
    }),
  ]);

  // IN-07: crisis language stops the AI, tags the thread and alerts every registered phone.
  if (detectCrisis(body)) {
    try {
      await flagCrisis(conversation.id, body, receivedAt);
    } catch (e) {
      console.error('[messaging] crisis alert failed', (e as Error)?.message);
    }
  }

  return { ok: true, conversationId: conversation.id };
}
