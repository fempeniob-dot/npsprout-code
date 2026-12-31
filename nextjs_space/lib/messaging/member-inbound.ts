import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { classifyByRules } from '@/lib/brand-voice/safety';
import { detectCrisis, flagCrisis } from './alerts';
import { toE164 } from './twilio';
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
    let target = existing;
    if (existing.mergedIntoId) {
      const primary = await prisma.msgContact.findFirst({ where: { id: existing.mergedIntoId, userId } });
      if (primary) target = primary;
    }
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
}) {
  const openThreads = await prisma.msgConversation.findMany({
    where: { userId: args.userId, contactId: args.contactId, status: 'open' },
    orderBy: { lastMessageAt: 'desc' },
  });
  const found =
    openThreads.find((t) => t.channelAccountId === args.channelAccountId) ??
    openThreads.find((t) => t.channel === args.channel) ??
    openThreads.find((t) => t.channels.includes(args.channel)) ??
    null;
  if (found) return found;

  return prisma.msgConversation.create({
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
 */
export async function recordMemberInboundMessage(input: MemberInboundInput): Promise<MemberInboundResult> {
  const body = (input.text || '').trim().slice(0, 4000);
  if (!body) return { ok: false, reason: 'Empty message' };
  const receivedAt = input.receivedAt ?? new Date();
  const threadChannel = channelKindToThreadChannel(input.channel.kind);

  if (input.providerSid) {
    const dupe = await prisma.msgMessage.findUnique({
      where: { providerSid: input.providerSid },
      select: { conversationId: true, conversation: { select: { contactId: true } } },
    });
    if (dupe) {
      return {
        ok: true,
        conversationId: dupe.conversationId,
        contactId: dupe.conversation.contactId,
        duplicate: true,
        crisis: false,
      };
    }
  }

  const contact = await resolveMemberContact({
    userId: input.channel.userId,
    externalChannel: threadChannel,
    externalId: input.externalUserId,
    displayName: input.displayName,
  });

  const conversation = await findOrCreateMemberConversation({
    userId: input.channel.userId,
    contactId: contact.id,
    channelAccountId: input.channel.id,
    channel: threadChannel,
    at: receivedAt,
  });

  const crisis = isCrisisOrEmergency(body);
  const ops: Prisma.PrismaPromise<unknown>[] = [
    prisma.msgMessage.create({
      data: {
        conversationId: conversation.id,
        direction: 'inbound',
        kind: 'message',
        body,
        channel: conversation.channels.length > 0 ? threadChannel : null,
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
        channelAccountId: input.channel.id,
        // Saved together with the message, so the thread is marked even when the alert below fails.
        ...(crisis ? { crisisAt: receivedAt, tags: conversation.tags.includes('crisis') ? conversation.tags : [...conversation.tags, 'crisis'] } : {}),
        ...(conversation.channels.length > 0 && conversation.channel !== threadChannel ? { channel: threadChannel } : {}),
      },
    }),
  ];

  if (crisis && threadChannel === 'web') {
    ops.push(
      prisma.msgMessage.create({
        data: {
          conversationId: conversation.id,
          direction: 'outbound',
          kind: 'crisis_notice',
          body: MEMBER_CRISIS_NOTICE_TEXT,
          channel: conversation.channels.length > 0 ? threadChannel : null,
          authorType: 'system',
          authorName: 'System',
          deliveryStatus: 'delivered',
          createdAt: new Date(receivedAt.getTime() + 1),
        },
      }),
    );
  }

  await prisma.$transaction(ops);

  if (crisis) {
    try {
      await flagCrisis(conversation.id, '', new Date(receivedAt.getTime() + 1));
    } catch (e) {
      console.error('[messaging] crisis alert failed', e instanceof Error ? e.name : 'error');
    }
  }

  return { ok: true, conversationId: conversation.id, contactId: contact.id, crisis };
}

/** Records an echo typed directly in Meta's native inbox for a member-owned channel (zero AI calls). */
export async function recordMemberMetaEcho(input: {
  channel: { id: string; userId: string; kind: string };
  recipientId: string;
  text: string;
  mid: string;
  at?: Date;
}): Promise<'own' | 'recorded' | 'ignored'> {
  const body = (input.text || '').trim().slice(0, 4000);
  if (!body) return 'ignored';
  const existing = await prisma.msgMessage.findUnique({ where: { providerSid: input.mid }, select: { id: true } });
  if (existing) return 'own';

  const at = input.at ?? new Date();
  const threadChannel = channelKindToThreadChannel(input.channel.kind);
  const contact = await resolveMemberContact({
    userId: input.channel.userId,
    externalChannel: threadChannel,
    externalId: input.recipientId,
  });
  const conversation = await findOrCreateMemberConversation({
    userId: input.channel.userId,
    contactId: contact.id,
    channelAccountId: input.channel.id,
    channel: threadChannel,
    at,
  });

  await prisma.$transaction([
    prisma.msgMessage.create({
      data: {
        conversationId: conversation.id,
        direction: 'outbound',
        kind: 'message',
        body,
        channel: conversation.channels.length > 0 ? threadChannel : null,
        authorType: 'staff',
        providerSid: input.mid,
        deliveryStatus: 'sent',
        createdAt: at,
      },
    }),
    prisma.msgConversation.update({
      where: { id: conversation.id },
      data: { lastMessageAt: at, lastPreview: body.slice(0, 160), unreadCount: 0, channelAccountId: input.channel.id },
    }),
  ]);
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
