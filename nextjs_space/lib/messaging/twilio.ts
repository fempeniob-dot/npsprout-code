import crypto from 'crypto';
import { getInboxFlags } from './flags';
import { isPretendNumber, pretendSigningKey, pretendTextsEnabled, sendPretendText } from './providers/simulated';

/**
 * Twilio — minimal REST client and webhook signature check (no SDK).
 * Env: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN. The sending number per practice
 * lives in MsgPhoneNumber; TWILIO_DEFAULT_FROM is only a fallback for tests.
 */

/** Texts can go out: the Twilio keys are set, or this is pretend mode, which needs none. */
export function twilioConfigured() {
  return pretendTextsEnabled() || !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);
}

/** Normalize a US/intl phone to E.164; null when it cannot be read as a number. */
export function toE164(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\+\d{8,15}$/.test(trimmed)) return trimmed;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  if (digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return null;
}

/** (555) 010-1234 for +15550101234; otherwise the raw value. */
export function formatPhone(e164: string) {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e164;
}

/**
 * Validate X-Twilio-Signature for a form-encoded webhook.
 * https://www.twilio.com/docs/usage/webhooks/webhooks-security
 *
 * In pretend mode only the pretend key counts, and outside it only the real one.
 */
export function verifyTwilioSignature(url: string, params: Record<string, string>, signature: string | null): boolean {
  const token = pretendSigningKey() ?? process.env.TWILIO_AUTH_TOKEN;
  if (!token || !signature) return false;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join('');
  const expected = crypto.createHmac('sha1', token).update(Buffer.from(data, 'utf8')).digest('base64');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export type SmsSendResult =
  | { ok: true; sid: string; status: string }
  | { ok: false; status: 'not_connected' | 'failed'; error: string };

/** What a Twilio message status means in the inbox. Null for a step on the way, which changes nothing. */
export function deliveryFrom(status: string | null | undefined): 'sent' | 'delivered' | 'failed' | null {
  const s = (status || '').toLowerCase();
  if (s === 'delivered' || s === 'read') return 'delivered';
  if (s === 'failed' || s === 'undelivered' || s === 'canceled') return 'failed';
  return s === 'sent' ? 'sent' : null;
}

/** Why a text was not sent, in our own words. The provider's text can hold a phone number, so it is never kept or shown. */
export function smsProblem(code?: number | string | null): string {
  const c = Number(code);
  if (c === 21610) return 'This person asked the phone company to stop texts from you.';
  if (c === 21211 || c === 21614 || c === 30006) return 'This phone number cannot get texts.';
  return 'The phone company did not accept it.';
}

/**
 * Where Twilio reports what happened to a text: our own signed webhook, at the app's public address (NEXTAUTH_URL).
 * Without a public https address there is none: texts still go out, and stay "sent".
 */
export function smsStatusCallback(env: Record<string, string | undefined> = process.env): string | null {
  try {
    const url = new URL(env.NEXTAUTH_URL || '');
    return url.protocol === 'https:' && url.hostname.includes('.') ? `${url.origin}/api/webhooks/twilio/sms` : null;
  } catch {
    return null;
  }
}

/** Send one text. Every text leaves through here, so the switch for texts and the pretend provider are checked here too. */
export async function sendSms(opts: { from: string; to: string; body: string }): Promise<SmsSendResult> {
  if (!getInboxFlags().sms) return { ok: false, status: 'not_connected', error: 'Texting is not available yet.' };
  if (pretendTextsEnabled()) {
    const r = sendPretendText(opts);
    return r.ok ? r : { ok: false, status: 'failed', error: smsProblem(r.code) };
  }
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token || isPretendNumber(opts.from)) return { ok: false, status: 'not_connected', error: 'Texts are not working right now.' };
  const statusCallback = smsStatusCallback();
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ From: opts.from, To: opts.to, Body: opts.body, ...(statusCallback ? { StatusCallback: statusCallback } : {}) }).toString(),
    });
    const json = (await res.json().catch(() => ({}))) as { sid?: string; status?: string; code?: number };
    if (!res.ok || !json.sid) {
      console.warn('[twilio/sms] not accepted', res.status, Number(json.code) || 0);
      return { ok: false, status: 'failed', error: smsProblem(json.code) };
    }
    return { ok: true, sid: json.sid, status: json.status || 'queued' };
  } catch (e) {
    console.error('[twilio/sms] send failed', e instanceof Error ? e.name : 'error');
    return { ok: false, status: 'failed', error: 'The phone company could not be reached.' };
  }
}
