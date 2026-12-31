// Inbound traffic: Meta webhook events and website-widget messages, routed into the shared pipeline.
import type { BrandVoiceChannel } from '@prisma/client';
import { prisma } from '@/lib/db';
import { appUrl } from '@/lib/jobs/auth';
import { fillTemplate, mergeTemplates } from './playbook';
import type { MetaEvent } from './meta';
import { recordEcho, recordIncoming, respond } from './pipeline';
import { isChannelEnabled } from '@/lib/messaging/flags';
import { MEMBER_WIDGET_GREETING, recordMemberInboundMessage, recordMemberMetaEcho } from '@/lib/messaging/member-inbound';
import type { WidgetConfigView } from '@/lib/messaging/channel-contracts';

export type MetaOutcome = 'no_channel' | 'duplicate' | 'responded' | 'member_recorded' | 'member_off' | 'echo_own' | 'echo_recorded' | 'echo_ignored' | 'echo_app';

/** The connected account is the recipient of a customer message and the sender of an echo. */
export async function findMetaChannel(e: MetaEvent): Promise<BrandVoiceChannel | null> {
  const kind = e.object === 'page' ? 'facebook' : 'instagram';
  const accountId = e.isEcho ? e.senderId : e.recipientId;
  const candidates = Array.from(new Set([accountId, e.entryId].filter(Boolean)));
  return prisma.brandVoiceChannel.findFirst({ where: { kind, externalId: { in: candidates } }, orderBy: { createdAt: 'asc' } });
}

/** A member's own channel (D43, D48): the message goes to the member's inbox. Nothing answers by itself and nothing goes to the AI. */
async function handleMemberMetaEvent(channel: { id: string; userId: string; kind: string }, e: MetaEvent, at: Date): Promise<MetaOutcome> {
  if (!isChannelEnabled(channel.kind as 'facebook' | 'instagram')) return 'member_off';
  if (e.isEcho) {
    if (e.appId && process.env.META_APP_ID && e.appId === process.env.META_APP_ID) return 'echo_app';
    const r = await recordMemberMetaEcho({ channel, recipientId: e.recipientId, text: e.text, mid: e.mid, at });
    return r === 'own' ? 'echo_own' : r === 'recorded' ? 'echo_recorded' : 'echo_ignored';
  }
  const r = await recordMemberInboundMessage({ channel, externalUserId: e.senderId, text: e.text, providerSid: e.mid, receivedAt: at });
  return !r.ok || r.duplicate ? 'duplicate' : 'member_recorded';
}

export async function handleMetaEvent(e: MetaEvent): Promise<MetaOutcome> {
  const channel = await findMetaChannel(e);
  if (!channel) return 'no_channel';
  const at = new Date(e.timestamp);
  if (channel.userId) return handleMemberMetaEvent({ id: channel.id, userId: channel.userId, kind: channel.kind }, e, at);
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
