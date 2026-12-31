import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { classifyByRules } from '@/lib/brand-voice/safety';
import { detectCrisis, flagCrisis } from './alerts';
import { toE164 } from './twilio';
import { isPretendId, pretendMetaEnabled } from './providers/simulated-meta';
import type { ThreadChannel, WidgetMessageView } from './channel-contracts';

/** Approved member-mode website chat greeting (no automated-assistant claim). */
export const MEMBER_WIDGET_GREETING = 'Hello. Write your question here. Please leave out health details.';

/** Approved 911 / 988 crisis alert text shown immediately in website chat on crisis/emergency match. */
export const MEMBER_CRISIS_NOTICE_TEXT =
  'If you are in danger, call 911 now. You can also call or text 988 to reach the Suicide and Crisis Lifeline. Help is available day and night.';

const EMAIL_RE =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const PHONE_CHARS_RE = /^[+\d().\s-]+$/;

export function channelKindToThreadChannel(kind: string): ThreadChannel {
  if (kind === 'website') return 'web';
  if (kind === 'facebook') return 'fb';
  if (kind === 'instagram') return 'ig';
  if (kind === 'whatsapp') return 'wa';
  return 'web';
}

/** Deterministic crisis / emergency check (zero AI calls). */
export function isCrisisOrEmergency(text: string): boolean {
  const clean = (text || '').trim();
  if (!clean) return false;
  const verdict = classifyByRules(clean);
  if (verdict.category === 'crisis' || verdict.category === 'emergency') return true;
  return detectCrisis(clean);
}

/** Strictly validates an away visitor's email address or phone number. */
export function parseVisitorContact(raw: unknown): { type: 'email'; value: string } | { type: 'phone'; value: string } | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 254) return null;
  if (trimmed.includes('@')) {
    if (/\s/.test(trimmed) || !EMAIL_RE.test(trimmed)) return null;
    return { type: 'email', value: trimmed.toLowerCase() };
  }
  if (!PHONE_CHARS_RE.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  const e164 = toE164(trimmed);
  return e164 ? { type: 'phone', value: e164 } : null;
}

type DbLike = typeof prisma | Prisma.TransactionClient;
/** Each server has one database connection. Wait for it longer than the usual 2 seconds. */
const PATIENT = { maxWait: 6_000, timeout: 6_000 };
const isDuplicate = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

/** Text the database can always save: without empty characters and broken halves of a character. */
const cleanText = (text: string) =>
  (text || '').trim().slice(0, 4000).replace(/\u0000/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD');

/** Meta's own time of the message. One that lies in the future, or cannot be read, becomes now, so it never keeps the 24 hours open for longer. */
function safeTime(at: Date | undefined): Date {
  const now = new Date();
  return at && at.getTime() > 0 && at <= now ? at : now;
}

/**
 * Messenger and Instagram: the key we save with each message. It names our account row and the person as that account knows them.
 * So a reply goes to the right person through the right account, also after contacts were joined or the practice moved to another Page.
 * It also keeps two practices apart when Meta gives both sides of one conversation the same message id.
 */
export const metaMessageKey = (accountId: string, personId: string, mid: string) => `meta:${accountId}:${encodeURIComponent(personId)}:${mid}`;
export function metaPersonOf(key: string | null | undefined): { accountId: string; personId: string } | null {
  const m = /^meta:([^:]+):([^:]+):/.exec(key ?? '');
  return m ? { accountId: m[1], personId: decodeURIComponent(m[2]) } : null;
}

/** A disconnected account is not used. A pretend account counts only in pretend mode, and a real one only outside it. */
export const accountUsable = (row: { status: string; externalId: string | null }) =>
  row.status !== 'disabled' && !!row.externalId && isPretendId(row.externalId) === pretendMetaEnabled();

/** The contact this one belongs to now, however many times the member joined contacts. */
type ContactRow = NonNullable<Awaited<ReturnType<typeof prisma.msgContact.findFirst>>>;
async function currentContact<T extends { id: string; mergedIntoId: string | null }>(contact: T, userId: string): Promise<T | ContactRow> {
  let now: T | ContactRow = contact;
  for (let step = 0; now.mergedIntoId && step < 20; step++) {
    const next: ContactRow | null = await prisma.msgContact.findFirst({ where: { id: now.mergedIntoId, userId } });
    if (!next) break;
    now = next;
  }
  return now;
}

async function resolveMemberContact(args: {
  userId: string;
  externalChannel: ThreadChannel;
  externalId: string;
  displayName?: string | null;
}) {
  const { userId, externalChannel, externalId } = args;
  const cleanName = typeof args.displayName === 'string' ? args.displayName.trim().slice(0, 80) || null : null;

  const existing = await prisma.msgContact.findUnique({
    where: { userId_externalChannel_externalId: { userId, externalChannel, externalId } },
  });
  if (existing) {
    let target = await currentContact(existing, userId);
    if (cleanName && !target.name) {
      target = await prisma.msgContact.update({ where: { id: target.id }, data: { name: cleanName } });
    }
    return target;
  }

  try {
    return await prisma.msgContact.create({
      data: {
        userId,
        phone: null,
        email: null,
        externalChannel,
        externalId,
        name: cleanName,
        leadSource: externalChannel === 'web' ? 'web' : externalChannel,
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      const raced = await prisma.msgContact.findUnique({
        where: { userId_externalChannel_externalId: { userId, externalChannel, externalId } },
      });
      if (raced) return raced;
    }
    throw e;
  }
}

async function findOrCreateMemberConversation(args: {
  userId: string;
  contactId: string;
  channelAccountId: string;
  channel: ThreadChannel;
  at: Date;
}, db: DbLike = prisma) {
  const openThreads = await db.msgConversation.findMany({
    where: { userId: args.userId, contactId: args.contactId, status: 'open' },
    orderBy: { lastMessageAt: 'desc' },
  });
  const found =
    openThreads.find((t) => t.channelAccountId === args.channelAccountId) ??
    openThreads.find((t) => t.channel === args.channel) ??
    openThreads.find((t) => t.channels.includes(args.channel)) ??
    null;
  if (found) return found;

  return db.msgConversation.create({
    data: {
      userId: args.userId,
      contactId: args.contactId,
      channel: args.channel,
      channelAccountId: args.channelAccountId,
      status: 'open',
      handling: 'staff',
      lastMessageAt: args.at,
    },
  });
}

export interface MemberInboundInput {
  channel: { id: string; userId: string; kind: string };
  externalUserId: string;
  text: string;
  displayName?: string | null;
  providerSid?: string | null;
  receivedAt?: Date;
}

export type MemberInboundResult =
  | { ok: true; conversationId: string; contactId: string; duplicate?: boolean; crisis: boolean }
  | { ok: false; reason: string };

/**
 * Routes an inbound message from a member-owned BrandVoiceChannel into `MsgContact`, `MsgConversation`,
 * and `MsgMessage`. Makes ZERO AI calls; runs deterministic crisis/emergency rules synchronously.
 * The thread and the message are saved together or not at all, so a repeat after a failure finishes the work.
 */
export async function recordMemberInboundMessage(input: MemberInboundInput): Promise<MemberInboundResult> {
  const body = cleanText(input.text);
  if (!body) return { ok: false, reason: 'Empty message' };
  const receivedAt = safeTime(input.receivedAt);
  const threadChannel = channelKindToThreadChannel(input.channel.kind);
  const social = threadChannel === 'fb' || threadChannel === 'ig';
  const sid = input.providerSid && social ? metaMessageKey(input.channel.id, input.externalUserId, input.providerSid) : input.providerSid || null;

  const already = async (): Promise<MemberInboundResult | null> => {
    const dupe = sid
      ? await prisma.msgMessage.findUnique({ where: { providerSid: sid }, select: { conversationId: true, conversation: { select: { contactId: true } } } })
      : null;
    return dupe ? { ok: true, conversationId: dupe.conversationId, contactId: dupe.conversation.contactId, duplicate: true, crisis: false } : null;
  };
  const dupe = await already();
  if (dupe) return dupe;

  const contact = await resolveMemberContact({
    userId: input.channel.userId,
    externalChannel: threadChannel,
    externalId: input.externalUserId,
    displayName: input.displayName,
  });

  const crisis = isCrisisOrEmergency(body);
  let conversation: { id: string };
  try {
    conversation = await prisma.$transaction(async (tx) => {
      // Holds the contact until the end, so two messages at the same moment do not open two threads.
      await tx.msgContact.update({ where: { id: contact.id }, data: { updatedAt: new Date() } });
      const thread = await findOrCreateMemberConversation({ userId: input.channel.userId, contactId: contact.id, channelAccountId: input.channel.id, channel: threadChannel, at: receivedAt }, tx);
      // Meta can deliver late and out of order. An older message is added, but does not change what is newest in the thread.
      const newest = receivedAt >= thread.lastMessageAt;
      const latestTheyWrote = !(await tx.msgMessage.findFirst({ where: { conversationId: thread.id, direction: 'inbound', kind: 'message', createdAt: { gt: receivedAt } }, select: { id: true } }));
      await tx.msgMessage.create({
        data: {
          conversationId: thread.id,
          direction: 'inbound',
          kind: 'message',
          body,
          channel: thread.channels.length > 0 ? threadChannel : null,
          authorType: 'contact',
          providerSid: sid,
          deliveryStatus: 'received',
          createdAt: receivedAt,
        },
      });
      await tx.msgConversation.update({
        where: { id: thread.id },
        data: {
          ...(newest ? { lastMessageAt: receivedAt, lastPreview: body.slice(0, 160) } : {}),
          unreadCount: { increment: 1 },
          status: 'open',
          // Saved together with the message, so the thread is marked even when the alert below fails.
          ...(crisis ? { crisisAt: receivedAt, tags: thread.tags.includes('crisis') ? thread.tags : [...thread.tags, 'crisis'] } : {}),
          ...(latestTheyWrote ? { channelAccountId: input.channel.id } : {}),
          ...(latestTheyWrote && thread.channels.length > 0 && thread.channel !== threadChannel ? { channel: threadChannel } : {}),
        },
      });
      if (crisis && threadChannel === 'web') {
        await tx.msgMessage.create({
          data: {
            conversationId: thread.id,
            direction: 'outbound',
            kind: 'crisis_notice',
            body: MEMBER_CRISIS_NOTICE_TEXT,
            channel: thread.channels.length > 0 ? threadChannel : null,
            authorType: 'system',
            authorName: 'System',
            deliveryStatus: 'delivered',
            createdAt: new Date(receivedAt.getTime() + 1),
          },
        });
      }
      return thread;
    }, PATIENT);
  } catch (e) {
    const saved = isDuplicate(e) ? await already() : null;
    if (saved) return saved;
    throw e;
  }

  if (crisis) {
    try {
      await flagCrisis(conversation.id, '', new Date(receivedAt.getTime() + 1));
    } catch (e) {
      console.error('[messaging] crisis alert failed', e instanceof Error ? e.name : 'error');
    }
  }

  return { ok: true, conversationId: conversation.id, contactId: contact.id, crisis };
}

/** What `replyToThread` saves when Meta gave no clear answer. The echo of that message then settles it. */
export const META_UNSURE = 'We could not confirm that this reply was sent. Look at the conversation in Messenger or Instagram before you write it again.';
/** Sent along with a Messenger reply and returned in its echo, so the echo finds its own row. */
export const metaReplyTag = (messageId: string) => `np-reply:${messageId}`;
const squash = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim();
/** Meta's time of an echo is the time of sending, so it lies close to the moment we saved the reply. */
const ECHO_NEAR_MS = 5 * 60 * 1000;

/**
 * Records a reply typed in Meta's own inbox for a member-owned channel (zero AI calls). Every message id from Meta ends up on exactly
 * one row: an echo of our own reply that comes before its id was saved gives that waiting row its id ('own'). If the waiting row turns
 * out to belong to another id, `replyToThread` puts this one on a row of its own, so a typed reply is never lost.
 */
export async function recordMemberMetaEcho(input: {
  channel: { id: string; userId: string; kind: string };
  recipientId: string;
  text: string;
  mid: string;
  at?: Date;
  metadata?: string | null;
  fromOurApp?: boolean;
}): Promise<'own' | 'recorded' | 'ignored'> {
  const body = cleanText(input.text);
  if (!body) return 'ignored';
  const { userId } = input.channel;
  const sid = metaMessageKey(input.channel.id, input.recipientId, input.mid);
  if (await prisma.msgMessage.findUnique({ where: { providerSid: sid }, select: { id: true } })) return 'own';

  const at = safeTime(input.at);
  const threadChannel = channelKindToThreadChannel(input.channel.kind);
  const known = await prisma.msgContact.findUnique({
    where: { userId_externalChannel_externalId: { userId, externalChannel: threadChannel, externalId: input.recipientId } },
    select: { id: true, mergedIntoId: true },
  });
  if (known) {
    const contactId = (await currentContact(known, userId)).id;
    const waiting = await prisma.msgMessage.findMany({
      where: { direction: 'outbound', authorType: 'staff', kind: 'message', providerSid: null, deliveryStatus: { in: ['queued', 'failed'] }, conversation: { userId, contactId } },
      orderBy: { createdAt: 'asc' },
      select: { id: true, body: true, channel: true, deliveryStatus: true, error: true, createdAt: true, conversation: { select: { channel: true } } },
    });
    const own = waiting.find((m) => {
      if ((m.channel ?? m.conversation.channel) !== threadChannel) return false;
      if (m.deliveryStatus === 'failed' && m.error !== META_UNSURE) return false;
      if (input.metadata) return input.metadata === metaReplyTag(m.id);
      if (Math.abs(at.getTime() - m.createdAt.getTime()) > ECHO_NEAR_MS) return false;
      // Messenger returns our tag, so there the same words without a tag were typed by hand. Instagram has no tag.
      return (input.fromOurApp || threadChannel === 'ig') && squash(m.body) === squash(body);
    });
    if (own) {
      try {
        const claimed = await prisma.msgMessage.updateMany({ where: { id: own.id, providerSid: null }, data: { providerSid: sid, deliveryStatus: 'sent', error: null } });
        if (claimed.count) return 'own';
      } catch (e) {
        if (isDuplicate(e)) return 'own';
        throw e;
      }
    }
  }

  const contact = await resolveMemberContact({ userId, externalChannel: threadChannel, externalId: input.recipientId });
  try {
    await prisma.$transaction(async (tx) => {
      await tx.msgContact.update({ where: { id: contact.id }, data: { updatedAt: new Date() } });
      const thread = await findOrCreateMemberConversation({ userId, contactId: contact.id, channelAccountId: input.channel.id, channel: threadChannel, at }, tx);
      await tx.msgMessage.create({
        data: {
          conversationId: thread.id,
          direction: 'outbound',
          kind: 'message',
          body,
          channel: thread.channels.length > 0 ? threadChannel : null,
          authorType: 'staff',
          providerSid: sid,
          deliveryStatus: 'sent',
          createdAt: at,
        },
      });
      // An echo that is older than the person's newest message does not mark that message as read.
      if (at >= thread.lastMessageAt) await tx.msgConversation.update({ where: { id: thread.id }, data: { lastMessageAt: at, lastPreview: body.slice(0, 160), unreadCount: 0 } });
    }, PATIENT);
  } catch (e) {
    if (isDuplicate(e)) return 'own';
    throw e;
  }
  return 'recorded';
}

/**
 * Saves the email or phone a visitor left onto their own `MsgContact`, and shows the member that it was left.
 * A visitor is not signed in, so this never joins them to another contact and never replaces a detail that
 * may belong to someone else. A detail that cannot be saved on the contact is shown in the thread instead.
 */
export async function saveMemberVisitorContact(input: {
  channel: { id: string; userId: string };
  visitorId: string;
  contact: string;
  name?: string | null;
  at?: Date;
}): Promise<{ ok: true; conversationId: string; contactId: string; contactSaved: true } | { ok: false; error: string }> {
  const parsed = parseVisitorContact(input.contact);
  if (!parsed) return { ok: false, error: 'Enter an email address or a phone number.' };

  const { userId } = input.channel;
  const at = input.at ?? new Date();
  const contact = await resolveMemberContact({ userId, externalChannel: 'web', externalId: input.visitorId, displayName: input.name });
  const own = contact.externalChannel === 'web' && contact.externalId === input.visitorId;
  const same = contact[parsed.type] === parsed.value;

  // Their own email can be corrected. A phone is only filled in: after a join it is the number texts come from.
  let onContact = same || !contact[parsed.type] || (parsed.type === 'email' && own);
  if (!same && onContact && parsed.type === 'phone') {
    onContact = !(await prisma.msgContact.findUnique({ where: { userId_phone: { userId, phone: parsed.value } }, select: { id: true } }));
  }
  if (!same && onContact) {
    try {
      await prisma.msgContact.update({ where: { id: contact.id }, data: { [parsed.type]: parsed.value } });
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
      onContact = false;
    }
  }

  const conversation = await findOrCreateMemberConversation({ userId, contactId: contact.id, channelAccountId: input.channel.id, channel: 'web', at });
  if (!same) {
    const kind = parsed.type === 'email' ? 'an email address' : 'a phone number';
    const line = onContact ? `The visitor left ${kind} for a reply.` : `The visitor left ${kind} for a reply: ${parsed.value}. It was not added to this contact, because another one is already saved or it belongs to another contact.`;
    await prisma.$transaction([
      prisma.msgMessage.create({
        data: { conversationId: conversation.id, direction: 'outbound', kind: 'system', body: line, authorType: 'system', authorName: 'System', deliveryStatus: 'received', createdAt: at },
      }),
      prisma.msgConversation.update({
        where: { id: conversation.id },
        data: { lastMessageAt: at, unreadCount: { increment: 1 }, channelAccountId: input.channel.id, ...(conversation.lastPreview ? {} : { lastPreview: `The visitor left ${kind} for a reply.` }) },
      }),
    ]);
  }

  return { ok: true, conversationId: conversation.id, contactId: contact.id, contactSaved: true };
}

/**
 * Returns ONLY visitor-visible messages for a member's website chat visitor:
 * visitor messages, immediate 911/988 crisis notices, and sent/delivered staff replies.
 * Internal system messages, notes, and failed/unsent replies never leave the server. After the member joined this
 * chat with another conversation, only the website chat part is shown: never a text or a social message.
 */
export async function memberVisitorMessages(
  channel: { id: string; userId: string },
  visitorId: string,
): Promise<{ messages: WidgetMessageView[]; awaitingTeam: boolean }> {
  const rawContact = await prisma.msgContact.findUnique({
    where: { userId_externalChannel_externalId: { userId: channel.userId, externalChannel: 'web', externalId: visitorId } },
    select: { id: true, mergedIntoId: true },
  });
  if (!rawContact) return { messages: [], awaitingTeam: false };

  let contactId = rawContact.id;
  if (rawContact.mergedIntoId) {
    const primary = await prisma.msgContact.findFirst({ where: { id: rawContact.mergedIntoId, userId: channel.userId }, select: { id: true } });
    if (primary) contactId = primary.id;
  }

  const conversation =
    (await prisma.msgConversation.findFirst({
      where: { userId: channel.userId, contactId, channelAccountId: channel.id },
      orderBy: { lastMessageAt: 'desc' },
      select: { id: true, channel: true },
    })) ??
    (await prisma.msgConversation.findFirst({
      where: { userId: channel.userId, contactId, OR: [{ channel: 'web' }, { channels: { has: 'web' } }] },
      orderBy: { lastMessageAt: 'desc' },
      select: { id: true, channel: true },
    }));

  if (!conversation) return { messages: [], awaitingTeam: false };

  const rows = await prisma.msgMessage.findMany({
    where: {
      conversationId: conversation.id,
      kind: { not: 'system' },
      // 'email' is a website chat reply that was also sent by email. No channel means the thread's own channel.
      OR: [{ channel: { in: ['web', 'email'] } }, ...(conversation.channel === 'web' ? [{ channel: null }] : [])],
    },
    orderBy: { createdAt: 'desc' },
    take: 60,
    select: { id: true, direction: true, kind: true, body: true, authorType: true, deliveryStatus: true, createdAt: true },
  });

  const messages: WidgetMessageView[] = [];
  for (const m of rows.reverse()) {
    if (m.direction === 'inbound' && m.kind === 'message') {
      messages.push({ id: m.id, from: 'visitor', text: m.body, at: m.createdAt.toISOString() });
    } else if (m.direction === 'outbound' && m.kind === 'crisis_notice') {
      messages.push({ id: m.id, from: 'crisis_notice', text: m.body, at: m.createdAt.toISOString() });
    } else if (
      m.direction === 'outbound' &&
      m.authorType === 'staff' &&
      m.kind !== 'system' &&
      (m.deliveryStatus === 'sent' || m.deliveryStatus === 'delivered')
    ) {
      messages.push({ id: m.id, from: 'team', text: m.body, at: m.createdAt.toISOString() });
    }
  }

  // The 911 and 988 notice is automatic, so the visitor is still waiting for a person.
  const awaitingTeam = messages.filter((m) => m.from !== 'crisis_notice').pop()?.from === 'visitor';
  return { messages, awaitingTeam };
}
