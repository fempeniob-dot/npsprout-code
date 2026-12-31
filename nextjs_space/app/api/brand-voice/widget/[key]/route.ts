import { NextResponse } from 'next/server';
import { z } from 'zod';
import { clientIp, isThrottled } from '@/lib/request-throttle';
import { findWidgetChannel, memberWidgetConfig, VISITOR_ID, visitorMessages, widgetConfig, widgetCors } from '@/lib/brand-voice/inbound';
import { recordIncoming, respond } from '@/lib/brand-voice/pipeline';
import type { WidgetResponse } from '@/lib/messaging/channel-contracts';
import { getInboxFlags } from '@/lib/messaging/flags';
import { isCrisisOrEmergency, memberVisitorMessages, parseVisitorContact, recordMemberInboundMessage, saveMemberVisitorContact } from '@/lib/messaging/member-inbound';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Ctx = { params: Promise<{ key: string }> };

const json = (body: unknown, status: number, headers: Record<string, string>) =>
  NextResponse.json(body, { status, headers: { ...headers, 'Cache-Control': 'no-store' } });

type WidgetChannel = NonNullable<Awaited<ReturnType<typeof findWidgetChannel>>>;
/** A member's chat answers only while the feature is on and the chat is live on their website. An admin's own chat keeps its own rules. */
const memberChatOff = (channel: WidgetChannel) => !!channel.userId && (!getInboxFlags().webChat || channel.kind !== 'website' || channel.status !== 'active');
const NOT_AVAILABLE = 'This chat is not available right now.';

export async function OPTIONS(req: Request, { params }: Ctx) {
  const { key } = await params;
  const channel = await findWidgetChannel(key);
  const cors = widgetCors(req.headers.get('origin'), channel?.allowedOrigins ?? []);
  return new Response(null, { status: channel && cors.ok && !memberChatOff(channel) ? 204 : 403, headers: cors.headers });
}

/** Widget config, plus the visitor's conversation when ?visitor= is given (the widget polls this). */
export async function GET(req: Request, { params }: Ctx) {
  const { key } = await params;
  const channel = await findWidgetChannel(key);
  if (!channel) return json({ error: 'Chat not found' }, 404, widgetCors(null, []).headers);
  const cors = widgetCors(req.headers.get('origin'), channel.allowedOrigins);
  if (!cors.ok) return json({ error: 'This site is not allowed to use this chat' }, 403, cors.headers);
  if (memberChatOff(channel)) return json({ error: NOT_AVAILABLE }, 403, cors.headers);
  const visitor = new URL(req.url).searchParams.get('visitor');
  if (visitor && !VISITOR_ID.test(visitor)) return json({ error: 'Invalid visitor id' }, 400, cors.headers);
  if (await isThrottled('bv-widget-read', clientIp(req), 240, 60_000)) return json({ error: 'Too many requests' }, 429, cors.headers);
  if (channel.userId) {
    const seen = visitor ? await memberVisitorMessages({ id: channel.id, userId: channel.userId }, visitor) : { messages: [], awaitingTeam: false };
    return json({ config: memberWidgetConfig(channel), ...seen } satisfies WidgetResponse, 200, cors.headers);
  }
  const conversation = visitor ? await visitorMessages(channel.id, visitor) : { messages: [], awaitingTeam: false };
  return json({ config: widgetConfig(channel), ...conversation }, 200, cors.headers);
}

const postSchema = z.object({
  visitorId: z.string().regex(VISITOR_ID, 'Invalid visitor id'),
  text: z.string().trim().min(1, 'Type a message').max(2000, 'Message is too long'),
  name: z.string().trim().max(80).optional(),
});

const memberPostSchema = z.object({
  visitorId: z.string().regex(VISITOR_ID, 'Invalid visitor id'),
  text: z.string().trim().max(2000, 'Message is too long').optional(),
  contact: z.string().trim().max(254, 'Enter an email address or a phone number.').optional(),
  name: z.string().trim().max(80).optional(),
});

const tooFast = async (req: Request, channelId: string, visitorId: string) =>
  await isThrottled('bv-widget-ip', clientIp(req), 20, 60_000) || await isThrottled('bv-widget-visitor', `${channelId}:${visitorId}`, 10, 60_000);
const TOO_FAST = 'You are sending messages too quickly. Please wait a moment.';

/** A visitor writes to a member, leaves an email or phone number, or both. It goes to the member's inbox. No AI is called. */
async function memberPost(req: Request, channel: WidgetChannel, userId: string, headers: Record<string, string>) {
  const parsed = memberPostSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, 400, headers);
  const { visitorId, text, contact, name } = parsed.data, own = { id: channel.id, userId, kind: channel.kind };
  if (!text && !contact) return json({ error: 'Type a message' }, 400, headers);
  if (await tooFast(req, channel.id, visitorId)) return json({ error: TOO_FAST }, 429, headers);
  // A typing mistake in the address stops the request, but never a message that may be about an emergency.
  const usable = !!contact && !!parseVisitorContact(contact);
  if (contact && !usable && !(text && isCrisisOrEmergency(text))) return json({ error: 'Enter an email address or a phone number.' }, 400, headers);
  try {
    if (text) await recordMemberInboundMessage({ channel: own, externalUserId: visitorId, text, displayName: name });
    const saved = usable ? await saveMemberVisitorContact({ channel: own, visitorId, contact: contact!, name }) : null;
    const answer: WidgetResponse = { config: memberWidgetConfig(channel), ...(await memberVisitorMessages(own, visitorId)), ...(contact ? { contactSaved: !!saved?.ok } : {}) };
    return json(answer, 200, headers);
  } catch (error) {
    console.error('[website-chat] message not saved', error instanceof Error ? error.name : 'error');
    return json({ error: 'Your message was not sent. Try again.' }, 500, headers);
  }
}

/** A visitor sends a message. The reply (if the agent sends automatically) is included in the response. */
export async function POST(req: Request, { params }: Ctx) {
  const { key } = await params;
  const channel = await findWidgetChannel(key);
  if (!channel) return json({ error: 'Chat not found' }, 404, widgetCors(null, []).headers);
  const cors = widgetCors(req.headers.get('origin'), channel.allowedOrigins);
  if (!cors.ok) return json({ error: 'This site is not allowed to use this chat' }, 403, cors.headers);
  if (channel.status !== 'active' || memberChatOff(channel)) return json({ error: NOT_AVAILABLE }, 403, cors.headers);
  if (channel.userId) return memberPost(req, channel, channel.userId, cors.headers);
  const parsed = postSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, 400, cors.headers);
  const { visitorId, text, name } = parsed.data;
  if (await tooFast(req, channel.id, visitorId)) return json({ error: TOO_FAST }, 429, cors.headers);
  const recorded = await recordIncoming({ channelId: channel.id, externalUserId: visitorId, displayName: name || null, text });
  if (recorded.messageId) {
    try {
      await respond(recorded.messageId);
    } catch (error) {
      console.error('[brand-voice] widget respond failed', error);
    }
  }
  return json({ config: widgetConfig(channel), ...(await visitorMessages(channel.id, visitorId)) }, 200, cors.headers);
}
