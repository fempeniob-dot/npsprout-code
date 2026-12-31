import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { appSecretProof, facebookHost, graphVersion, instagramHost } from '@/lib/brand-voice/meta';
import { openSecret, sealSecret } from '@/lib/listings/vault';
import { siteUrl } from '@/lib/site-url';
import { accountMeta, accountOf, connectedAccount, ensureMemberAgent } from './channels';
import { isPretendId, pretendAccountFor, pretendMetaEnabled } from './providers/simulated-meta';
import { formatPhone, toE164 } from './twilio';
import { metaCode, whatsAppAuth, whatsAppGraph } from './whatsapp';
import type { ChannelConnectResult, MetaSignInKind } from './channel-contracts';

/**
 * Connecting Messenger, Instagram and WhatsApp by signing in with Meta. The member never sees or sends a token.
 * Messenger signs in with Facebook and connects one Page. Instagram signs in with Instagram and connects that account.
 * WhatsApp signs in with Facebook and connects one phone number.
 * No error text, code or token of Meta leaves this file: callers only get one of the agreed results.
 */

export const SIGN_IN_COOKIE = 'np_meta_connect';
export const SIGN_IN_PATH = '/api/messaging/channels/oauth/meta';
const SIGN_IN_SECONDS = 10 * 60;
/** What we need, and nothing more. All of them must be granted. For WhatsApp they are set in Meta's own configuration (`config_id`), and checked here. */
const PERMISSIONS: Record<MetaSignInKind, string[]> = {
  facebook: ['pages_show_list', 'pages_messaging', 'pages_manage_metadata'],
  instagram: ['instagram_business_basic', 'instagram_business_manage_messages'],
  whatsapp: ['whatsapp_business_management', 'whatsapp_business_messaging'],
};

export const isMetaSignInKind = (kind: unknown): kind is MetaSignInKind => kind === 'facebook' || kind === 'instagram' || kind === 'whatsapp';

// ---------- the signed state ----------

const hash = (text: string) => crypto.createHash('sha256').update(text).digest('base64url');
const equal = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
function signed(text: string): string | null {
  const secret = process.env.NEXTAUTH_SECRET;
  return secret ? crypto.createHmac('sha256', secret).update(`meta-sign-in:${text}`).digest('base64url') : null;
}

type State = { k: MetaSignInKind; u: string; c: string; e: number; w: 'pretend' | 'real' };
const world = (): State['w'] => (pretendMetaEnabled() ? 'pretend' : 'real');

const ownAddress = () => new URL(siteUrl());
/** Always our own address, never one from a request. Meta must know exactly the same one. */
const returnAddress = () => `${ownAddress().origin}${SIGN_IN_PATH}/callback`;

function appKeys(kind: MetaSignInKind): { id: string; secret: string } | null {
  const id = kind === 'instagram' ? process.env.META_INSTAGRAM_APP_ID : process.env.META_APP_ID;
  const secret = kind === 'instagram' ? process.env.META_INSTAGRAM_APP_SECRET : process.env.META_APP_SECRET;
  return id && secret ? { id, secret } : null;
}

/**
 * Meta's page for WhatsApp, opened in the same tab. Meta's pages do not promise that this works for WhatsApp: they only describe a pop-up.
 * If a pop-up must replace it, that changes this function, `exchangeWhatsAppCode`, and the start and the return of the sign-in, nothing else.
 */
function whatsAppSignInPage(appId: string, state: string): string | null {
  const configuration = process.env.META_WHATSAPP_CONFIG_ID;
  if (!configuration) return null;
  const query = new URLSearchParams({ client_id: appId, redirect_uri: returnAddress(), response_type: 'code', override_default_response_type: 'true', config_id: configuration, state });
  return `https://www.facebook.com/${whatsAppVersion()}/dialog/oauth?${query}`;
}
const whatsAppVersion = () => whatsAppGraph().split('/').pop();
const exchangeWhatsAppCode = async (code: string, app: { id: string; secret: string }) =>
  token(await ask(`${whatsAppGraph()}/oauth/access_token`, { client_id: app.id, client_secret: app.secret, redirect_uri: returnAddress(), code }));

export type SignInCookie = { name: string; value: string; httpOnly: true; secure: boolean; sameSite: 'lax'; path: string; maxAge: number };
/** An empty value removes the cookie. Only pretend mode, which runs on this computer, may work without https. */
export const signInCookie = (value: string): SignInCookie => ({
  name: SIGN_IN_COOKIE, value, httpOnly: true, secure: !pretendMetaEnabled(), sameSite: 'lax', path: SIGN_IN_PATH, maxAge: value ? SIGN_IN_SECONDS : 0,
});

/** Starts one sign-in. Null when this app is not set up for it. The cookie stays in this browser; the state in the address only holds its fingerprint. */
export function startSignIn(userId: string, kind: MetaSignInKind): { authorizeUrl: string; cookie: SignInCookie } | null {
  const cookie = `${kind}.${crypto.randomBytes(32).toString('base64url')}`;
  const state: State = { k: kind, u: hash(`member:${userId}`), c: hash(cookie), e: Date.now() + SIGN_IN_SECONDS * 1000, w: world() };
  const body = Buffer.from(JSON.stringify(state)).toString('base64url');
  const signature = signed(body);
  if (!signature) return null;
  const proof = `${body}.${signature}`;
  if (state.w === 'pretend') return { authorizeUrl: `${SIGN_IN_PATH}/simulate?${new URLSearchParams({ state: proof })}`, cookie: signInCookie(cookie) };

  const app = appKeys(kind);
  if (!app || ownAddress().protocol !== 'https:') return null;
  if (kind === 'whatsapp') {
    const authorizeUrl = whatsAppSignInPage(app.id, proof);
    return authorizeUrl ? { authorizeUrl, cookie: signInCookie(cookie) } : null;
  }
  const query = new URLSearchParams({ client_id: app.id, redirect_uri: returnAddress(), response_type: 'code', scope: PERMISSIONS[kind].join(','), state: proof });
  // Without this, Facebook does not ask again for a permission that was left out before.
  if (kind === 'facebook') query.set('auth_type', 'rerequest');
  const page = kind === 'facebook' ? `https://www.facebook.com/${graphVersion()}/dialog/oauth` : 'https://www.instagram.com/oauth/authorize';
  return { authorizeUrl: `${page}?${query}`, cookie: signInCookie(cookie) };
}

/** Which sign-in this browser started. Only for the way back to the right screen: it proves nothing. */
export function kindOfCookie(cookie: string | undefined): MetaSignInKind | null {
  const kind = cookie?.split('.')[0];
  return isMetaSignInKind(kind) ? kind : null;
}

/** The kind, when this state is ours, not too old, and started by this member in this browser. Null for anything else. */
export function checkState(state: string | null, cookie: string | undefined, userId: string): MetaSignInKind | null {
  const [body, signature, more] = (state ?? '').split('.');
  const expected = body ? signed(body) : null;
  if (!expected || !signature || more !== undefined || !cookie || !equal(signature, expected)) return null;
  let s: State;
  try {
    s = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as State;
  } catch {
    return null;
  }
  const ok = s.e > Date.now() && s.w === world() && equal(s.u, hash(`member:${userId}`)) && equal(s.c, hash(cookie)) && kindOfCookie(cookie) === s.k;
  return ok ? s.k : null;
}

/** True the first time only. The database decides, so of two answers at the same moment one counts. */
export async function useStateOnce(state: string): Promise<boolean> {
  try {
    await prisma.msgWebhookEvent.create({ data: { provider: 'meta', eventKey: `meta-sign-in:${hash(state)}`, kind: 'sign_in', payload: {} } });
    return true;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return false;
    throw e;
  }
}

// ---------- asking Meta ----------

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
/** Instagram Login puts some answers in a list with one item. */
const single = (v: Json): Json => (Array.isArray(v.data) ? obj(v.data[0]) : v);

/** Holds no text of Meta and no address: both can contain a token. */
class MetaRefused extends Error {
  name = 'MetaRefused';
  constructor(why: string, readonly code?: number) {
    super(why);
  }
}
async function ask(address: string, query: Record<string, string>, init: RequestInit = {}): Promise<Json> {
  let data: Json, ok = false;
  try {
    const res = await fetch(Object.keys(query).length ? `${address}?${new URLSearchParams(query)}` : address, { ...init, cache: 'no-store', signal: AbortSignal.timeout(15000) });
    ok = res.ok;
    data = obj(await res.json());
  } catch {
    throw new MetaRefused('no answer');
  }
  if (!ok || data.error || data.error_type) throw new MetaRefused('refused', metaCode(data));
  return data;
}

type Account = { id: string; name: string; token: string; endsAt: Date | null; /** WhatsApp only. */ wabaId?: string; displayPhone?: string };
type Found = { account: Account; listen: () => Promise<void> };
class Outcome extends Error {
  constructor(readonly result: ChannelConnectResult) {
    super(result);
  }
}
const token = (v: Json): string => {
  const t = str(v.access_token);
  if (!t) throw new MetaRefused('no token');
  return t;
};
const endsIn = (v: Json) => (Number(v.expires_in) > 0 ? new Date(Date.now() + Number(v.expires_in) * 1000) : null);

async function findPage(code: string, app: { id: string; secret: string }): Promise<Found> {
  const graph = `${facebookHost()}/${graphVersion()}`;
  const withToken = (t: string): Record<string, string> => ({ access_token: t, appsecret_proof: appSecretProof(t, app.secret)! });
  const keys = { client_id: app.id, client_secret: app.secret };
  const first = token(await ask(`${graph}/oauth/access_token`, { ...keys, redirect_uri: returnAddress(), code }));
  // The Page's own token only lasts when it is asked for with a long-lived one.
  const lasting = token(await ask(`${graph}/oauth/access_token`, { ...keys, grant_type: 'fb_exchange_token', fb_exchange_token: first }));

  const list = (await ask(`${graph}/me/permissions`, withToken(lasting))).data;
  const granted = (Array.isArray(list) ? list : []).map(obj).filter((p) => p.status === 'granted').map((p) => str(p.permission));
  if (PERMISSIONS.facebook.some((p) => !granted.includes(p))) throw new Outcome('missing_permission');

  const answer = await ask(`${graph}/me/accounts`, { ...withToken(lasting), fields: 'id,name,access_token', limit: '100' });
  const pages = new Map((Array.isArray(answer.data) ? answer.data : []).map(obj).filter((p) => str(p.id)).map((p) => [str(p.id), p]));
  if (pages.size > 1 || (pages.size > 0 && obj(answer.paging).next)) throw new Outcome('several_accounts');
  const [page] = pages.values();
  if (!page) throw new Outcome('no_account');
  const pageToken = token(page);

  const about = obj((await ask(`${graph}/debug_token`, { input_token: pageToken, access_token: `${app.id}|${app.secret}` })).data);
  if (about.is_valid === false) throw new MetaRefused('token not valid');
  return {
    // 0 means that Meta gives no end.
    account: { id: str(page.id), name: str(page.name), token: pageToken, endsAt: Number(about.expires_at) > 0 ? new Date(Number(about.expires_at) * 1000) : null },
    listen: () => subscribe(`${graph}/${encodeURIComponent(str(page.id))}`, { ...withToken(pageToken), subscribed_fields: 'messages,messaging_postbacks,message_echoes' }),
  };
}

async function findInstagram(code: string, app: { id: string; secret: string }): Promise<Found> {
  const form = new FormData();
  for (const [k, v] of Object.entries({ client_id: app.id, client_secret: app.secret, grant_type: 'authorization_code', redirect_uri: returnAddress(), code: code.replace(/#_$/, '') })) form.set(k, v);
  const first = single(await ask('https://api.instagram.com/oauth/access_token', {}, { method: 'POST', body: form }));
  const firstToken = token(first);
  const granted = Array.isArray(first.permissions) ? first.permissions.map(str) : str(first.permissions).split(',').map((p) => p.trim()).filter(Boolean);
  // Without a list we do not know what was allowed, and we do not assume it.
  if (!granted.length) throw new MetaRefused('no permissions');
  if (PERMISSIONS.instagram.some((p) => !granted.includes(p))) throw new Outcome('missing_permission');

  const lasting = await ask(`${instagramHost()}/access_token`, { grant_type: 'ig_exchange_token', client_secret: app.secret, access_token: firstToken });
  const accountToken = token(lasting);
  // `user_id` is the id that webhooks use. `id` is another one, only for this app.
  const me = single(await ask(`${instagramHost()}/${graphVersion()}/me`, { fields: 'user_id,username', access_token: accountToken }));
  const id = str(me.user_id);
  if (!id) throw new Outcome('no_account');
  return {
    account: { id, name: str(me.username), token: accountToken, endsAt: endsIn(lasting) },
    // Instagram sends echoes with `messages`; it has no field of their own.
    listen: () => subscribe(`${instagramHost()}/${graphVersion()}/${encodeURIComponent(id)}`, { access_token: accountToken, subscribed_fields: 'messages,messaging_postbacks' }),
  };
}

/** Asks Meta to send us the messages of this account. */
async function subscribe(account: string, query: Record<string, string>, headers?: Record<string, string>) {
  const answer = await ask(`${account}/subscribed_apps`, query, { method: 'POST', headers });
  if (String(answer.success) !== 'true') throw new MetaRefused('not subscribed');
}

// ---------- WhatsApp ----------

type PhoneNumber = { id: string; status: string; verified: boolean };
const phoneNumber = (n: Json): PhoneNumber => ({ id: str(n.id), status: str(n.status).toUpperCase(), verified: str(n.code_verification_status).toUpperCase() === 'VERIFIED' });
const NUMBER_FIELDS = 'id,display_phone_number,verified_name,status,code_verification_status';
/** Meta gave this answer only to our own question. An account or a number from our return address is never used. */
async function findWhatsApp(code: string, app: { id: string; secret: string }): Promise<{ account: Account & { wabaId: string }; number: PhoneNumber }> {
  const graph = whatsAppGraph(), lasting = await exchangeWhatsAppCode(code, app);
  const about = obj((await ask(`${graph}/debug_token`, { input_token: lasting, access_token: `${app.id}|${app.secret}` })).data);
  if (about.is_valid !== true || (about.app_id !== undefined && str(about.app_id) !== app.id)) throw new MetaRefused('token not valid');
  const scopes = (Array.isArray(about.scopes) ? about.scopes : []).map(str), shared = (Array.isArray(about.granular_scopes) ? about.granular_scopes : []).map(obj);
  if (PERMISSIONS.whatsapp.some((p) => !scopes.includes(p))) throw new Outcome('missing_permission');
  const [managed, messaged] = PERMISSIONS.whatsapp.map((p) => shared.find((s) => s.scope === p)?.target_ids).map((ids) => (Array.isArray(ids) ? ids.map(str).filter(Boolean) : null));
  // Without a list, the permission is for everything this person has, and we cannot tell what they chose.
  if (!managed) throw new MetaRefused('no accounts named');
  const accounts = Array.from(new Set(managed)).filter((id) => !messaged || messaged.includes(id));
  if (accounts.length > 10) throw new Outcome('several_accounts');

  const { proof, headers } = whatsAppAuth(lasting);
  const found: { wabaId: string; raw: Json }[] = [];
  for (const wabaId of accounts) {
    const answer = await ask(`${graph}/${encodeURIComponent(wabaId)}/phone_numbers`, { ...proof, fields: NUMBER_FIELDS, limit: '100' }, { headers });
    if (!Array.isArray(answer.data)) throw new MetaRefused('no list');
    // Numbers that were deleted or moved away stay in Meta's list, but are not shared any more.
    for (const raw of answer.data.map(obj)) if (str(raw.id) && !['DELETED', 'MIGRATED'].includes(str(raw.status).toUpperCase()) && !found.some((f) => str(f.raw.id) === str(raw.id))) found.push({ wabaId, raw });
    if (found.length > 1 || obj(answer.paging).next) throw new Outcome('several_accounts');
  }
  if (!found.length) throw new Outcome('no_account');
  const [{ wabaId, raw }] = found, phone = toE164(str(raw.display_phone_number));
  return {
    account: { id: str(raw.id), name: str(raw.verified_name), token: lasting, endsAt: Number(about.expires_at) > 0 ? new Date(Number(about.expires_at) * 1000) : null, wabaId, ...(phone ? { displayPhone: formatPhone(phone) } : {}) },
    number: phoneNumber(raw),
  };
}

/**
 * One sign-in at a time for one number, over all practices, while it is registered at Meta. Otherwise two practices could each give it a
 * PIN. The second one waits and then looks again. A holder that stopped halfway loses its turn after a short time.
 */
const TURN_ENDS_MS = 90_000, WAIT_FOR_TURN_MS = 30_000, LOOK_AGAIN_MS = 250;
async function inTurn<T>(numberId: string, work: () => Promise<T>): Promise<T> {
  const eventKey = `wa-connect:${hash(numberId)}`, until = Date.now() + WAIT_FOR_TURN_MS;
  let turn: { id: string } | null = null;
  while (!turn) {
    await prisma.msgWebhookEvent.deleteMany({ where: { eventKey, receivedAt: { lt: new Date(Date.now() - TURN_ENDS_MS) } } });
    try {
      turn = await prisma.msgWebhookEvent.create({ data: { provider: 'meta', eventKey, kind: 'sign_in', receivedAt: new Date(), payload: {} }, select: { id: true } });
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
      if (Date.now() > until) throw new MetaRefused('another sign-in is busy');
      await new Promise((done) => setTimeout(done, LOOK_AGAIN_MS));
    }
  }
  try {
    return await work();
  } finally {
    // When this fails, the turn ends by itself.
    await prisma.msgWebhookEvent.deleteMany({ where: { id: turn.id } }).catch(() => {});
  }
}

/** The PIN of this one number for this practice. It is saved, sealed, before Meta gets it, so a sign-in that stopped halfway can go on with the same one. */
async function pinFor(userId: string, numberId: string): Promise<string> {
  return prisma.$transaction(async (tx) => {
    const agent = await ensureMemberAgent(userId, tx);
    const mine = await tx.brandVoiceChannel.findMany({ where: { userId, kind: 'whatsapp' }, orderBy: { createdAt: 'asc' }, select: { id: true, externalId: true, meta: true } });
    const row = mine.find((r) => accountOf(r) === numberId), { pinSealed } = accountMeta(row?.meta);
    if (pinSealed) {
      const saved = openSecret(pinSealed);
      // Never a new one instead: the number may already have this PIN.
      if (!saved) throw new MetaRefused('saved PIN not readable');
      return saved;
    }
    const pin = String(crypto.randomInt(1_000_000)).padStart(6, '0');
    const meta = { ...accountMeta(row?.meta), accountId: numberId, pinSealed: sealSecret(pin) };
    // Without `externalId` a half-finished number receives nothing, sends nothing, and stays free for others.
    if (row) await tx.brandVoiceChannel.update({ where: { id: row.id }, data: { meta } });
    else await tx.brandVoiceChannel.create({ data: { userId, kind: 'whatsapp', agentId: agent.id, name: 'WhatsApp', externalId: null, status: 'disabled', meta } });
    return pin;
  }, { maxWait: 6_000, timeout: 10_000 });
}

/** Registers a number that Meta has verified. One try: Meta allows 10 in 72 hours. A number that is already connected is left alone. */
async function register(userId: string, number: PhoneNumber, accountToken: string) {
  if (number.status === 'CONNECTED') return;
  if (!number.verified) throw new Outcome('number_not_ready');
  // Blocked or limited by Meta: registering again does not help and could make it worse.
  if (number.status && !['PENDING', 'DISCONNECTED'].includes(number.status)) throw new MetaRefused('number not usable');
  const { proof, headers } = whatsAppAuth(accountToken), pin = await pinFor(userId, number.id);
  try {
    const answer = await ask(`${whatsAppGraph()}/${encodeURIComponent(number.id)}/register`, proof, { method: 'POST', headers, body: JSON.stringify({ messaging_product: 'whatsapp', pin }) });
    if (String(answer.success) !== 'true') throw new MetaRefused('not registered');
  } catch (e) {
    if (e instanceof MetaRefused && e.code === 133005) throw new Outcome('number_has_pin');
    if (e instanceof MetaRefused && e.code === 133006) throw new Outcome('number_not_ready');
    throw e;
  }
}

async function finishWhatsApp(userId: string, code: string, app: { id: string; secret: string }): Promise<ChannelConnectResult> {
  const { account } = await findWhatsApp(code, app);
  const refused = await cannotHave(userId, 'whatsapp', account.id);
  if (refused) return refused;
  return inTurn(account.id, async () => {
    // Another practice, or this one in another tab, may have finished while we waited.
    const now = await cannotHave(userId, 'whatsapp', account.id);
    if (now) return now;
    const { proof, headers } = whatsAppAuth(account.token);
    const number = phoneNumber(await ask(`${whatsAppGraph()}/${encodeURIComponent(account.id)}`, { ...proof, fields: NUMBER_FIELDS }, { headers }));
    if (number.id !== account.id) throw new MetaRefused('another number');
    await register(userId, number, account.token);
    await subscribe(`${whatsAppGraph()}/${encodeURIComponent(account.wabaId)}`, proof, headers);
    return saveConnection(userId, 'whatsapp', account);
  });
}

// ---------- saving ----------

/** Does someone else hold this account: another practice, or an admin channel? */
async function heldByOthers(userId: string, kind: MetaSignInKind, accountId: string) {
  const holder = await prisma.brandVoiceChannel.findFirst({ where: { kind, externalId: accountId }, select: { userId: true } });
  return !!holder && holder.userId !== userId;
}
/** Another practice has this account, or this member is connected with another one. Null: they can have it. */
async function cannotHave(userId: string, kind: MetaSignInKind, accountId: string): Promise<'already_used' | 'failed' | null> {
  if (await heldByOthers(userId, kind, accountId)) return 'already_used';
  const mine = await prisma.brandVoiceChannel.findMany({ where: { userId, kind }, orderBy: { createdAt: 'asc' }, select: { kind: true, status: true, externalId: true } });
  const current = connectedAccount(mine, kind);
  return current && current.externalId !== accountId ? 'failed' : null;
}

/**
 * Saves the connection. One member does this one at a time: `ensureMemberAgent` holds the member's own row until the end.
 * Two practices at the same moment are decided by the database, which allows an account once. So this never uses an upsert on the
 * account, which would take it over from its owner.
 */
export async function saveConnection(userId: string, kind: MetaSignInKind, account: Account): Promise<ChannelConnectResult> {
  if (isPretendId(account.id) !== pretendMetaEnabled()) return 'failed';
  try {
    return await prisma.$transaction(async (tx) => {
      const agent = await ensureMemberAgent(userId, tx);
      const holder = await tx.brandVoiceChannel.findFirst({ where: { kind, externalId: account.id }, select: { userId: true } });
      if (holder && holder.userId !== userId) return 'already_used' as const;
      const mine = await tx.brandVoiceChannel.findMany({ where: { userId, kind }, orderBy: { createdAt: 'asc' }, select: { id: true, kind: true, status: true, externalId: true, meta: true } });
      // "Connect again" is for the same account. Another one would leave the open conversations without an account to reply from.
      const current = connectedAccount(mine, kind);
      if (current && current.externalId !== account.id) return 'failed' as const;
      const row = mine.find((r) => r.externalId === account.id) ?? mine.find((r) => accountOf(r) === account.id);
      const { pinSealed } = accountMeta(row?.meta);
      const data = {
        name: account.name.trim().slice(0, 80) || { facebook: 'Facebook Page', instagram: 'Instagram account', whatsapp: 'WhatsApp' }[kind],
        externalId: account.id,
        authMode: kind === 'instagram' ? 'instagram' : 'page',
        tokenSealed: sealSecret(account.token),
        humanAgentTag: false,
        meta: {
          accountId: account.id,
          ...(account.endsAt ? { tokenEndsAt: account.endsAt.toISOString() } : {}),
          ...(account.wabaId ? { wabaId: account.wabaId } : {}),
          ...(account.displayPhone ? { displayPhone: account.displayPhone } : {}),
          ...(pinSealed ? { pinSealed } : {}),
        },
        status: 'active',
        lastError: null,
      };
      if (row) await tx.brandVoiceChannel.update({ where: { id: row.id }, data });
      else await tx.brandVoiceChannel.create({ data: { ...data, userId, kind, agentId: agent.id } });
      return 'connected' as const;
    }, { maxWait: 6_000, timeout: 10_000 });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return 'already_used';
    throw e;
  }
}

/** The choices on the "Test sign-in" page. */
export const PRETEND_CODES = ['approve', 'leave_out', 'no_account', 'several', 'ended'] as const;
/** Only for WhatsApp. */
export const PRETEND_NUMBER_CODES = ['number_not_ready', 'number_has_pin'] as const;
function pretendFound(userId: string, kind: MetaSignInKind, code: string): Found {
  if (code === 'leave_out') throw new Outcome('missing_permission');
  if (code === 'no_account') throw new Outcome('no_account');
  if (code === 'several') throw new Outcome('several_accounts');
  if (kind === 'whatsapp' && (code === 'number_not_ready' || code === 'number_has_pin')) throw new Outcome(code);
  if (code !== 'approve' && code !== 'ended') throw new MetaRefused('unknown code');
  return { account: { ...pretendAccountFor(userId, kind), token: 'pretend-token', endsAt: code === 'ended' ? new Date() : null }, listen: async () => {} };
}

/** The person came back with a code. Nothing of an earlier connection changes unless this ends in 'connected'. */
export async function finishSignIn(userId: string, kind: MetaSignInKind, code: string): Promise<ChannelConnectResult> {
  try {
    const app = appKeys(kind);
    if (!pretendMetaEnabled() && !app) return 'failed';
    if (!pretendMetaEnabled() && kind === 'whatsapp') return await finishWhatsApp(userId, code, app!);
    const found = pretendMetaEnabled() ? pretendFound(userId, kind, code) : await (kind === 'facebook' ? findPage : findInstagram)(code, app!);
    const refused = await cannotHave(userId, kind, found.account.id);
    if (refused) return refused;
    await found.listen();
    return await saveConnection(userId, kind, found.account);
  } catch (e) {
    if (e instanceof Outcome) return e.result;
    console.error('[messaging] connecting failed', e instanceof Error ? e.name : 'error');
    return 'failed';
  }
}
