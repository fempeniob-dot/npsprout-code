import crypto from 'crypto';
import { fakeProvidersEnabled } from '../flags';

/**
 * Pretend texting for a developer's own computer and for tests. It keeps "sent" texts in memory and never calls a real provider.
 * It has its own checks, on top of `fakeProvidersEnabled`, so one wrong setting on a hosted copy cannot switch it on.
 */

type Env = Record<string, string | undefined>;

function addressIsThisComputer(address: string | undefined): boolean | null {
  if (!address?.trim()) return null;
  try {
    const host = new URL(address).hostname;
    return host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1' || host === '[::1]';
  } catch {
    return false;
  }
}

/** Only when asked for, and only when the app's own address (NEXTAUTH_URL) is this computer. Never in production. */
export function pretendTextsEnabled(env: Env = process.env): boolean {
  if (!fakeProvidersEnabled(env)) return false;
  return addressIsThisComputer(env.NEXTAUTH_URL) ?? true;
}

/** Practice numbers handed out here: +1 555 019 xxxx. No phone company can give these out. */
export const isPretendNumber = (number: string) => /^\+1555019\d{4}$/.test(number);
/** Numbers kept for made-up people: 555-01xx in any area, and +1 555 01x xxxx. */
export const isMadeUpNumber = (number: string) => /^\+1(\d{3}55501\d{2}|55501\d{5})$/.test(number);

/** The same member gets the same number. `attempt` moves on to the next one when another member already has it. */
export function pretendNumberFor(userId: string, attempt = 0): string {
  const start = crypto.createHash('sha256').update(userId).digest().readUInt32BE(0);
  return `+1555019${String((start + attempt) % 10_000).padStart(4, '0')}`;
}

export type PretendText = { sid: string; from: string; to: string; body: string };
type Refusal = 'fail' | 'rate_limit';
type State = { key: string; sent: PretendText[]; refuse: Map<string, Refusal> };

/** Shared by every route in this process. The signing key is random for each start, so there is no known key that could leak into a real app. */
function state(): State {
  const shared = globalThis as unknown as { npPretendTexts?: State };
  return (shared.npPretendTexts ??= { key: crypto.randomBytes(32).toString('hex'), sent: [], refuse: new Map() });
}

/** The key that signs pretend webhooks, or null outside pretend mode. */
export const pretendSigningKey = () => (pretendTextsEnabled() ? state().key : null);

/** Sign a pretend webhook the way Twilio does. Written out here, apart from the check in twilio.ts, so each one tests the other. */
export function signPretendWebhook(url: string, params: Record<string, string>): string {
  const key = pretendSigningKey();
  if (!key) throw new Error('Pretend texting is off.');
  const text = Object.keys(params).sort().reduce((all, name) => all + name + params[name], url);
  return crypto.createHmac('sha1', key).update(text, 'utf8').digest('base64');
}

/** The next text from this number is refused once. */
export function refuseNextPretendText(from: string, how: Refusal = 'fail') {
  state().refuse.set(from, how);
}

/** Texts "sent" from one pretend number, oldest first. */
export const pretendTextsFrom = (from: string) => state().sent.filter((text) => text.from === from);

export function sendPretendText(text: { from: string; to: string; body: string }): { ok: true; sid: string; status: string } | { ok: false; code: number } {
  if (!pretendTextsEnabled() || !isPretendNumber(text.from) || !isMadeUpNumber(text.to)) return { ok: false, code: 21211 };
  const { sent, refuse } = state();
  const how = refuse.get(text.from);
  if (how) {
    refuse.delete(text.from);
    return { ok: false, code: how === 'rate_limit' ? 20429 : 30008 };
  }
  const sid = `SMpretend${crypto.randomBytes(12).toString('hex')}`;
  sent.push({ sid, from: text.from, to: text.to, body: text.body });
  if (sent.length > 200) sent.shift();
  return { ok: true, sid, status: 'queued' };
}
