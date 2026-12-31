import { after } from 'next/server';
import { parseWebhook, verifyChallenge, verifyWebhookSignature } from '@/lib/brand-voice/meta';
import { handleMetaEvent, receiveMetaEvents } from '@/lib/brand-voice/inbound';
import { receiveWhatsApp } from '@/lib/messaging/whatsapp';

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
 * Facebook Page, Instagram and WhatsApp messaging events. The X-Hub-Signature-256 HMAC of the raw body must match the
 * app secret. Messages for a member are saved before the answer, and an error answer makes Meta send them again.
 * Admin channels are answered by the assistant, which is slow, so that happens after the response is sent. It runs for every call,
 * also after an error answer: a repeated event is recognised by its message id and gets no second reply.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get('x-hub-signature-256'))) return new Response('Invalid signature', { status: 401 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  const { saved: metaSaved, forAdmins } = await receiveMetaEvents(parseWebhook(body));
  const saved = (await receiveWhatsApp(body)) && metaSaved;
  if (forAdmins.length) {
    after(async () => {
      for (const event of forAdmins) {
        try {
          await handleMetaEvent(event);
        } catch (error) {
          console.error('[brand-voice] meta event failed', error instanceof Error ? error.name : 'error');
        }
      }
    });
  }
  return saved ? new Response('EVENT_RECEIVED', { status: 200 }) : new Response('Try again', { status: 500 });
}
