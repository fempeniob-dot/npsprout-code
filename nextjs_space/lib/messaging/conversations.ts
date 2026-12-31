import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { sendNpReply } from '@/lib/np-inbox/reply';
import { getInboxFlags } from './flags';
import { deliveryFrom, sendSms, smsProblem, twilioConfigured } from './twilio';
import { messagingWindow, WINDOW_CHANNELS, type MessagingWindow } from './window';
import { applyEarlyStatus, setConsent, smsKeyword, stoppedByThePerson } from './inbound';
import { pretendTextsEnabled } from './providers/simulated';
import { isPretendId, sendPretendMeta } from './providers/simulated-meta';
import { META_UNSURE, accountUsable, metaMessageKey, metaPersonOf, metaReplyTag, withThreadOf } from './member-inbound';
import { accountMeta, needsConnectingAgain, tokenEnded } from './channels';
import { WHATSAPP_PROBLEM, WHATSAPP_UNSURE, applyEarlyReports, attemptKey, phoneDisplays, sendWhatsApp, sentKey, whatsAppTarget } from './whatsapp';
import { TEMPLATE_GONE, templateToSend, type SendableTemplate } from './whatsapp-templates';
import { sendText, type SendResult } from '@/lib/brand-voice/meta';
import { openSecret } from '@/lib/listings/vault';
import { setHandling } from './handling';
export { fillPlaceholders } from './placeholders';

/** Inbox v0 — read models and staff actions for the signed-in practice. */

export type ThreadFilter = 'all' | 'handed_off' | 'ai' | 'unassigned' | 'missed_call' | 'closed';

/** Channel codes stored on MsgConversation.channel. */
export type ChannelCode = 'sms' | 'ig' | 'wa' | 'fb' | 'web';
/** Who is handling the thread: staff (default), the AI agent, or handed off from the AI to staff. */
export type Handling = 'staff' | 'ai' | 'handed_off';

export type ThreadSummary = {
  id: string;
  /** Channel replies go out on (the latest inbound channel). */
  channel: string;
  /** Every channel merged into this thread (IN-03); empty when the thread only ever used `channel`. */
  channels: string[];
  status: string;
  handling: string;
  tags: string[];
  missedCallAt: string | null;
  /** Website, Messenger and Instagram contacts have no phone: then `phone` is null and `phoneDisplay` is empty. A WhatsApp contact without a saved phone shows the number that WhatsApp gave us. */
  contact: { id: string; name: string | null; phone: string | null; phoneDisplay: string; email?: string | null };
  assignedTo: { id: string; name: string } | null;
  lastMessageAt: string;
  lastPreview: string;
  unreadCount: number;
  /** The contact wrote last: no staff reply was sent or delivered after their newest message. See `replyStates`. */
  waiting: boolean;
  /** The newest reply a person wrote did not arrive. */
  replyFailed: boolean;
};

export type ThreadMessage = {
  id: string;
  direction: string;
  kind: string;
  body: string;
  /** Channel this message travelled on; null means the conversation's channel. 'email' on a website chat reply that was also sent by email. */
  channel: string | null;
  authorType: string;
  authorName: string | null;
  deliveryStatus: string;
  error: string | null;
  /** The provider gave no clear answer, so it may have been sent. `error` says so. */
  uncertain?: true;
  createdAt: string;
};

export type Booking = { id: string; startsAt: string; status: string; source: string; note: string | null; createdAt: string };
export type ConsentEvent = { id: string; state: string; source: string; note: string | null; at: string };

export type Note = { id: string; body: string; authorName: string; createdAt: string };
export type SavedReply = { id: string; title: string; body: string };

export type WaTemplate = { id: string; name: string; language: string; category: string; body: string };

export type ThreadDetail = ThreadSummary & {
  textBackAt: string | null;
  /** 24-hour rule state for Messenger / Instagram / WhatsApp threads (IN-02). */
  window: MessagingWindow;
  /** Always empty: templates are asked for when the member opens the template screen (GET /api/messaging/templates). */
  templates: WaTemplate[];
  contact: ThreadSummary['contact'] & { leadSource: string | null; smsConsent: string; smsConsentAt: string | null; status: string };
  messages: ThreadMessage[];
  calls: { id: string; outcome: string; occurredAt: string; textBackAt: string | null; textBackStatus: string | null }[];
  /** Every booking on this contact (IN-04), soonest first. */
  bookings: Booking[];
  /** The next scheduled visit, if any. */
  nextVisit: Booking | null;
  /** Consent history for the contact, oldest first. */
  consentEvents: ConsentEvent[];
  /** Internal notes (IN-05), newest first. */
  notes: Note[];
};

export type StaffMember = { id: string; name: string; email: string | null };

const summarySelect = {
  id: true,
  channel: true,
  channels: true,
  status: true,
  handling: true,
  tags: true,
  missedCallAt: true,
  lastMessageAt: true,
  lastPreview: true,
  unreadCount: true,
  contact: { select: { id: true, name: true, phone: true, email: true } },
  assignedTo: { select: { id: true, name: true } },
} as const;

type SummaryRow = {
  id: string; channel: string; channels: string[]; status: string; handling: string; tags: string[]; missedCallAt: Date | null; lastMessageAt: Date; lastPreview: string; unreadCount: number;
  contact: { id: string; name: string | null; phone: string | null; email: string | null };
  assignedTo: { id: string; name: string } | null;
};

type ReplyState = Pick<ThreadSummary, 'waiting' | 'replyFailed'>;

/**
 * Two answers for each of these conversations. `waiting`: the contact's newest message is newer than the newest staff reply that was
 * sent or delivered. `replyFailed`: the newest staff reply that was sent, delivered or failed is a failed one; one that is still queued
 * or was never connected says nothing yet. An uncertain reply is saved as failed, but it may have arrived: it is no answer, so `waiting`
 * stays, and while it is the newest one it is no failure either. A later report settles it. Only what a person wrote counts as a reply, so not AI replies, an automatic text-back,
 * system lines or the 911/988 notice.
 * The database finds the newest times over all messages, in one query, so a long conversation is judged correctly too.
 */
async function replyStates(ids: string[]): Promise<(id: string) => ReplyState> {
  const newest = ids.length
    ? await prisma.msgMessage.groupBy({
        by: ['conversationId', 'direction', 'deliveryStatus', 'error'],
        where: {
          conversationId: { in: ids },
          OR: [
            { direction: 'inbound', kind: { not: 'system' } },
            { direction: 'outbound', authorType: 'staff', kind: { in: ['message', 'template'] }, deliveryStatus: { in: ['sent', 'delivered', 'failed'] } },
          ],
        },
        _max: { createdAt: true },
      })
    : [];
  const asked = new Map<string, number>(), answered = new Map<string, number>(), failed = new Map<string, number>(), unsure = new Map<string, number>();
  for (const n of newest) {
    const times = n.direction === 'inbound' ? asked : n.deliveryStatus !== 'failed' ? answered : isUnsure(n.error) ? unsure : failed;
    times.set(n.conversationId, Math.max(times.get(n.conversationId) ?? 0, n._max.createdAt?.getTime() ?? 0));
  }
  const later = (one: Map<string, number>, other: Map<string, number>, id: string) => one.has(id) && one.get(id)! > (other.get(id) ?? -Infinity);
  return (id) => ({ waiting: later(asked, answered, id), replyFailed: later(failed, answered, id) && later(failed, unsure, id) });
}

function toSummary(c: SummaryRow, state: ReplyState, phoneOf: (contactId: string) => string): ThreadSummary {
  return {
    id: c.id,
    channel: c.channel,
    channels: c.channels,
    status: c.status,
    handling: c.handling,
    tags: c.tags,
    missedCallAt: c.missedCallAt?.toISOString() ?? null,
    contact: { id: c.contact.id, name: c.contact.name, phone: c.contact.phone, phoneDisplay: phoneOf(c.contact.id), email: c.contact.email },
    assignedTo: c.assignedTo,
    lastMessageAt: c.lastMessageAt.toISOString(),
    lastPreview: c.lastPreview,
    unreadCount: c.unreadCount,
    ...state,
  };
}

export async function listThreads(userId: string, opts: { filter?: ThreadFilter; q?: string } = {}) {
  const filter = opts.filter ?? 'all';
  const q = (opts.q || '').trim();
  const where = {
    userId,
    ...(filter === 'closed' ? { status: 'closed' } : { status: 'open' }),
    ...(filter === 'unassigned' ? { assignedToId: null } : {}),
    ...(filter === 'handed_off' ? { handling: 'handed_off' } : {}),
    ...(filter === 'ai' ? { handling: 'ai' } : {}),
    ...(filter === 'missed_call' ? { tags: { has: 'missed_call' } } : {}),
    ...(q
      ? {
          OR: [
            { contact: { name: { contains: q, mode: 'insensitive' as const } } },
            { contact: { phone: { contains: q.replace(/\D/g, '') || q } } },
            { contact: { email: { contains: q, mode: 'insensitive' as const } } },
            { messages: { some: { body: { contains: q, mode: 'insensitive' as const } } } },
          ],
        }
      : {}),
  };
  // An open thread that may be a crisis always comes first, so it is also never cut off by the limit.
  const orderBy: Prisma.MsgConversationOrderByWithRelationInput[] = [...(filter === 'closed' ? [] : [{ crisisAt: { sort: 'desc' as const, nulls: 'last' as const } }]), { lastMessageAt: 'desc' }];
  const [rows, counts] = await Promise.all([
    prisma.msgConversation.findMany({ where, select: summarySelect, orderBy, take: 200 }),
    Promise.all([
      prisma.msgConversation.count({ where: { userId, status: 'open' } }),
      prisma.msgConversation.count({ where: { userId, status: 'open', handling: 'handed_off' } }),
      prisma.msgConversation.count({ where: { userId, status: 'open', handling: 'ai' } }),
      prisma.msgConversation.count({ where: { userId, status: 'open', assignedToId: null } }),
      prisma.msgConversation.count({ where: { userId, status: 'open', tags: { has: 'missed_call' } } }),
      prisma.msgConversation.count({ where: { userId, status: 'closed' } }),
    ]),
  ]);
  const [stateOf, phoneOf] = await Promise.all([replyStates(rows.map((c) => c.id)), phoneDisplays(userId, rows)]);
  return {
    threads: rows.map((c) => toSummary(c, stateOf(c.id), phoneOf)),
    counts: { all: counts[0], handed_off: counts[1], ai: counts[2], unassigned: counts[3], missed_call: counts[4], closed: counts[5] },
  };
}

export async function unreadThreadCount(userId: string) {
  return prisma.msgConversation.count({ where: { userId, status: 'open', unreadCount: { gt: 0 } } });
}

/**
 * The person's newest message on the channel that replies go out on. In a joined conversation a text or a website message is left out,
 * so it never opens the 24 hours of Messenger. `providerSid` names the account and the person of that message.
 */
async function lastInboundOn(c: { id: string; channel: string; channels: string[] }) {
  return prisma.msgMessage.findFirst({
    where: { conversationId: c.id, direction: 'inbound', kind: 'message', OR: [{ channel: c.channel }, ...(c.channels.length ? [] : [{ channel: null }])] },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true, providerSid: true, body: true },
  });
}

export async function getThread(userId: string, id: string, opts: { markRead?: boolean } = {}): Promise<ThreadDetail | null> {
  const c = await prisma.msgConversation.findFirst({
    where: { id, userId },
    include: {
      contact: { include: { consentEvents: { orderBy: { at: 'asc' }, take: 50 }, bookings: { orderBy: { startsAt: 'asc' }, take: 50 } } },
      assignedTo: { select: { id: true, name: true } },
      messages: { orderBy: { createdAt: 'asc' }, take: 500 },
      calls: { orderBy: { occurredAt: 'asc' } },
      notes: { orderBy: { createdAt: 'desc' }, take: 100 },
    },
  });
  if (!c) return null;
  const now = Date.now();
  const bookings: Booking[] = c.contact.bookings.map((b) => ({
    id: b.id,
    startsAt: b.startsAt.toISOString(),
    status: b.status,
    source: b.source,
    note: b.note,
    createdAt: b.createdAt.toISOString(),
  }));
  const nextVisit = bookings.find((b) => b.status === 'scheduled' && new Date(b.startsAt).getTime() >= now - 3600 * 1000) ?? null;
  if (opts.markRead && c.unreadCount > 0) {
    await prisma.msgConversation.update({ where: { id }, data: { unreadCount: 0 } });
  }
  const lastInbound = WINDOW_CHANNELS.has(c.channel)
    ? (await lastInboundOn(c))?.createdAt ?? null
    : [...c.messages].reverse().find((m) => m.direction === 'inbound')?.createdAt ?? null;
  const summary = toSummary(c, (await replyStates([c.id]))(c.id), await phoneDisplays(userId, [c]));
  return {
    ...summary,
    unreadCount: opts.markRead ? 0 : c.unreadCount,
    textBackAt: c.textBackAt?.toISOString() ?? null,
    window: messagingWindow(c.channel, lastInbound, new Date(), c.contact.name),
    templates: [],
    contact: {
      id: c.contact.id,
      name: c.contact.name,
      phone: c.contact.phone,
      phoneDisplay: summary.contact.phoneDisplay,
      email: c.contact.email,
      leadSource: c.contact.leadSource,
      smsConsent: c.contact.smsConsent,
      smsConsentAt: c.contact.smsConsentAt?.toISOString() ?? null,
      status: c.contact.status,
    },
    messages: c.messages.map((m) => ({
      id: m.id,
      direction: m.direction,
      kind: m.kind,
      body: m.body,
      channel: m.channel,
      authorType: m.authorType,
      authorName: m.authorName,
      deliveryStatus: m.deliveryStatus,
      error: m.error,
      ...(isUnsure(m.error) ? { uncertain: true as const } : {}),
      createdAt: m.createdAt.toISOString(),
    })),
    calls: c.calls.map((k) => ({
      id: k.id,
      outcome: k.outcome,
      occurredAt: k.occurredAt.toISOString(),
      textBackAt: k.textBackAt?.toISOString() ?? null,
      textBackStatus: k.textBackStatus,
    })),
    bookings,
    nextVisit,
    consentEvents: c.contact.consentEvents.map((e) => ({ id: e.id, state: e.state, source: e.source, note: e.note, at: e.at.toISOString() })),
    notes: c.notes.map((n) => ({ id: n.id, body: n.body, authorName: n.authorName, createdAt: n.createdAt.toISOString() })),
  };
}

type SocialChannel = 'fb' | 'ig';
const isSocial = (channel: string): channel is SocialChannel => channel === 'fb' || channel === 'ig';
/** Meta gave no clear answer to this reply. The saved words are what marks it. */
const isUnsure = (error: string | null | undefined) => error === META_UNSURE || error === WHATSAPP_UNSURE;
/** Longest reply per channel. Website chat and its email copy have no carrier limit. Messenger, Instagram and WhatsApp: see `tooLong`. */
const replyLimit = (channel: string) => (channel === 'web' ? 4500 : isSocial(channel) || channel === 'wa' ? Infinity : 1600);
/**
 * A reply on Messenger, Instagram or WhatsApp is always one message, never split, so "Try again" cannot repeat a first half.
 * Meta's limits, read on 2026-12-31: Messenger fewer than 2,000 characters, Instagram 1,000 bytes (a letter is 1, é is 2, an emoji 4 or more).
 * WhatsApp, read on 2027-01-01: at most 4,096 characters.
 */
export function tooLong(channel: string, body: string): string | null {
  if (channel === 'fb' && body.length >= 2000) return 'This reply is too long for Messenger. Keep it under 2,000 characters.';
  if (channel === 'ig' && Buffer.byteLength(body, 'utf8') > 1000) return 'This reply is too long for Instagram. Keep it under 1,000 characters. Emoji and letters with accents count for more.';
  if (channel === 'wa' && body.length > 4096) return 'This reply is too long for WhatsApp. It can have up to 4,096 characters.';
  return null;
}
const REQUEST_ID = /^[A-Za-z0-9_-]{8,100}$/;
type Delivery = { deliveryStatus: string; error: string | null; providerSid?: string | null };
/** Reasons the email step gives in words the member can act on. Anything else is the provider's own text, which may hold an address. */
const PLAIN_EMAIL_ERROR = /^(This person opted out|Fill in the part|A valid recipient|Message cannot)/;

/**
 * Website chat (D50). `byEmail`: the visitor left an address, so the reply goes out by email and, once that worked, also shows in the chat.
 * Otherwise the reply is kept on the thread, where the open chat picks it up.
 */
async function deliverWeb(userId: string, email: string | null, byEmail: boolean, body: string): Promise<Delivery> {
  if (byEmail && email) {
    const r = await sendNpReply({ userId, to: email, subject: 'A reply to your website message', body });
    if (r.ok) return { deliveryStatus: 'sent', error: null };
    return { deliveryStatus: 'failed', error: r.error && PLAIN_EMAIL_ERROR.test(r.error) ? r.error : 'The email service did not accept it.' };
  }
  const chat = getInboxFlags().webChat ? await prisma.brandVoiceChannel.findFirst({ where: { userId, kind: 'website', status: 'active' }, select: { id: true } }) : null;
  return chat ? { deliveryStatus: 'sent', error: null } : { deliveryStatus: 'not_connected', error: 'Website chat is off, so this visitor cannot see your reply.' };
}

const OPTED_OUT = 'This contact replied STOP; texting them again is blocked.';

async function deliverSms(userId: string, conversationId: string, body: string): Promise<Delivery> {
  if (!getInboxFlags().sms) return { deliveryStatus: 'not_connected', error: 'Texting is not available yet.' };
  const number = await prisma.msgPhoneNumber.findUnique({ where: { userId } });
  if (!number || (number.provider === 'simulated') !== pretendTextsEnabled()) return { deliveryStatus: 'not_connected', error: 'No texting number is connected to this practice yet.' };
  if (!twilioConfigured()) return { deliveryStatus: 'not_connected', error: 'Texts are not working right now.' };
  // Read again as the last step before sending: a STOP may have arrived since the reply started.
  const now = await prisma.msgConversation.findFirst({ where: { id: conversationId, userId }, select: { contact: { select: { phone: true, smsConsent: true } } } });
  if (!now) return { deliveryStatus: 'failed', error: JUST_CHANGED };
  if (now.contact.smsConsent === 'opted_out') return { deliveryStatus: 'failed', error: OPTED_OUT };
  if (!now.contact.phone) return { deliveryStatus: 'failed', error: 'This contact has no phone number.' };
  const r = await sendSms({ from: number.number, to: now.contact.phone, body });
  if (!r.ok) return { deliveryStatus: r.status, error: r.error };
  const status = deliveryFrom(r.status) ?? 'sent';
  return { deliveryStatus: status, error: status === 'failed' ? smsProblem() : null, providerSid: r.sid };
}

type SocialDelivery = Delivery & { unsure?: true };

const META_APPS = { fb: { kind: 'facebook', app: 'Messenger' }, ig: { kind: 'instagram', app: 'Instagram' }, wa: { kind: 'whatsapp', app: 'WhatsApp' } } as const;

/**
 * Messenger, Instagram and WhatsApp: through the account that received the person's newest message there, to the person as that account knows them.
 * Everything is read again here. The account comes last, right before sending, so a disconnect a moment ago stops the reply.
 */
async function replyRoute(userId: string, conversationId: string, channel: SocialChannel | 'wa') {
  const { kind, app } = META_APPS[channel], flags = getInboxFlags();
  const stop = (deliveryStatus: string, error: string) => ({ stop: { deliveryStatus, error } as SocialDelivery });
  if (!(channel === 'wa' ? flags.whatsapp : flags.meta)) return stop('not_connected', `${app} is not available yet.`);
  const gone = { deliveryStatus: 'not_connected', error: `The ${app} account that got this message is not connected. Connect that account to reply.` };
  const thread = await prisma.msgConversation.findFirst({ where: { id: conversationId, userId }, select: { id: true, channel: true, channels: true, contact: { select: { name: true } } } });
  if (!thread || thread.channel !== channel) return stop('failed', JUST_CHANGED);
  const last = await lastInboundOn(thread);
  const person = metaPersonOf(last?.providerSid);
  const account = person ? await prisma.brandVoiceChannel.findFirst({ where: { id: person.accountId, userId, kind }, select: { id: true, userId: true, externalId: true, authMode: true, tokenSealed: true, status: true, meta: true } }) : null;
  if (!last || !person || !account || !accountUsable(account)) return { stop: gone };
  if (account.status !== 'active' || tokenEnded(account.meta)) return stop('not_connected', needsConnectingAgain(kind));
  return { last, person, account, name: thread.contact.name, gone };
}
const JUST_CHANGED = 'This conversation just changed. Read it again, then try again.';

/** The permission ended. Only when this is still the token we used: a new connection from this very moment stays good. */
async function permissionEnded(account: { id: string; tokenSealed: string | null }, kind: 'facebook' | 'instagram' | 'whatsapp'): Promise<SocialDelivery> {
  await prisma.brandVoiceChannel.updateMany({ where: { id: account.id, status: 'active', tokenSealed: account.tokenSealed }, data: { status: 'error', lastError: needsConnectingAgain(kind) } });
  return { deliveryStatus: 'not_connected', error: needsConnectingAgain(kind) };
}

async function deliverSocial(userId: string, conversationId: string, channel: SocialChannel, messageId: string, body: string): Promise<SocialDelivery> {
  const { kind, app } = META_APPS[channel];
  const route = await replyRoute(userId, conversationId, channel);
  if (route.stop) return route.stop;
  const { last, person, account, name } = route;
  const token = openSecret(account.tokenSealed);
  const win = messagingWindow(channel, last.createdAt, new Date(), name);
  if (!win.open) return { deliveryStatus: 'failed', error: win.explanation };

  let r: SendResult | null = null;
  if (token) {
    r = isPretendId(account.externalId)
      ? sendPretendMeta({ accountId: account.externalId!, to: person.personId, text: body, metadata: channel === 'fb' ? metaReplyTag(messageId) : null })
      : await sendText({ kind, authMode: account.authMode, externalId: account.externalId, token, recipientId: person.personId, text: body, window: { ok: true, messagingType: 'RESPONSE' }, metadata: metaReplyTag(messageId) });
  }
  if (r?.ok) return { deliveryStatus: 'sent', error: null, providerSid: metaMessageKey(account.id, person.personId, r.messageId) };
  if (!r || r.authError) return permissionEnded(account, kind);
  // Meta's own words stay out: they are never saved, shown or logged.
  if (r.rateLimited) return { deliveryStatus: 'failed', error: `${app} is busy. Wait a few minutes, then try again.` };
  if (r.windowClosed) return { deliveryStatus: 'failed', error: `${app} did not accept this reply. The 24 hours after their last message may be over.` };
  if (r.uncertain) return { deliveryStatus: 'failed', error: META_UNSURE, unsure: true };
  return { deliveryStatus: 'failed', error: `${app} did not accept this reply. Try again.` };
}

const ASKED_TO_STOP = 'This person asked you to stop, so you cannot send a template. You can send one again after they write something else.';
const askedToStop = (last: { body: string }) => smsKeyword(last.body)?.choice === 'stop';
type FilledTemplate = { template: SendableTemplate; params: string[] };

/**
 * WhatsApp, to the person as that number knows them now. The row gets the key of this attempt before anything is sent, so a delivery
 * report always finds it. After that everything is read once more: a disconnect, a STOP or the end of the 24 hours still counts.
 */
async function deliverWhatsApp(userId: string, conversationId: string, messageId: string, body: string, filled: FilledTemplate | null): Promise<SocialDelivery> {
  const first = await replyRoute(userId, conversationId, 'wa');
  if (first.stop) return first.stop;
  const attempt = crypto.randomUUID();
  const claimed = await prisma.msgMessage.updateMany({ where: { id: messageId, deliveryStatus: 'queued' }, data: { providerSid: attemptKey(first.account.id, attempt) } });
  if (!claimed.count) return { deliveryStatus: 'failed', error: JUST_CHANGED };
  const to = await whatsAppTarget({ id: first.account.id, userId }, first.person.personId);
  if (!to) return first.gone;

  const route = await replyRoute(userId, conversationId, 'wa');
  if (route.stop) return route.stop;
  const { last, person, account, name } = route;
  // They wrote again just now, through another number or as someone else in a joined conversation.
  if (account.id !== first.account.id || person.personId !== first.person.personId) return { deliveryStatus: 'failed', error: JUST_CHANGED };
  if (filled) {
    if (askedToStop(last)) return { deliveryStatus: 'failed', error: ASKED_TO_STOP };
    if (accountMeta(account.meta).wabaId !== filled.template.wabaId) return { deliveryStatus: 'failed', error: TEMPLATE_GONE };
  } else {
    const win = messagingWindow('wa', last.createdAt, new Date(), name);
    if (!win.open) return { deliveryStatus: 'failed', error: win.explanation };
  }
  const token = openSecret(account.tokenSealed);
  if (!token) return permissionEnded(account, 'whatsapp');
  const content = filled ? { text: body, template: { name: filled.template.name, language: filled.template.view.language, params: filled.params } } : { text: body };
  const r = await sendWhatsApp({ numberId: account.externalId!, token, to, content, attempt });
  if (r.ok) return { deliveryStatus: 'sent', error: null, providerSid: sentKey(account.id, r.messageId) };
  if (r.problem === 'auth') return permissionEnded(account, 'whatsapp');
  return { deliveryStatus: 'failed', error: WHATSAPP_PROBLEM[r.problem], ...(r.problem === 'unsure' ? { unsure: true as const } : {}) };
}

/** Saves how a WhatsApp reply ended, unless a delivery report was faster: then the report counts. An unclear one keeps the key of its attempt, so a later report still settles it. */
async function saveWhatsAppResult(messageId: string, sent: SocialDelivery): Promise<Delivery> {
  const { deliveryStatus, error, providerSid, unsure } = sent;
  await prisma.msgMessage.updateMany({
    where: { id: messageId, deliveryStatus: 'queued', OR: [{ providerSid: null }, { providerSid: { startsWith: 'wa-try:' } }] },
    data: { deliveryStatus, error, ...(unsure ? {} : { providerSid: providerSid ?? null }) },
  });
  if (providerSid) {
    // The message is out, so a problem here must not look like a failed reply.
    try {
      await applyEarlyReports(providerSid);
    } catch (e) {
      console.error('[messaging] delivery report not read', e instanceof Error ? e.name : 'error');
    }
  }
  return (await prisma.msgMessage.findUnique({ where: { id: messageId }, select: { deliveryStatus: true, error: true } })) ?? { deliveryStatus, error };
}

/**
 * Saves how a Messenger or Instagram reply ended. An echo may have been faster and given this row an id (`recordMemberMetaEcho`):
 *  - the same id: it was our echo, and all is well;
 *  - another id: someone typed the same words in Meta's inbox, so that message gets a row of its own;
 *  - no clear answer from Meta, but an echo: the reply did go out.
 */
async function saveSocialResult(messageId: string, sent: SocialDelivery): Promise<Delivery> {
  const { unsure, ...result } = sent;
  for (let attempt = 1; ; attempt++) {
    try {
      const saved = await prisma.$transaction(async (tx) => {
        const row = await tx.msgMessage.findUnique({ where: { id: messageId } });
        if (!row) return result;
        if (unsure && row.providerSid) return { deliveryStatus: 'sent', error: null };
        const mine = result.providerSid ?? null;
        // Our echo was saved on a row of its own, because its words looked different.
        if (mine && row.providerSid !== mine) await tx.msgMessage.deleteMany({ where: { providerSid: mine, id: { not: messageId } } });
        const done = await tx.msgMessage.updateMany({ where: { id: messageId, providerSid: row.providerSid }, data: { deliveryStatus: result.deliveryStatus, error: result.error, providerSid: mine } });
        if (!done.count) return null;
        if (row.providerSid && row.providerSid !== mine) {
          await tx.msgMessage.create({ data: { conversationId: row.conversationId, direction: 'outbound', kind: 'message', body: row.body, channel: row.channel, authorType: 'staff', providerSid: row.providerSid, deliveryStatus: 'sent', createdAt: new Date() } });
        }
        return result;
      });
      if (saved) return saved;
      if (attempt >= 5) throw new Error('This reply kept changing.');
    } catch (e) {
      // The echo was saved between two of our steps. Look again.
      if (attempt >= 5 || !(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
    }
  }
}

/** Saves how a text or a website reply ended. */
async function saveResult(messageId: string, sent: Delivery): Promise<Delivery> {
  await prisma.msgMessage.updateMany({ where: { id: messageId, deliveryStatus: 'queued' }, data: { deliveryStatus: sent.deliveryStatus, error: sent.error, providerSid: sent.providerSid ?? null } });
  return sent;
}

/**
 * For the work after sending. The message may be out, so a problem here is tried again and then only logged. An error would look like a
 * reply that was not sent, and invite the member to send it twice.
 */
async function afterSending<T>(what: string, work: () => Promise<T>): Promise<T | null> {
  for (let tries = 1; ; tries++) {
    try {
      return await work();
    } catch (e) {
      if (tries >= 3) {
        console.error(`[messaging] ${what}`, e instanceof Error ? e.name : 'error');
        return null;
      }
      await new Promise((done) => setTimeout(done, 100 * tries));
    }
  }
}

/**
 * Staff reply. SMS sends through Twilio when connected; otherwise the message is stored as "not connected".
 * Messenger / Instagram / WhatsApp follow the 24-hour window (IN-02): free text is refused once the window has closed,
 * and WhatsApp accepts an approved template (`templateId` + optional `params`) instead.
 *
 * The row is saved as "queued" before anything is sent. With a `clientRequestId`, a repeated or simultaneous
 * request finds that row and never sends twice; after a failure the same row is tried again. A join may move the row to another thread at
 * any moment: it is still found, and `threadId` in the answer is the thread that holds it.
 */
export async function replyToThread(
  userId: string,
  id: string,
  input: { body: string; authorName?: string | null; templateId?: string | null; params?: unknown[]; clientRequestId?: string | null; via?: 'channel' | 'email' | null },
) {
  const c = await prisma.msgConversation.findFirst({
    where: { id, userId },
    include: { contact: true },
  });
  const clientRequestId = input.clientRequestId || null;
  /** This thread was joined into another one. The same request still finds the message it saved, and never sends it from here. */
  const joinedAway = async () => {
    const m = clientRequestId ? await prisma.msgMessage.findFirst({ where: { clientRequestId, direction: 'outbound', conversation: { userId } }, select: { id: true, deliveryStatus: true, error: true, conversationId: true } }) : null;
    if (!m) return { ok: false as const, error: 'Thread not found.', notFound: true as const };
    return { ok: true as const, messageId: m.id, threadId: m.conversationId, deliveryStatus: m.deliveryStatus, error: m.error, deduplicated: true as const, ...(isUnsure(m.error) ? { uncertain: true as const } : {}) };
  };
  if (!c) return joinedAway();

  if (clientRequestId && !REQUEST_ID.test(clientRequestId)) return { ok: false as const, error: 'That request was not complete. Reload the page and try again.' };
  const unique = clientRequestId ? { conversationId_clientRequestId: { conversationId: c.id, clientRequestId } } : null;
  const before = unique ? await prisma.msgMessage.findUnique({ where: unique, select: { id: true, deliveryStatus: true, error: true } }) : null;
  const again = (row: { id: string; deliveryStatus: string }) => ({ ok: true as const, messageId: row.id, threadId: c.id, deliveryStatus: row.deliveryStatus, error: null, deduplicated: true as const });
  const canRetry = (status: string) => status === 'failed' || status === 'not_connected';
  if (before && !canRetry(before.deliveryStatus)) return again(before);
  // Meta may already have sent this one. The same request never sends twice, so the member looks first and then writes it anew.
  if (before && isUnsure(before.error)) return { ...again(before), error: before.error, uncertain: true as const };

  if (c.channel === 'sms' && c.contact.smsConsent === 'opted_out') return { ok: false as const, error: OPTED_OUT };
  if (input.via === 'email' && c.channel !== 'web') return { ok: false as const, error: 'Only a website chat can be answered by email here.' };
  if (input.via === 'email' && !c.contact.email) return { ok: false as const, error: 'This visitor has not left an email address.' };

  const lastInbound = WINDOW_CHANNELS.has(c.channel) ? await lastInboundOn(c) : null;
  const win = messagingWindow(c.channel, lastInbound?.createdAt ?? null, new Date(), c.contact.name);
  let kind = 'message';
  let body = input.body.trim().slice(0, replyLimit(c.channel));
  let filled: FilledTemplate | null = null;
  if (input.templateId) {
    if (!win.templatesAllowed) return { ok: false as const, error: 'Templates are only used on WhatsApp.' };
    const route = await replyRoute(userId, c.id, 'wa');
    if (route.stop) return { ok: false as const, error: route.stop.error ?? TEMPLATE_GONE };
    if (askedToStop(route.last)) return { ok: false as const, error: ASKED_TO_STOP };
    const t = await templateToSend(route.account, input.templateId, input.params ?? []);
    if (!t.ok) return { ok: false as const, error: t.error };
    kind = 'template';
    body = t.text;
    filled = { template: t.template, params: t.params };
  } else {
    if (!body) return { ok: false as const, error: 'Write a message first.' };
    const long = tooLong(c.channel, body);
    if (long) return { ok: false as const, error: long };
    if (win.applies && !win.open) return { ok: false as const, error: win.explanation ?? 'The 24-hour window has closed.', windowClosed: true as const };
  }

  const byEmail = c.channel === 'web' && input.via !== 'channel' && !!c.contact.email;
  const now = new Date();
  const row = {
    kind,
    body,
    // 'email' is how the inbox knows to say "Sent by email".
    channel: byEmail ? 'email' : c.channels.length > 0 ? c.channel : null,
    authorName: input.authorName ?? null,
    providerSid: null,
    deliveryStatus: 'queued',
    error: null,
    createdAt: now,
  };
  let messageId: string;
  if (before) {
    // Only one of two simultaneous retries gets the row.
    const claimed = await prisma.msgMessage.updateMany({ where: { id: before.id, deliveryStatus: { in: ['failed', 'not_connected'] } }, data: row });
    if (!claimed.count) return again({ id: before.id, deliveryStatus: 'queued' });
    messageId = before.id;
  } else {
    try {
      messageId = (await prisma.msgMessage.create({ data: { ...row, conversationId: c.id, direction: 'outbound', authorType: 'staff', clientRequestId } })).id;
    } catch (e) {
      const raced = unique && e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002' ? await prisma.msgMessage.findUnique({ where: unique, select: { id: true, deliveryStatus: true } }) : null;
      if (raced) return again(raced);
      // P2003: a join removed this thread a moment ago. Nothing was sent.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003') return joinedAway();
      throw e;
    }
  }

  let sent: SocialDelivery;
  try {
    if (c.channel === 'web') sent = await deliverWeb(userId, c.contact.email, byEmail, body);
    else if (c.channel === 'sms') sent = await deliverSms(userId, c.id, body);
    else if (isSocial(c.channel)) sent = await deliverSocial(userId, c.id, c.channel, messageId, body);
    else if (c.channel === 'wa') sent = await deliverWhatsApp(userId, c.id, messageId, body, filled);
    else sent = { deliveryStatus: 'not_connected', error: 'This channel is not connected yet.' };
  } catch (e) {
    console.error('[messaging] reply failed', e instanceof Error ? e.name : 'error');
    sent = { deliveryStatus: 'failed', error: 'This message was not sent. Try again.' };
  }

  const save = isSocial(c.channel) ? saveSocialResult : c.channel === 'wa' ? saveWhatsAppResult : saveResult;
  const ended = sent;
  sent = (await afterSending('reply result not saved', () => save(messageId, ended))) ?? sent;
  // The member may have joined this conversation with another one in the meantime.
  const threadId = await afterSending('thread not updated', () =>
    withThreadOf(userId, messageId, async (tx, thread) => {
      // In a joined thread, something newer that nobody read stays on top and unread.
      if (thread.id === c.id || now >= thread.lastMessageAt) await tx.msgConversation.update({ where: { id: thread.id }, data: { lastMessageAt: now, lastPreview: body.slice(0, 160), ...(thread.id === c.id ? { unreadCount: 0 } : {}) } });
      return thread.id;
    }),
  );
  const { providerSid } = ended;
  if (c.channel === 'sms' && providerSid) {
    // The provider's report can be faster than the save above.
    const reported = await afterSending('delivery report not read', async () => {
      await applyEarlyStatus(providerSid);
      return prisma.msgMessage.findUnique({ where: { id: messageId }, select: { deliveryStatus: true, error: true } });
    });
    // "queued" here means that the result could not be saved. We know that it was sent.
    if (reported && reported.deliveryStatus !== 'queued') sent = reported;
  }
  // IN-06: a staff reply on an AI-handled thread is a take-over — the AI stays silent until returned.
  if (c.handling === 'ai') await afterSending('AI not stopped', () => setHandling(userId, threadId ?? c.id, 'staff', input.authorName ?? null));
  return { ok: true as const, messageId, threadId: threadId ?? c.id, deliveryStatus: sent.deliveryStatus, error: sent.error, ...(isUnsure(sent.error) ? { uncertain: true as const } : {}) };
}

/** The words for a conversation that does not exist or belongs to someone else. `setHandling` uses the same ones. */
export const THREAD_NOT_FOUND = 'Thread not found.';

const ONLY_THEY_CAN_START = 'This person texted STOP. Only they can allow texts again, by texting START.';

export async function updateThread(
  userId: string,
  id: string,
  patch: {
    assignedToId?: string | null;
    status?: 'open' | 'closed';
    contactName?: string | null;
    contactStatus?: 'new' | 'patient' | 'closed';
    /** Staff-recorded consent (e.g. verbal consent on a call); written as a consent event with source "staff". */
    smsConsent?: 'opted_in' | 'opted_out';
    staffName?: string | null;
    /** Free-form tags (IN-05); `missed_call` is system-owned and kept as is. */
    tags?: string[];
    /** Mark as unread. A count that is already higher stays as it is. */
    unread?: true;
  },
) {
  const c = await prisma.msgConversation.findFirst({ where: { id, userId }, select: { id: true, contactId: true, tags: true, contact: { select: { smsConsent: true } } } });
  if (!c) return { ok: false as const, error: THREAD_NOT_FOUND };
  if (patch.assignedToId) {
    const staff = await prisma.msgStaff.findFirst({ where: { id: patch.assignedToId, userId }, select: { id: true } });
    if (!staff) return { ok: false as const, error: 'That staff member is not on your team.' };
  }
  const consent = patch.smsConsent && patch.smsConsent !== c.contact.smsConsent ? patch.smsConsent : null;
  if (consent === 'opted_in' && (await stoppedByThePerson(c.contactId))) return { ok: false as const, error: ONLY_THEY_CAN_START };
  await prisma.msgConversation.update({
    where: { id },
    data: {
      ...(patch.assignedToId !== undefined ? { assignedToId: patch.assignedToId } : {}),
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.tags ? { tags: sanitizeTags(patch.tags, c.tags) } : {}),
    },
  });
  if (patch.unread) {
    // Only from 0, checked by the database, so a message that arrives at the same moment is not lost from the count.
    await prisma.msgConversation.updateMany({ where: { id, userId, unreadCount: 0 }, data: { unreadCount: 1 } });
  }
  if (patch.contactName !== undefined) {
    await prisma.msgContact.update({ where: { id: c.contactId }, data: { name: patch.contactName?.trim() || null } });
  }
  if (patch.contactStatus) {
    await prisma.msgContact.update({ where: { id: c.contactId }, data: { status: patch.contactStatus } });
  }
  if (consent) {
    const note = patch.staffName ? `Set by ${patch.staffName}` : 'Set by staff';
    // Allowing texts counts only while nothing changed since we looked, so a STOP from this very moment stays.
    const recorded = await setConsent(c.contactId, consent, 'staff', new Date(), note, consent === 'opted_in' ? { onlyFrom: c.contact.smsConsent } : {});
    if (!recorded) return { ok: false as const, error: 'This contact changed in the meantime. Reload the page and try again.' };
  }
  return { ok: true as const };
}

/** Tags are lowercase, short and few; system tags survive any staff edit. */
export const SYSTEM_TAGS = ['missed_call', 'crisis'];
export function sanitizeTags(input: string[], current: string[] = []) {
  const out: string[] = current.filter((t) => SYSTEM_TAGS.includes(t));
  for (const raw of input) {
    const t = String(raw).trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '').slice(0, 24);
    if (!t || SYSTEM_TAGS.includes(t) || out.includes(t)) continue;
    out.push(t);
    if (out.length >= 10) break;
  }
  return out;
}

/** IN-05: internal notes on a thread. */
export async function addNote(userId: string, threadId: string, input: { body: string; authorName?: string | null }) {
  const c = await prisma.msgConversation.findFirst({ where: { id: threadId, userId }, select: { id: true } });
  if (!c) return { ok: false as const, error: 'Thread not found.' };
  const body = input.body.trim().slice(0, 2000);
  if (!body) return { ok: false as const, error: 'Write a note first.' };
  const n = await prisma.msgNote.create({ data: { userId, conversationId: c.id, body, authorName: input.authorName?.trim() || 'Staff' } });
  return { ok: true as const, noteId: n.id };
}

export async function deleteNote(userId: string, noteId: string) {
  const r = await prisma.msgNote.deleteMany({ where: { id: noteId, userId } });
  return r.count ? { ok: true as const } : { ok: false as const, error: 'Note not found.' };
}

/** IN-05: saved replies for the practice. */
export async function listSavedReplies(userId: string): Promise<SavedReply[]> {
  return prisma.msgSavedReply.findMany({ where: { userId }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], select: { id: true, title: true, body: true } });
}

export async function addSavedReply(userId: string, input: { title: string; body: string }) {
  const title = input.title.trim().slice(0, 60);
  const body = input.body.trim().slice(0, 1200);
  if (!title || !body) return { ok: false as const, error: 'Give the reply a name and a message.' };
  const count = await prisma.msgSavedReply.count({ where: { userId } });
  if (count >= 50) return { ok: false as const, error: 'You can keep up to 50 saved replies.' };
  const r = await prisma.msgSavedReply.create({ data: { userId, title, body, sortOrder: count } });
  return { ok: true as const, id: r.id };
}

export async function updateSavedReply(userId: string, id: string, patch: { title?: string; body?: string }) {
  const title = patch.title?.trim().slice(0, 60);
  const body = patch.body?.trim().slice(0, 1200);
  if (title === '' || body === '') return { ok: false as const, error: 'Give the reply a name and a message.' };
  const r = await prisma.msgSavedReply.updateMany({ where: { id, userId }, data: { ...(title ? { title } : {}), ...(body ? { body } : {}) } });
  return r.count ? { ok: true as const } : { ok: false as const, error: 'Saved reply not found.' };
}

export async function removeSavedReply(userId: string, id: string) {
  const r = await prisma.msgSavedReply.deleteMany({ where: { id, userId } });
  return r.count ? { ok: true as const } : { ok: false as const, error: 'Saved reply not found.' };
}

/** Practice values used to fill saved-reply placeholders and suggested replies. */
export async function practiceFacts(userId: string) {
  const p = await prisma.practiceProfile.findFirst({ where: { userId }, select: { practiceName: true, bookingLink: true } });
  return { practiceName: p?.practiceName?.trim() || '', bookingLink: p?.bookingLink?.trim() || '' };
}

/** IN-04: staff add a visit for the contact behind a thread. */
export async function addBooking(userId: string, threadId: string, input: { startsAt: string; note?: string | null; createdBy?: string | null }) {
  const c = await prisma.msgConversation.findFirst({ where: { id: threadId, userId }, select: { id: true, contactId: true } });
  if (!c) return { ok: false as const, error: 'Thread not found.' };
  const startsAt = new Date(input.startsAt);
  if (Number.isNaN(startsAt.getTime())) return { ok: false as const, error: 'Pick a date and time for the visit.' };
  const b = await prisma.msgBooking.create({
    data: { userId, contactId: c.contactId, conversationId: c.id, startsAt, source: 'staff', note: input.note?.trim().slice(0, 200) || null, createdBy: input.createdBy ?? null },
  });
  return { ok: true as const, bookingId: b.id };
}

export async function updateBooking(userId: string, bookingId: string, patch: { status?: 'scheduled' | 'completed' | 'cancelled' | 'no_show'; startsAt?: string }) {
  const b = await prisma.msgBooking.findFirst({ where: { id: bookingId, userId }, select: { id: true } });
  if (!b) return { ok: false as const, error: 'Booking not found.' };
  const startsAt = patch.startsAt ? new Date(patch.startsAt) : undefined;
  if (startsAt && Number.isNaN(startsAt.getTime())) return { ok: false as const, error: 'That date is not valid.' };
  await prisma.msgBooking.update({ where: { id: bookingId }, data: { ...(patch.status ? { status: patch.status } : {}), ...(startsAt ? { startsAt } : {}) } });
  return { ok: true as const };
}

export async function listStaff(userId: string): Promise<StaffMember[]> {
  const rows = await prisma.msgStaff.findMany({ where: { userId }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
  return rows.map((s) => ({ id: s.id, name: s.name, email: s.email }));
}

export async function addStaff(userId: string, input: { name: string; email?: string | null }) {
  const name = input.name.trim().slice(0, 80);
  if (!name) return { ok: false as const, error: 'Name is required.' };
  const count = await prisma.msgStaff.count({ where: { userId } });
  const s = await prisma.msgStaff.create({ data: { userId, name, email: input.email?.trim() || null, sortOrder: count } });
  return { ok: true as const, staff: { id: s.id, name: s.name, email: s.email } };
}

export async function removeStaff(userId: string, id: string) {
  await prisma.msgStaff.deleteMany({ where: { id, userId } });
  return { ok: true as const };
}
