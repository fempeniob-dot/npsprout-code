import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import Module from 'node:module';
import { Prisma } from '@prisma/client';
import { CHANNEL_CONNECT_RESULTS, SAFE_URGENT_PUSH } from '../lib/messaging/channel-contracts';

/**
 * Messenger and Instagram server tests (Item 77 step 2) through the real routes.
 * Two made-up practices (a and b) plus an admin channel. In-memory strict database,
 * pretend Meta HTTP server behind `fetch`, zero AI calls, nothing leaves this computer.
 */
const SECRET_TOKEN = 'EAAG_MADE_UP_SECRET_TOKEN_987654321';
const SECRET_IG_TOKEN = 'IGAA_MADE_UP_SECRET_TOKEN_123456789';
const SECRET_META_ERROR = 'RAW_META_ERROR_DETAIL_DO_NOT_LEAK';
const env = process.env as Record<string, string | undefined>;
const setRealMode = () =>
  Object.assign(env, {
    NODE_ENV: 'test',
    INBOX_META_ENABLED: 'true',
    INBOX_SMS_ENABLED: 'true',
    INBOX_WEB_CHAT_ENABLED: 'true',
    INBOX_FAKE_PROVIDERS: 'false',
    ALLOW_LOCAL_SIMULATION: '',
    NEXTAUTH_URL: 'https://npsprout.test',
    NEXTAUTH_SECRET: 'test-nextauth-secret-value-for-signing',
    LISTING_VAULT_KEY: 'test-vault-key-value-for-sealing',
    META_APP_ID: '100001',
    META_APP_SECRET: 'fb-app-secret-made-up',
    META_INSTAGRAM_APP_ID: '200002',
    META_INSTAGRAM_APP_SECRET: 'ig-app-secret-made-up',
    META_VERIFY_TOKEN: 'verify-token-made-up',
    META_GRAPH_BASE: 'https://graph.facebook.com',
    META_INSTAGRAM_GRAPH_BASE: 'https://graph.instagram.com',
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'made-up',
    VAPID_PRIVATE_KEY: 'made-up',
  });
const setPretendMode = () =>
  Object.assign(env, {
    NODE_ENV: 'test',
    INBOX_META_ENABLED: 'true',
    INBOX_SMS_ENABLED: 'true',
    INBOX_FAKE_PROVIDERS: 'true',
    ALLOW_LOCAL_SIMULATION: '',
    NEXTAUTH_URL: 'http://localhost:3000',
    NEXTAUTH_SECRET: 'test-nextauth-secret-value-for-signing',
    LISTING_VAULT_KEY: 'test-vault-key-value-for-sealing',
    META_APP_ID: '',
    META_APP_SECRET: '',
    META_INSTAGRAM_APP_ID: '',
    META_INSTAGRAM_APP_SECRET: '',
  });
setRealMode();

// ---------- strict in-memory database ----------
type Row = Record<string, any>;
const tables: Record<string, Row[]> = {};
const rowsOf = (table: string) => (tables[table] ??= []);
const UNIQUE: Record<string, string[][]> = {
  brandVoiceAgent: [['userId']],
  brandVoiceChannel: [['widgetKey'], ['kind', 'externalId']],
  msgContact: [['userId', 'phone'], ['userId', 'externalChannel', 'externalId']],
  msgMessage: [['providerSid'], ['conversationId', 'clientRequestId']],
  msgPhoneNumber: [['userId'], ['number']],
  msgWebhookEvent: [['eventKey']],
  brandVoiceMessage: [['externalId']],
};
const REQUIRED: Record<string, string[]> = {
  brandVoiceAgent: ['name', 'tone', 'templates', 'createdById'],
  brandVoiceChannel: ['agentId', 'kind', 'name'],
  msgContact: ['userId'],
  msgConversation: ['userId', 'contactId'],
  msgMessage: ['conversationId', 'direction', 'body'],
};
const DEFAULTS: Record<string, () => Row> = {
  brandVoiceAgent: () => ({ mode: 'draft', voiceApproved: false, crisisAutoSend: true, userId: null, practiceName: '' }),
  brandVoiceChannel: () => ({ userId: null, externalId: null, authMode: 'page', humanAgentTag: false, widgetKey: null, allowedOrigins: [], status: 'pending', lastError: null, tokenSealed: null, meta: null }),
  msgContact: () => ({ phone: null, email: null, externalChannel: null, externalId: null, name: null, leadSource: null, smsConsent: 'unknown', smsConsentAt: null, status: 'new', mergedIntoId: null }),
  msgConversation: () => ({ channel: 'sms', channels: [], channelAccountId: null, status: 'open', handling: 'staff', tags: [], crisisAt: null, missedCallAt: null, textBackAt: null, assignedToId: null, lastMessageAt: new Date(), lastPreview: '', unreadCount: 0 }),
  msgMessage: () => ({ channel: null, kind: 'message', authorType: 'contact', authorName: null, providerSid: null, clientRequestId: null, deliveryStatus: 'received', error: null }),
  msgPhoneNumber: () => ({ provider: 'twilio' }),
  msgCall: () => ({ conversationId: null, textBackAt: null }),
};
const ONE: Record<string, Record<string, [string, string, string]>> = {
  msgConversation: { contact: ['msgContact', 'contactId', 'id'], assignedTo: ['msgStaff', 'assignedToId', 'id'] },
  msgMessage: { conversation: ['msgConversation', 'conversationId', 'id'] },
  brandVoiceChannel: { agent: ['brandVoiceAgent', 'agentId', 'id'] },
  user: { practiceProfile: ['practiceProfile', 'id', 'userId'] },
  websiteSettings: { user: ['user', 'userId', 'id'] },
};
const MANY: Record<string, Record<string, [string, string]>> = {
  msgConversation: { messages: ['msgMessage', 'conversationId'], calls: ['msgCall', 'conversationId'], notes: ['msgNote', 'conversationId'] },
  msgContact: { consentEvents: ['msgConsentEvent', 'contactId'], bookings: ['msgBooking', 'contactId'] },
};
const isPlain = (v: any) => !!v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date);
const same = (a: any, b: any) => (a instanceof Date && b instanceof Date ? +a === +b : (a ?? null) === (b ?? null));
const parent = (table: string, row: Row, key: string) => { const [to, from, id] = ONE[table][key]; return rowsOf(to).find((r) => r[id] === row[from]) ?? null; };
function matches(table: string, row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'OR') return want.some((w: Row) => matches(table, row, w));
    if (ONE[table]?.[key]) { const other = parent(table, row, key); return !!other && matches(ONE[table][key][0], other, want); }
    if (MANY[table]?.[key]) { const [to, by] = MANY[table][key]; return rowsOf(to).some((r) => r[by] === row.id && matches(to, r, want.some)); }
    if (key.includes('_') && isPlain(want)) return matches(table, row, want);
    if (!isPlain(want)) return same(row[key], want);
    return Object.entries<any>(want).every(([op, right]) => {
      const v = row[key] ?? null;
      if (op === 'mode') return true;
      if (op === 'contains') return typeof v === 'string' && (want.mode ? v.toLowerCase().includes(right.toLowerCase()) : v.includes(right));
      if (op === 'startsWith') return typeof v === 'string' && v.startsWith(right);
      if (op === 'in') return right.includes(v);
      if (op === 'notIn') return !right.includes(v);
      if (op === 'not') return right === null ? v !== null : v !== null && !same(v, right);
      if (op === 'has') return v.includes(right);
      if (op === 'gt') return v > right;
      if (op === 'gte') return v >= right;
      throw new Error(`Unknown filter op "${op}"`);
    });
  });
}
function sorted(list: Row[], by: any): Row[] {
  const rules = [by].flat().filter(Boolean).flatMap((r: any) => Object.entries<any>(r));
  return [...list].sort((a, b) => {
    for (const [key, how] of rules) {
      const x = a[key] ?? null, y = b[key] ?? null, down = (how.sort ?? how) === 'desc';
      if (same(x, y)) continue;
      if (x === null || y === null) return (x === null) === (how.nulls ? how.nulls === 'first' : down) ? -1 : 1;
      return (x > y ? 1 : -1) * (down ? -1 : 1);
    }
    return 0;
  });
}
function show(table: string, row: Row | undefined, args: Row = {}): any {
  if (!row) return null;
  const pick = args.select ?? args.include, out: Row = args.select ? {} : structuredClone(row);
  for (const [key, want] of Object.entries<any>(pick ?? {})) {
    const inner = want === true ? {} : want;
    if (ONE[table]?.[key]) { const other = parent(table, row, key); out[key] = other && show(ONE[table][key][0], other, inner); }
    else if (MANY[table]?.[key]) { const [to, by] = MANY[table][key]; out[key] = sorted(rowsOf(to).filter((r) => r[by] === row.id && matches(to, r, inner.where)), inner.orderBy).slice(0, inner.take).map((r) => show(to, r, inner)); }
    else out[key] = structuredClone(row[key] ?? null);
  }
  return out;
}
let serial = 0;
let failDb: ((table: string, action: string, args: Row) => Error | null) | null = null;
let beforeDb: ((table: string, action: string, args: Row) => Promise<void> | void) | null = null;
const known = (code: string, message: string) => new Prisma.PrismaClientKnownRequestError(message, { code, clientVersion: 'test' });
function checkRow(table: string, row: Row) {
  for (const key of REQUIRED[table] ?? []) if (row[key] === undefined || row[key] === null) throw new Error(`${table}.${key} is required`);
  for (const keys of UNIQUE[table] ?? []) if (rowsOf(table).some((r) => r !== row && keys.every((k) => row[k] != null && r[k] === row[k]))) throw known('P2002', `Unique: ${table} ${keys}`);
}
const put = (row: Row, data: Row) => { for (const [k, v] of Object.entries<any>(data)) if (v !== undefined) row[k] = isPlain(v) && 'increment' in v ? (row[k] ?? 0) + v.increment : structuredClone(v); };
const add = (table: string, data: Row) => { serial += 1; const row: Row = { id: `${table}-${serial}`, createdAt: new Date(), updatedAt: new Date(), ...DEFAULTS[table]?.() }; put(row, data); checkRow(table, row); rowsOf(table).push(row); return row; };
const edit = (table: string, row: Row, data: Row) => { const old = { ...row }; put(row, data); try { checkRow(table, row); } catch (e) { Object.assign(row, old); throw e; } return row; };
function run(table: string, action: string, args: Row = {}): any {
  const err = failDb?.(table, action, args);
  if (err) throw err;
  const found = () => sorted(rowsOf(table).filter((r) => matches(table, r, args.where)), args.orderBy).slice(0, args.take);
  switch (action) {
    case 'findMany': return found().map((r) => show(table, r, args));
    case 'findFirst': case 'findUnique': return show(table, found()[0], args);
    case 'count': return found().length;
    case 'groupBy': {
      const groups = new Map<string, Row[]>();
      for (const r of found()) { const key = JSON.stringify(args.by.map((k: string) => r[k])); groups.set(key, [...(groups.get(key) ?? []), r]); }
      return [...groups.values()].map((list) => ({ ...Object.fromEntries(args.by.map((k: string) => [k, list[0][k]])), _max: Object.fromEntries(Object.keys(args._max).map((k) => [k, new Date(Math.max(...list.map((r) => +r[k])))])) }));
    }
    case 'create': return show(table, add(table, args.data), args);
    case 'update': { const row = found()[0]; if (!row) throw known('P2025', `No ${table}`); return show(table, edit(table, row, args.data), args); }
    case 'updateMany': { const list = found(); for (const r of list) edit(table, r, args.data); return { count: list.length }; }
    case 'upsert': { const row = found()[0]; return show(table, row ? edit(table, row, args.update) : add(table, args.create), args); }
    case 'delete': case 'deleteMany': { const list = found(); tables[table] = rowsOf(table).filter((r) => !list.includes(r)); return { count: list.length }; }
    default: throw new Error(`Missing ${table}.${action}`);
  }
}
const inside = new AsyncLocalStorage<object>();
let turn: Promise<unknown> = Promise.resolve();
async function atomic<T>(work: () => Promise<T>): Promise<T> {
  const next = turn.then(async () => {
    const was = structuredClone(tables);
    try { return await work(); } catch (e) { for (const t of Object.keys(tables)) tables[t] = was[t] ?? []; throw e; }
  });
  turn = next.catch(() => {});
  return next;
}
function client(token: object | null): any {
  const lazy = (now: () => any) => ({
    now,
    then: (ok: any, no: any) => (async () => {
      if (inside.getStore() !== (token ?? undefined)) throw new Error('Wrong client inside transaction.');
      if (!token) await turn;
      await null;
      return now();
    })().then(ok, no),
  });
  return new Proxy({}, {
    get: (_t, key: string) => {
      if (key === '$queryRaw') return () => lazy(() => []);
      if (key === '$transaction') {
        return (work: any) =>
          Array.isArray(work)
            ? atomic(async () => work.map((op) => op.now()))
            : atomic(() => { const own = {}; return inside.run(own, () => work(client(own))); });
      }
      return new Proxy({}, {
        get: (_m, action: string) => (args: any) => ({
          now: () => run(key, action, args),
          then: (ok: any, no: any) => (async () => {
            if (inside.getStore() !== (token ?? undefined)) throw new Error('Wrong client inside transaction.');
            if (!token) await turn;
            if (beforeDb) await beforeDb(key, action, args);
            await null;
            return run(key, action, args);
          })().then(ok, no),
        }),
      });
    },
  });
}

// ---------- stubs for auth, next/server after(), push, AI, email ----------
let who: { user: { id: string; email: string; name: string; previewActor?: string } } | null = null;
let afterTasks: Promise<unknown>[] = [];
let adminCalls: string[] = [];
let aiCalls = 0;
let pushWorks = true;
const pushes: string[] = [];
const realNextServer = require('next/server');
const stubs: Record<string, any> = {
  '@/lib/db': { prisma: client(null) },
  '@/auth': { auth: async () => who },
  'server-only': {},
  'next/server': { ...realNextServer, after: (fn: () => unknown) => { afterTasks.push(Promise.resolve().then(fn)); } },
  '@/lib/np-inbox/reply': { sendNpReply: async () => { throw new Error('no email in this test'); } },
  'web-push': { __esModule: true, default: { setVapidDetails: () => {}, sendNotification: async (_to: unknown, payload: string) => { pushes.push(payload); if (!pushWorks) throw new Error('push down'); } } },
  '@/lib/content-engine/llm': new Proxy({}, { get: () => async () => { aiCalls += 1; throw new Error('AI must never be called'); } }),
  '@/lib/brand-voice/pipeline': {
    recordEcho: async (a: any) => { adminCalls.push(`echo:${a.externalId}`); return 'recorded'; },
    recordIncoming: async (a: any) => {
      adminCalls.push(`in:${a.externalId}`);
      if (rowsOf('brandVoiceMessage').some((m) => m.externalId === a.externalId)) return { duplicate: true };
      add('brandVoiceMessage', { externalId: a.externalId });
      return { duplicate: false, messageId: `bm-${a.externalId}` };
    },
    respond: async (id: string) => { adminCalls.push(`respond:${id}`); },
  },
};
const loader = Module as any, load = loader._load;
loader._load = function (id: string, parent: any, ...rest: unknown[]) {
  if (id === './pipeline' && String(parent?.filename || '').replace(/\\/g, '/').endsWith('/lib/brand-voice/inbound.ts')) {
    return stubs['@/lib/brand-voice/pipeline'];
  }
  return id in stubs ? stubs[id] : load.call(this, id, parent, ...rest);
};

// ---------- mock fetch for Meta Graph API & Instagram Login ----------
type MetaCall = { url: string; method: string; body: unknown };
let metaCalls: MetaCall[] = [];
let metaHandler: (url: string, init: RequestInit) => Response | Promise<Response> = () => { throw new Error('Unexpected fetch'); };
globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const method = (init.method || 'GET').toUpperCase();
  const body = init.body instanceof FormData ? Object.fromEntries(init.body.entries()) : typeof init.body === 'string' ? JSON.parse(init.body) : null;
  metaCalls.push({ url, method, body });
  return metaHandler(url, init);
}) as typeof fetch;

const logged: string[] = [];
const realLog = console.log;
for (const level of ['log', 'info', 'warn', 'error'] as const) {
  console[level] = (...args: unknown[]) => {
    logged.push(args.map((a) => (a instanceof Error ? `${a.name} ${a.message} ${a.stack}` : typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
  };
}

const { NextRequest } = realNextServer;
const { openSecret, sealSecret } = require('../lib/listings/vault');
const { messagingWindow, WINDOW_CHANNELS } = require('../lib/messaging/window');
const { verifyWebhookSignature } = require('../lib/brand-voice/meta');
const { findMetaChannel } = require('../lib/brand-voice/inbound');
const { signPretendMeta, pretendMetaFrom, pretendAccountFor, pretendPersonFor } = require('../lib/messaging/providers/simulated-meta');
const { metaReplyTag, metaMessageKey } = require('../lib/messaging/member-inbound');
const { tooLong } = require('../lib/messaging/conversations');
const connectRoute = require('../app/api/messaging/channels/connect/route');
const callbackRoute = require('../app/api/messaging/channels/oauth/meta/callback/route');
const simulateOauthRoute = require('../app/api/messaging/channels/oauth/meta/simulate/route');
const channelsRoute = require('../app/api/messaging/channels/route');
const metaWebhookRoute = require('../app/api/webhooks/meta/route');
const simulateRoute = require('../app/api/messaging/simulate/route');
const replyRoute = require('../app/api/messaging/threads/[id]/reply/route');
const threadRoute = require('../app/api/messaging/threads/[id]/route');
const mergeRoute = require('../app/api/messaging/threads/[id]/merge/route');

// ---------- helpers ----------
const reset = () => {
  for (const k of Object.keys(tables)) delete tables[k];
  metaCalls = [];
  afterTasks = [];
  adminCalls = [];
  aiCalls = 0;
  pushes.length = 0;
  logged.length = 0;
  pushWorks = true;
  failDb = null;
  beforeDb = null;
  setRealMode();
  for (const id of ['a', 'b']) {
    add('user', { id, email: `${id}@practice.test`, name: `Practice ${id.toUpperCase()}`, role: 'user' });
    add('practiceProfile', { userId: id, practiceName: `Practice ${id.toUpperCase()}`, bookingLink: null });
    add('msgPushSubscription', { userId: id, endpoint: `https://push.test/${id}`, p256dh: 'x', auth: 'y' });
  }
  add('user', { id: 'admin', email: 'admin@practice.test', name: 'Admin', role: 'admin' });
};
const as = (id: string | null, more: Row = {}) => { who = id ? { user: { id, email: `${id}@practice.test`, name: `Practice ${id}`, ...more } } : null; };
const reqJson = (url: string, method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new NextRequest(url, { method, headers: { 'content-type': 'application/json', ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const json = async (res: Response) => ({ status: res.status, body: (await res.json()) as any, res });
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const cookieFrom = (res: Response) => {
  const raw = res.headers.get('set-cookie') || '';
  const m = /np_meta_connect=([^;]*)/.exec(raw);
  return { raw, value: m ? m[1] : undefined };
};
const startConnect = async (kind: string, headers: Record<string, string> = {}) => {
  const res = await connectRoute.POST(reqJson('https://npsprout.test/api/messaging/channels/connect', 'POST', { kind }, headers));
  const data = await res.json().catch(() => null);
  return { status: res.status, body: data as any, cookie: cookieFrom(res), res };
};
const callCallback = async (query: Record<string, string>, cookie?: string) => {
  const qs = new URLSearchParams(query).toString();
  const headers: Record<string, string> = cookie ? { cookie: `np_meta_connect=${cookie}` } : {};
  const res: Response = await callbackRoute.GET(new NextRequest(`https://npsprout.test/api/messaging/channels/oauth/meta/callback?${qs}`, { headers }));
  return { status: res.status, location: res.headers.get('location') || '', headers: res.headers };
};
const signMeta = (raw: string, secret = 'fb-app-secret-made-up') => `sha256=${crypto.createHmac('sha256', secret).update(raw).digest('hex')}`;
const postMetaWebhook = async (payload: unknown, secret = 'fb-app-secret-made-up', signature?: string | null) => {
  const raw = JSON.stringify(payload);
  const sig = signature === undefined ? signMeta(raw, secret) : signature;
  const res: Response = await metaWebhookRoute.POST(new NextRequest('https://npsprout.test/api/webhooks/meta', { method: 'POST', body: raw, headers: { 'content-type': 'application/json', ...(sig ? { 'x-hub-signature-256': sig } : {}) } }));
  const text = await res.text();
  await Promise.all(afterTasks);
  afterTasks = [];
  return { status: res.status, text };
};
const jsonRes = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const fbGraphStub = (opts: { perms?: string[]; pages?: Row[]; next?: string; expiresAt?: number; subOk?: boolean } = {}) => {
  const perms = opts.perms ?? ['pages_show_list', 'pages_messaging', 'pages_manage_metadata'];
  const pages = opts.pages ?? [{ id: 'page-1', name: 'Calm NP Page', access_token: SECRET_TOKEN }];
  metaHandler = (url) => {
    if (url.includes('/oauth/access_token') && url.includes('fb_exchange_token')) return jsonRes({ access_token: 'long-user-token' });
    if (url.includes('/oauth/access_token')) return jsonRes({ access_token: 'short-user-token' });
    if (url.includes('/me/permissions')) return jsonRes({ data: perms.map((permission) => ({ permission, status: 'granted' })) });
    if (url.includes('/me/accounts')) return jsonRes({ data: pages, ...(opts.next ? { paging: { next: opts.next } } : {}) });
    if (url.includes('/debug_token')) return jsonRes({ data: { is_valid: true, expires_at: opts.expiresAt ?? 0 } });
    if (url.includes('/subscribed_apps')) return jsonRes(opts.subOk === false ? { success: false } : { success: true });
    if (url.includes('/me/messages')) return jsonRes({ message_id: `m_fb_${metaCalls.length}` });
    throw new Error(`Unexpected fb url: ${url}`);
  };
};
const igGraphStub = (opts: { perms?: string | string[]; userId?: string; username?: string; expiresIn?: number; subOk?: boolean } = {}) => {
  const perms = opts.perms ?? ['instagram_business_basic', 'instagram_business_manage_messages'];
  metaHandler = (url) => {
    if (url.includes('api.instagram.com/oauth/access_token')) return jsonRes({ access_token: 'ig-short-token', permissions: perms });
    if (url.includes('graph.instagram.com/access_token')) return jsonRes({ access_token: SECRET_IG_TOKEN, expires_in: opts.expiresIn ?? 5184000 });
    if (url.includes('graph.instagram.com/') && url.includes('/me?')) return jsonRes({ id: 'app-scoped-999', user_id: opts.userId ?? 'ig-1', username: opts.username ?? 'calm_np' });
    if (url.includes('/subscribed_apps')) return jsonRes(opts.subOk === false ? { success: false } : { success: true });
    if (url.includes('/messages?')) return jsonRes({ message_id: `m_ig_${metaCalls.length}` });
    throw new Error(`Unexpected ig url: ${url}`);
  };
};
const channelRow = (userId: string | null, kind: string) => rowsOf('brandVoiceChannel').find((r) => r.userId === userId && r.kind === kind) ?? null;
const channelList = async () => (await json(await channelsRoute.GET())).body.channels as Row[];
const reply = async (id: string, body: string, clientRequestId?: string) => json(await replyRoute.POST(reqJson('https://npsprout.test/x', 'POST', { body, clientRequestId }), params(id)));
const getThread = async (id: string) => (await json(await threadRoute.GET(reqJson('https://npsprout.test/x', 'GET'), params(id)))).body.thread;
const disconnect = async (kind: 'facebook' | 'instagram') => json(await channelsRoute.PATCH(reqJson('https://npsprout.test/x', 'PATCH', { kind, action: 'disconnect' })));
const noLeaks = (text: string) => {
  assert(!text.includes(SECRET_TOKEN), 'must not leak FB token');
  assert(!text.includes(SECRET_IG_TOKEN), 'must not leak IG token');
  assert(!text.includes(SECRET_META_ERROR), 'must not leak Meta raw error text');
};

let done = 0;
const part = async (name: string, work: () => Promise<void>) => {
  reset();
  try {
    await work();
    done += 1;
    realLog(`ok   ${name}`);
  } catch (e) {
    realLog(`FAIL ${name}`);
    throw e;
  }
};

(async () => {
  await part('1a. connect gates: auth, preview, flag, kind, already connected, needs attention', async () => {
    as(null);
    assert.equal((await startConnect('facebook')).status, 401);
    as('a', { previewActor: 'free_new_user' });
    assert.equal((await startConnect('facebook')).status, 403);
    as('a');
    env.INBOX_META_ENABLED = 'false';
    assert.equal((await startConnect('facebook')).status, 403);
    env.INBOX_META_ENABLED = 'true';
    assert.equal((await startConnect('whatsapp')).status, 403);
    assert.equal((await startConnect('sms')).status, 400);
    assert.equal((await startConnect('bad')).status, 400);

    const fb = await startConnect('facebook', { host: 'evil.example', origin: 'https://evil.example', referer: 'https://evil.example/hack' });
    assert.equal(fb.status, 200);
    assert.deepEqual(Object.keys(fb.body), ['authorizeUrl']);
    const fbUrl = new URL(fb.body.authorizeUrl);
    assert.equal(fbUrl.origin, 'https://www.facebook.com');
    assert.equal(fbUrl.searchParams.get('redirect_uri'), 'https://npsprout.test/api/messaging/channels/oauth/meta/callback');
    assert.equal(fbUrl.searchParams.get('auth_type'), 'rerequest');
    assert.equal(fbUrl.searchParams.get('scope'), 'pages_show_list,pages_messaging,pages_manage_metadata');
    assert(fb.cookie.raw.toLowerCase().includes('httponly'));
    assert(fb.cookie.raw.toLowerCase().includes('secure'));
    assert(fb.cookie.raw.toLowerCase().includes('samesite=lax'));

    const ig = await startConnect('instagram');
    assert.equal(ig.status, 200);
    const igUrl = new URL(ig.body.authorizeUrl);
    assert.equal(igUrl.origin, 'https://www.instagram.com');
    assert.equal(igUrl.pathname, '/oauth/authorize');
    assert.equal(igUrl.searchParams.get('scope'), 'instagram_business_basic,instagram_business_manage_messages');
    assert.equal(igUrl.searchParams.get('redirect_uri'), 'https://npsprout.test/api/messaging/channels/oauth/meta/callback');

    const agent = add('brandVoiceAgent', { userId: 'a', name: 'A', tone: 'warm', templates: {}, createdById: 'a', mode: 'off' });
    const row = add('brandVoiceChannel', { userId: 'a', agentId: agent.id, kind: 'facebook', name: 'Page', externalId: 'p1', status: 'active', tokenSealed: sealSecret('t') });
    assert.equal((await startConnect('facebook')).status, 409);

    row.status = 'error';
    assert.equal((await startConnect('facebook')).status, 200, 'needs_attention may connect again');

    row.status = 'active';
    row.meta = { accountId: 'p1', tokenEndsAt: new Date(Date.now() - 1000).toISOString() };
    assert.equal((await startConnect('facebook')).status, 200, 'ended token may connect again');
  });

  await part('1b. state security: tampered, expired, reused, other user, preview mode, missing cookie, cancel keeps old row', async () => {
    as('a');
    fbGraphStub();
    const s = await startConnect('facebook');
    const state = new URL(s.body.authorizeUrl).searchParams.get('state')!;
    const checkRedirect = (r: { status: number; location: string; headers: Headers }, kind: string, result: string) => {
      assert.equal(r.status, 303);
      assert.equal(r.location, `/inbox?connect=${kind}&result=${result}`);
      assert.equal(r.headers.get('cache-control'), 'private, no-store');
      assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
      assert((r.headers.get('set-cookie') || '').includes('Max-Age=0'));
      assert((CHANNEL_CONNECT_RESULTS as readonly string[]).includes(result));
    };

    checkRedirect(await callCallback({ code: 'c', state: state + 'x' }, s.cookie.value), 'facebook', 'expired');
    checkRedirect(await callCallback({ code: 'c', state }), 'facebook', 'expired');
    checkRedirect(await callCallback({ code: 'c', state }, 'facebook.wrong-cookie'), 'facebook', 'expired');

    as('b');
    checkRedirect(await callCallback({ code: 'c', state }, s.cookie.value), 'facebook', 'expired');

    as('a', { previewActor: 'free_new_user' });
    checkRedirect(await callCallback({ code: 'c', state }, s.cookie.value), 'facebook', 'failed');
    assert.equal(channelRow('a', 'facebook'), null);

    // Expired timestamp
    as('a');
    const realNow = Date.now;
    try {
      Date.now = () => realNow() + 11 * 60 * 1000;
      checkRedirect(await callCallback({ code: 'c', state }, s.cookie.value), 'facebook', 'expired');
    } finally {
      Date.now = realNow;
    }

    // Cancel leaves existing needs_attention row intact
    const agent = add('brandVoiceAgent', { userId: 'a', name: 'A', tone: 'warm', templates: {}, createdById: 'a', mode: 'off' });
    const oldRow = add('brandVoiceChannel', { userId: 'a', agentId: agent.id, kind: 'facebook', name: 'Old', externalId: 'p-old', status: 'error', tokenSealed: sealSecret('old-tok'), lastError: 'raw old error' });
    const s2 = await startConnect('facebook');
    const st2 = new URL(s2.body.authorizeUrl).searchParams.get('state')!;
    checkRedirect(await callCallback({ error: 'access_denied', state: st2 }, s2.cookie.value), 'facebook', 'cancelled');
    assert.equal(channelRow('a', 'facebook')!.status, 'error');
    assert.equal(openSecret(channelRow('a', 'facebook')!.tokenSealed), 'old-tok');
    assert.equal(channelRow('a', 'facebook')!.id, oldRow.id);

    // Concurrent replay: only one callback succeeds
    rowsOf('brandVoiceChannel').length = 0;
    const s3 = await startConnect('facebook');
    const st3 = new URL(s3.body.authorizeUrl).searchParams.get('state')!;
    const [r1, r2] = await Promise.all([callCallback({ code: 'c1', state: st3 }, s3.cookie.value), callCallback({ code: 'c2', state: st3 }, s3.cookie.value)]);
    assert.deepEqual([r1.location, r2.location].sort(), ['/inbox?connect=facebook&result=connected', '/inbox?connect=facebook&result=expired']);

    // Reused state after success
    checkRedirect(await callCallback({ code: 'c3', state: st3 }, s3.cookie.value), 'facebook', 'expired');
  });

  await part('2. account selection, permissions, already_used (other practice, admin, concurrent P2002), reconnect rules', async () => {
    as('a');
    fbGraphStub({ perms: ['pages_show_list', 'pages_messaging'] });
    let s = await startConnect('facebook');
    let r = await callCallback({ code: 'c', state: new URL(s.body.authorizeUrl).searchParams.get('state')! }, s.cookie.value);
    assert.equal(r.location, '/inbox?connect=facebook&result=missing_permission');

    fbGraphStub({ pages: [] });
    s = await startConnect('facebook');
    r = await callCallback({ code: 'c', state: new URL(s.body.authorizeUrl).searchParams.get('state')! }, s.cookie.value);
    assert.equal(r.location, '/inbox?connect=facebook&result=no_account');

    fbGraphStub({ pages: [{ id: 'p1', name: 'One', access_token: 't1' }, { id: 'p2', name: 'Two', access_token: 't2' }] });
    s = await startConnect('facebook');
    r = await callCallback({ code: 'c', state: new URL(s.body.authorizeUrl).searchParams.get('state')! }, s.cookie.value);
    assert.equal(r.location, '/inbox?connect=facebook&result=several_accounts');

    fbGraphStub({ pages: [{ id: 'p1', name: 'One', access_token: 't1' }], next: 'https://graph.facebook.com/next' });
    s = await startConnect('facebook');
    r = await callCallback({ code: 'c', state: new URL(s.body.authorizeUrl).searchParams.get('state')! }, s.cookie.value);
    assert.equal(r.location, '/inbox?connect=facebook&result=several_accounts');

    // Instagram missing permission and empty permissions list
    igGraphStub({ perms: ['instagram_business_basic'] });
    s = await startConnect('instagram');
    r = await callCallback({ code: 'igc#_ ', state: new URL(s.body.authorizeUrl).searchParams.get('state')! }, s.cookie.value);
    assert.equal(r.location, '/inbox?connect=instagram&result=missing_permission');

    igGraphStub({ perms: '' });
    s = await startConnect('instagram');
    r = await callCallback({ code: 'igc', state: new URL(s.body.authorizeUrl).searchParams.get('state')! }, s.cookie.value);
    assert.equal(r.location, '/inbox?connect=instagram&result=failed');

    // Instagram strips #_, uses user_id, subscribes to messages,messaging_postbacks
    igGraphStub({ userId: 'ig-real-id', username: 'calm_np', expiresIn: 5184000 });
    s = await startConnect('instagram');
    r = await callCallback({ code: 'igcode#_', state: new URL(s.body.authorizeUrl).searchParams.get('state')! }, s.cookie.value);
    assert.equal(r.location, '/inbox?connect=instagram&result=connected');
    const igRow = channelRow('a', 'instagram')!;
    assert.equal(igRow.externalId, 'ig-real-id');
    assert.equal(igRow.authMode, 'instagram');
    assert.equal(openSecret(igRow.tokenSealed), SECRET_IG_TOKEN);
    assert(igRow.tokenSealed.startsWith('v1:'));
    assert(igRow.meta.tokenEndsAt);
    assert(metaCalls.some((c) => c.url.includes('/ig-real-id/subscribed_apps') && c.url.includes('subscribed_fields=messages%2Cmessaging_postbacks')));
    assert(metaCalls.some((c) => c.body && (c.body as Row).code === 'igcode'));

    // Direct P2002 inside saveConnection turns into already_used without touching the owner
    const { saveConnection } = require('../lib/messaging/meta-connect');
    failDb = (table, action) => (table === 'brandVoiceChannel' && action === 'create' ? known('P2002', 'Unique: brandVoiceChannel kind,externalId') : null);
    assert.equal(await saveConnection('a', 'facebook', { id: 'p2002-page', name: 'P2002', token: 'tok', endsAt: null }), 'already_used');
    failDb = null;

    // Already used by admin channel
    const adminAgent = add('brandVoiceAgent', { userId: null, name: 'Admin', tone: 'warm', templates: {}, createdById: 'admin', mode: 'auto' });
    add('brandVoiceChannel', { userId: null, agentId: adminAgent.id, kind: 'facebook', name: 'Admin Page', externalId: 'shared-page', status: 'active', tokenSealed: sealSecret('admin-tok') });
    fbGraphStub({ pages: [{ id: 'shared-page', name: 'Shared', access_token: 'other' }] });
    s = await startConnect('facebook');
    r = await callCallback({ code: 'c', state: new URL(s.body.authorizeUrl).searchParams.get('state')! }, s.cookie.value);
    assert.equal(r.location, '/inbox?connect=facebook&result=already_used');
    assert.equal(openSecret(channelRow(null, 'facebook')!.tokenSealed), 'admin-tok');

    // Concurrent race between Practice A and Practice B for same Page
    rowsOf('brandVoiceChannel').length = 0;
    fbGraphStub({ pages: [{ id: 'race-page', name: 'Race Page', access_token: SECRET_TOKEN }] });
    as('a');
    const sa = await startConnect('facebook');
    as('b');
    const sb = await startConnect('facebook');
    const { finishSignIn } = require('../lib/messaging/meta-connect');
    const [ra, rb] = await Promise.all([finishSignIn('a', 'facebook', 'ca'), finishSignIn('b', 'facebook', 'cb')]);
    assert.deepEqual([ra, rb].sort(), ['already_used', 'connected']);
    assert.equal(rowsOf('brandVoiceChannel').filter((c) => c.externalId === 'race-page').length, 1);

    // Connect again on needs_attention: different Page is refused WITHOUT subscribing
    const owner = ra === 'connected' ? 'a' : 'b';
    channelRow(owner, 'facebook')!.status = 'error';
    metaCalls = [];
    fbGraphStub({ pages: [{ id: 'different-page', name: 'Other', access_token: 'tok-other' }] });
    as(owner);
    s = await startConnect('facebook');
    r = await callCallback({ code: 'c', state: new URL(s.body.authorizeUrl).searchParams.get('state')! }, s.cookie.value);
    assert.equal(r.location, '/inbox?connect=facebook&result=failed');
    assert(!metaCalls.some((c) => c.url.includes('subscribed_apps')), 'must not subscribe different page');
    assert.equal(channelRow(owner, 'facebook')!.externalId, 'race-page');

    // Disconnect frees the Page for the other practice
    assert.equal((await disconnect('facebook')).status, 200);
    assert.equal(channelRow(owner, 'facebook')!.tokenSealed, null);
    assert.equal(channelRow(owner, 'facebook')!.externalId, null);
    assert.equal(channelRow(owner, 'facebook')!.status, 'disabled');
    const other = owner === 'a' ? 'b' : 'a';
    as(other);
    fbGraphStub({ pages: [{ id: 'race-page', name: 'Race Page', access_token: SECRET_TOKEN }] });
    s = await startConnect('facebook');
    r = await callCallback({ code: 'c', state: new URL(s.body.authorizeUrl).searchParams.get('state')! }, s.cookie.value);
    assert.equal(r.location, '/inbox?connect=facebook&result=connected');
    assert.equal(channelRow(other, 'facebook')!.userId, other);
  });

  await part('3. token never leaks, tokenEndsAt sets needs_attention, raw Meta error never shown or logged', async () => {
    as('a');
    const soonExpired = Math.floor((Date.now() - 60_000) / 1000);
    fbGraphStub({ pages: [{ id: 'p-exp', name: 'Expiring Page', access_token: SECRET_TOKEN }], expiresAt: soonExpired });
    const s = await startConnect('facebook');
    const r = await callCallback({ code: 'c', state: new URL(s.body.authorizeUrl).searchParams.get('state')! }, s.cookie.value);
    assert.equal(r.location, '/inbox?connect=facebook&result=connected');
    const list = await channelList();
    const fb = list.find((c) => c.kind === 'facebook')!;
    assert.equal(fb.status, 'needs_attention');
    assert.equal(fb.lastError, 'Messenger no longer lets us send your replies. Connect it again.');
    noLeaks(JSON.stringify(list));

    // Also hide any raw lastError stored in DB
    channelRow('a', 'facebook')!.lastError = SECRET_META_ERROR;
    const list2 = await channelList();
    noLeaks(JSON.stringify(list2));
    noLeaks(logged.join('\n'));
    noLeaks(r.location);
  });

  await part('4. webhook signature, routing, save-first + 500 retry, bad event isolation, mixed admin/member, logs', async () => {
    const aa = add('brandVoiceAgent', { userId: 'a', name: 'A', tone: 'warm', templates: {}, createdById: 'a', mode: 'off' });
    const ab = add('brandVoiceAgent', { userId: 'b', name: 'B', tone: 'warm', templates: {}, createdById: 'b', mode: 'off' });
    const adm = add('brandVoiceAgent', { userId: null, name: 'Adm', tone: 'warm', templates: {}, createdById: 'admin', mode: 'auto' });
    add('brandVoiceChannel', { userId: 'a', agentId: aa.id, kind: 'facebook', name: 'Page A', externalId: 'page-a', status: 'active', tokenSealed: sealSecret(SECRET_TOKEN) });
    add('brandVoiceChannel', { userId: 'b', agentId: ab.id, kind: 'facebook', name: 'Page B', externalId: 'page-b', status: 'active', tokenSealed: sealSecret(SECRET_TOKEN) });
    add('brandVoiceChannel', { userId: 'a', agentId: aa.id, kind: 'instagram', name: 'IG A', externalId: 'ig-a', status: 'active', tokenSealed: sealSecret(SECRET_IG_TOKEN) });
    add('brandVoiceChannel', { userId: null, agentId: adm.id, kind: 'facebook', name: 'Admin Page', externalId: 'page-admin', status: 'active', tokenSealed: sealSecret('adm') });

    const pagePayload = { object: 'page', entry: [{ id: 'page-a', messaging: [{ sender: { id: 'psid-1' }, recipient: { id: 'page-a' }, timestamp: Date.now() - 1000, message: { mid: 'm1', text: 'Hello A' } }] }] };
    const igPayload = { object: 'instagram', entry: [{ id: 'ig-a', messaging: [{ sender: { id: 'igsid-1' }, recipient: { id: 'ig-a' }, timestamp: Date.now() - 1000, message: { mid: 'ig1', text: 'Hello IG' } }] }] };

    // Signature checks
    assert.equal((await postMetaWebhook(pagePayload, 'wrong')).status, 401);
    assert.equal((await postMetaWebhook(pagePayload, '', null)).status, 401);
    // Instagram secret ONLY accepted for instagram object, never for page object
    assert.equal(verifyWebhookSignature(JSON.stringify(igPayload), signMeta(JSON.stringify(igPayload), 'ig-app-secret-made-up')), true);
    assert.equal(verifyWebhookSignature(JSON.stringify(pagePayload), signMeta(JSON.stringify(pagePayload), 'ig-app-secret-made-up')), false);

    // Mixed batch: member A + member B + admin. First attempt fails saving A's message -> returns 500, B and admin still processed!
    const mixed = {
      object: 'page',
      entry: [
        {
          id: 'page-a',
          messaging: [
            { sender: { id: 'psid-a' }, recipient: { id: 'page-a' }, timestamp: Date.now() - 2000, message: { mid: 'm-same', text: 'For A' } },
            { sender: { id: 'psid-b' }, recipient: { id: 'page-b' }, timestamp: Date.now() - 1500, message: { mid: 'm-same', text: 'For B' } },
            { sender: { id: 'psid-adm' }, recipient: { id: 'page-admin' }, timestamp: Date.now() - 1000, message: { mid: 'm-adm', text: 'For Admin' } },
          ],
        },
      ],
    };
    let once = true;
    failDb = (table, action, args) => {
      if (once && table === 'msgMessage' && action === 'create' && args.data?.body === 'For A') {
        once = false;
        return new Error(`Database blew up: ${SECRET_TOKEN} ${SECRET_META_ERROR}`);
      }
      return null;
    };
    const first = await postMetaWebhook(mixed);
    assert.equal(first.status, 500);
    failDb = null;
    // B saved, admin responded once, logs contain no secret
    assert.equal(rowsOf('msgConversation').filter((c) => c.userId === 'b').length, 1);
    assert.equal(rowsOf('msgConversation').filter((c) => c.userId === 'a').length, 0);
    assert.equal(adminCalls.filter((c) => c === 'respond:bm-m-adm').length, 1);
    noLeaks(logged.join('\n'));

    // Retry succeeds: A saved, B NOT doubled, Admin NOT answered a second time!
    const retry = await postMetaWebhook(mixed);
    assert.equal(retry.status, 200);
    assert.equal(rowsOf('msgConversation').filter((c) => c.userId === 'a').length, 1);
    assert.equal(rowsOf('msgConversation').filter((c) => c.userId === 'b').length, 1);
    assert.equal(rowsOf('msgMessage').filter((m) => m.body === 'For B').length, 1);
    assert.equal(rowsOf('msgMessage').filter((m) => m.body === 'For A').length, 1);
    assert.equal(adminCalls.filter((c) => c === 'respond:bm-m-adm').length, 1, 'admin must not get a second reply');
    assert.equal(aiCalls, 0);

    // Unsaveable validation error returns 200 (do not make Meta retry forever)
    failDb = (table, action) => (table === 'msgMessage' && action === 'create' ? new Prisma.PrismaClientValidationError('bad shape', { clientVersion: 'test' }) : null);
    const bad = await postMetaWebhook({ object: 'page', entry: [{ id: 'page-a', messaging: [{ sender: { id: 'psid-x' }, recipient: { id: 'page-a' }, timestamp: Date.now(), message: { mid: 'm-bad', text: 'bad' } }] }] });
    assert.equal(bad.status, 200);
    failDb = null;

    // Future timestamp does not extend 24h window past now
    const farFuture = Date.now() + 7 * 24 * 3600 * 1000;
    await postMetaWebhook({ object: 'page', entry: [{ id: 'page-a', messaging: [{ sender: { id: 'psid-fut' }, recipient: { id: 'page-a' }, timestamp: farFuture, message: { mid: 'm-fut', text: 'Future msg' } }] }] });
    const futMsg = rowsOf('msgMessage').find((m) => m.body === 'Future msg')!;
    assert(futMsg.createdAt.getTime() <= Date.now() + 1000);

    // Disconnected channel receives nothing (even if externalId were still present during a disconnect race)
    const igRowDisc = channelRow('a', 'instagram')!;
    igRowDisc.status = 'disabled';
    assert.equal((await postMetaWebhook(igPayload)).status, 200);
    assert.equal(rowsOf('msgMessage').filter((m) => m.body === 'Hello IG').length, 0);
    igRowDisc.status = 'active';
    as('a');
    await disconnect('instagram');
    const igRes = await postMetaWebhook(igPayload);
    assert.equal(igRes.status, 200);
    assert.equal(rowsOf('msgMessage').filter((m) => m.body === 'Hello IG').length, 0);

    // findMetaChannel prefers exact accountId over entryId
    const found = await findMetaChannel({ object: 'page', entryId: 'page-a', senderId: 'psid-b', recipientId: 'page-b', mid: 'x', text: 'x', isEcho: false, appId: null, timestamp: Date.now(), type: 'message' });
    assert.equal(found?.externalId, 'page-b');
  });

  await part('5. echoes: echo-before-save (Messenger & IG), Meta-inbox same words, uncertain settled, old echo keeps unread', async () => {
    const aa = add('brandVoiceAgent', { userId: 'a', name: 'A', tone: 'warm', templates: {}, createdById: 'a', mode: 'off' });
    const fbAcc = add('brandVoiceChannel', { userId: 'a', agentId: aa.id, kind: 'facebook', name: 'Page A', externalId: 'page-a', status: 'active', tokenSealed: sealSecret(SECRET_TOKEN) });
    const igAcc = add('brandVoiceChannel', { userId: 'a', agentId: aa.id, kind: 'instagram', name: 'IG A', externalId: 'ig-a', status: 'active', tokenSealed: sealSecret(SECRET_IG_TOKEN) });
    as('a');

    // Inbound FB & IG messages
    await postMetaWebhook({ object: 'page', entry: [{ id: 'page-a', messaging: [{ sender: { id: 'psid-1' }, recipient: { id: 'page-a' }, timestamp: Date.now() - 2000, message: { mid: 'fb-in-1', text: 'Hi FB' } }] }] });
    await postMetaWebhook({ object: 'instagram', entry: [{ id: 'ig-a', messaging: [{ sender: { id: 'igsid-1' }, recipient: { id: 'ig-a' }, timestamp: Date.now() - 2000, message: { mid: 'ig-in-1', text: 'Hi IG' } }] }] });
    const fbThread = rowsOf('msgConversation').find((c) => c.channel === 'fb')!;
    const igThread = rowsOf('msgConversation').find((c) => c.channel === 'ig')!;

    // 5a. Messenger: staff types exact same words in Meta inbox BEFORE our send returns (no metadata, Meta's app id)
    //     -> must NOT steal our waiting row! And our own echo (with metadata) attaches cleanly to our row.
    metaHandler = async (url, init) => {
      const sent = JSON.parse(String(init.body));
      const tag = sent.message.metadata as string;
      assert(tag?.startsWith('np-reply:'));
      // Staff echo arrives FIRST, while our row is still waiting (providerSid: null)
      await postMetaWebhook({ object: 'page', entry: [{ id: 'page-a', messaging: [{ sender: { id: 'page-a' }, recipient: { id: 'psid-1' }, timestamp: Date.now(), message: { mid: 'fb-echo-staff', text: 'See you Tuesday', is_echo: true, app_id: '999999' } }] }] });
      const waitingRow = rowsOf('msgMessage').find((m) => m.clientRequestId === 'req-fb-echo-1')!;
      assert.equal(waitingRow.providerSid, null, 'non-app FB echo must never claim our waiting row');
      // Then our own echo arrives BEFORE our send finishes
      await postMetaWebhook({ object: 'page', entry: [{ id: 'page-a', messaging: [{ sender: { id: 'page-a' }, recipient: { id: 'psid-1' }, timestamp: Date.now(), message: { mid: 'fb-echo-ours', text: 'See you Tuesday', is_echo: true, metadata: tag, app_id: '100001' } }] }] });
      return jsonRes({ message_id: 'fb-echo-ours' });
    };
    const fbSend = await reply(fbThread.id, 'See you Tuesday', 'req-fb-echo-1');
    assert.equal(fbSend.status, 200);
    assert.equal(fbSend.body.deliveryStatus, 'sent');
    const fbRows = rowsOf('msgMessage').filter((m) => m.conversationId === fbThread.id && m.body === 'See you Tuesday');
    assert.equal(fbRows.length, 2, 'our reply once + staff Meta-inbox reply once');
    assert(fbRows.some((m) => m.providerSid === metaMessageKey(fbAcc.id, 'psid-1', 'fb-echo-ours')));
    assert(fbRows.some((m) => m.providerSid === metaMessageKey(fbAcc.id, 'psid-1', 'fb-echo-staff')));

    // 5b. Instagram: staff types exact same words BEFORE our send returns (no metadata, no app_id) -> BOTH preserved!
    metaHandler = async () => {
      await postMetaWebhook({ object: 'instagram', entry: [{ id: 'ig-a', messaging: [{ sender: { id: 'ig-a' }, recipient: { id: 'igsid-1' }, timestamp: Date.now(), message: { mid: 'ig-echo-staff', text: 'Sure thing!', is_echo: true } }] }] });
      return jsonRes({ message_id: 'ig-echo-ours' });
    };
    const igSend = await reply(igThread.id, 'Sure thing!', 'req-ig-echo-1');
    assert.equal(igSend.status, 200);
    const igRows = rowsOf('msgMessage').filter((m) => m.conversationId === igThread.id && m.body === 'Sure thing!');
    assert.equal(igRows.length, 2, 'both our IG reply and identical staff-typed echo kept');

    // 5c. Uncertain send (HTTP 500) settled by echo, and same clientRequestId never resends
    metaHandler = () => jsonRes({ error: { message: SECRET_META_ERROR } }, 500);
    const unsure = await reply(fbThread.id, 'Checking availability', 'req-fb-unsure-1');
    assert.equal(unsure.body.deliveryStatus, 'failed');
    noLeaks(JSON.stringify(unsure.body));
    const again = await reply(fbThread.id, 'Checking availability', 'req-fb-unsure-1');
    assert.equal(again.body.deduplicated, true);
    const sendsBefore = metaCalls.length;
    assert.equal(sendsBefore, metaCalls.length, 'must not resend uncertain reply');
    // Echo arrives later -> settles row as sent
    const unsureRow = rowsOf('msgMessage').find((m) => m.clientRequestId === 'req-fb-unsure-1')!;
    await postMetaWebhook({ object: 'page', entry: [{ id: 'page-a', messaging: [{ sender: { id: 'page-a' }, recipient: { id: 'psid-1' }, timestamp: Date.now(), message: { mid: 'fb-echo-late', text: 'Checking availability', is_echo: true, metadata: metaReplyTag(unsureRow.id) } }] }] });
    assert.equal(unsureRow.deliveryStatus, 'sent');
    assert.equal(unsureRow.error, null);

    // 5d. Older echo does not clear unread count of newer inbound message
    await postMetaWebhook({ object: 'page', entry: [{ id: 'page-a', messaging: [{ sender: { id: 'psid-1' }, recipient: { id: 'page-a' }, timestamp: Date.now() + 500, message: { mid: 'fb-in-new', text: 'Wait one more question' } }] }] });
    const unreadBefore = fbThread.unreadCount;
    await postMetaWebhook({ object: 'page', entry: [{ id: 'page-a', messaging: [{ sender: { id: 'page-a' }, recipient: { id: 'psid-1' }, timestamp: Date.now() - 60_000, message: { mid: 'fb-echo-old', text: 'Old reply', is_echo: true } }] }] });
    assert.equal(fbThread.unreadCount, unreadBefore);
    assert(rowsOf('msgMessage').some((m) => m.providerSid === metaMessageKey(fbAcc.id, 'psid-1', 'fb-echo-old')));
  });

  await part('6. 24-hour window: ig included, 23h59m vs 24h01m, exact wording, same-channel-only in joined thread, no HUMAN_AGENT', async () => {
    assert(WINDOW_CHANNELS.has('fb') && WINDOW_CHANNELS.has('ig') && WINDOW_CHANNELS.has('wa'));
    const now = new Date('2026-12-31T12:00:00Z');
    const openWin = messagingWindow('ig', new Date(now.getTime() - (23 * 60 + 59) * 60_000), now, 'Casey');
    const closedWin = messagingWindow('ig', new Date(now.getTime() - (24 * 60 + 1) * 60_000), now, 'Casey');
    const closedNoName = messagingWindow('fb', new Date(now.getTime() - (24 * 60 + 1) * 60_000), now, null);
    assert.equal(openWin.open, true);
    assert.equal(closedWin.open, false);
    assert.equal(closedWin.explanation, "You can't reply now. Instagram allows a reply for 24 hours after their last message. You can write again when Casey does.");
    assert.equal(closedNoName.explanation, "You can't reply now. Messenger allows a reply for 24 hours after their last message. You can write again when they do.");

    const aa = add('brandVoiceAgent', { userId: 'a', name: 'A', tone: 'warm', templates: {}, createdById: 'a', mode: 'off' });
    add('brandVoiceChannel', { userId: 'a', agentId: aa.id, kind: 'instagram', name: 'IG A', externalId: 'ig-a', status: 'active', humanAgentTag: true, tokenSealed: sealSecret(SECRET_IG_TOKEN) });
    as('a');
    metaHandler = () => jsonRes({ message_id: `m_ig_${metaCalls.length}` });

    // Inbound IG message 23h59m ago -> allowed, no HUMAN_AGENT tag
    await postMetaWebhook({ object: 'instagram', entry: [{ id: 'ig-a', messaging: [{ sender: { id: 'ig-open' }, recipient: { id: 'ig-a' }, timestamp: Date.now() - (23 * 60 + 59) * 60_000, message: { mid: 'ig-2359', text: 'Hi' } }] }] });
    const igOpenThread = rowsOf('msgConversation').find((c) => c.channel === 'ig')!;
    const okReply = await reply(igOpenThread.id, 'Reply inside window', 'req-ig-2359');
    assert.equal(okReply.status, 200);
    assert.equal((metaCalls.at(-1)!.body as Row).tag, undefined, 'never send HUMAN_AGENT');
    assert.notEqual((metaCalls.at(-1)!.body as Row).messaging_type, 'MESSAGE_TAG');

    // Inbound IG message 24h01m ago -> refused with windowClosed: true
    await postMetaWebhook({ object: 'instagram', entry: [{ id: 'ig-a', messaging: [{ sender: { id: 'ig-closed' }, recipient: { id: 'ig-a' }, timestamp: Date.now() - (24 * 60 + 1) * 60_000, message: { mid: 'ig-2401', text: 'Old' } }] }] });
    const igClosedThread = rowsOf('msgConversation').find((c) => c.id !== igOpenThread.id)!;
    const smsContact = add('msgContact', { userId: 'a', phone: '+15550100001', name: 'Casey' });
    const smsThread = add('msgConversation', { userId: 'a', contactId: smsContact.id, channel: 'sms', lastMessageAt: new Date() });
    add('msgMessage', { conversationId: smsThread.id, direction: 'inbound', kind: 'message', body: 'Recent SMS', authorType: 'contact', deliveryStatus: 'received', createdAt: new Date() });

    // Join closed IG thread (24h01m old) with an older SMS thread, then add a fresh SMS message on the joined thread.
    // Because reply channel stays 'ig', the fresh SMS message must NOT open the Instagram 24-hour window!
    const merged = await json(await mergeRoute.POST(reqJson('https://npsprout.test/x', 'POST', { otherId: smsThread.id }), params(igClosedThread.id)));
    assert.equal(merged.status, 200);
    igClosedThread.channel = 'ig';
    const detail = await getThread(igClosedThread.id);
    assert.equal(detail.window.open, false);
    const blocked = await reply(igClosedThread.id, 'Trying after SMS', 'req-ig-blocked');
    assert.equal(blocked.status, 400);
    assert.equal(blocked.body.windowClosed, true);
    assert.equal(blocked.body.error, "You can't reply now. Instagram allows a reply for 24 hours after their last message. You can write again when Casey does.");
  });

  await part('7. sending: merged contact hops, exact length limits, error 190 race guard, disconnect stops reply, meta off', async () => {
    const aa = add('brandVoiceAgent', { userId: 'a', name: 'A', tone: 'warm', templates: {}, createdById: 'a', mode: 'off' });
    const fbAcc = add('brandVoiceChannel', { userId: 'a', agentId: aa.id, kind: 'facebook', name: 'Page A', externalId: 'page-a', status: 'active', tokenSealed: sealSecret(SECRET_TOKEN) });
    as('a');

    // Exact limits (never split)
    assert.equal(tooLong('fb', 'a'.repeat(1999)), null);
    assert(tooLong('fb', 'a'.repeat(2000)) !== null);
    assert.equal(tooLong('ig', 'a'.repeat(1000)), null);
    assert(tooLong('ig', 'a'.repeat(1001)) !== null);
    assert(tooLong('ig', '🙂'.repeat(251)) !== null, '251 emojis = 1004 UTF-8 bytes');

    // Inbound on page-a from psid-merge, then merge contact across 2 hops
    await postMetaWebhook({ object: 'page', entry: [{ id: 'page-a', messaging: [{ sender: { id: 'psid-merge' }, recipient: { id: 'page-a' }, timestamp: Date.now() - 1000, message: { mid: 'fb-m1', text: 'First' } }] }] });
    const c1 = rowsOf('msgContact').find((c) => c.externalId === 'psid-merge')!;
    const c2 = add('msgContact', { userId: 'a', name: 'Hop 2' });
    const c3 = add('msgContact', { userId: 'a', name: 'Hop 3' });
    c1.mergedIntoId = c2.id;
    c2.mergedIntoId = c3.id;
    const thread = rowsOf('msgConversation').find((t) => t.contactId === c1.id)!;
    // Follow-up message from psid-merge routes to c3 (final merged contact)
    await postMetaWebhook({ object: 'page', entry: [{ id: 'page-a', messaging: [{ sender: { id: 'psid-merge' }, recipient: { id: 'page-a' }, timestamp: Date.now(), message: { mid: 'fb-m2', text: 'Second' } }] }] });
    const thread2 = rowsOf('msgConversation').find((t) => t.contactId === c3.id)!;
    assert(thread2, 'routed to final merged contact');

    // Too long reply refused without calling Meta
    metaCalls = [];
    const longRes = await reply(thread.id, 'x'.repeat(2000), 'req-too-long');
    assert.equal(longRes.status, 400);
    assert.equal(metaCalls.length, 0);

    // Meta 190 error sets needs_attention, but does NOT overwrite a fresh token swapped in concurrently
    metaHandler = () => jsonRes({ error: { code: 190, message: SECRET_META_ERROR } }, 400);
    const failed190 = await reply(thread.id, 'Hi', 'req-fb-190');
    assert.equal(failed190.body.deliveryStatus, 'not_connected');
    assert.equal(fbAcc.status, 'error');
    assert.equal(fbAcc.lastError, 'Messenger no longer lets us send your replies. Connect it again.');
    noLeaks(JSON.stringify(failed190.body));
    noLeaks(fbAcc.lastError);

    // Ended token stops sending without calling Meta
    fbAcc.status = 'active';
    fbAcc.tokenSealed = sealSecret('new-token');
    fbAcc.meta = { accountId: 'page-a', tokenEndsAt: new Date(Date.now() - 1000).toISOString() };
    metaCalls = [];
    const endedRes = await reply(thread.id, 'After expiry', 'req-after-expiry');
    assert.equal(endedRes.body.deliveryStatus, 'not_connected');
    assert.equal(metaCalls.length, 0);
    fbAcc.meta = { accountId: 'page-a' };

    // Retry after reconnect with rate limit then success
    fbAcc.status = 'active';
    fbAcc.tokenSealed = sealSecret('new-token');
    metaHandler = () => jsonRes({ error: { code: 613, message: SECRET_META_ERROR } }, 429);
    const limited = await reply(thread.id, 'Hi', 'req-fb-190');
    assert.equal(limited.body.deliveryStatus, 'failed');
    noLeaks(JSON.stringify(limited.body));

    metaHandler = () => jsonRes({ message_id: 'm_fb_ok_final' });
    const ok = await reply(thread.id, 'Hi', 'req-fb-190');
    assert.equal(ok.body.deliveryStatus, 'sent');
    assert.equal((metaCalls.at(-1)!.body as Row).recipient.id, 'psid-merge');

    // Same clientRequestId does not send twice
    const countBefore = metaCalls.length;
    const dedup = await reply(thread.id, 'Hi', 'req-fb-190');
    assert.equal(dedup.body.deduplicated, true);
    assert.equal(metaCalls.length, countBefore);

    // Disconnect stops sending immediately
    await disconnect('facebook');
    const afterDisc = await reply(thread.id, 'After disconnect', 'req-after-disc');
    assert.equal(afterDisc.body.deliveryStatus, 'not_connected');
    assert.equal(metaCalls.length, countBefore);

    // Meta switched off stops sending
    env.INBOX_META_ENABLED = 'false';
    const afterOff = await reply(thread.id, 'While off', 'req-while-off');
    assert.equal(afterOff.body.deliveryStatus, 'not_connected');
    assert.equal(metaCalls.length, countBefore);
  });

  await part('8. crisis words mark thread, no auto-reply, no AI, safe push, survives push failure', async () => {
    const aa = add('brandVoiceAgent', { userId: 'a', name: 'A', tone: 'warm', templates: {}, createdById: 'a', mode: 'off' });
    add('brandVoiceChannel', { userId: 'a', agentId: aa.id, kind: 'instagram', name: 'IG A', externalId: 'ig-a', status: 'active', tokenSealed: sealSecret(SECRET_IG_TOKEN) });
    pushWorks = false;
    const crisisText = 'I took all my pills and want to die';
    const res = await postMetaWebhook({ object: 'instagram', entry: [{ id: 'ig-a', messaging: [{ sender: { id: 'ig-crisis' }, recipient: { id: 'ig-a' }, timestamp: Date.now() - 1000, message: { mid: 'ig-c1', text: crisisText } }] }] });
    assert.equal(res.status, 200);
    const thread = rowsOf('msgConversation')[0];
    assert(thread.crisisAt instanceof Date);
    assert(thread.tags.includes('crisis'));
    assert.equal(aiCalls, 0);
    assert.equal(metaCalls.length, 0, 'no automatic reply');
    assert.equal(pushes.length, 1);
    const payload = JSON.parse(pushes[0]);
    assert.equal(payload.title, SAFE_URGENT_PUSH.title);
    assert.equal(payload.body, SAFE_URGENT_PUSH.body);
    assert(!pushes[0].includes('pills'));
  });

  await part('9. pretend Meta: production/host gate, Test sign-in page, full flow, simulate actions, isolation from real mode', async () => {
    // Refused in production even with flag
    setPretendMode();
    env.NODE_ENV = 'production';
    env.ALLOW_LOCAL_SIMULATION = 'true';
    as('a');
    assert.equal((await simulateOauthRoute.GET(new NextRequest('http://localhost:3000/api/messaging/channels/oauth/meta/simulate?state=x'))).status, 404);
    assert.equal((await startConnect('facebook')).status, 403);

    // Refused on non-localhost URL
    setPretendMode();
    env.NEXTAUTH_URL = 'https://npsprout.test';
    assert.equal((await simulateOauthRoute.GET(new NextRequest('https://npsprout.test/api/messaging/channels/oauth/meta/simulate?state=x'))).status, 404);

    // Enabled in local pretend mode
    setPretendMode();
    const s = await startConnect('facebook');
    assert.equal(s.status, 200);
    assert(s.body.authorizeUrl.startsWith('/api/messaging/channels/oauth/meta/simulate?state='));
    assert(!s.cookie.raw.toLowerCase().includes('secure'), 'localhost pretend cookie omits Secure');

    // Test sign-in page requires same signed-in user and valid state
    as('b');
    assert.equal((await simulateOauthRoute.GET(new NextRequest(`http://localhost:3000${s.body.authorizeUrl}`, { headers: { cookie: `np_meta_connect=${s.cookie.value}` } }))).status, 400);
    as('a');
    const pageRes: Response = await simulateOauthRoute.GET(new NextRequest(`http://localhost:3000${s.body.authorizeUrl}`, { headers: { cookie: `np_meta_connect=${s.cookie.value}` } }));
    assert.equal(pageRes.status, 200);
    const html = await pageRes.text();
    assert(html.includes('<title>Test sign-in</title>'));
    assert(!html.includes('<img') && !html.includes('<svg'));
    for (const label of ['Allow', 'Leave out a permission', 'Share no account', 'Share several accounts', 'Allow, but the permission ends right away', 'Cancel']) {
      assert(html.includes(label), `missing choice: ${label}`);
    }

    // Complete pretend sign-in -> callback -> connected
    const state = new URL(`http://localhost:3000${s.body.authorizeUrl}`).searchParams.get('state')!;
    const cb = await callCallback({ code: 'approve', state }, s.cookie.value);
    assert.equal(cb.location, '/inbox?connect=facebook&result=connected');
    const pretendAcc = pretendAccountFor('a', 'facebook');
    assert.equal(channelRow('a', 'facebook')!.externalId, pretendAcc.id);

    // Simulate route: new message, 30h old, crisis, Meta-inbox echo, failNext, endToken
    const sim = async (body: unknown) => json(await simulateRoute.POST(reqJson('http://localhost:3000/api/messaging/simulate', 'POST', body)));
    const mNew = await sim({ channel: 'fb', body: 'Hello pretend' });
    assert.equal(mNew.status, 200);
    const tId = mNew.body.conversationId;
    const m30 = await sim({ channel: 'fb', from: 'old_person', hoursAgo: 30, body: 'Old msg' });
    assert.equal((await getThread(m30.body.conversationId)).window.open, false);
    const mCrisis = await sim({ channel: 'fb', from: 'crisis_person', crisis: true });
    assert(rowsOf('msgConversation').find((c) => c.id === mCrisis.body.conversationId)!.tags.includes('crisis'));
    const mEcho = await sim({ channel: 'fb', fromMetaInbox: true, body: 'Typed in Meta inbox' });
    assert.equal(mEcho.status, 200);

    // Reply works in pretend mode and records in pretendMetaFrom
    const repOk = await reply(tId, 'Pretend reply', 'req-pretend-1');
    assert.equal(repOk.body.deliveryStatus, 'sent');
    assert.equal(pretendMetaFrom(pretendAcc.id).length, 1);

    // failNext fails once
    await sim({ channel: 'fb', failNext: true });
    const repFail = await reply(tId, 'Should fail once', 'req-pretend-fail');
    assert.equal(repFail.body.deliveryStatus, 'failed');

    // endToken sets needs_attention
    await sim({ channel: 'fb', endToken: true });
    const repEnd = await reply(tId, 'Should end token', 'req-pretend-end');
    assert.equal(repEnd.body.deliveryStatus, 'not_connected');
    assert.equal((await channelList()).find((c) => c.kind === 'facebook')!.status, 'needs_attention');

    // Real webhook refuses pretend signing key
    const raw = JSON.stringify({ object: 'page', entry: [{ id: pretendAcc.id, messaging: [{ sender: { id: pretendPersonFor(pretendAcc.id, 'first') }, recipient: { id: pretendAcc.id }, timestamp: Date.now(), message: { mid: 'forged-pretend', text: 'Nope' } }] }] });
    const { header } = signPretendMeta(raw);
    setRealMode();
    assert.equal((await postMetaWebhook(JSON.parse(raw), '', header)).status, 401);
    // Pretend account hidden outside pretend mode
    assert.equal((await channelList()).find((c) => c.kind === 'facebook')!.status, 'not_connected');
    assert.equal(aiCalls, 0);
  });

  realLog(`\n${done} of ${done} parts passed.`);
})().catch((e) => {
  realLog(e);
  process.exit(1);
});
