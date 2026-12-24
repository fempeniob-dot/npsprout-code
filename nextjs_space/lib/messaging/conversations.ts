import { prisma } from '@/lib/db';
import { formatPhone, sendSms, twilioConfigured } from './twilio';
import { messagingWindow, renderTemplate, type MessagingWindow } from './window';
import { setConsent } from './inbound';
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
  contact: { id: string; name: string | null; phone: string; phoneDisplay: string };
  assignedTo: { id: string; name: string } | null;
  lastMessageAt: string;
  lastPreview: string;
  unreadCount: number;
};

export type ThreadMessage = {
  id: string;
  direction: string;
  kind: string;
  body: string;
  /** Channel this message travelled on; null means the conversation's channel. */
  channel: string | null;
  authorType: string;
  authorName: string | null;
  deliveryStatus: string;
  error: string | null;
  createdAt: string;
};

export type Booking = { id: string; startsAt: string; status: string; source: string; note: string | null; createdAt: string };
export type ConsentEvent = { id: string; state: string; source: string; note: string | null; at: string };

export type Note = { id: string; body: string; authorName: string; createdAt: string };
export type SavedReply = { id: string; title: string; body: string };

export type WaTemplate = { id: string; name: string; language: string; category: string; body: string };

export type ThreadDetail = ThreadSummary & {
  textBackAt: string | null;
  /** 24-hour rule state for Messenger / WhatsApp threads (IN-02). */
  window: MessagingWindow;
  /** Approved WhatsApp templates for this practice; only filled on WhatsApp threads. */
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
  contact: { select: { id: true, name: true, phone: true } },
  assignedTo: { select: { id: true, name: true } },
} as const;

type SummaryRow = {
  id: string; channel: string; channels: string[]; status: string; handling: string; tags: string[]; missedCallAt: Date | null; lastMessageAt: Date; lastPreview: string; unreadCount: number;
  contact: { id: string; name: string | null; phone: string };
  assignedTo: { id: string; name: string } | null;
};

function toSummary(c: SummaryRow): ThreadSummary {
  return {
    id: c.id,
    channel: c.channel,
    channels: c.channels,
    status: c.status,
    handling: c.handling,
    tags: c.tags,
    missedCallAt: c.missedCallAt?.toISOString() ?? null,
    contact: { id: c.contact.id, name: c.contact.name, phone: c.contact.phone, phoneDisplay: formatPhone(c.contact.phone) },
    assignedTo: c.assignedTo,
    lastMessageAt: c.lastMessageAt.toISOString(),
    lastPreview: c.lastPreview,
    unreadCount: c.unreadCount,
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
            { messages: { some: { body: { contains: q, mode: 'insensitive' as const } } } },
          ],
        }
      : {}),
  };
  const [rows, counts] = await Promise.all([
    prisma.msgConversation.findMany({ where, select: summarySelect, orderBy: { lastMessageAt: 'desc' }, take: 200 }),
    Promise.all([
      prisma.msgConversation.count({ where: { userId, status: 'open' } }),
      prisma.msgConversation.count({ where: { userId, status: 'open', handling: 'handed_off' } }),
      prisma.msgConversation.count({ where: { userId, status: 'open', handling: 'ai' } }),
      prisma.msgConversation.count({ where: { userId, status: 'open', assignedToId: null } }),
      prisma.msgConversation.count({ where: { userId, status: 'open', tags: { has: 'missed_call' } } }),
      prisma.msgConversation.count({ where: { userId, status: 'closed' } }),
    ]),
  ]);
  return {
    threads: rows.map(toSummary),
    counts: { all: counts[0], handed_off: counts[1], ai: counts[2], unassigned: counts[3], missed_call: counts[4], closed: counts[5] },
  };
}

export async function unreadThreadCount(userId: string) {
  return prisma.msgConversation.count({ where: { userId, status: 'open', unreadCount: { gt: 0 } } });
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
  const lastInbound = [...c.messages].reverse().find((m) => m.direction === 'inbound')?.createdAt ?? null;
  const templates =
    c.channel === 'wa'
      ? await prisma.msgWaTemplate.findMany({
          where: { userId, status: 'approved' },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, language: true, category: true, body: true },
        })
      : [];
  return {
    ...toSummary(c),
    unreadCount: opts.markRead ? 0 : c.unreadCount,
    textBackAt: c.textBackAt?.toISOString() ?? null,
    window: messagingWindow(c.channel, lastInbound),
    templates,
    contact: {
      id: c.contact.id,
      name: c.contact.name,
      phone: c.contact.phone,
      phoneDisplay: formatPhone(c.contact.phone),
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

/**
 * Staff reply. SMS sends through Twilio when connected; otherwise the message is stored as "not connected".
 * Messenger / WhatsApp follow the 24-hour window (IN-02): free text is refused once the window has closed,
 * and WhatsApp accepts an approved template (`templateId` + optional `params`) instead.
 */
export async function replyToThread(
  userId: string,
  id: string,
  input: { body: string; authorName?: string | null; templateId?: string | null; params?: string[] },
) {
  const c = await prisma.msgConversation.findFirst({
    where: { id, userId },
    include: { contact: true, messages: { where: { direction: 'inbound' }, orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } } },
  });
  if (!c) return { ok: false as const, error: 'Thread not found.' };
  if (c.channel === 'sms' && c.contact.smsConsent === 'opted_out') return { ok: false as const, error: 'This contact replied STOP; texting them again is blocked.' };

  const win = messagingWindow(c.channel, c.messages[0]?.createdAt ?? null);
  let kind = 'message';
  let body = input.body.trim().slice(0, 1600);
  if (input.templateId) {
    if (!win.templatesAllowed) return { ok: false as const, error: 'Templates are only used on WhatsApp.' };
    const t = await prisma.msgWaTemplate.findFirst({ where: { id: input.templateId, userId, status: 'approved' } });
    if (!t) return { ok: false as const, error: 'That template is not approved for this practice.' };
    kind = 'template';
    body = renderTemplate(t.body, (input.params ?? []).map((p) => String(p).slice(0, 200)));
  } else {
    if (!body) return { ok: false as const, error: 'Write a message first.' };
    if (win.applies && !win.open) return { ok: false as const, error: win.explanation ?? 'The 24-hour window has closed.', windowClosed: true as const };
  }

  const number = await prisma.msgPhoneNumber.findUnique({ where: { userId } });
  let deliveryStatus = 'not_connected';
  let providerSid: string | null = null;
  let error: string | null = null;
  if (c.channel !== 'sms') {
    // Messenger / WhatsApp / web connectors arrive with CH-02..CH-04; until then the reply is kept on the thread.
    error = `${c.channel === 'wa' ? 'WhatsApp' : c.channel === 'fb' ? 'Messenger' : c.channel === 'ig' ? 'Instagram' : 'This channel'} is not connected yet.`;
  } else if (number && twilioConfigured()) {
    const r = await sendSms({ from: number.number, to: c.contact.phone, body });
    if (r.ok) {
      deliveryStatus = r.status === 'delivered' ? 'delivered' : 'sent';
      providerSid = r.sid;
    } else {
      deliveryStatus = r.status;
      error = r.error;
    }
  } else if (!number) {
    error = 'No texting number is connected to this practice yet.';
  } else {
    error = 'Twilio is not connected.';
  }

  const now = new Date();
  const [message] = await prisma.$transaction([
    prisma.msgMessage.create({
      data: {
        conversationId: c.id,
        direction: 'outbound',
        kind,
        body,
        channel: c.channels.length > 0 ? c.channel : null,
        authorType: 'staff',
        authorName: input.authorName ?? null,
        providerSid,
        deliveryStatus,
        error,
        createdAt: now,
      },
    }),
    prisma.msgConversation.update({
      where: { id: c.id },
      data: { lastMessageAt: now, lastPreview: body.slice(0, 160), unreadCount: 0 },
    }),
  ]);
  // IN-06: a staff reply on an AI-handled thread is a take-over — the AI stays silent until returned.
  if (c.handling === 'ai') await setHandling(userId, c.id, 'staff', input.authorName ?? null);
  return { ok: true as const, messageId: message.id, deliveryStatus, error };
}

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
  },
) {
  const c = await prisma.msgConversation.findFirst({ where: { id, userId }, select: { id: true, contactId: true, tags: true, contact: { select: { smsConsent: true } } } });
  if (!c) return { ok: false as const, error: 'Thread not found.' };
  if (patch.assignedToId) {
    const staff = await prisma.msgStaff.findFirst({ where: { id: patch.assignedToId, userId }, select: { id: true } });
    if (!staff) return { ok: false as const, error: 'That staff member is not on your team.' };
  }
  await prisma.msgConversation.update({
    where: { id },
    data: {
      ...(patch.assignedToId !== undefined ? { assignedToId: patch.assignedToId } : {}),
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.tags ? { tags: sanitizeTags(patch.tags, c.tags) } : {}),
    },
  });
  if (patch.contactName !== undefined) {
    await prisma.msgContact.update({ where: { id: c.contactId }, data: { name: patch.contactName?.trim() || null } });
  }
  if (patch.contactStatus) {
    await prisma.msgContact.update({ where: { id: c.contactId }, data: { status: patch.contactStatus } });
  }
  if (patch.smsConsent && patch.smsConsent !== c.contact.smsConsent) {
    await setConsent(c.contactId, patch.smsConsent, 'staff', new Date(), patch.staffName ? `Set by ${patch.staffName}` : 'Set by staff');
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
