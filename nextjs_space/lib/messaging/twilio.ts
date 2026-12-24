import crypto from 'crypto';

/**
 * Twilio — minimal REST client and webhook signature check (no SDK).
 * Env: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN. The sending number per practice
 * lives in MsgPhoneNumber; TWILIO_DEFAULT_FROM is only a fallback for tests.
 */

export function twilioConfigured() {
  return !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);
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
 */
export function verifyTwilioSignature(url: string, params: Record<string, string>, signature: string | null): boolean {
  const token = process.env.TWILIO_AUTH_TOKEN;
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

/** Send one SMS through the Twilio Messages API. */
export async function sendSms(opts: { from: string; to: string; body: string }): Promise<SmsSendResult> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) return { ok: false, status: 'not_connected', error: 'Twilio is not connected' };
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ From: opts.from, To: opts.to, Body: opts.body }).toString(),
    });
    const json = (await res.json().catch(() => ({}))) as { sid?: string; status?: string; message?: string };
    if (!res.ok || !json.sid) return { ok: false, status: 'failed', error: json.message || `Twilio HTTP ${res.status}` };
    return { ok: true, sid: json.sid, status: json.status || 'queued' };
  } catch (e) {
    return { ok: false, status: 'failed', error: e instanceof Error ? e.message : 'Send failed' };
  }
}
