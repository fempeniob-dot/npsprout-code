// Inbound traffic: Meta webhook events and website-widget messages, routed into the shared pipeline.
import { Prisma, type BrandVoiceChannel } from '@prisma/client';
import { prisma } from '@/lib/db';
import { appUrl } from '@/lib/jobs/auth';
import { fillTemplate, mergeTemplates } from './playbook';
import type { MetaEvent } from './meta';
import { recordEcho, recordIncoming, respond } from './pipeline';
import { isChannelEnabled } from '@/lib/messaging/flags';
import { MEMBER_WIDGET_GREETING, accountUsable, recordMemberInboundMessage, recordMemberMetaEcho } from '@/lib/messaging/member-inbound';
import type { WidgetConfigView } from '@/lib/messaging/channel-contracts';

export type MetaOutcome = 'no_channel' | 'duplicate' | 'responded' | 'member_recorded' | 'member_off' | 'echo_own' | 'echo_recorded' | 'echo_ignored' | 'echo_app';

/**
 * The connected account is the recipient of a customer message and the sender of an echo. The database keeps one row per account, so
 * a message has one owner. The account named in the event itself comes first, and the entry around it only when that one is unknown.
 */
export async function findMetaChannel(e: MetaEvent): Promise<BrandVoiceChannel | null> {
  const kind = e.object === 'page' ? 'facebook' : 'instagram';
  const accountId = e.isEcho ? e.senderId : e.recipientId;
  const candidates = Array.from(new Set([accountId, e.entryId].filter(Boolean)));
  const rows = await prisma.brandVoiceChannel.findMany({ where: { kind, externalId: { in: candidates } }, orderBy: { createdAt: 'asc' } });
  return rows.find((row) => row.externalId === accountId) ?? rows[0] ?? null;
}

/** A member's own channel (D43, D48): the message goes to the member's inbox. Nothing answers by itself and nothing goes to the AI. */
async function handleMemberMetaEvent(row: BrandVoiceChannel, userId: string, e: MetaEvent, at: Date): Promise<MetaOutcome> {
  // After a disconnect nothing comes in any more. A channel that needs attention still receives.
  if (!isChannelEnabled(row.kind as 'facebook' | 'instagram') || !accountUsable(row)) return 'member_off';
  const channel = { id: row.id, userId, kind: row.kind };
  if (e.isEcho) {
    // An app id alone never hides an echo: it may be missing or another one, and only the message itself tells whether we have it.
    const fromOurApp = !!e.appId && [process.env.META_APP_ID, process.env.META_INSTAGRAM_APP_ID].includes(e.appId);
    const r = await recordMemberMetaEcho({ channel, recipientId: e.recipientId, text: e.text, mid: e.mid, at, metadata: e.metadata ?? null, fromOurApp });
    return r === 'own' ? 'echo_own' : r === 'recorded' ? 'echo_recorded' : 'echo_ignored';
  }
  const r = await recordMemberInboundMessage({ channel, externalUserId: e.senderId, text: e.text, providerSid: e.mid, receivedAt: at });
  return !r.ok || r.duplicate ? 'duplicate' : 'member_recorded';
}

export async function handleMetaEvent(e: MetaEvent, known?: BrandVoiceChannel | null): Promise<MetaOutcome> {
  const channel = known === undefined ? await findMetaChannel(e) : known;
  if (!channel) return 'no_channel';
  const at = new Date(e.timestamp);
  if (channel.userId) return handleMemberMetaEvent(channel, channel.userId, e, at);
  if (e.isEcho) {
    // Echoes stamped with our own Meta app id are always our sends.
    if (e.appId && process.env.META_APP_ID && e.appId === process.env.META_APP_ID) return 'echo_app';
    const r = await recordEcho({ channelId: channel.id, externalUserId: e.recipientId, text: e.text, externalId: e.mid, at });
    return r === 'own' ? 'echo_own' : r === 'recorded' ? 'echo_recorded' : 'echo_ignored';
  }
  const recorded = await recordIncoming({ channelId: channel.id, externalUserId: e.senderId, text: e.text, externalId: e.mid, at });
  if (recorded.duplicate || !recorded.messageId) return 'duplicate';
  await respond(recorded.messageId);
  return 'responded';
}

/** The event itself is wrong and can never be saved. Asking Meta for it again would only repeat the error, until Meta stops sending us anything. */
const neverSaveable = (e: unknown) =>
  e instanceof Prisma.PrismaClientValidationError || (e instanceof Prisma.PrismaClientKnownRequestError && ['P2000', 'P2006', 'P2020', 'P2023'].includes(e.code));

/**
 * One webhook call can hold events for members and for admins. Members' events are saved here, before Meta gets its answer: when one could
 * not be saved, `saved` is false and Meta must send the call again. Repeats are recognised, so the others are not doubled.
 * Events of admin channels are returned, to be handled after the answer.
 */
export async function receiveMetaEvents(events: MetaEvent[]): Promise<{ saved: boolean; forAdmins: MetaEvent[] }> {
  const forAdmins: MetaEvent[] = [];
  const channels = new Map<string, BrandVoiceChannel | null>();
  let saved = true;
  for (const e of events) {
    try {
      const key = [e.object, e.isEcho ? e.senderId : e.recipientId, e.entryId].join('|');
      if (!channels.has(key)) channels.set(key, await findMetaChannel(e));
      const channel = channels.get(key) ?? null;
      if (channel && !channel.userId) forAdmins.push(e);
      else if (channel) await handleMetaEvent(e, channel);
    } catch (error) {
      console.error('[messaging] meta event not saved', error instanceof Error ? error.name : 'error');
      if (!neverSaveable(error)) saved = false;
    }
  }
  return { saved, forAdmins };
}

// ---------- website widget ----------

export const VISITOR_ID = /^[A-Za-z0-9_-]{16,64}$/;

export async function findWidgetChannel(key: string) {
  if (!/^bvw_[A-Za-z0-9_-]{10,60}$/.test(key)) return null;
  return prisma.brandVoiceChannel.findUnique({ where: { widgetKey: key }, include: { agent: true } });
}

/**
 * CORS for the widget. An empty allow-list accepts any site; otherwise the browser's Origin must be on
 * the list (the app's own origin is always allowed so admins can try the widget). Requests without an
 * Origin header (server-to-server API use) are not browser-embeddable and are allowed.
 */
export function widgetCors(origin: string | null, allowed: string[]): { ok: boolean; headers: Record<string, string> } {
  const base = { 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600', Vary: 'Origin' };
  if (!origin) return { ok: true, headers: base };
  let own = '';
  try { own = new URL(appUrl()).origin; } catch { /* ignore */ }
  const ok = allowed.length === 0 || allowed.includes(origin) || origin === own;
  return { ok, headers: ok ? { ...base, 'Access-Control-Allow-Origin': origin } : base };
}

export function widgetConfig(channel: NonNullable<Awaited<ReturnType<typeof findWidgetChannel>>>) {
  const { agent } = channel;
  const vars = { practice: agent.practiceName || agent.name, bookingUrl: agent.bookingUrl, phone: agent.phone };
  return {
    title: agent.practiceName || agent.name,
    greeting: fillTemplate(mergeTemplates(agent.templates).disclosure, vars),
    online: channel.status === 'active',
    color: '#23864f',
  };
}

/** The chat on a member's website. A person answers, so it never says it is automated, and it always shows 911 and 988. */
export function memberWidgetConfig(channel: NonNullable<Awaited<ReturnType<typeof findWidgetChannel>>>): WidgetConfigView {
  return { mode: 'member', title: channel.agent.practiceName || channel.agent.name, greeting: MEMBER_WIDGET_GREETING, online: channel.status === 'active', color: '#23864f', sos: true };
}

/** What a visitor may see: their own messages and replies that were actually sent. Drafts never leave the server. */
export async function visitorMessages(channelId: string, visitorId: string) {
  const conversation = await prisma.brandVoiceConversation.findUnique({
    where: { channelId_externalUserId: { channelId, externalUserId: visitorId } },
    select: { id: true, botPaused: true, status: true },
  });
  if (!conversation) return { messages: [], awaitingTeam: false };
  const [rows, drafts] = await Promise.all([
    prisma.brandVoiceMessage.findMany({
      where: { conversationId: conversation.id, OR: [{ role: 'contact' }, { role: { in: ['bot', 'admin'] }, status: 'sent' }] },
      orderBy: { createdAt: 'desc' }, take: 60, select: { id: true, role: true, content: true, createdAt: true },
    }),
    prisma.brandVoiceMessage.count({ where: { conversationId: conversation.id, role: 'bot', status: 'draft' } }),
  ]);
  const messages = rows.reverse().map((m) => ({ id: m.id, from: m.role === 'contact' ? 'visitor' : m.role === 'bot' ? 'assistant' : 'team', text: m.content, at: m.createdAt }));
  const lastIsVisitor = messages.length > 0 && messages[messages.length - 1].from === 'visitor';
  return { messages, awaitingTeam: lastIsVisitor && (drafts > 0 || conversation.botPaused) };
}
