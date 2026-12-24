import { NextRequest } from 'next/server';
import { verifyTwilioSignature } from './twilio';

/** Parse a Twilio form-encoded webhook and check its signature against the public URL. */
export async function readTwilioWebhook(req: NextRequest): Promise<{ ok: true; params: Record<string, string> } | { ok: false; reason: string }> {
  const text = await req.text();
  const params: Record<string, string> = {};
  new URLSearchParams(text).forEach((v, k) => {
    params[k] = v;
  });
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host;
  const proto = req.headers.get('x-forwarded-proto') || 'https';
  const url = `${proto}://${host}${new URL(req.url).pathname}${new URL(req.url).search}`;
  if (!process.env.TWILIO_AUTH_TOKEN) return { ok: false, reason: 'Twilio is not configured' };
  if (!verifyTwilioSignature(url, params, req.headers.get('x-twilio-signature'))) return { ok: false, reason: 'Bad signature' };
  return { ok: true, params };
}

export const EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
