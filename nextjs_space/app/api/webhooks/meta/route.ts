import { after } from 'next/server';
import { parseWebhook, verifyChallenge, verifySignature } from '@/lib/brand-voice/meta';
import { handleMetaEvent } from '@/lib/brand-voice/inbound';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Meta's subscription handshake (hub.mode / hub.verify_token / hub.challenge). */
export async function GET(req: Request) {
  const challenge = verifyChallenge(new URL(req.url).searchParams);
  return challenge
    ? new Response(challenge, { status: 200, headers: { 'Content-Type': 'text/plain' } })
    : new Response('Forbidden', { status: 403 });
}

/**
 * Facebook Page + Instagram messaging events. The X-Hub-Signature-256 HMAC of the raw body must match the
 * app secret. Meta needs a fast 200, so replies are generated after the response is sent.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get('x-hub-signature-256'))) return new Response('Invalid signature', { status: 401 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  const events = parseWebhook(body);
  if (events.length) {
    after(async () => {
      for (const event of events) {
        try {
          await handleMetaEvent(event);
        } catch (error) {
          console.error('[brand-voice] meta event failed', error);
        }
      }
    });
  }
  return new Response('EVENT_RECEIVED', { status: 200 });
}
