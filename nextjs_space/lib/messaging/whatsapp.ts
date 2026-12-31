import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { appSecretProof, facebookHost, neverConnected, obj, str, type Json } from '@/lib/brand-voice/meta';
import { isChannelEnabled } from './flags';
import { accountUsable, metaMessageKey, recordMemberInboundMessage } from './member-inbound';
import { isPretendId, sendPretendWhatsApp } from './providers/simulated-meta';
import { formatPhone } from './twilio';

/**
 * WhatsApp for members: reading what Meta sends, and sending. The field names, limits and codes are from Meta's pages, read on 2027-01-01.
 * Meta's own words, tokens and phone numbers never go into an answer, an error or a log.
 */

const isDuplicate = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

/** WhatsApp has fields that older versions may not know, so without a setting it uses the version that we read about. */
export const whatsAppGraph = () => `${facebookHost()}/${process.env.META_GRAPH_VERSION || 'v27.0'}`;
/** Only for this address, and never in the address itself: the token goes in a header. */
export const whatsAppAuth = (token: string) => ({ proof: { appsecret_proof: appSecretProof(token) ?? '' }, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });

/** The event itself is wrong and can never be saved. Asking Meta for it again would only repeat the error, until Meta stops sending us anything. */
export const neverSaveable = (e: unknown) =>
  e instanceof Prisma.PrismaClientValidationError || (e instanceof Prisma.PrismaClientKnownRequestError && ['P2000', 'P2006', 'P2020', 'P2023'].includes(e.code));

// ---------- reading a webhook ----------

/** WhatsApp knows a person by a user id, a phone number, or both. The number is missing when the person hides it. */
type PersonIds = { user: string | null; phone: string | null };
type WhatsAppEvent = { numberId: string; id: string } & (
  | { type: 'message'; from: PersonIds; name: string | null; text: string; at: Date | undefined }
  | { type: 'changed'; previousUser: string; now: PersonIds }
  | { type: 'status'; status: string; tag: string | null; code: number | undefined }
);

const phoneId = (v: unknown) => (/^\d{6,20}$/.test(str(v)) ? str(v) : null);
const personId = (v: unknown) => (/^(?=.*[A-Za-z])[\w.-]{3,120}$/.test(str(v)) ? str(v) : null);
const list = (v: unknown): Json[] => (Array.isArray(v) ? v.map(obj) : []);
const TAG = 'np-reply:';

/** What the person wrote, or a plain line for something we cannot show. Null: nothing to show, such as a reaction. */
function textOf(m: Json): string | null {
  const type = str(m.type), part = obj(m[type]);
  if (type === 'reaction' || type === 'system') return null;
  if (type === 'text') return str(part.body) || null;
  if (type === 'button') return str(part.text) || null;
  const chosen = str(obj(part.button_reply).title) || str(obj(part.list_reply).title);
  if (type === 'interactive' && chosen) return chosen;
  if (['image', 'video', 'audio', 'document', 'sticker', 'location', 'contacts'].includes(type)) return `[${type} attachment]${str(part.caption) ? ` ${str(part.caption)}` : ''}`;
  return '[a message that can only be read in WhatsApp]';
}

/** Every event on its own, so a broken one never hides the others. */
export function parseWhatsApp(body: unknown): WhatsAppEvent[] {
  const root = obj(body), out: WhatsAppEvent[] = [];
  if (root.object !== 'whatsapp_business_account') return out;
  for (const change of list(root.entry).flatMap((entry) => list(entry.changes))) {
    const value = obj(change.value), numberId = str(obj(value.metadata).phone_number_id);
    if (change.field !== 'messages' || !numberId) continue;
    const contacts = list(value.contacts);
    for (const m of list(value.messages)) {
      const id = str(m.id), system = obj(m.system);
      // We make no groups, so a group message was not written to this practice alone.
      if (!id || m.group_id) continue;
      if (m.type === 'system') {
        const previousUser = personId(system.previous_user_id);
        if (previousUser && ['user_changed_number', 'user_changed_user_id'].includes(str(system.type))) out.push({ numberId, id, type: 'changed', previousUser, now: { user: personId(system.user_id), phone: phoneId(system.wa_id) } });
        continue;
      }
      const user = personId(m.from_user_id), phone = phoneId(m.from);
      const contact = contacts.find((c) => (user && str(c.user_id) === user) || (phone && str(c.wa_id) === phone)) ?? (contacts.length === 1 ? contacts[0] : {});
      const from = { user: user ?? personId(contact.user_id), phone: phone ?? phoneId(contact.wa_id) };
      const text = textOf(m), seconds = Number(m.timestamp);
      if (text && (from.user || from.phone)) out.push({ numberId, id, type: 'message', from, name: str(obj(contact.profile).name) || null, text, at: seconds > 0 ? new Date(seconds * 1000) : undefined });
    }
    for (const s of list(value.statuses)) {
      const tag = str(s.biz_opaque_callback_data), code = list(s.errors)[0]?.code;
      if (str(s.id)) out.push({ numberId, id: str(s.id), type: 'status', status: str(s.status), tag: tag.startsWith(TAG) ? tag.slice(TAG.length) : null, code: code === undefined ? undefined : Number(code) });
    }
  }
  return out;
}

type OwnChannel = { id: string; userId: string };

/**
 * Everything WhatsApp sends to /api/webhooks/meta, after its signature was checked. Only the phone number id decides whose it is.
 * False when something could not be saved: Meta must send the call again. Repeats are recognised, so the others are not doubled.
 */
export async function receiveWhatsApp(body: unknown): Promise<boolean> {
  const channels = new Map<string, OwnChannel | null>();
  let saved = true;
  for (const e of parseWhatsApp(body)) {
    try {
      if (!channels.has(e.numberId)) {
        const row = await prisma.brandVoiceChannel.findFirst({ where: { kind: 'whatsapp', externalId: e.numberId }, select: { id: true, userId: true, status: true, externalId: true } });
        // After a disconnect nothing comes in any more. A number that needs attention still receives.
        channels.set(e.numberId, row?.userId && isChannelEnabled('whatsapp') && accountUsable(row) ? { id: row.id, userId: row.userId } : null);
      }
      const channel = channels.get(e.numberId);
      if (!channel) continue;
      if (e.type === 'status') await recordReport(channel, e);
      else if (e.type === 'changed') await linkChangedId(channel, e);
      else {
        const person = await personOf(channel, e.from);
        const providerSid = metaMessageKey(channel.id, (e.from.user ?? e.from.phone)!, e.id);
        await recordMemberInboundMessage({ channel: { ...channel, kind: 'whatsapp' }, externalUserId: person, text: e.text, displayName: e.name, providerSid, receivedAt: e.at });
      }
    } catch (error) {
      console.error('[messaging] whatsapp event not saved', error instanceof Error ? error.name : 'error');
      if (!neverSaveable(error)) saved = false;
    }
  }
  return saved;
}

// ---------- who is who ----------

/**
 * One person can have a user id, a phone number and earlier user ids. The conversation belongs to one contact ('wa'). Every id has a small
 * row of its own ('wa_id') that points to that contact, the way joined contacts do. An id counts only for one connected number of one practice.
 */
const ID_ROW = 'wa_id';
const idKey = (channel: OwnChannel, id: string) => ({ userId: channel.userId, externalChannel: ID_ROW, externalId: `${channel.id}:${id}` });
type Db = typeof prisma | Prisma.TransactionClient;
const idRow = (db: Db, channel: OwnChannel, id: string | null) => (id ? db.msgContact.findFirst({ where: idKey(channel, id), select: { id: true, mergedIntoId: true } }) : null);
/** The ids of one person, newest first. */
async function idsOf(db: Db, channel: OwnChannel, person: string) {
  const rows = await db.msgContact.findMany({ where: { userId: channel.userId, externalChannel: ID_ROW, mergedIntoId: person, externalId: { startsWith: `${channel.id}:` } }, orderBy: { createdAt: 'desc' }, select: { id: true, externalId: true, createdAt: true } });
  const ids = rows.map((r) => ({ row: r.id, id: r.externalId!.slice(channel.id.length + 1), since: r.createdAt }));
  return { user: ids.find((r) => personId(r.id)) ?? null, phones: ids.filter((r) => phoneId(r.id)) };
}
/** This number now belongs to this person, and an earlier number of theirs no longer does: it can get a new owner. */
async function setPhone(tx: Prisma.TransactionClient, channel: OwnChannel, person: string, phone: string | null) {
  const { phones } = await idsOf(tx, channel, person);
  const old = phones.filter((p) => p.id !== phone).map((p) => p.row);
  if (old.length) await tx.msgContact.deleteMany({ where: { id: { in: old } } });
  if (!phone || phones.some((p) => p.id === phone)) return;
  const known = await idRow(tx, channel, phone);
  if (known) await tx.msgContact.update({ where: { id: known.id }, data: { mergedIntoId: person } });
  else await tx.msgContact.create({ data: { ...idKey(channel, phone), mergedIntoId: person } });
}
/** All or nothing. When the same id is saved at the same moment, the database refuses one, and that one looks again. */
async function changeIds<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let tries = 1; ; tries++) {
    try {
      return await prisma.$transaction(work, { maxWait: 6_000, timeout: 6_000 });
    } catch (e) {
      if (tries >= 5 || !isDuplicate(e)) throw e;
    }
  }
}

/** The contact handle of the person who wrote this. New ids are added to the person we already know. */
async function personOf(channel: OwnChannel, ids: PersonIds): Promise<string> {
  return changeIds(async (tx) => {
    const byUser = await idRow(tx, channel, ids.user);
    let person = byUser?.mergedIntoId ?? null;
    if (!person) {
      const byPhone = await idRow(tx, channel, ids.phone);
      // The same number with another user id is another person: numbers get new owners.
      if (byPhone?.mergedIntoId && !(ids.user && (await idsOf(tx, channel, byPhone.mergedIntoId)).user)) person = byPhone.mergedIntoId;
    }
    person ??= (await tx.msgContact.create({ data: { userId: channel.userId, externalChannel: 'wa', externalId: `${channel.id}:${globalThis.crypto.randomUUID()}`, leadSource: 'wa' }, select: { id: true } })).id;
    if (ids.user && !byUser) await tx.msgContact.create({ data: { ...idKey(channel, ids.user), mergedIntoId: person } });
    // A late message from before a change must not bring the old number back.
    if (ids.phone && (!ids.user || (await idsOf(tx, channel, person)).user?.id === ids.user)) await setPhone(tx, channel, person, ids.phone);
    return (await tx.msgContact.findUnique({ where: { id: person }, select: { externalId: true } }))!.externalId!;
  });
}

/** WhatsApp says that someone has a new id. This is not a message from them: it shows nothing and does not open the 24 hours. */
async function linkChangedId(channel: OwnChannel, e: Extract<WhatsAppEvent, { type: 'changed' }>) {
  const eventKey = `wa-changed:${channel.id}:${e.id}`;
  if (!e.now.user || (await prisma.msgWebhookEvent.findUnique({ where: { eventKey }, select: { id: true } }))) return;
  const newId = e.now.user;
  await changeIds(async (tx) => {
    if (await tx.msgWebhookEvent.findUnique({ where: { eventKey }, select: { id: true } })) return;
    await tx.msgWebhookEvent.create({ data: { provider: 'meta', eventKey, kind: 'whatsapp', payload: {} } });
    const person = (await idRow(tx, channel, e.previousUser))?.mergedIntoId;
    if (!person) return;
    const newest = (await idsOf(tx, channel, person)).user;
    const createdAt = new Date(Math.max(Date.now(), (newest?.since.getTime() ?? 0) + 1));
    const known = await idRow(tx, channel, newId);
    if (known) await tx.msgContact.update({ where: { id: known.id }, data: { mergedIntoId: person, createdAt } });
    else await tx.msgContact.create({ data: { ...idKey(channel, newId), mergedIntoId: person, createdAt } });
    await setPhone(tx, channel, person, e.now.phone);
  });
}

export type WhatsAppTarget = { phone: string } | { user: string };
/** Where a reply goes now: the number when we have it, otherwise the newest user id. `id` is the one their message came with. */
export async function whatsAppTarget(channel: OwnChannel, id: string): Promise<WhatsAppTarget | null> {
  const person = (await idRow(prisma, channel, id))?.mergedIntoId;
  if (!person) return null;
  const { user, phones } = await idsOf(prisma, channel, person);
  return phones[0] ? { phone: phones[0].id } : user ? { user: user.id } : null;
}

/** The numbers WhatsApp gave us, as people read them, for contacts without a saved phone. Also after contacts were joined. */
async function whatsAppNumbers(userId: string, contactIds: string[]): Promise<Map<string, string>> {
  const found = new Map<string, string>(), belongsTo = new Map(contactIds.map((id) => [id, id]));
  for (let into = contactIds; into.length; ) {
    const rows = await prisma.msgContact.findMany({ where: { userId, mergedIntoId: { in: into } }, orderBy: { createdAt: 'asc' }, select: { id: true, mergedIntoId: true, externalChannel: true, externalId: true } });
    into = [];
    for (const r of rows) {
      if (belongsTo.has(r.id)) continue;
      const contact = belongsTo.get(r.mergedIntoId!)!;
      belongsTo.set(r.id, contact);
      const phone = r.externalChannel === ID_ROW ? phoneId(r.externalId!.split(':')[1]) : null;
      if (phone) found.set(contact, formatPhone(`+${phone}`));
      if (r.externalChannel !== ID_ROW) into.push(r.id);
    }
  }
  return found;
}

/** The phone to show for the person in each of these conversations, by contact id: the saved one, or else the number WhatsApp gave us. Empty: none. */
export async function phoneDisplays(userId: string, rows: { channel: string; channels: string[]; contact: { id: string; phone: string | null } }[]): Promise<(contactId: string) => string> {
  const saved = new Map(rows.flatMap(({ contact }) => (contact.phone ? [[contact.id, formatPhone(contact.phone)] as const] : [])));
  const ids = rows.filter((c) => !c.contact.phone && (c.channel === 'wa' || c.channels.includes('wa'))).map((c) => c.contact.id);
  const numbers = ids.length ? await whatsAppNumbers(userId, Array.from(new Set(ids))) : new Map<string, string>();
  return (id) => saved.get(id) || numbers.get(id) || '';
}

// ---------- sending ----------

/** What a reply saves when WhatsApp gave no clear answer. A later delivery report settles it. */
export const WHATSAPP_UNSURE = 'We could not confirm that this reply was sent. Look at the conversation in WhatsApp before you write it again.';
type Problem = 'auth' | 'busy' | 'window' | 'unsure' | 'person' | 'payment' | 'restricted' | 'template' | 'refused';
/** Our own words. `auth` also changes the channel, see `needsConnectingAgain`. */
export const WHATSAPP_PROBLEM: Record<Problem, string> = {
  auth: 'WhatsApp no longer lets us send your replies. Connect it again.',
  busy: 'WhatsApp is busy. Wait a few minutes, then try again.',
  window: 'WhatsApp did not accept this reply. The 24 hours after their last message may be over.',
  unsure: WHATSAPP_UNSURE,
  person: 'WhatsApp cannot deliver messages to this person right now.',
  payment: 'WhatsApp needs a payment method for your account. Add one in WhatsApp Manager, then try again.',
  restricted: 'WhatsApp has limited your account. WhatsApp Manager shows the reason.',
  template: 'WhatsApp did not accept this template. Choose another one.',
  refused: 'WhatsApp did not accept this reply. Try again.',
};
const CODES: [Problem, number[]][] = [
  // The last three: this number is not registered, or is gone. Connecting again repairs that.
  ['auth', [0, 3, 10, 190, 131005, 133010, 131045, 33]],
  ['busy', [4, 80007, 130429, 131048, 131056, 131057]],
  ['window', [131047]],
  // Meta does not say that nothing was sent.
  ['unsure', [1, 2, 131000, 131016, 133004]],
  ['person', [131026, 130403, 130497]],
  ['payment', [131042]],
  ['restricted', [368, 131031, 131064]],
  ['template', [132000, 132001, 132005, 132007, 132012, 132015, 132016, 132018]],
];
export function whatsAppProblem(code: number | undefined, status = 400): Problem {
  const known = CODES.find(([, codes]) => code !== undefined && codes.includes(code));
  if (known) return known[0];
  if (status === 401 || (code !== undefined && code >= 200 && code <= 299)) return 'auth';
  return status === 429 ? 'busy' : status >= 500 ? 'unsure' : 'refused';
}
/** Meta's own code from an error answer. Its text is never read. */
export const metaCode = (body: unknown): number | undefined => {
  const code = obj(obj(body).error).code;
  return code === undefined || code === null || !Number.isFinite(Number(code)) ? undefined : Number(code);
};

export type WhatsAppContent = { text: string } | { text: string; template: { name: string; language: string; params: string[] } };
export type WhatsAppResult = { ok: true; messageId: string } | { ok: false; problem: Problem };

/** One message, never split. `attempt` comes back in every delivery report of this message. */
export async function sendWhatsApp(args: { numberId: string; token: string; to: WhatsAppTarget; content: WhatsAppContent; attempt: string }): Promise<WhatsAppResult> {
  const { numberId, to, content } = args, tag = TAG + args.attempt;
  if (isPretendId(numberId)) return sendPretendWhatsApp({ accountId: numberId, to: 'phone' in to ? to.phone : to.user, text: content.text, metadata: tag });
  const { proof, headers } = whatsAppAuth(args.token);
  const what =
    'template' in content
      ? {
          type: 'template',
          template: {
            name: content.template.name,
            language: { code: content.template.language },
            ...(content.template.params.length ? { components: [{ type: 'body', parameters: content.template.params.map((text) => ({ type: 'text', text })) }] } : {}),
          },
        }
      : { type: 'text', text: { body: content.text } };
  const body = { messaging_product: 'whatsapp', recipient_type: 'individual', ...('phone' in to ? { to: to.phone } : { recipient: to.user }), ...what, biz_opaque_callback_data: tag };
  try {
    const res = await fetch(`${whatsAppGraph()}/${encodeURIComponent(numberId)}/messages?${new URLSearchParams(proof)}`, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    const data: unknown = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, problem: whatsAppProblem(metaCode(data), res.status) };
    const messageId = str(list(obj(data).messages)[0]?.id);
    return messageId ? { ok: true, messageId } : { ok: false, problem: 'unsure' };
  } catch (error) {
    return { ok: false, problem: neverConnected(error) ? 'refused' : 'unsure' };
  }
}

// ---------- delivery reports ----------

/** The key of a message we sent. It names our account row, so a report never changes a message of another practice. */
export const sentKey = (channelId: string, messageId: string) => `wa:${channelId}:${messageId}`;
/** Saved before sending, until we know WhatsApp's own id. A report that is faster than our save, or that settles an unclear send, finds this. */
export const attemptKey = (channelId: string, attempt: string) => `wa-try:${channelId}:${attempt}`;

type Report = 'sent' | 'delivered' | 'failed';
const REPORTS: Record<string, Report> = { sent: 'sent', delivered: 'delivered', read: 'delivered', played: 'delivered', failed: 'failed' };
/** What each report may still change. Reports can come late, twice or in any order, and "delivered" is final. */
const MAY_CHANGE: Record<Report, string[]> = { sent: ['queued'], failed: ['queued', 'sent'], delivered: ['queued', 'sent', 'failed'] };
const reportKey = (sid: string, report: Report) => `wa-status:${sid}:${report}`;

async function applyReport(providerSid: string, report: Report, code?: number) {
  const done = await prisma.msgMessage.updateMany({
    where: { providerSid, direction: 'outbound', OR: [{ deliveryStatus: { in: MAY_CHANGE[report] } }, { deliveryStatus: 'failed', error: WHATSAPP_UNSURE }] },
    data: { deliveryStatus: report, error: report === 'failed' ? failedReport(code) : null },
  });
  return done.count > 0;
}
/** In a report nothing is unclear any more: the message did not arrive. */
const failedReport = (code?: number) => {
  const problem = whatsAppProblem(code);
  return problem === 'unsure' || problem === 'refused' ? 'WhatsApp could not deliver this message. Try again.' : WHATSAPP_PROBLEM[problem];
};

async function recordReport(channel: OwnChannel, e: Extract<WhatsAppEvent, { type: 'status' }>) {
  const report = Object.prototype.hasOwnProperty.call(REPORTS, e.status) ? REPORTS[e.status] : null;
  if (!report) return;
  const sid = sentKey(channel.id, e.id);
  if (e.tag) await prisma.msgMessage.updateMany({ where: { providerSid: attemptKey(channel.id, e.tag) }, data: { providerSid: sid } });
  if ((await applyReport(sid, report, e.code)) || e.tag) return;
  // Without our tag, a report that is faster than our save finds nothing yet. It waits here for `applyEarlyReports`.
  if (await prisma.msgMessage.findUnique({ where: { providerSid: sid }, select: { id: true } })) return;
  try {
    await prisma.msgWebhookEvent.create({ data: { provider: 'meta', eventKey: reportKey(sid, report), kind: 'whatsapp', payload: e.code === undefined ? {} : { code: e.code } } });
  } catch (error) {
    if (!isDuplicate(error)) throw error;
  }
  // The save may have happened between our two looks.
  await applyReport(sid, report, e.code);
}

/** Call this after saving the id of a sent message. */
export async function applyEarlyReports(sid: string) {
  const order: Report[] = ['sent', 'failed', 'delivered'];
  const events = await prisma.msgWebhookEvent.findMany({ where: { eventKey: { in: order.map((r) => reportKey(sid, r)) } }, select: { eventKey: true, payload: true } });
  for (const report of order) {
    const event = events.find((e) => e.eventKey === reportKey(sid, report));
    if (event) await applyReport(sid, report, (event.payload as { code?: number } | null)?.code);
  }
}
