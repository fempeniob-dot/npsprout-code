import crypto from 'crypto';

// Same value as LISTING_MAIL_DOMAIN in lib/listings/mailbox.ts (kept local: mailbox.ts imports this module).
const LISTING_MAIL_DOMAIN = (process.env.LISTING_MAIL_DOMAIN || 'npcollaborator.io').trim().toLowerCase();

/**
 * Forward Email (forwardemail.net) for the listings domain.
 * MX records point at mx1/mx2.forwardemail.net; a catch-all alias `*` plus one named alias per member address
 * forward every message to POST /api/listing-mail/forwardemail, which stores it like the Cloudflare route.
 * API access needs a paid Forward Email plan (Enhanced Protection or higher).
 * Env: FORWARD_EMAIL_API_TOKEN (API), FORWARD_EMAIL_WEBHOOK_KEY (X-Webhook-Signature check),
 * LISTING_MAIL_WEBHOOK_BASE (optional public base URL for the webhook; defaults to NEXTAUTH_URL).
 */
const API = 'https://api.forwardemail.net';
export const FORWARD_EMAIL_WEBHOOK_PATH = '/api/listing-mail/forwardemail';
export const FE_LABEL = 'np-sprout';

export type FeAlias = { id: string; name: string; recipients?: string[]; labels?: string[]; is_enabled?: boolean; description?: string };
export type AliasKind = 'listings' | 'replies';

export class ForwardEmailError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export function forwardEmailConfigured() {
  return !!process.env.FORWARD_EMAIL_API_TOKEN?.trim();
}

export async function feRequest<T = unknown>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: Record<string, unknown>, timeoutMs = 10000): Promise<T> {
  const token = process.env.FORWARD_EMAIL_API_TOKEN?.trim();
  if (!token) throw new ForwardEmailError('Forward Email is not connected (FORWARD_EMAIL_API_TOKEN missing)', 503);
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${token}:`).toString('base64')}`,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const msg = (data && typeof data === 'object' && (data.message || data.error)) || `Forward Email request failed (${res.status})`;
    throw new ForwardEmailError(String(msg), res.status);
  }
  return data as T;
}

const domainPath = () => `/v1/domains/${encodeURIComponent(LISTING_MAIL_DOMAIN)}`;

/** Public base URL Forward Email can reach. A temporary dev-VM preview URL is rejected so aliases never point at it. */
export function webhookBase(): { base: string | null; problem: string | null } {
  const raw = (process.env.LISTING_MAIL_WEBHOOK_BASE || process.env.NEXTAUTH_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return { base: null, problem: 'No public site URL is known yet.' };
  let host = '';
  try { host = new URL(raw).hostname; } catch { return { base: null, problem: 'The site URL is not valid.' }; }
  if (!process.env.LISTING_MAIL_WEBHOOK_BASE && (/\.preview\.abacusai\.app$/i.test(host) || host === 'localhost' || host === '127.0.0.1')) {
    return { base: null, problem: 'This is a temporary preview. Run the sync from the published site so mail is delivered to a permanent address.' };
  }
  return { base: raw, problem: null };
}

/** Webhook URL stored on the aliases. The shared secret in the query is a fallback check when no webhook key is set. */
export function listingWebhookUrl(): string | null {
  const { base } = webhookBase();
  if (!base) return null;
  const url = new URL(`${base}${FORWARD_EMAIL_WEBHOOK_PATH}`);
  url.searchParams.set('attachments', 'false');
  const secret = process.env.LISTING_MAIL_SECRET?.trim();
  if (secret) url.searchParams.set('key', secret);
  return url.toString();
}

function isOurWebhook(r: string) {
  return r.includes(FORWARD_EMAIL_WEBHOOK_PATH);
}

export async function getDomain() {
  try {
    return await feRequest<Record<string, any>>('GET', domainPath());
  } catch (e) {
    if (e instanceof ForwardEmailError && e.status === 404) return null;
    throw e;
  }
}

/** Adds the listings domain to Forward Email (no default catch-all to the account owner; we create our own). */
export async function createDomain() {
  return feRequest<Record<string, any>>('POST', '/v1/domains', { domain: LISTING_MAIL_DOMAIN, catchall: false });
}

export async function verifyDomainRecords() {
  return feRequest<unknown>('GET', `${domainPath()}/verify-records`, undefined, 20000);
}

export async function getAlias(name: string): Promise<FeAlias | null> {
  try {
    return await feRequest<FeAlias>('GET', `${domainPath()}/aliases/${encodeURIComponent(name)}`);
  } catch (e) {
    if (e instanceof ForwardEmailError && e.status === 404) return null;
    throw e;
  }
}

/**
 * Makes sure alias `name` forwards to our webhook. Existing aliases keep any other recipients the team added by hand;
 * only old copies of our own webhook URL are replaced. Returns the alias id.
 */
export async function upsertWebhookAlias(name: string, description: string, labels: string[]): Promise<FeAlias> {
  const webhook = listingWebhookUrl();
  if (!webhook) throw new ForwardEmailError(webhookBase().problem || 'No webhook URL', 400);
  const existing = await getAlias(name);
  if (!existing) {
    return feRequest<FeAlias>('POST', `${domainPath()}/aliases`, {
      name, recipients: [webhook], description, labels, is_enabled: true, has_recipient_verification: false,
    });
  }
  const others = (existing.recipients || []).filter((r) => !isOurWebhook(r));
  const recipients = [...others, webhook];
  const current = existing.recipients || [];
  const same = current.length === recipients.length && recipients.every((r) => current.includes(r));
  if (same && existing.is_enabled !== false) return existing;
  const mergedLabels = [...new Set([...(existing.labels || []), ...labels])];
  return feRequest<FeAlias>('PUT', `${domainPath()}/aliases/${encodeURIComponent(existing.id)}`, { recipients, labels: mergedLabels, is_enabled: true });
}

/** Catch-all `*`: every address on the domain (including ones not yet created) reaches the app. */
export function ensureCatchAllAlias() {
  return upsertWebhookAlias('*', 'NP Sprout catch-all: every address on the listings domain goes to the app', [FE_LABEL, 'catch-all']);
}

/** Named alias for one member address (jane.smith@… or jane.smith.replies@…). Throws on API errors. */
export function ensureForwardEmailAlias(address: string, kind: AliasKind) {
  const [local, domain] = address.toLowerCase().split('@');
  if (!local || domain !== LISTING_MAIL_DOMAIN) throw new ForwardEmailError(`Not a ${LISTING_MAIL_DOMAIN} address`, 400);
  const description = kind === 'listings' ? 'NP Sprout member sign-up address for directory listings' : 'NP Sprout member outreach reply address';
  return upsertWebhookAlias(local, description, [FE_LABEL, kind]);
}

/**
 * Best-effort alias creation right after a mailbox row is created. Never throws: the catch-all already delivers,
 * and the admin "Sync" button backfills anything that failed. Returns the alias id or null.
 */
export async function tryEnsureAlias(address: string, kind: AliasKind): Promise<string | null> {
  if (!forwardEmailConfigured() || !listingWebhookUrl()) return null;
  try {
    const alias = await ensureForwardEmailAlias(address, kind);
    return alias?.id || null;
  } catch (e) {
    console.error('[forward-email] alias not created for', address, e instanceof Error ? e.message : e);
    return null;
  }
}

/** HMAC-SHA256 of the raw request body with the webhook key (hex, base64 accepted), compared in constant time. */
export function verifyForwardEmailSignature(rawBody: string, header: string | null): boolean {
  const key = process.env.FORWARD_EMAIL_WEBHOOK_KEY?.trim();
  const given = (header || '').trim();
  if (!key || !given) return false;
  const mac = crypto.createHmac('sha256', key).update(rawBody, 'utf8').digest();
  const candidates = [mac.toString('hex'), mac.toString('base64')];
  const g = crypto.createHash('sha256').update(given.replace(/^sha256=/i, '')).digest();
  return candidates.some((c) => crypto.timingSafeEqual(crypto.createHash('sha256').update(c).digest(), g));
}
