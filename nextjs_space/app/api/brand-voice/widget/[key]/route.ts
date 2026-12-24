import { NextResponse } from 'next/server';
import { z } from 'zod';
import { clientIp, isThrottled } from '@/lib/request-throttle';
import { findWidgetChannel, VISITOR_ID, visitorMessages, widgetConfig, widgetCors } from '@/lib/brand-voice/inbound';
import { recordIncoming, respond } from '@/lib/brand-voice/pipeline';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Ctx = { params: Promise<{ key: string }> };

const json = (body: unknown, status: number, headers: Record<string, string>) =>
  NextResponse.json(body, { status, headers: { ...headers, 'Cache-Control': 'no-store' } });

export async function OPTIONS(req: Request, { params }: Ctx) {
  const { key } = await params;
  const channel = await findWidgetChannel(key);
  const cors = widgetCors(req.headers.get('origin'), channel?.allowedOrigins ?? []);
  return new Response(null, { status: channel && cors.ok ? 204 : 403, headers: cors.headers });
}

/** Widget config, plus the visitor's conversation when ?visitor= is given (the widget polls this). */
export async function GET(req: Request, { params }: Ctx) {
  const { key } = await params;
  const channel = await findWidgetChannel(key);
  if (!channel) return json({ error: 'Chat not found' }, 404, widgetCors(null, []).headers);
  const cors = widgetCors(req.headers.get('origin'), channel.allowedOrigins);
  if (!cors.ok) return json({ error: 'This site is not allowed to use this chat' }, 403, cors.headers);
  const visitor = new URL(req.url).searchParams.get('visitor');
  if (visitor && !VISITOR_ID.test(visitor)) return json({ error: 'Invalid visitor id' }, 400, cors.headers);
  if (await isThrottled('bv-widget-read', clientIp(req), 240, 60_000)) return json({ error: 'Too many requests' }, 429, cors.headers);
  const conversation = visitor ? await visitorMessages(channel.id, visitor) : { messages: [], awaitingTeam: false };
  return json({ config: widgetConfig(channel), ...conversation }, 200, cors.headers);
}

const postSchema = z.object({
  visitorId: z.string().regex(VISITOR_ID, 'Invalid visitor id'),
  text: z.string().trim().min(1, 'Type a message').max(2000, 'Message is too long'),
  name: z.string().trim().max(80).optional(),
});

/** A visitor sends a message. The reply (if the agent sends automatically) is included in the response. */
export async function POST(req: Request, { params }: Ctx) {
  const { key } = await params;
  const channel = await findWidgetChannel(key);
  if (!channel) return json({ error: 'Chat not found' }, 404, widgetCors(null, []).headers);
  const cors = widgetCors(req.headers.get('origin'), channel.allowedOrigins);
  if (!cors.ok) return json({ error: 'This site is not allowed to use this chat' }, 403, cors.headers);
  if (channel.status !== 'active') return json({ error: 'This chat is not available right now.' }, 403, cors.headers);
  const parsed = postSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, 400, cors.headers);
  const { visitorId, text, name } = parsed.data;
  if (await isThrottled('bv-widget-ip', clientIp(req), 20, 60_000) || await isThrottled('bv-widget-visitor', `${channel.id}:${visitorId}`, 10, 60_000)) {
    return json({ error: 'You are sending messages too quickly. Please wait a moment.' }, 429, cors.headers);
  }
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
