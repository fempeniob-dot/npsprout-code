import { prisma } from '@/lib/db';
import { Prisma } from '@prisma/client';
import { deliveryFrom, smsProblem, toE164 } from './twilio';
import { flagCrisis } from './alerts';
import { getInboxFlags } from './flags';
import { isCrisisOrEmergency } from './member-inbound';
import { pretendTextsEnabled } from './providers/simulated';

/**
 * Inbound side of the messaging core: missed calls and incoming texts.
 * Both entry points are idempotent on the provider's event id so webhook
 * retries never duplicate a message or a call.
 */

const MISSED_CALL_TAG = 'missed_call';
/** A reply within this window of a missed call is treated as the caller texting back. */
const MISSED_CALL_LINK_HOURS = 48;
/** Each server has one database connection. Wait for it longer than the usual 2 seconds, but answer within the 15 seconds that Twilio waits. */
const PATIENT = { maxWait: 6_000, timeout: 6_000 };

const isDuplicate = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

/**
 * When two transactions wait for each other, the database stops one of them. Nothing of that one is saved, so it runs again.
 * `orSlow`: also when it waited too long. Prisma has a code for some of these; for others only the database's own code is in the message.
 */
export async function againIfStopped<T>(work: () => Promise<T>, orSlow = false): Promise<T> {
  for (let tries = 1; ; tries++) {
    try {
      return await work();
    } catch (e) {
      const code = e instanceof Prisma.PrismaClientKnownRequestError ? e.code : e instanceof Error ? /code: "(\w{5})"/.exec(e.message)?.[1] : null;
      const again = ['P2034', '40P01', '40001', ...(orSlow ? ['P2028', '57014'] : [])];
      if (tries >= 4 || !code || !again.includes(code)) throw e;
    }
  }
}

export type InboundResult = { ok: true; conversationId: string; duplicate?: boolean } | { ok: false; reason: string };

/** Record a provider event once; returns false when it was already processed. Only a status and an error code are kept, never a number, a name or a text. */
export async function claimWebhookEvent(eventKey: string, kind: 'sms' | 'voice', payload: Record<string, unknown> = {}) {
  const kept = Object.fromEntries(['status', 'code'].filter((k) => payload[k] !== undefined).map((k) => [k, String(payload[k])]));
  try {
    await prisma.msgWebhookEvent.create({ data: { eventKey, kind, payload: kept } });
    return true;
  } catch (e) {
    if (isDuplicate(e)) return false;
    throw e;
  }
}

/** Which practice owns the dialed/texted number. A pretend number counts only in pretend mode, and a real one only outside it. */
export async function resolvePracticeByNumber(toNumber: string) {
  const to = toE164(toNumber);
  if (!to) return null;
  const row = await prisma.msgPhoneNumber.findUnique({ where: { number: to }, select: { userId: true, number: true, provider: true } });
  return row && (row.provider === 'simulated') === pretendTextsEnabled() ? { userId: row.userId, number: row.number } : null;
}

/** `own` holds this number; `contact` is who it belongs to now. They differ after the member joined two contacts (IN-03), maybe more than once. */
async function upsertContact(userId: string, phone: string, leadSource?: string) {
  const where = { userId_phone: { userId, phone } };
  let own = await prisma.msgContact.findUnique({ where });
  if (!own) {
    try {
      own = await prisma.msgContact.create({ data: { userId, phone, leadSource: leadSource ?? 'sms' } });
    } catch (e) {
      // Another text from the same new number was a moment earlier.
      own = isDuplicate(e) ? await prisma.msgContact.findUnique({ where }) : null;
      if (!own) throw e;
    }
  }
  let contact = own;
  for (let step = 0; contact.mergedIntoId && step < 20; step++) {
    const next = await prisma.msgContact.findFirst({ where: { id: contact.mergedIntoId, userId } });
    if (!next) break;
    contact = next;
  }
  return { own, contact };
}

/**
 * Record a consent change on the contact and keep the event (IN-04 / CORE-07). Returns whether it was recorded.
 * An opt-out is also saved on every contact that this one was joined into. Changing a row holds it, and only then do we read where it
 * belongs: a join (`mergeThreads`) holds the same rows, so it is either saved already and seen here, or it waits and then sees this opt-out.
 * `onlyFrom`: only while the contact still has this consent, so a STOP that arrives at the same moment is never overwritten.
 * `eventKey`: only once for this provider event, so a repeated delivery does not undo what the person texted since.
 */
export async function setConsent(
  contactId: string,
  state: 'opted_in' | 'opted_out',
  source: 'keyword' | 'first_text' | 'staff' | 'web',
  at = new Date(),
  note?: string | null,
  opts: { onlyFrom?: string; eventKey?: string | null } = {},
): Promise<boolean> {
  try {
    return await againIfStopped(
      () =>
        prisma.$transaction(async (tx) => {
          if (opts.eventKey) await tx.msgWebhookEvent.create({ data: { eventKey: opts.eventKey, kind: 'sms', payload: {} } });
          const saved = new Set<string>();
          let next: string | null = contactId;
          let userId: string | undefined;
          while (next && !saved.has(next)) {
            const id: string = next;
            const changed = await tx.msgContact.updateMany({ where: { id, userId, ...(opts.onlyFrom ? { smsConsent: opts.onlyFrom } : {}) }, data: { smsConsent: state, smsConsentAt: at } });
            if (!changed.count) break;
            saved.add(id);
            await tx.msgConsentEvent.create({ data: { contactId: id, channel: 'sms', state, source, note: note ?? null, at } });
            if (state !== 'opted_out') break;
            const now = await tx.msgContact.findUnique({ where: { id }, select: { userId: true, mergedIntoId: true } });
            userId = now?.userId;
            next = now?.mergedIntoId ?? null;
          }
          return saved.size > 0;
        }, PATIENT),
      state === 'opted_out',
    );
  } catch (e) {
    if (opts.eventKey && isDuplicate(e)) return false;
    throw e;
  }
}

/** Twilio's standard words, checked in its documentation on 2026-12-31. */
const STOP_WORDS = ['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'REVOKE', 'OPTOUT'];
const START_WORDS = ['START', 'UNSTOP'];

/**
 * The whole text must be the word. For STOP, signs around it and "opt out" or "stop all" in two words also count: a person who
 * wants no texts must never be missed. START must be the bare word, and YES does not lift a STOP, because it is also an ordinary answer.
 */
export function smsKeyword(body: string): { choice: 'stop' | 'start'; word: string } | null {
  const text = (body || '').normalize('NFKC').toUpperCase();
  const stop = text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/^(OPT|STOP)[\s-]+(OUT|ALL)$/, '$1$2');
  if (STOP_WORDS.includes(stop)) return { choice: 'stop', word: stop };
  const start = text.trim();
  return START_WORDS.includes(start) ? { choice: 'start', word: start } : null;
}

/** Did this person text STOP, with no START since? Then staff cannot allow texts again. After a join we no longer know which number wrote what, so any STOP counts. */
export async function stoppedByThePerson(contactId: string): Promise<boolean> {
  const [joined, words] = await Promise.all([
    prisma.msgContact.count({ where: { mergedIntoId: contactId } }),
    prisma.msgConsentEvent.findMany({ where: { contactId, source: 'keyword' }, orderBy: { at: 'desc' }, select: { state: true } }),
  ]);
  return (joined ? words : words.slice(0, 1)).some((w) => w.state === 'opted_out');
}

/**
 * Save what the person asked for. This happens before the message is saved and on its own, so a STOP counts even when the rest fails.
 * STOP from any joined number blocks the contact. START lifts it only from the number that our texts go to.
 */
async function recordChoice(people: Awaited<ReturnType<typeof upsertContact>>, asked: NonNullable<ReturnType<typeof smsKeyword>>, sid: string | null, at: Date) {
  const { own, contact } = people;
  const note = `Texted ${asked.word}`;
  const eventKey = sid ? `sms-consent:${sid}` : null;
  if (asked.choice === 'stop') {
    await setConsent(own.id, 'opted_out', 'keyword', at, note, { eventKey });
    return;
  }
  await setConsent(own.id, 'opted_in', 'keyword', at, note, { eventKey });
  if (own.id !== contact.id) await setConsent(contact.id, 'opted_in', 'keyword', at, note, { onlyFrom: 'unknown' });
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
  const { contact } = await upsertContact(input.userId, from, 'missed_call');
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
 *
 * The event, the thread and the message are saved together or not at all: after a failure the provider's
 * next try starts again, and of two simultaneous deliveries the second waits for the first and then stops.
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
  const sid = input.providerSid || null;

  const already = async () => {
    const dupe = sid ? await prisma.msgMessage.findUnique({ where: { providerSid: sid }, select: { conversationId: true } }) : null;
    return dupe ? { ok: true as const, conversationId: dupe.conversationId, duplicate: true } : null;
  };
  const dupe = await already();
  if (dupe) return dupe;

  const people = await upsertContact(input.userId, from, 'sms');
  const { contact } = people;

  // STOP / START keywords (CORE-07 lite): record consent; Twilio handles the carrier reply.
  const asked = smsKeyword(body);
  if (asked) await recordChoice(people, asked, sid, receivedAt);
  // Texting the practice first is the caller's own opt-in to a reply. It never lifts an opt-out.
  else if (contact.smsConsent === 'unknown') await setConsent(contact.id, 'opted_in', 'first_text', receivedAt, 'Texted the practice first', { onlyFrom: 'unknown' });

  const crisis = isCrisisOrEmergency(body);
  let conversationId: string;
  try {
    conversationId = await prisma.$transaction(async (tx) => {
      if (sid) await tx.msgWebhookEvent.create({ data: { eventKey: `sms:${sid}`, kind: 'sms', payload: {} } });
      // Holds the contact until the end, so two texts at the same moment do not open two threads.
      await tx.msgContact.update({ where: { id: contact.id }, data: { updatedAt: new Date() } });

      const openThreads = await tx.msgConversation.findMany({
        where: { userId: input.userId, contactId: contact.id, status: 'open' },
        orderBy: { lastMessageAt: 'desc' },
      });
      // Prefer the open SMS thread; a merged thread that carries SMS counts (IN-03).
      let conversation = openThreads.find((t) => t.channel === 'sms') ?? openThreads.find((t) => t.channels.includes('sms')) ?? null;

      if (!conversation) {
        const since = new Date(receivedAt.getTime() - MISSED_CALL_LINK_HOURS * 3600 * 1000);
        const recentCall = await tx.msgCall.findFirst({
          where: { userId: input.userId, fromNumber: from, outcome: { not: 'answered' }, occurredAt: { gte: since }, conversationId: null },
          orderBy: { occurredAt: 'desc' },
        });
        conversation = await tx.msgConversation.create({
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
          await tx.msgCall.update({ where: { id: recentCall.id }, data: { conversationId: conversation.id, contactId: contact.id } });
          if (!contact.leadSource || contact.leadSource === 'sms') {
            await tx.msgContact.update({ where: { id: contact.id }, data: { leadSource: 'missed_call' } });
          }
        }
      }

      await tx.msgMessage.create({
        data: {
          conversationId: conversation.id,
          direction: 'inbound',
          kind: 'message',
          body,
          channel: conversation.channels.length > 0 ? 'sms' : null,
          authorType: 'contact',
          providerSid: sid,
          deliveryStatus: 'received',
          createdAt: receivedAt,
        },
      });
      await tx.msgConversation.update({
        where: { id: conversation.id },
        data: {
          lastMessageAt: receivedAt,
          lastPreview: body.slice(0, 160),
          unreadCount: { increment: 1 },
          status: 'open',
          // Saved together with the message, so the thread is marked even when the alert below fails.
          ...(crisis ? { crisisAt: receivedAt, tags: conversation.tags.includes('crisis') ? conversation.tags : [...conversation.tags, 'crisis'] } : {}),
          // Replies follow the latest inbound channel on merged threads.
          ...(conversation.channels.length > 0 && conversation.channel !== 'sms' ? { channel: 'sms' } : {}),
        },
      });
      return conversation.id;
    }, PATIENT);
  } catch (e) {
    const saved = isDuplicate(e) ? await already() : null;
    if (saved) return saved;
    throw e;
  }

  // IN-07: crisis language stops the AI, tags the thread and alerts every registered phone.
  if (crisis) {
    try {
      await flagCrisis(conversationId, '', new Date(receivedAt.getTime() + 1));
    } catch (e) {
      console.error('[messaging] crisis alert failed', e instanceof Error ? e.name : 'error');
    }
  }

  return { ok: true, conversationId };
}

type SmsStatus = NonNullable<ReturnType<typeof deliveryFrom>>;
/** What each status may still change. Statuses can arrive late or in any order, and "delivered" is final. */
const MAY_CHANGE: Record<SmsStatus, string[]> = { sent: ['queued'], failed: ['queued', 'sent'], delivered: ['queued', 'sent', 'failed'] };
const statusKey = (sid: string, status: SmsStatus) => `sms-status:${sid}:${status}`;

/** Every attempt to send has its own `sid`, so a late status for an earlier attempt finds nothing to change. */
async function applyStatus(sid: string, status: SmsStatus, code?: string) {
  await prisma.msgMessage.updateMany({
    where: { providerSid: sid, direction: 'outbound', deliveryStatus: { in: MAY_CHANGE[status] } },
    data: { deliveryStatus: status, error: status === 'failed' ? smsProblem(code) : null },
  });
}

/** A delivery report for a text we sent. It is kept first, because it can arrive before the reply has saved its `sid`: `applyEarlyStatus` then finds it. */
export async function recordSmsStatus(sid: string, rawStatus: string, errorCode?: string | null) {
  const status = deliveryFrom(rawStatus);
  if (!status) return;
  const code = errorCode && /^\d{5}$/.test(errorCode) ? errorCode : undefined;
  await claimWebhookEvent(statusKey(sid, status), 'sms', { status, code });
  await applyStatus(sid, status, code);
}

/** Call this after saving the `sid` of a sent text. */
export async function applyEarlyStatus(sid: string) {
  const order: SmsStatus[] = ['sent', 'failed', 'delivered'];
  const events = await prisma.msgWebhookEvent.findMany({ where: { eventKey: { in: order.map((s) => statusKey(sid, s)) } }, select: { eventKey: true, payload: true } });
  for (const status of order) {
    const event = events.find((e) => e.eventKey === statusKey(sid, status));
    if (event) await applyStatus(sid, status, (event.payload as { code?: string } | null)?.code);
  }
}

/**
 * Everything Twilio sends to /api/webhooks/twilio/sms, after its signature was checked: incoming texts and delivery reports.
 * While texts are switched off, only a STOP is saved.
 */
export async function receiveTwilioSms(p: Record<string, string>): Promise<InboundResult> {
  const sid = p.MessageSid || p.SmsSid || null;
  const status = (p.MessageStatus || p.SmsStatus || '').toLowerCase();
  // An incoming text always has a Body, even an empty one. A delivery report never has.
  if (p.Body === undefined && status && status !== 'received' && status !== 'receiving') {
    if (sid) await recordSmsStatus(sid, status, p.ErrorCode);
    return { ok: false, reason: 'Delivery report' };
  }
  const practice = await resolvePracticeByNumber(p.To || '');
  if (!practice) {
    console.warn('[twilio/sms] no practice has this number');
    return { ok: false, reason: 'Unknown number' };
  }
  if (!getInboxFlags().sms) {
    const asked = smsKeyword(p.Body || '');
    const from = toE164(p.From);
    if (from && asked?.choice === 'stop') await recordChoice(await upsertContact(practice.userId, from, 'sms'), asked, sid, new Date());
    return { ok: false, reason: 'Texting is not available yet.' };
  }
  return recordInboundSms({ userId: practice.userId, fromNumber: p.From || '', toNumber: p.To || '', body: p.Body || '', providerSid: sid });
}
