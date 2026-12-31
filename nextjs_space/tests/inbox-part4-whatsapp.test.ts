import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import Module from 'node:module';
import { Prisma } from '@prisma/client';
import { CHANNEL_CONNECT_RESULTS } from '../lib/messaging/channel-contracts';

/**
 * WhatsApp server tests (Item 79 step 2) through the real routes. Two made-up practices (a and b). In-memory strict database, a small
 * pretend Meta behind `fetch` that remembers registrations and PINs, zero AI calls, nothing leaves this computer.
 */
const SECRET_TOKEN = 'EAAG_MADE_UP_SECRET_TOKEN_987654321';
const SECRET_META_ERROR = 'RAW_META_ERROR_DETAIL_DO_NOT_LEAK';
const env = process.env as Record<string, string | undefined>;
const setRealMode = () =>
  Object.assign(env, {
    NODE_ENV: 'test',
    INBOX_META_ENABLED: 'false',
    INBOX_WHATSAPP_ENABLED: 'true',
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
    META_WHATSAPP_CONFIG_ID: '300003',
    META_VERIFY_TOKEN: 'verify-token-made-up',
    META_GRAPH_BASE: 'https://graph.facebook.com',
    META_INSTAGRAM_GRAPH_BASE: 'https://graph.instagram.com',
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'made-up',
    VAPID_PRIVATE_KEY: 'made-up',
  });
const setPretendMode = () =>
  Object.assign(env, {
    NODE_ENV: 'test',
    INBOX_META_ENABLED: 'false',
    INBOX_WHATSAPP_ENABLED: 'true',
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
  msgWaTemplate: [['userId', 'name', 'language']],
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
  msgWebhookEvent: () => ({ receivedAt: new Date() }),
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
      if (op === 'lt') return v < right;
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
let beforeTx: (() => Promise<void> | void) | null = null;
const known = (code: string, message: string) => new Prisma.PrismaClientKnownRequestError(message, { code, clientVersion: 'test' });
function checkRow(table: string, row: Row) {
  for (const key of REQUIRED[table] ?? []) if (row[key] === undefined || row[key] === null) throw new Error(`${table}.${key} is required`);
  for (const keys of UNIQUE[table] ?? []) if (rowsOf(table).some((r) => r !== row && keys.every((k) => row[k] != null && r[k] === row[k]))) throw known('P2002', `Unique: ${table} ${keys}`);
}
const put = (row: Row, data: Row) => { for (const [k, v] of Object.entries<any>(data)) if (v !== undefined) row[k] = isPlain(v) && 'increment' in v ? (row[k] ?? 0) + v.increment : structuredClone(v); };
const add = (table: string, data: Row) => { serial += 1; const row: Row = { id: `${table}-${serial}`, createdAt: new Date(), updatedAt: new Date(), ...DEFAULTS[table]?.() }; put(row, data); checkRow(table, row); if (table === 'msgMessage' && !rowsOf('msgConversation').some((c) => c.id === row.conversationId)) throw known('P2003', 'No thread'); rowsOf(table).push(row); return row; };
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
    case 'delete': case 'deleteMany': { const list = found(); tables[table] = rowsOf(table).filter((r) => !list.includes(r)); if (table === 'msgConversation') tables.msgMessage = rowsOf('msgMessage').filter((m) => !list.some((c) => c.id === m.conversationId)); return { count: list.length }; }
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
            : (async () => { await beforeTx?.(); })().then(() => atomic(() => { const own = {}; return inside.run(own, () => work(client(own))); }));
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
          catch(no: any) { return Promise.resolve(this as any).catch(no); },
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
let sendEmail: (mail: Row) => Promise<Row> = async () => { throw new Error('no email in this test'); };
const stubs: Record<string, any> = {
  '@/lib/db': { prisma: client(null) },
  '@/auth': { auth: async () => who },
  'server-only': {},
  'next/server': { ...realNextServer, after: (fn: () => unknown) => { afterTasks.push(Promise.resolve().then(fn)); } },
  '@/lib/np-inbox/reply': { sendNpReply: async (mail: Row) => sendEmail(mail) },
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
  const body = init.body instanceof FormData ? Object.fromEntries(init.body.entries()) : typeof init.body === 'string' && init.body.startsWith('{') ? JSON.parse(init.body) : null;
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
const { messagingWindow } = require('../lib/messaging/window');
const { pretendMetaFrom, pretendAccountFor } = require('../lib/messaging/providers/simulated-meta');
const { tooLong } = require('../lib/messaging/conversations');
const connectRoute = require('../app/api/messaging/channels/connect/route');
const callbackRoute = require('../app/api/messaging/channels/oauth/meta/callback/route');
const simulateOauthRoute = require('../app/api/messaging/channels/oauth/meta/simulate/route');
const channelsRoute = require('../app/api/messaging/channels/route');
const metaWebhookRoute = require('../app/api/webhooks/meta/route');
const simulateRoute = require('../app/api/messaging/simulate/route');
const replyRoute = require('../app/api/messaging/threads/[id]/reply/route');
const threadRoute = require('../app/api/messaging/threads/[id]/route');
const twilioRoute = require('../app/api/webhooks/twilio/sms/route');
const widgetRoute = require('../app/api/brand-voice/widget/[key]/route');
const templatesRoute = require('../app/api/messaging/templates/route');
const threadsRoute = require('../app/api/messaging/threads/route');
const mergeRoute = require('../app/api/messaging/threads/[id]/merge/route');

// ---------- pretend Meta for WhatsApp ----------
type Num = { id: string; waba: string; display: string; name: string; status: string; verified: string; pin: string | null };
type FakeMeta = { numbers: Num[]; shared: string[]; scopes: string[]; expiresAt: number; sent: Row[]; registers: { id: string; pin: string }[]; subscribed: string[]; subOk: boolean; sendAnswer: ((body: Row) => Response | Promise<Response>) | null; templates: Record<string, Row[]>; templatesDown: number | null; down: Error | null; valid: boolean };
const freshMeta = (): FakeMeta => ({ numbers: [], shared: [], scopes: ['whatsapp_business_management', 'whatsapp_business_messaging'], expiresAt: 0, sent: [], registers: [], subscribed: [], subOk: true, sendAnswer: null, templates: {}, templatesDown: null, down: null, valid: true });
let meta: FakeMeta = freshMeta();
const refusal = (code: number, status = 400) => new Response(JSON.stringify({ error: { message: SECRET_META_ERROR, code, error_data: { details: SECRET_META_ERROR } } }), { status });
const answer = async (address: string, init: RequestInit): Promise<Response> => {
  await null;
  if (meta.down) throw meta.down;
  const url = new URL(address), path = url.pathname.split('/').slice(2), method = init.method ?? 'GET';
  const ok = (v: unknown) => new Response(JSON.stringify(v), { status: 200 });
  assert.equal(url.origin, 'https://graph.facebook.com');
  const bearer = (init.headers as Row | undefined)?.Authorization;
  if (path[0] === 'oauth') return ok({ access_token: SECRET_TOKEN });
  if (path[0] === 'debug_token') return ok({ data: { app_id: '100001', is_valid: meta.valid, expires_at: meta.expiresAt, scopes: meta.scopes, granular_scopes: meta.scopes.map((scope) => ({ scope, target_ids: meta.shared })) } });
  assert.equal(bearer, `Bearer ${SECRET_TOKEN}`, 'the token goes in the header');
  assert(!address.includes(SECRET_TOKEN), 'and never in the address');
  assert(url.searchParams.get('appsecret_proof'));
  const view = (n: Num) => ({ id: n.id, display_phone_number: n.display, verified_name: n.name, status: n.status, code_verification_status: n.verified });
  if (path[1] === 'phone_numbers') return ok({ data: meta.numbers.filter((n) => n.waba === path[0]).map(view) });
  if (path[1] === 'subscribed_apps') { if (!meta.subOk) return refusal(1, 500); meta.subscribed.push(path[0]); return ok({ success: true }); }
  if (path[1] === 'message_templates') {
    if (meta.templatesDown) return refusal(meta.templatesDown, meta.templatesDown === 190 ? 401 : 500);
    const all = meta.templates[path[0]] ?? [], from = Number(url.searchParams.get('after') ?? 0), next = from + 2 < all.length;
    return ok({ data: all.slice(from, from + 2), paging: { cursors: { after: String(from + 2) }, ...(next ? { next: 'https://evil.example/steal' } : {}) } });
  }
  const n = meta.numbers.find((x) => x.id === path[0]);
  if (n && path[1] === 'register') {
    const { pin } = JSON.parse(String(init.body));
    meta.registers.push({ id: n.id, pin });
    if (n.verified !== 'VERIFIED') return refusal(133006);
    if (n.pin && n.pin !== pin) return refusal(133005);
    n.pin = pin; n.status = 'CONNECTED';
    return ok({ success: true });
  }
  if (path[1] === 'messages') {
    const body = JSON.parse(String(init.body)); meta.sent.push({ ...body, numberId: path[0] });
    return meta.sendAnswer ? meta.sendAnswer(body) : ok({ messages: [{ id: `wamid.out${meta.sent.length}` }] });
  }
  if (n && method === 'GET') return ok(view(n));
  throw new Error(`Unexpected address ${url.pathname}`);
};
const number = (more: Partial<Num> = {}): Num => { const n = { id: '900100', waba: '700100', display: '+1 503-555-0199', name: 'Calm NP', status: 'CONNECTED', verified: 'VERIFIED', pin: null, ...more }; meta.numbers.push(n); return n; };
const share = (...wabas: string[]) => { meta.shared = wabas; };
const signIn = async () => {
  const s = await startConnect('whatsapp');
  assert.equal(s.status, 200, JSON.stringify(s.body));
  const r = await callCallback({ code: 'made-up-code', state: new URL(s.body.authorizeUrl).searchParams.get('state')! }, s.cookie.value);
  const q = new URL(r.location, 'https://npsprout.test').searchParams;
  assert.equal(q.get('connect'), 'whatsapp'); assert((CHANNEL_CONNECT_RESULTS as readonly string[]).includes(q.get('result')!)); assert.deepEqual([...q.keys()], ['connect', 'result']);
  return q.get('result')!;
};
const secs = (ms = Date.now()) => String(Math.floor(ms / 1000));
const USER = 'US.13491208655302741918', PHONE = '15035550142';
let mids = 0;
/** One message as WhatsApp sends it. `phone: null` is a person who hides the number, `user: null` an event without a user id. */
const written = (text: string, o: { phone?: string | null; user?: string | null; at?: number; id?: string; name?: string; more?: Row } = {}) => {
  const phone = o.phone === undefined ? PHONE : o.phone, user = o.user === undefined ? USER : o.user;
  return { contacts: [{ profile: { name: o.name ?? 'Taylor' }, ...(phone ? { wa_id: phone } : {}), ...(user ? { user_id: user } : {}) }], messages: [{ ...(phone ? { from: phone } : {}), ...(user ? { from_user_id: user } : {}), id: o.id ?? `wamid.in${++mids}`, timestamp: secs(o.at), type: 'text', text: { body: text }, ...o.more }] };
};
const waBody = (...values: { to?: string; value: Row }[]) => ({ object: 'whatsapp_business_account', entry: values.map((v) => ({ id: '700100', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '15035550199', phone_number_id: v.to ?? '900100' }, ...v.value } }] })) });
const receive = async (value: Row, to = '900100') => (await postMetaWebhook(waBody({ to, value }))).status;
const report = (id: string, status: string, more: Row = {}) => ({ statuses: [{ id, status, timestamp: secs(), recipient_id: PHONE, ...more }] });
/** A connected made-up number, without the sign-in. */
const connected = (userId: string, more: Row = {}) => {
  const agent = rowsOf('brandVoiceAgent').find((r) => r.userId === userId) ?? add('brandVoiceAgent', { userId, name: userId, tone: 'warm', templates: {}, createdById: userId, mode: 'off' });
  const n = userId === 'a' ? '100' : '200';
  return add('brandVoiceChannel', { userId, agentId: agent.id, kind: 'whatsapp', name: 'Calm NP', externalId: `900${n}`, status: 'active', tokenSealed: sealSecret(SECRET_TOKEN), meta: { accountId: `900${n}`, wabaId: `700${n}`, displayPhone: '(503) 555-0199' }, ...more });
};
const waThreads = (userId: string) => rowsOf('msgConversation').filter((c) => c.userId === userId && c.channel === 'wa');
const inboundOf = (userId: string) => rowsOf('msgMessage').filter((m) => m.direction === 'inbound' && waThreads(userId).some((c) => c.id === m.conversationId));
const sendTemplate = async (id: string, templateId: string, words: unknown[] | undefined, clientRequestId: string) => json(await replyRoute.POST(reqJson('https://npsprout.test/x', 'POST', { templateId, params: words, clientRequestId }), params(id)));
const templatesNow = async () => json(await templatesRoute.GET());
const simulate = async (body: Row) => json(await simulateRoute.POST(reqJson('https://npsprout.test/x', 'POST', body)));
const HOUR = 3_600_000;
const FOLLOW = { id: '51', name: 'appointment_follow_up', language: 'en_US', status: 'APPROVED', category: 'UTILITY', components: [{ type: 'BODY', text: 'Hello {{1}}, this is {{2}}.' }] };
const PLAIN = { id: '52', name: 'office_reply', language: 'en_US', status: 'APPROVED', category: 'UTILITY', parameter_format: 'POSITIONAL', components: [{ type: 'HEADER', format: 'TEXT', text: 'Our office' }, { type: 'BODY', text: 'Please write back.' }, { type: 'FOOTER', text: 'Calm NP' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'Yes' }] }] };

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
  beforeTx = null;
  delete (globalThis as any).npWaTemplates;
  delete (globalThis as any).npPretendMeta;
  meta = freshMeta();
  metaHandler = answer;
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

const channelRow = (userId: string | null, kind: string) => rowsOf('brandVoiceChannel').find((r) => r.userId === userId && r.kind === kind) ?? null;
const channelList = async () => (await json(await channelsRoute.GET())).body.channels as Row[];
const reply = async (id: string, body: string, clientRequestId?: string) => json(await replyRoute.POST(reqJson('https://npsprout.test/x', 'POST', { body, clientRequestId }), params(id)));
const getThread = async (id: string) => (await json(await threadRoute.GET(reqJson('https://npsprout.test/x', 'GET'), params(id)))).body.thread;
const disconnect = async (kind: string) => json(await channelsRoute.PATCH(reqJson('https://npsprout.test/x', 'PATCH', { kind, action: 'disconnect' })));
const noLeaks = (text: string) => {
  assert(!text.includes(SECRET_TOKEN), 'must not leak FB token');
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
  await part('1. connect: gates, own switch, address without a scope or a secret, Meta result only from Meta', async () => {
    as(null); assert.equal((await startConnect('whatsapp')).status, 401);
    as('a', { previewActor: 'free_new_user' }); assert.equal((await startConnect('whatsapp')).status, 403);
    as('a');
    const s = await startConnect('whatsapp', { host: 'evil.example' });
    const url = new URL(s.body.authorizeUrl);
    assert.equal(url.origin + url.pathname, 'https://www.facebook.com/v27.0/dialog/oauth');
    assert.deepEqual([...url.searchParams.keys()].sort(), ['client_id', 'config_id', 'override_default_response_type', 'redirect_uri', 'response_type', 'state']);
    assert.equal(url.searchParams.get('config_id'), '300003');
    assert.equal(url.searchParams.get('redirect_uri'), 'https://npsprout.test/api/messaging/channels/oauth/meta/callback');
    assert.equal((await startConnect('facebook')).status, 403, 'the switch of Messenger is off');
    for (const key of ['META_WHATSAPP_CONFIG_ID', 'META_APP_ID', 'META_APP_SECRET']) {
      const was = env[key]; env[key] = '';
      const r = await startConnect('whatsapp'); assert.equal(r.status, 403); assert.equal(r.body.error, 'WhatsApp is not available yet.');
      env[key] = was;
    }
    env.INBOX_WHATSAPP_ENABLED = 'false'; env.INBOX_META_ENABLED = 'true';
    assert.equal((await startConnect('whatsapp')).status, 403);
    assert.equal((await startConnect('facebook')).status, 200, 'and Messenger works with WhatsApp off');
    const state = url.searchParams.get('state')!;
    assert.equal((await callCallback({ code: 'c', state }, s.cookie.value)).location, '/inbox?connect=whatsapp&result=failed');
    assert.equal(metaCalls.length, 0);
    env.INBOX_WHATSAPP_ENABLED = 'true'; env.INBOX_META_ENABLED = 'false';

    number(); share('700100');
    const r = await callCallback({ code: 'c', state, waba_id: '999', phone_number_id: '999' }, s.cookie.value);
    assert.equal(r.location, '/inbox?connect=whatsapp&result=connected');
    assert.equal((await callCallback({ code: 'c', state }, s.cookie.value)).location, '/inbox?connect=whatsapp&result=expired', 'one use');
    const row = channelRow('a', 'whatsapp')!;
    assert.equal(row.externalId, '900100'); assert.equal(openSecret(row.tokenSealed), SECRET_TOKEN);
    assert.deepEqual(row.meta, { accountId: '900100', wabaId: '700100', displayPhone: '(503) 555-0199' });
    assert.equal(meta.registers.length, 0, 'a connected number is never registered again'); assert.deepEqual(meta.subscribed, ['700100']);
    const view = (await channelList()).find((c) => c.kind === 'whatsapp')!;
    assert.deepEqual([view.status, view.accountName, view.lastError], ['connected', '(503) 555-0199', null]);
    noLeaks(JSON.stringify(view) + logged.join());
    assert.equal((await startConnect('whatsapp')).status, 409);
  });

  await part('2. sign-in results: nothing, several, left out, not verified, blocked, not valid, another number', async () => {
    as('a'); share('700100');
    assert.equal(await signIn(), 'no_account');
    number(); number({ id: '900101' }); assert.equal(await signIn(), 'several_accounts');
    meta.numbers = []; number(); number({ id: '900300', waba: '700300' }); share('700100', '700300'); assert.equal(await signIn(), 'several_accounts', 'over two accounts');
    share('700100');
    meta.scopes = ['whatsapp_business_management']; assert.equal(await signIn(), 'missing_permission');
    meta.scopes = freshMeta().scopes; meta.valid = false; assert.equal(await signIn(), 'failed'); meta.valid = true;
    meta.numbers[0].status = 'PENDING'; meta.numbers[0].verified = 'NOT_VERIFIED'; assert.equal(await signIn(), 'number_not_ready');
    assert.equal(meta.registers.length, 0, 'an unverified number is never registered');
    meta.numbers[0].verified = 'VERIFIED'; meta.numbers[0].status = 'BANNED'; assert.equal(await signIn(), 'failed'); assert.equal(meta.registers.length, 0);
    assert.equal(rowsOf('brandVoiceChannel').length, 0);
    meta.numbers[0].status = 'CONNECTED'; meta.expiresAt = Math.floor(Date.now() / 1000) + 3600; assert.equal(await signIn(), 'connected');
    const row = channelRow('a', 'whatsapp')!; assert(new Date(row.meta.tokenEndsAt).getTime() > Date.now());
    row.meta.tokenEndsAt = new Date(Date.now() - 1000).toISOString();
    const view = (await channelList()).find((c) => c.kind === 'whatsapp')!;
    assert.deepEqual([view.status, view.lastError], ['needs_attention', 'WhatsApp no longer lets us send your replies. Connect it again.']);
    const was = structuredClone(row); share('700300'); assert.equal(await signIn(), 'failed', 'connect again is for the same number');
    assert.deepEqual(row, was); assert.deepEqual(meta.subscribed, ['700100']); noLeaks(logged.join());
  });

  await part('3. PIN: sealed before registering, reused after a stop, own PIN of the number, kept per number and after disconnect', async () => {
    as('a'); share('700100'); const n = number({ status: 'PENDING' }); meta.subOk = false;
    let atRegister: Row | null = null;
    metaHandler = (u, i) => { if (u.includes('/register')) atRegister = structuredClone(channelRow('a', 'whatsapp')); return answer(u, i); };
    assert.equal(await signIn(), 'failed');
    const row = channelRow('a', 'whatsapp')!, pin = meta.registers[0].pin;
    assert(/^\d{6}$/.test(pin)); assert.equal(openSecret(atRegister!.meta.pinSealed), pin, 'saved before Meta got it');
    assert.deepEqual([row.status, row.externalId, row.tokenSealed], ['disabled', null, null]);
    assert.equal((await channelList()).find((c) => c.kind === 'whatsapp')!.status, 'not_connected');
    assert.equal(await receive(written('to a half-finished number')), 200); assert.equal(rowsOf('msgMessage').length, 0);
    assert(!JSON.stringify(tables).includes(`"${pin}"`), 'the PIN is only saved sealed');
    // Registered, but not subscribed: the next sign-in finishes without registering again.
    meta.subOk = true; assert.equal(await signIn(), 'connected'); assert.equal(meta.registers.length, 1); assert.equal(row.status, 'active'); assert.equal(openSecret(row.meta.pinSealed), pin);
    // Disconnect keeps the PIN, and the same number uses it again.
    assert.equal((await disconnect('whatsapp')).status, 200);
    assert.deepEqual(Object.keys(row.meta).sort(), ['accountId', 'pinSealed']); assert.deepEqual([row.externalId, row.tokenSealed], [null, null]);
    n.status = 'DISCONNECTED'; assert.equal(await signIn(), 'connected'); assert.equal(meta.registers[1].pin, pin);
    // Needs attention keeps it too.
    row.status = 'error'; assert.equal(await signIn(), 'connected'); assert.equal(openSecret(row.meta.pinSealed), pin);
    // Another number gets another PIN, and the first keeps its own.
    await disconnect('whatsapp'); number({ id: '900300', waba: '700300', status: 'PENDING' }); share('700300'); assert.equal(await signIn(), 'connected');
    const second = rowsOf('brandVoiceChannel').find((r) => r.externalId === '900300')!;
    assert.notEqual(second.id, row.id); assert.notEqual(second.meta.pinSealed, row.meta.pinSealed); assert.equal(openSecret(second.meta.pinSealed), meta.registers[2].pin); assert.equal(openSecret(row.meta.pinSealed), pin);
    // A number with a PIN of its own.
    as('b'); number({ id: '900200', waba: '700200', status: 'PENDING', pin: 'theirs' }); share('700200');
    const before = meta.registers.length; assert.equal(await signIn(), 'number_has_pin'); assert.equal(meta.registers.length, before + 1, 'one try');
    assert.equal(await signIn(), 'number_has_pin'); assert.equal(meta.registers.at(-1)!.pin, meta.registers.at(-2)!.pin, 'the saved PIN, never a new guess');
    // A saved PIN that cannot be opened is never replaced.
    const b = channelRow('b', 'whatsapp')!; b.meta.pinSealed = 'v1:broken:broken:broken'; assert.equal(await signIn(), 'failed'); assert.equal(meta.registers.length, before + 2);
    for (const r of meta.registers) assert(!logged.join().includes(r.pin) && !JSON.stringify(await channelList()).includes(r.pin));
  });

  await part('4. two practices and one number: one winner, the loser changes nothing, a half-finished row blocks nobody', async () => {
    share('700100'); const n = number({ status: 'PENDING' });
    const { finishSignIn } = require('../lib/messaging/meta-connect');
    const results = await Promise.all([finishSignIn('a', 'whatsapp', 'ca'), finishSignIn('b', 'whatsapp', 'cb')]);
    assert.deepEqual([...results].sort(), ['already_used', 'connected']);
    assert.equal(meta.registers.length, 1, 'only the winner registered'); assert.equal(meta.subscribed.length, 1);
    const winner = results[0] === 'connected' ? 'a' : 'b', loser = winner === 'a' ? 'b' : 'a';
    const mine = channelRow(winner, 'whatsapp')!; assert.equal(openSecret(mine.meta.pinSealed), n.pin); assert.equal(channelRow(loser, 'whatsapp'), null);
    const was = structuredClone(mine); as(loser); assert.equal(await signIn(), 'already_used'); assert.deepEqual(mine, was); assert.equal(meta.registers.length, 1);
    assert.equal(rowsOf('msgWebhookEvent').filter((e) => e.eventKey.startsWith('wa-connect:')).length, 0, 'the turn is given back');
    // Half finished at one practice: the other can still connect the number, and then only one is active.
    tables.brandVoiceChannel = []; n.status = 'PENDING'; n.pin = null; meta.subOk = false; as('a'); assert.equal(await signIn(), 'failed');
    meta.subOk = true; as('b'); assert.equal(await signIn(), 'connected'); as('a'); assert.equal(await signIn(), 'already_used');
    assert.equal(rowsOf('brandVoiceChannel').filter((r) => r.status === 'active').length, 1);
    // A sign-in that stopped long ago does not hold the number.
    tables.brandVoiceChannel = []; const crypt = crypto.createHash('sha256').update('900100').digest('base64url');
    add('msgWebhookEvent', { eventKey: `wa-connect:${crypt}`, kind: 'sign_in', receivedAt: new Date(Date.now() - 120_000) }); assert.equal(await signIn(), 'connected');
    // The database has the last word.
    tables.brandVoiceChannel = []; failDb = (t, act) => (t === 'brandVoiceChannel' && act === 'create' ? known('P2002', 'kind,externalId') : null); assert.equal(await signIn(), 'already_used');
  });

  await part('5. incoming: signature, routing by number, seconds, repeats, bad events, save first, other kinds', async () => {
    connected('a'); connected('b');
    assert.equal((await postMetaWebhook(waBody({ value: written('x') }), 'wrong')).status, 401);
    assert.equal((await postMetaWebhook(waBody({ value: written('x') }), 'ig-app-secret-made-up')).status, 401, 'the Instagram secret is not for WhatsApp');
    assert.equal(rowsOf('msgMessage').length, 0);
    const at = Date.now() - 2 * HOUR, one = written('For A', { id: 'wamid.same', at });
    assert.equal(await receive(one), 200); assert.equal(await receive(one), 200);
    assert.equal(await receive(written('For B', { id: 'wamid.same' }), '900200'), 200, 'the same ids at another practice');
    assert.equal(await receive(written('Nobody'), '999999'), 200);
    assert.deepEqual(inboundOf('a').map((m) => m.body), ['For A']); assert.deepEqual(inboundOf('b').map((m) => m.body), ['For B']);
    assert.equal(+inboundOf('a')[0].createdAt, Math.floor(at / 1000) * 1000, 'seconds, not milliseconds');
    assert.equal(rowsOf('msgContact').find((c) => c.id === waThreads('a')[0].contactId)!.name, 'Taylor');
    // One call for both practices. One save fails: the others are saved, Meta sends all again, and nothing is doubled.
    let once = true; failDb = (t, act, x) => (once && t === 'msgMessage' && act === 'create' && x.data.body === 'second' ? ((once = false), new Error(`${SECRET_TOKEN} ${PHONE}`)) : null);
    const both = waBody({ value: { messages: [null, { id: 'broken' }, ...written('first').messages] } }, { value: written('second') }, { to: '900200', value: written('third') });
    assert.equal((await postMetaWebhook(both)).status, 500); assert.equal(inboundOf('b').length, 2);
    noLeaks(logged.join()); assert(!logged.join().includes(PHONE));
    assert.equal((await postMetaWebhook(both)).status, 200);
    assert.deepEqual(inboundOf('a').map((m) => m.body).sort(), ['For A', 'first', 'second']); assert.equal(inboundOf('b').length, 2);
    failDb = (t, act) => (t === 'msgMessage' && act === 'create' ? new Prisma.PrismaClientValidationError('bad', { clientVersion: 't' }) : null);
    assert.equal(await receive(written('never saveable')), 200); failDb = null;
    // Other kinds.
    const kinds: [Row, string | null][] = [
      [{ type: 'image', image: { id: '1' } }, '[image attachment]'], [{ type: 'image', image: { caption: 'my card' } }, '[image attachment] my card'], [{ type: 'audio', audio: { voice: true } }, '[audio attachment]'], [{ type: 'location', location: {} }, '[location attachment]'],
      [{ type: 'button', button: { text: 'Yes' } }, 'Yes'], [{ type: 'interactive', interactive: { type: 'list_reply', list_reply: { title: 'Monday' } } }, 'Monday'], [{ type: 'unsupported', errors: [{ title: SECRET_META_ERROR }] }, '[a message that can only be read in WhatsApp]'],
      [{ type: 'reaction', reaction: { emoji: 'x' } }, null], [{ type: 'text', group_id: 'g1' }, null],
    ];
    for (const [more, line] of kinds) { const n = inboundOf('a').length; assert.equal(await receive(written('hidden', { more })), 200); assert.equal(inboundOf('a').length, n + (line ? 1 : 0)); if (line) assert.equal(inboundOf('a').at(-1)!.body, line); }
    noLeaks(JSON.stringify(tables.msgMessage));
    assert.equal(waThreads('a').length, 1); assert.equal(aiCalls, 0); assert.equal(meta.sent.length, 0, 'no automatic answer');
    // Switched off or disconnected: nothing comes in. Needs attention still receives.
    const n = inboundOf('a').length; env.INBOX_WHATSAPP_ENABLED = 'false'; env.INBOX_META_ENABLED = 'true'; await receive(written('off')); assert.equal(inboundOf('a').length, n);
    env.INBOX_WHATSAPP_ENABLED = 'true'; env.INBOX_META_ENABLED = 'false'; channelRow('a', 'whatsapp')!.status = 'error'; await receive(written('still')); assert.equal(inboundOf('a').length, n + 1);
    // The largest message a person can write.
    await receive(written('long'.repeat(1024))); assert.equal(inboundOf('a').at(-1)!.body.length, 4096);
  });

  await part('6. crisis words mark the conversation, with no automatic answer', async () => {
    connected('a'); await receive(written("I can't do this anymore. I don't want to be here.")); const t = waThreads('a')[0];
    assert(t.crisisAt); assert(t.tags.includes('crisis')); assert.equal(pushes.length, 1); assert(!pushes[0].includes('Taylor')); assert.equal(meta.sent.length, 0); assert.equal(rowsOf('msgMessage').filter((m) => m.direction === 'outbound' && m.kind !== 'system').length, 0);
  });

  await part('7. one person, two ids: number then user id, the other way, per practice, changed ids, a number with a new owner', async () => {
    connected('a'); connected('b'); as('a');
    const answerTo = async (threadId: string, req: string) => { const r = await reply(threadId, 'Hello', req); assert.equal(r.body.deliveryStatus, 'sent', JSON.stringify(r.body)); const m = meta.sent.at(-1)!; return m.to ?? m.recipient; };
    // The number first (with the user id that WhatsApp always adds), then only the user id.
    await receive(written('1')); await receive(written('2', { phone: null })); assert.equal(waThreads('a').length, 1);
    assert.equal(await answerTo(waThreads('a')[0].id, 'req-ids-0001'), PHONE); assert.equal(meta.sent.at(-1)!.recipient, undefined);
    const shown = await getThread(waThreads('a')[0].id); assert.equal(shown.contact.phone, null); assert.equal(shown.contact.phoneDisplay, '(503) 555-0142');
    const listed = (await json(await threadsRoute.GET(new NextRequest('https://npsprout.test/api/messaging/threads')))).body.threads[0]; assert.equal(listed.contact.phoneDisplay, '(503) 555-0142');
    // The user id first, then with the number.
    await receive(written('1', { user: 'US.2', phone: null })); let t = waThreads('a')[1]; assert.equal(await answerTo(t.id, 'req-ids-0002'), 'US.2'); assert.equal(meta.sent.at(-1)!.to, undefined); assert.equal((await getThread(t.id)).contact.phoneDisplay, '');
    await receive(written('2', { user: 'US.2', phone: '15035550143' })); assert.equal(waThreads('a').length, 2); assert.equal(await answerTo(t.id, 'req-ids-0003'), '15035550143');
    // A number alone, and later with its user id.
    await receive(written('1', { user: null, phone: '15035550144' })); await receive(written('2', { user: 'US.4', phone: '15035550144' })); await receive(written('3', { user: 'US.4', phone: null })); assert.equal(waThreads('a').length, 3);
    // The same person at another practice is someone else there.
    await receive(written('hi b'), '900200'); assert.equal(waThreads('b').length, 1); assert.equal(waThreads('a').length, 3);
    assert.notEqual(waThreads('b')[0].contactId, waThreads('a')[0].contactId);
    // A changed number. This is not a message, shows nothing and does not open the 24 hours.
    const change = (id: string, system: Row) => ({ messages: [{ id, from: PHONE, timestamp: secs(), type: 'system', system: { body: 'User Taylor changed', ...system } }] });
    t = waThreads('a')[0]; for (const m of inboundOf('a').filter((x) => x.conversationId === t.id)) m.createdAt = new Date(Date.now() - 30 * HOUR);
    const count = rowsOf('msgMessage').length; assert.equal(await receive(change('wamid.sys1', { type: 'user_changed_number', user_id: 'US.new', wa_id: '15035550150', previous_user_id: USER })), 200);
    assert.equal(rowsOf('msgMessage').length, count); assert.equal((await getThread(t.id)).window.open, false); assert.equal((await getThread(t.id)).contact.phoneDisplay, '(503) 555-0150');
    await receive(written('new phone', { user: 'US.new', phone: '15035550150' })); assert.equal(waThreads('a').length, 3); assert.equal(await answerTo(t.id, 'req-ids-0004'), '15035550150');
    // A late message from before the change stays with them and does not bring the old number back.
    await receive(written('late', { at: Date.now() - HOUR })); assert.equal(waThreads('a').length, 3); assert.equal(await answerTo(t.id, 'req-ids-0005'), '15035550150');
    // The old number gets a new owner: another person.
    await receive(written('I am new here', { user: 'US.other', name: 'Robin' })); assert.equal(waThreads('a').length, 4); assert.equal(await answerTo(t.id, 'req-ids-0006'), '15035550150');
    // Only the user id changed: the number we had is not theirs any more.
    await receive(change('wamid.sys2', { type: 'user_changed_user_id', user_id: 'US.newer', previous_user_id: 'US.new' })); assert.equal(await answerTo(t.id, 'req-ids-0007'), 'US.newer');
    await receive(change('wamid.sys1', { type: 'user_changed_number', user_id: 'US.new', wa_id: '15035550150', previous_user_id: USER })); assert.equal(await answerTo(t.id, 'req-ids-0008'), 'US.newer', 'a repeated change is not done twice');
    // Without the earlier id there is no link.
    await receive(change('wamid.sys3', { type: 'user_changed_number', user_id: 'US.x', wa_id: '15035550151' })); await receive(written('who?', { user: 'US.x', phone: '15035550151' })); assert.equal(waThreads('a').length, 5);
    // The number of someone else with another user id is not taken as the same person.
    await receive(written('shared', { user: 'US.7', phone: '15035550151' })); assert.equal(waThreads('a').length, 6);
    // Two first messages at the same moment are one person.
    await Promise.all([receive(written('p1', { user: 'US.9', phone: '15035550160' })), receive(written('p2', { user: 'US.9', phone: '15035550160' }))]); assert.equal(waThreads('a').length, 7);
    // The change arrives after the first message with the new id: both conversations still reach the person.
    await receive(written('early', { user: 'US.later', phone: null })); const early = waThreads('a')[7]; await receive(change('wamid.sys4', { type: 'user_changed_user_id', user_id: 'US.later', previous_user_id: 'US.9' }));
    assert.equal(await answerTo(early.id, 'req-ids-0009'), 'US.later'); assert.equal(await answerTo(waThreads('a')[6].id, 'req-ids-0010'), 'US.later');
  });

  await part('8. window: 23 h 59 m and 24 h 01 m, exact words, future time, only WhatsApp messages, checked again before sending', async () => {
    const now = new Date('2027-01-01T12:00:00Z'), ago = (min: number) => new Date(now.getTime() - min * 60_000);
    assert.equal(messagingWindow('wa', ago(1439), now, 'Taylor').open, true);
    const shut = messagingWindow('wa', ago(1441), now, 'Taylor'); assert.equal(shut.open, false); assert.equal(shut.templatesAllowed, true);
    assert.equal(shut.explanation, 'The 24-hour reply time has ended. On WhatsApp you can send an approved template now. You can write freely after Taylor replies.');
    assert.equal(messagingWindow('wa', ago(1441), now).explanation, 'The 24-hour reply time has ended. On WhatsApp you can send an approved template now. You can write freely after they reply.');
    connected('a'); as('a');
    await receive(written('open', { at: Date.now() - 1439 * 60_000 })); const open = waThreads('a')[0]; assert.equal((await reply(open.id, 'ok', 'req-win-0001')).body.deliveryStatus, 'sent');
    await receive(written('shut', { user: 'US.s', phone: null, at: Date.now() - 1441 * 60_000 })); const closed = waThreads('a')[1];
    const r = await reply(closed.id, 'late', 'req-win-0002'); assert.equal(r.status, 400); assert.equal(r.body.windowClosed, true); assert.equal(meta.sent.length, 1);
    // A joined text is no WhatsApp message.
    const c = add('msgContact', { userId: 'a', phone: '+15035550177' }), sms = add('msgConversation', { userId: 'a', contactId: c.id, channel: 'sms', lastMessageAt: new Date(Date.now() - 48 * HOUR) });
    add('msgMessage', { conversationId: sms.id, direction: 'inbound', body: 'text', createdAt: new Date() });
    assert.equal((await json(await mergeRoute.POST(reqJson('https://npsprout.test/x', 'POST', { otherId: sms.id }), params(closed.id)))).status, 200); closed.channel = 'wa';
    const after = await reply(closed.id, 'late', 'req-win-0003'); assert.equal(after.status, 400); assert.equal(after.body.windowClosed, true);
    // A time in the future counts as now.
    await receive(written('future', { user: 'US.f', phone: null, at: Date.now() + 72 * HOUR })); assert(+inboundOf('a').at(-1)!.createdAt <= Date.now());
    // The 24 hours end between the first check and the sending.
    beforeDb = (t, act) => { if (t === 'msgMessage' && act === 'updateMany') { for (const m of inboundOf('a').filter((x) => x.conversationId === open.id)) m.createdAt = new Date(Date.now() - 25 * HOUR); beforeDb = null; } };
    const raced = await reply(open.id, 'just late', 'req-win-0004'); assert.equal(raced.body.deliveryStatus, 'failed'); assert(raced.body.warning.startsWith('The 24-hour reply time has ended.')); assert.equal(meta.sent.length, 1);
  });

  await part('9. sending: one message, limits, right number after a join, never twice, token, disconnect, switches, plain words only', async () => {
    const row = connected('a'); connected('b'); as('a'); await receive(written('hi')); const t = waThreads('a')[0];
    const first = await reply(t.id, 'x'.repeat(4096), 'req-send-0001'); assert.equal(first.body.deliveryStatus, 'sent'); assert.equal(meta.sent.length, 1); assert.equal(meta.sent[0].numberId, '900100');
    const { biz_opaque_callback_data: tag, numberId: _n, ...sent } = meta.sent[0]; assert.deepEqual(sent, { messaging_product: 'whatsapp', recipient_type: 'individual', to: PHONE, type: 'text', text: { body: 'x'.repeat(4096) } }); assert(/^np-reply:[0-9a-f-]{36}$/.test(tag));
    const long = await reply(t.id, 'x'.repeat(4097), 'req-send-0002'); assert.equal(long.status, 400); assert.equal(long.body.error, tooLong('wa', 'x'.repeat(4097)));
    assert.equal((await reply(t.id, 'x', 'req-send-0001')).body.deduplicated, true);
    await Promise.all([reply(t.id, 'twice?', 'req-send-0003'), reply(t.id, 'twice?', 'req-send-0003')]); assert.equal(meta.sent.length, 2);
    as('b'); assert.equal((await reply(t.id, 'not mine', 'req-send-0004')).status, 404); as('a');
    // After a join the reply still goes through the number that got the message, to that person.
    const c = add('msgContact', { userId: 'a', phone: '+15035550177', name: 'Sam' }), sms = add('msgConversation', { userId: 'a', contactId: c.id, channel: 'sms', lastMessageAt: new Date(Date.now() - 48 * HOUR) });
    assert.equal((await json(await mergeRoute.POST(reqJson('https://npsprout.test/x', 'POST', { otherId: t.id }), params(sms.id)))).status, 200);
    assert.equal(sms.channel, 'wa'); await reply(sms.id, 'joined', 'req-send-0005'); assert.equal(meta.sent.at(-1)!.to, PHONE);
    await receive(written('after the join')); assert.equal(rowsOf('msgMessage').find((m) => m.body === 'after the join')!.conversationId, sms.id);
    // Every kind of refusal in our own words.
    let n = 10; const refused = async (code: number, status = 400) => { meta.sendAnswer = () => refusal(code, status); const r = await reply(sms.id, 'again', `req-send-00${++n}`); noLeaks(JSON.stringify(r.body)); return r.body; };
    assert.equal((await refused(130429, 429)).warning, 'WhatsApp is busy. Wait a few minutes, then try again.');
    assert.equal((await refused(131047)).warning, 'WhatsApp did not accept this reply. The 24 hours after their last message may be over.');
    assert.equal((await refused(131026)).warning, 'WhatsApp cannot deliver messages to this person right now.');
    assert((await refused(131042)).warning.includes('payment method')); assert((await refused(368)).warning.includes('limited your account')); const plain = await refused(100); assert.equal(plain.warning, 'WhatsApp did not accept this reply. Try again.'); assert.equal(plain.uncertain, undefined);
    // Try again after a clear refusal uses the same message.
    meta.sendAnswer = null; const rows = rowsOf('msgMessage').length; assert.equal((await reply(sms.id, 'again', `req-send-00${n}`)).body.deliveryStatus, 'sent'); assert.equal(rowsOf('msgMessage').length, rows);
    // Disconnected between our first look and the sending.
    let count = meta.sent.length; const was = structuredClone(row);
    beforeDb = (t2, act) => { if (t2 === 'msgMessage' && act === 'updateMany') { beforeDb = null; Object.assign(row, { status: 'disabled', externalId: null, tokenSealed: null }); } };
    assert.equal((await reply(sms.id, 'too late', 'req-send-0050')).body.deliveryStatus, 'not_connected'); assert.equal(meta.sent.length, count); Object.assign(row, was);
    // A rejected token.
    for (const code of [190, 10, 133010]) { row.status = 'active'; const r = await refused(code, code === 190 ? 401 : 400); assert.equal(r.deliveryStatus, 'not_connected'); assert.equal(row.status, 'error'); }
    count = meta.sent.length; meta.sendAnswer = null; const attention = await reply(sms.id, 'no', 'req-send-0060'); assert.equal(attention.body.warning, 'WhatsApp no longer lets us send your replies. Connect it again.'); assert.equal(meta.sent.length, count);
    // A new sign-in from the very moment of the rejection stays good.
    row.status = 'active'; meta.sendAnswer = () => { row.tokenSealed = sealSecret('newer'); return refusal(190, 401); }; await reply(sms.id, 'x', 'req-send-0061'); assert.equal(row.status, 'active'); meta.sendAnswer = null; row.tokenSealed = sealSecret(SECRET_TOKEN);
    env.INBOX_WHATSAPP_ENABLED = 'false'; env.INBOX_META_ENABLED = 'true'; count = meta.sent.length; assert.equal((await reply(sms.id, 'off', 'req-send-0062')).body.deliveryStatus, 'not_connected'); assert.equal(meta.sent.length, count); env.INBOX_WHATSAPP_ENABLED = 'true';
    // Disconnect, and connect the same number again: the conversation is back.
    await disconnect('whatsapp'); assert.equal((await reply(sms.id, 'gone', 'req-send-0063')).body.deliveryStatus, 'not_connected'); assert.equal(await receive(written('nobody home')), 200); assert(!rowsOf('msgMessage').some((m) => m.body === 'nobody home'));
    number(); share('700100'); assert.equal(await signIn(), 'connected'); assert.equal((await reply(sms.id, 'back', 'req-send-0064')).body.deliveryStatus, 'sent');
    // A pretend account outside pretend mode sends nothing.
    row.externalId = 'pretend-whatsapp-x'; count = meta.sent.length; assert.equal((await reply(sms.id, 'pretend', 'req-send-0065')).body.deliveryStatus, 'not_connected'); assert.equal(meta.sent.length, count);
    noLeaks(logged.join()); assert(!logged.join().includes(PHONE)); assert(!rowsOf('msgMessage').some((m) => String(m.error).includes(SECRET_META_ERROR)));
  });

  await part('10. delivery reports: order, repeats, early, own practice, late failure, uncertain settled, old attempts', async () => {
    connected('a'); connected('b'); as('a'); await receive(written('hi')); const t = waThreads('a')[0]; let n = 0;
    const row = (req: string) => rowsOf('msgMessage').find((m) => m.clientRequestId === req)!;
    const send = async () => { const req = `req-rep-00${++n + 10}`; await reply(t.id, 'Hello', req); return { req, id: `wamid.out${meta.sent.length}`, tag: meta.sent.at(-1)!.biz_opaque_callback_data as string }; };
    let m = await send(); for (const [status, now] of [['delivered', 'delivered'], ['sent', 'delivered'], ['delivered', 'delivered'], ['failed', 'delivered'], ['hello', 'delivered'], ['constructor', 'delivered']]) { assert.equal(await receive(report(m.id, status, { biz_opaque_callback_data: m.tag })), 200); assert.equal(row(m.req).deliveryStatus, now, status); }
    m = await send(); await receive(report(m.id, 'read')); assert.equal(row(m.req).deliveryStatus, 'delivered', 'without our tag too');
    m = await send(); await receive(report(m.id, 'delivered', { biz_opaque_callback_data: m.tag }), '900200'); assert.equal(row(m.req).deliveryStatus, 'sent', 'the number of another practice changes nothing');
    await receive(report(m.id, 'failed', { errors: [{ code: 131026, title: SECRET_META_ERROR }] })); assert.deepEqual([row(m.req).deliveryStatus, row(m.req).error], ['failed', 'WhatsApp cannot deliver messages to this person right now.']);
    await receive(report(m.id, 'sent')); assert.equal(row(m.req).deliveryStatus, 'failed');
    // Try again after that. A late copy of the first failure does not touch the second attempt.
    await reply(t.id, 'Hello', m.req); assert.equal(row(m.req).deliveryStatus, 'sent'); await receive(report(m.id, 'failed', { biz_opaque_callback_data: m.tag })); assert.equal(row(m.req).deliveryStatus, 'sent');
    // Faster than our own save, with and without our tag, also when several come.
    for (const tagged of [true, false]) for (const [reports, end] of [[['sent', 'delivered'], 'delivered'], [['failed'], 'failed'], [['failed', 'delivered'], 'delivered']] as const) {
      meta.sendAnswer = async (body) => { for (const s of reports) assert.equal(await receive(report(`wamid.early${n}`, s, tagged ? { biz_opaque_callback_data: body.biz_opaque_callback_data } : {})), 200); return jsonRes({ messages: [{ id: `wamid.early${n}` }] }); };
      const req = `req-early-00${++n + 10}`, r = await reply(t.id, 'Early', req); assert.equal(row(req).deliveryStatus, end, `${tagged} ${reports}`); assert.equal(r.body.deliveryStatus, end);
    }
    // No clear answer.
    const timeout = () => { throw new Error('socket hang up'); };
    for (const how of [() => refusal(131000), () => refusal(131016), () => refusal(133004), () => new Response('<html>', { status: 502 }), () => jsonRes({}), timeout]) {
      meta.sendAnswer = how; const req = `req-unsure-00${++n + 10}`, r = await reply(t.id, 'Unsure', req);
      assert.equal(r.body.uncertain, true); assert(r.body.warning.includes('WhatsApp') && !r.body.warning.includes('Messenger')); noLeaks(JSON.stringify(r.body));
      const shown = (await getThread(t.id)).messages.find((x: Row) => x.id === row(req).id); assert.equal(shown.uncertain, true);
      const count = meta.sent.length, again = await reply(t.id, 'Unsure', req); assert.equal(again.body.uncertain, true); assert.equal(meta.sent.length, count, 'never sent twice');
      const tag = meta.sent.at(-1)!.biz_opaque_callback_data;
      const [status, end] = n % 2 ? ['sent', 'sent'] : ['failed', 'failed']; await receive(report(`wamid.late${n}`, status, { biz_opaque_callback_data: tag })); assert.equal(row(req).deliveryStatus, end);
      const settled = (await getThread(t.id)).messages.find((x: Row) => x.id === row(req).id); assert.equal(settled.uncertain, undefined);
      await receive(report(`wamid.late${n}`, 'delivered')); assert.equal(row(req).deliveryStatus, 'delivered');
    }
    // The connection was never made: that is a clear failure.
    meta.sendAnswer = () => { throw Object.assign(new Error('x'), { cause: { code: 'ECONNREFUSED' } }); }; assert.equal((await reply(t.id, 'No line', 'req-noline-1')).body.uncertain, undefined);
    noLeaks(logged.join() + JSON.stringify(rowsOf('msgWebhookEvent')));
  });

  await part('11. templates: only complete approved utility ones, own account, short memory, stale, errors', async () => {
    const row = connected('a'); connected('b');
    const t = (id: string, more: Row) => ({ ...FOLLOW, id, name: `t_${id}`, ...more });
    meta.templates['700100'] = [FOLLOW, PLAIN, t('60', { category: 'MARKETING' }), t('61', { status: 'PAUSED' }), t('62', { parameter_format: 'NAMED', components: [{ type: 'BODY', text: 'Hi {{name}}' }] }), t('63', { components: [{ type: 'HEADER', format: 'IMAGE' }, { type: 'BODY', text: 'x' }] }), t('64', { components: [{ type: 'HEADER', format: 'TEXT', text: 'Hi {{1}}' }, { type: 'BODY', text: 'x' }] }), t('65', { components: [{ type: 'BODY', text: 'x' }, { type: 'BUTTONS', buttons: [{ type: 'URL', text: 'Go', url: 'https://x.test/{{1}}' }] }] }), t('66', { components: [{ type: 'BODY', text: 'x' }, { type: 'BUTTONS', buttons: [{ type: 'COPY_CODE', text: 'Copy' }] }] }), t('67', { components: [{ type: 'BODY', text: 'Hi {{2}}' }] }), t('68', { components: [{ type: 'BODY', text: 'x' }, { type: 'CAROUSEL' }] }), t('69', { components: [{ type: 'BODY', text: 'Hi {{ 1 }}' }] })];
    meta.templates['700200'] = [t('70', {})];
    as(null); assert.equal((await templatesNow()).status, 401); as('a', { previewActor: 'free_new_user' }); assert.equal((await templatesNow()).status, 403); as('a');
    env.INBOX_WHATSAPP_ENABLED = 'false'; env.INBOX_META_ENABLED = 'true'; assert.equal((await templatesNow()).status, 403); env.INBOX_WHATSAPP_ENABLED = 'true'; env.INBOX_META_ENABLED = 'false';
    const r = await templatesNow(); assert.equal(r.status, 200); noLeaks(JSON.stringify(r.body)); assert.equal(r.body.stale, undefined);
    assert.deepEqual(r.body.templates.map((x: Row) => [x.title, x.language, x.body, x.paramCount, x.sample]), [['Appointment follow up', 'en_US', 'Hello {{1}}, this is {{2}}.', 2, undefined], ['Office reply', 'en_US', 'Our office\n\nPlease write back.\n\nCalm NP\n\n[Yes]', 0, undefined]]);
    const asked = metaCalls.length; assert(asked >= 6, 'all pages'); await templatesNow(); assert.equal(metaCalls.length, asked, 'short memory');
    as('b'); assert.deepEqual((await templatesNow()).body.templates.map((x: Row) => x.title), ['T 70']); as('a');
    // Meta does not answer: the saved list, also after a restart. Never the one of another account.
    const later = Date.now; Date.now = () => later() + 61_000; meta.templatesDown = 2;
    try {
      let s = await templatesNow(); assert.equal(s.body.stale, true); assert.equal(s.body.templates.length, 2);
      delete (globalThis as any).npWaTemplates; s = await templatesNow(); assert.equal(s.body.stale, true); assert.deepEqual(s.body.templates.map((x: Row) => [x.id, x.title, x.paramCount]), r.body.templates.map((x: Row) => [x.id, x.title, x.paramCount]));
      row.meta.wabaId = '700999'; const other = await templatesNow(); assert.equal(other.status, 502); noLeaks(JSON.stringify(other.body)); row.meta.wabaId = '700100';
    } finally { Date.now = later; }
    meta.templatesDown = null; meta.templates['700100'] = []; delete (globalThis as any).npWaTemplates; assert.deepEqual((await templatesNow()).body, { templates: [] });
    delete (globalThis as any).npWaTemplates; meta.templatesDown = 190; const auth = await templatesNow(); assert.equal(auth.status, 409); assert.equal(row.status, 'error'); assert.equal((await templatesNow()).status, 409);
    await disconnect('whatsapp'); assert.equal((await templatesNow()).body.error, 'Connect WhatsApp first.'); noLeaks(logged.join());
  });

  await part('12. sending a template: after 24 hours, filled in, checked again at Meta, blanks, STOP, not on other channels', async () => {
    const row = connected('a'); connected('b'); meta.templates = { '700100': [FOLLOW, PLAIN], '700200': [{ ...FOLLOW, id: '70', name: 'other' }] };
    as('b'); const theirs = (await templatesNow()).body.templates[0].id; as('a');
    await receive(written('old', { at: Date.now() - 30 * HOUR })); const t = waThreads('a')[0]; const [follow, plain] = (await templatesNow()).body.templates.map((x: Row) => x.id);
    let n = 10; const go = (id: string, words?: unknown[]) => sendTemplate(t.id, id, words, `req-tpl-00${++n}`);
    const ok = await go(follow, ['Taylor', ' Calm NP ']); assert.equal(ok.status, 200, JSON.stringify(ok.body)); assert.equal(ok.body.deliveryStatus, 'sent');
    const { biz_opaque_callback_data: _t, numberId: _n, ...sent } = meta.sent[0];
    assert.deepEqual(sent, { messaging_product: 'whatsapp', recipient_type: 'individual', to: PHONE, type: 'template', template: { name: 'appointment_follow_up', language: { code: 'en_US' }, components: [{ type: 'body', parameters: [{ type: 'text', text: 'Taylor' }, { type: 'text', text: 'Calm NP' }] }] } });
    const saved = rowsOf('msgMessage').find((m) => m.kind === 'template')!; assert.equal(saved.body, 'Hello Taylor, this is Calm NP.'); assert.equal(waThreads('a')[0].lastPreview, saved.body);
    assert.equal((await go(plain)).body.deliveryStatus, 'sent'); assert.equal(meta.sent[1].template.components, undefined);
    for (const words of [undefined, [], ['Taylor'], ['Taylor', '  '], ['Taylor', 5], ['Taylor', null]]) { const r = await go(follow, words as unknown[]); assert.equal(r.status, 400); assert.equal(r.body.error, 'Fill in every blank of this template.'); }
    for (const bad of ['a\nb', 'a\tb', 'a     b', 'a\u2028b']) assert.equal((await go(follow, ['Taylor', bad])).body.error, 'Write each blank on one line, without tabs or long gaps.');
    assert.equal((await go(follow, ['Taylor', 'a    b'])).status, 200, 'four spaces are allowed'); assert.equal((await go(follow, ['x'.repeat(1100), 'y'])).status, 400); assert.equal((await go(follow, ['{{2}}', 'y'])).body.thread.messages.at(-1).body, 'Hello {{2}}, this is y.');
    let count = meta.sent.length;
    assert.equal((await go(theirs, ['a', 'b'])).status, 400, 'a template of another practice'); assert.equal((await go('51', ['a', 'b'])).status, 400); assert.equal((await go(plain, ['extra'])).status, 400);
    // Approval ends, or another text is approved, while our memory is still fresh.
    meta.templates['700100'] = [{ ...FOLLOW, status: 'PAUSED' }, { ...PLAIN, category: 'MARKETING' }]; assert.equal((await go(follow, ['a', 'b'])).body.error, 'This template is not approved for your WhatsApp account. Choose another one.'); assert.equal((await go(plain)).status, 400);
    assert.deepEqual((await templatesNow()).body.templates, [], 'and it is gone from the screen');
    meta.templates['700100'] = [{ ...FOLLOW, components: [{ type: 'BODY', text: 'Other words for {{1}} and {{2}}.' }] }]; assert.equal((await go(follow, ['a', 'b'])).status, 400);
    meta.templatesDown = 2; assert.equal((await go(follow, ['a', 'b'])).status, 400); meta.templatesDown = null; meta.templates['700100'] = [FOLLOW];
    // STOP refuses a template, until they write something else. For free text nothing changes.
    for (const word of ['STOP', 'stop.', 'Unsubscribe']) { await receive(written(word, { at: Date.now() - 1000 })); inboundOf('a').at(-1)!.createdAt = new Date(); const r = await go(follow, ['a', 'b']); assert.equal(r.status, 400); assert(r.body.error.startsWith('This person asked you to stop')); }
    assert.equal(rowsOf('msgContact').some((c) => c.smsConsent !== 'unknown'), false, 'texts have their own STOP'); assert.equal(meta.sent.length, count);
    await new Promise((d) => setTimeout(d, 5)); await receive(written('Please stop by on Monday', { at: Date.now() + 5000 })); assert.equal((await go(follow, ['a', 'b'])).status, 200);
    // STOP arrives between the check and the sending.
    count = meta.sent.length; beforeDb = async (table, act) => { if (table === 'msgMessage' && act === 'updateMany') { beforeDb = null; add('msgMessage', { conversationId: t.id, direction: 'inbound', body: 'STOP', providerSid: inboundOf('a')[0].providerSid + 'x', createdAt: new Date(Date.now() + 1000) }); } };
    const raced = await go(follow, ['a', 'b']); assert.equal(raced.body.deliveryStatus, 'failed'); assert.equal(meta.sent.length, count);
    tables.msgMessage = rowsOf('msgMessage').filter((m) => m.body !== 'STOP');
    // The same request is never sent twice, and an unclear one is not sent again.
    await sendTemplate(t.id, follow, ['a', 'b'], 'req-tpl-same'); count = meta.sent.length; await sendTemplate(t.id, follow, ['a', 'b'], 'req-tpl-same'); assert.equal(meta.sent.length, count);
    meta.sendAnswer = () => refusal(132015); assert.equal((await go(follow, ['a', 'b'])).body.warning, 'WhatsApp did not accept this template. Choose another one.'); meta.sendAnswer = null;
    // Not a WhatsApp conversation, needs attention, disconnected.
    const c = add('msgContact', { userId: 'a', phone: '+15035550188' }), sms = add('msgConversation', { userId: 'a', contactId: c.id, channel: 'sms' }); assert.equal((await sendTemplate(sms.id, follow, ['a', 'b'], 'req-tpl-sms1')).status, 400);
    count = meta.sent.length; row.status = 'error'; assert.equal((await go(follow, ['a', 'b'])).status, 400); row.status = 'active'; await disconnect('whatsapp'); assert.equal((await go(follow, ['a', 'b'])).status, 400); assert.equal(meta.sent.length, count);
  });

  await part('13. pretend WhatsApp: test sign-in with every choice, every play, and never outside pretend mode', async () => {
    setPretendMode(); as('a');
    assert.equal((await simulate({ channel: 'wa' })).status, 409);
    const choose = async (code: string) => { const s = await startConnect('whatsapp'); assert.equal(s.status, 200); const state = new URL(s.body.authorizeUrl, 'http://localhost:3000').searchParams.get('state')!;
      const page = await simulateOauthRoute.GET(new NextRequest(`http://localhost:3000/x?state=${encodeURIComponent(state)}`, { headers: { cookie: `np_meta_connect=${s.cookie.value}` } })); const html = await page.text(); assert.equal(page.status, 200); assert(html.includes('testing WhatsApp') && html.includes(`code=${code}`) && html.includes('the number has a PIN'));
      return new URL((await callCallback({ code, state }, s.cookie.value)).location, 'http://x').searchParams.get('result'); };
    for (const [code, result] of [['leave_out', 'missing_permission'], ['no_account', 'no_account'], ['several', 'several_accounts'], ['number_not_ready', 'number_not_ready'], ['number_has_pin', 'number_has_pin'], ['approve', 'connected']]) assert.equal(await choose(code), result);
    const row = channelRow('a', 'whatsapp')!; assert.equal(row.externalId, pretendAccountFor('a', 'whatsapp').id); const view = (await channelList()).find((x) => x.kind === 'whatsapp')!; assert.deepEqual([view.status, view.accountName, view.canSimulate], ['connected', '(503) 555-0199', true]);
    const m = await simulate({ channel: 'wa', body: 'Hello' }); assert.equal(m.status, 200); const id = m.body.conversationId; assert.equal((await getThread(id)).contact.phoneDisplay, '(555) 010-1234');
    assert.equal((await simulate({ channel: 'wa', from: '+12125551234' })).status, 400, 'only made-up numbers');
    assert.equal((await reply(id, 'Hi', 'req-sim-0001')).body.deliveryStatus, 'sent'); assert.equal(pretendMetaFrom(row.externalId).length, 1);
    for (const [status, end] of [['sent', 'sent'], ['delivered', 'delivered'], ['read', 'delivered']]) { assert.equal((await simulate({ channel: 'wa', status })).status, 200); assert.equal((await getThread(id)).messages.at(-1).deliveryStatus, end); }
    await simulate({ channel: 'wa', failNext: true }); assert.equal((await reply(id, 'No', 'req-sim-0002')).body.deliveryStatus, 'failed');
    await simulate({ channel: 'wa', unsureNext: true }); assert.equal((await reply(id, 'Maybe', 'req-sim-0003')).body.uncertain, true); await simulate({ channel: 'wa', status: 'failed' }); assert.equal((await getThread(id)).messages.at(-1).uncertain, undefined);
    let list = (await templatesNow()).body.templates; assert.deepEqual(list.map((x: Row) => [x.paramCount, x.sample]), [[2, true], [0, true]]);
    const old = await simulate({ channel: 'wa', hoursAgo: 30, from: '+15550101299', hideNumber: true }); assert.equal((await getThread(old.body.conversationId)).window.open, false); assert.equal((await reply(old.body.conversationId, 'x', 'req-sim-0004')).body.windowClosed, true);
    assert.equal((await sendTemplate(old.body.conversationId, list[0].id, ['Taylor', 'Calm NP'], 'req-sim-0005')).body.deliveryStatus, 'sent');
    await simulate({ channel: 'wa', templates: 'one_withdrawn' }); assert.equal((await sendTemplate(old.body.conversationId, list[1].id, [], 'req-sim-0006')).status, 400); assert.equal((await templatesNow()).body.templates.length, 1);
    await simulate({ channel: 'wa', templates: 'none' }); assert.deepEqual((await templatesNow()).body.templates, []); await simulate({ channel: 'wa', templates: 'all' });
    await new Promise((d) => setTimeout(d, 1100)); await simulate({ channel: 'wa', body: 'STOP' }); list = (await templatesNow()).body.templates; assert((await sendTemplate(id, list[0].id, ['a', 'b'], 'req-sim-0007')).body.error.startsWith('This person asked you to stop'));
    await simulate({ channel: 'wa', crisis: true }); assert(rowsOf('msgConversation').find((c) => c.id === id)!.tags.includes('crisis'));
    await simulate({ channel: 'wa', endToken: true }); assert.equal((await reply(id, 'x', 'req-sim-0008')).body.deliveryStatus, 'not_connected'); assert.equal(row.status, 'error');
    assert.equal(metaCalls.length, 0, 'nothing ever asks Meta');
    as('b'); assert.equal((await simulate({ channel: 'wa' })).status, 409); as('a'); row.status = 'active';
    env.INBOX_WHATSAPP_ENABLED = 'false'; assert.equal((await simulate({ channel: 'wa' })).status, 403); env.INBOX_WHATSAPP_ENABLED = 'true';
    env.NODE_ENV = 'production'; assert.equal((await simulate({ channel: 'wa' })).status, 403); assert.equal((await channelList()).find((x) => x.kind === 'whatsapp')!.status, 'not_connected'); assert.equal((await templatesNow()).status, 409); assert.equal(await receive(written('x'), row.externalId), 401);
    // A real account inside pretend mode is not used either.
    setPretendMode(); tables.brandVoiceChannel = []; connected('a'); assert.equal((await templatesNow()).status, 409); assert.equal((await simulate({ channel: 'wa' })).status, 409);
  });

  await part('14. uncertain for Messenger too, and WhatsApp off changes nothing there', async () => {
    env.INBOX_META_ENABLED = 'true'; env.INBOX_WHATSAPP_ENABLED = 'false'; as('a'); const agent = add('brandVoiceAgent', { userId: 'a', name: 'A', tone: 'w', templates: {}, createdById: 'a' });
    add('brandVoiceChannel', { userId: 'a', agentId: agent.id, kind: 'facebook', name: 'Page', externalId: 'page-a', status: 'active', tokenSealed: sealSecret(SECRET_TOKEN) });
    metaHandler = () => refusal(1, 500);
    await postMetaWebhook({ object: 'page', entry: [{ id: 'page-a', messaging: [{ sender: { id: 'p1' }, recipient: { id: 'page-a' }, timestamp: Date.now() - 1000, message: { mid: 'm1', text: 'hi' } }] }] });
    const t = rowsOf('msgConversation')[0], r = await reply(t.id, 'x', 'req-fb-uncertain'); assert.equal(r.body.uncertain, true); assert(r.body.warning.includes('Messenger')); assert.equal((await reply(t.id, 'x', 'req-fb-uncertain')).body.uncertain, true);
    assert.equal(r.body.thread.messages.at(-1).uncertain, true); assert.equal(r.body.thread.messages[0].uncertain, undefined);
  });

  // ---------- joins ----------
  type Channel = 'sms' | 'web' | 'fb' | 'ig' | 'wa';
  const ALL: Channel[] = ['sms', 'web', 'fb', 'ig', 'wa'];
  const OURS = '+15035550100', TEXTER = '+15035550111', KEY = 'bvw_made_up_key_123', VISITOR = 'v_visitor_0000000001';
  let outside: Row[] = [], during: (() => Promise<unknown>) | null = null, inNumber = 0;
  /** Practice a with every channel connected. `outside` lists what left for a provider; `during` runs while a provider is busy with it. */
  const everything = () => {
    Object.assign(env, { INBOX_META_ENABLED: 'true', TWILIO_ACCOUNT_SID: 'ACmadeup', TWILIO_AUTH_TOKEN: 'made-up-twilio' });
    connected('a'); as('a'); outside = []; during = null;
    const agentId = rowsOf('brandVoiceAgent')[0].id, base = { userId: 'a', agentId, status: 'active', tokenSealed: sealSecret(SECRET_TOKEN) };
    add('brandVoiceChannel', { ...base, kind: 'facebook', name: 'Page', externalId: 'page-a' });
    add('brandVoiceChannel', { ...base, kind: 'instagram', name: 'Insta', externalId: 'ig-a', authMode: 'instagram' });
    add('brandVoiceChannel', { ...base, kind: 'website', name: 'Website', widgetKey: KEY, tokenSealed: null });
    add('msgPhoneNumber', { userId: 'a', number: OURS });
    const busy = async (what: Row) => { outside.push(what); const now = during; during = null; await now?.(); };
    metaHandler = async (url, init) => {
      if (url.startsWith('https://api.twilio.com/')) { await busy({ via: 'sms' }); return jsonRes({ sid: `SMout${outside.length}`, status: 'queued' }, 201); }
      if (url.includes('/900100/messages')) { const r = await answer(url, init); await busy({ via: 'wa' }); return r; }
      if (url.includes('/messages')) { await busy({ via: url.includes('graph.instagram.com') ? 'ig' : 'fb' }); return jsonRes({ message_id: `mid.out${outside.length}` }); }
      return answer(url, init);
    };
    sendEmail = async () => { await busy({ via: 'email' }); return { ok: true }; };
  };
  const twilioSays = async (p: Record<string, string>) => {
    const url = 'https://npsprout.test/api/webhooks/twilio/sms', sign = crypto.createHmac('sha1', 'made-up-twilio').update(url + Object.keys(p).sort().map((k) => k + p[k]).join('')).digest('base64');
    return (await twilioRoute.POST(new NextRequest(url, { method: 'POST', body: new URLSearchParams(p).toString(), headers: { host: 'npsprout.test', 'content-type': 'application/x-www-form-urlencoded', 'x-twilio-signature': sign } }))).status;
  };
  /** One message from the person, through the real webhook of that channel. The same `id` is a repeat. */
  const comesIn = async (channel: Channel, text: string, id = `in-${++inNumber}`) => {
    if (channel === 'sms') return twilioSays({ MessageSid: id, SmsStatus: 'received', From: TEXTER, To: OURS, Body: text });
    if (channel === 'wa') return receive(written(text, { id }));
    if (channel === 'web') return (await widgetRoute.POST(reqJson('https://npsprout.test/x', 'POST', { visitorId: VISITOR, text }), { params: Promise.resolve({ key: KEY }) })).status;
    const page = channel === 'fb' ? 'page-a' : 'ig-a';
    return (await postMetaWebhook({ object: channel === 'fb' ? 'page' : 'instagram', entry: [{ id: page, messaging: [{ sender: { id: 'person-1' }, recipient: { id: page }, timestamp: Date.now(), message: { mid: id, text } }] }] }, channel === 'fb' ? 'fb-app-secret-made-up' : 'ig-app-secret-made-up')).status;
  };
  const threadWith = (text: string) => rowsOf('msgConversation').find((c) => c.id === rowsOf('msgMessage').find((m) => m.body === text)?.conversationId)!;
  let others = 0;
  /** Another thread of the same person, to join with. Quiet for two days, unless said otherwise. */
  const otherThread = (at = Date.now() - 48 * HOUR) => {
    others += 1;
    const c = add('msgContact', { userId: 'a', phone: `+1503555${String(2000 + others)}`, name: 'Sam' }), t = add('msgConversation', { userId: 'a', contactId: c.id, channel: 'sms', lastMessageAt: new Date(at), lastPreview: 'old words', unreadCount: 1 });
    add('msgMessage', { conversationId: t.id, direction: 'inbound', body: 'old words', createdAt: new Date(at) });
    return t;
  };
  const join = async (keep: Row, other: Row) => { const r = await json(await mergeRoute.POST(reqJson('https://npsprout.test/x', 'POST', { otherId: other.id }), params(keep.id))); assert.equal(r.status, 200, JSON.stringify(r.body)); };
  const byRequest = (req: string) => rowsOf('msgMessage').filter((m) => m.clientRequestId === req);

  await part('15. WhatsApp after a join, in both orders: reports, replies, templates, both ids', async () => {
    for (const keepWhatsApp of [true, false]) {
      reset(); connected('a'); connected('b'); as('a'); meta.templates['700100'] = [FOLLOW];
      await receive(written('hi')); await receive(written('hi b'), '900200'); const wa = waThreads('a')[0], other = otherThread();
      await reply(wa.id, 'Before the join', 'req-join-0001'); meta.sendAnswer = () => refusal(131000, 500); await reply(wa.id, 'Unclear', 'req-join-0002'); meta.sendAnswer = null; const tag = meta.sent.at(-1)!.biz_opaque_callback_data;
      const [keep, gone] = keepWhatsApp ? [wa, other] : [other, wa]; await join(keep, gone);
      // Reports of messages from before the join.
      await receive(report('wamid.out1', 'delivered')); assert.equal(byRequest('req-join-0001')[0].deliveryStatus, 'delivered'); await receive(report('wamid.late', 'failed', { biz_opaque_callback_data: tag })); assert.notEqual(byRequest('req-join-0002')[0].error, null); assert.equal((await getThread(keep.id)).messages.some((m: Row) => m.uncertain), false);
      assert.equal(byRequest('req-join-0001')[0].conversationId, keep.id);
      // The reply and the template go through the same number to the same person.
      const right = () => { const m = meta.sent.at(-1)!; assert.deepEqual([m.numberId, m.to, m.recipient], ['900100', PHONE, undefined]); };
      assert.equal((await reply(keep.id, 'After', 'req-join-0003')).body.deliveryStatus, 'sent'); right();
      const [t] = (await templatesNow()).body.templates; assert.equal((await sendTemplate(keep.id, t.id, ['a', 'b'], 'req-join-0004')).body.deliveryStatus, 'sent'); right();
      await receive(report(`wamid.out${meta.sent.length}`, 'delivered')); assert.equal(byRequest('req-join-0004')[0].deliveryStatus, 'delivered');
      // Both ids still lead to the joined thread, one at a time and together.
      for (const ids of [{ phone: null }, { user: null }, {}]) await receive(written('more', ids)); assert.deepEqual(rowsOf('msgMessage').filter((m) => m.body === 'more').map((m) => m.conversationId), [keep.id, keep.id, keep.id]); assert.equal(waThreads('a').length, 1);
      assert.equal((await getThread(keep.id)).messages.length, rowsOf('msgMessage').filter((m) => m.conversationId === keep.id).length);
      // Their new number does too.
      await receive({ messages: [{ id: 'wamid.sys', type: 'system', timestamp: secs(), system: { type: 'user_changed_number', user_id: 'US.new', wa_id: '15035550150', previous_user_id: USER } }] }); await receive(written('new number', { user: 'US.new', phone: '15035550150' })); assert.equal(threadWith('new number').id, keep.id);
      await reply(keep.id, 'There', 'req-join-0005'); assert.equal(meta.sent.at(-1)!.to, '15035550150'); assert.equal(waThreads('b').length, 1);
    }
    // First known as two people, by number and by user id. After the join both ids follow the same way, in both orders.
    for (const order of [0, 1]) {
      reset(); connected('a'); as('a'); await receive(written('by number', { user: null })); await receive(written('by user', { phone: null })); assert.equal(waThreads('a').length, 2);
      const two = [threadWith('by number'), threadWith('by user')]; await join(two[order], two[1 - order]); const keep = two[order];
      for (const [text, ids] of [['n', { user: null }], ['u', { phone: null }], ['both', {}], ['n again', { user: null }], ['u again', { phone: null }]] as const) { await receive(written(text, ids)); assert.equal(threadWith(text).id, keep.id, text); }
      await reply(keep.id, 'One person', 'req-two-0001'); assert.equal(meta.sent.at(-1)!.to, PHONE); assert.equal(waThreads('a').length, 1);
    }
  });

  await part('16. a join while a reply is being sent, on every channel: one send, saved on the message, the right thread updated', async () => {
    for (const channel of [...ALL, 'email'] as const) for (const newer of [false, true]) {
      reset(); everything(); await comesIn(channel === 'email' ? 'web' : channel, 'Hello'); const thread = threadWith('Hello'), req = 'req-moved-0001', label = `${channel} ${newer}`;
      if (channel === 'email') rowsOf('msgContact').find((c) => c.id === thread.contactId)!.email = 'visitor@example.test';
      const keep = otherThread(newer ? Date.now() + HOUR : undefined), move = () => join(keep, thread);
      if (channel === 'web') beforeDb = async (t, act, args) => { if (t === 'brandVoiceChannel' && act === 'findFirst' && args.where.kind === 'website') { beforeDb = null; await move(); } }; else during = move;
      const r = await reply(thread.id, 'My answer', req); assert.equal(r.status, 200, label); assert.equal(r.body.deliveryStatus, 'sent', label + JSON.stringify(r.body)); assert.equal(rowsOf('msgConversation').length, 1, 'joined');
      const [row, more] = byRequest(req); assert.equal(more, undefined); assert.deepEqual([row.conversationId, row.deliveryStatus, row.error], [keep.id, 'sent', null], label); if (channel !== 'web' && channel !== 'email') assert(row.providerSid, label);
      assert.equal(r.body.thread.id, keep.id, 'the answer shows the thread that holds it');
      if (newer) assert.deepEqual([keep.lastPreview, keep.unreadCount > 0], ['old words', true], 'something newer that nobody read stays on top'); else assert.deepEqual([keep.lastPreview, +keep.lastMessageAt], ['My answer', +row.createdAt], label);
      // The same request again, on the old and on the new thread.
      const count = outside.length; for (const id of [thread.id, keep.id]) { const again = await reply(id, 'My answer', req); assert.deepEqual([again.status, again.body.deduplicated, again.body.deliveryStatus, again.body.thread.id], [200, true, 'sent', keep.id], label); }
      assert.equal(outside.length, count, label); assert.equal(byRequest(req).length, 1); assert.equal((await reply(thread.id, 'Another', 'req-moved-0002')).status, 404, 'a new reply to a thread that is gone'); assert.equal(outside.length, count);
      as('b'); assert.equal((await reply(thread.id, 'My answer', req)).status, 404, 'not for another practice'); as('a');
      if (channel === 'sms') { await twilioSays({ MessageSid: row.providerSid, MessageStatus: 'delivered' }); assert.equal(row.deliveryStatus, 'delivered'); }
      if (channel === 'wa') { await receive(report('wamid.out1', 'delivered')); assert.equal(row.deliveryStatus, 'delivered'); }
    }
    // The join comes just before the reply is saved: nothing goes out.
    for (const channel of ALL) {
      reset(); everything(); await comesIn(channel, 'Hello'); const thread = threadWith('Hello'), keep = otherThread();
      beforeDb = async (t, act) => { if (t === 'msgMessage' && act === 'create') { beforeDb = null; await join(keep, thread); } }; assert.equal((await reply(thread.id, 'x', 'req-early-0001')).status, 404, channel); assert.equal(outside.length, 0); assert.equal(byRequest('req-early-0001').length, 0);
      // Saved, but not sent yet.
      reset(); everything(); await comesIn(channel, 'Hello'); const t2 = threadWith('Hello'), k2 = otherThread(); if (channel === 'web') continue;
      const first = channel === 'sms' ? 'msgPhoneNumber' : 'msgConversation'; let saved = false;
      beforeDb = async (t, act) => { if (t === 'msgMessage' && act === 'create') saved = true; else if (saved && t === first) { beforeDb = null; await join(k2, t2); } };
      const r = await reply(t2.id, 'x', 'req-early-0002'); assert.deepEqual([r.status, r.body.deliveryStatus, r.body.warning], [200, 'failed', 'This conversation just changed. Read it again, then try again.'], channel); assert.equal(outside.length, 0); assert.equal(byRequest('req-early-0002')[0].conversationId, k2.id);
      assert.equal((await reply(t2.id, 'x', 'req-early-0002')).body.deliveryStatus, 'failed', 'the old thread never sends'); assert.equal(outside.length, 0);
    }
    // An AI thread: the person takes over, on the thread that is left.
    reset(); everything(); await comesIn('wa', 'Hello'); const ai = threadWith('Hello'), left = otherThread(); ai.handling = 'ai'; left.handling = 'ai'; during = () => join(left, ai); await reply(ai.id, 'Me', 'req-ai-00001'); assert.equal(left.handling, 'staff');
  });

  await part('17. saving breaks after the provider accepted: the answer is "sent", and nothing is sent twice', async () => {
    for (const channel of [...ALL, 'email'] as const) for (const what of ['the result', 'the thread', 'reading it back'] as const) {
      reset(); everything(); await comesIn(channel === 'email' ? 'web' : channel, 'Hello'); const t = threadWith('Hello'), req = 'req-break-0001', label = `${channel}: ${what}`; if (channel === 'email') rowsOf('msgContact').find((c) => c.id === t.contactId)!.email = 'visitor@example.test';
      failDb = (table, act, args) => {
        const hit = what === 'the result' ? table === 'msgMessage' && act === 'updateMany' && args.data.deliveryStatus === 'sent' : what === 'the thread' ? table === 'msgConversation' && act === 'update' : table === 'msgConversation' && act === 'findFirst' && !!args.include?.messages;
        return hit ? new Error(`${SECRET_TOKEN} ${PHONE}`) : null;
      };
      const r = await reply(t.id, 'My answer', req); assert.deepEqual([r.status, r.body.deliveryStatus], [200, 'sent'], label); noLeaks(logged.join()); assert(!logged.join().includes(PHONE)); const count = outside.length; failDb = null;
      const again = await reply(t.id, 'My answer', req); assert.equal(again.body.deduplicated, true, label); assert.equal(outside.length, count, label); assert.equal(byRequest(req).length, 1);
      if (what === 'the result') {
        // Every try failed: the message stays as it was, and the log holds only the kind of error.
        assert.equal(count, channel === 'web' ? 0 : 1, label); assert.deepEqual([byRequest(req)[0].deliveryStatus, byRequest(req)[0].error, again.body.deliveryStatus], ['queued', null, 'sent'], label);
        assert.deepEqual(logged.filter((l) => l.startsWith('[messaging]')), ['[messaging] reply result not saved Error'], label);
      }
      if (channel === 'wa' && what === 'the result') { await receive(report('wamid.out1', 'delivered', { biz_opaque_callback_data: meta.sent[0].biz_opaque_callback_data })); assert.equal(byRequest(req)[0].deliveryStatus, 'delivered', 'a report still settles it'); }
    }
    // A short problem is tried again.
    reset(); everything(); await comesIn('sms', 'Hello'); let fails = 2; failDb = (t, act, x) => (t === 'msgMessage' && act === 'updateMany' && x.data.deliveryStatus === 'sent' && fails-- > 0 ? new Error('x') : null); await reply(threadWith('Hello').id, 'My answer', 'req-break-0002'); assert.equal(byRequest('req-break-0002')[0].deliveryStatus, 'sent');
  });

  const CRISIS = "I can't do this anymore. I don't want to be here. SECRET-WORDS", LINE = 'Crisis language detected. Staff alerted.';
  const lines = (t: Row) => rowsOf('msgMessage').filter((m) => m.conversationId === t.id && m.body === LINE).length;
  /** Runs `now` after the crisis message was saved, and before the alert does anything. */
  const beforeAlert = (now: () => Promise<unknown> | void) => { beforeDb = async () => { if (!inside.getStore() && threadWith(CRISIS)) { beforeDb = null; await now(); } }; };
  await part('18. crisis alert: after a join, when marking fails, once per message, only the own practice, no names or words', async () => {
    for (const channel of ALL) {
      const start = async () => { reset(); everything(); await comesIn(channel, 'Hello'); return { thread: threadWith('Hello'), keep: otherThread() }; };
      const link = () => { assert.equal(pushes.length, 1, `${channel}: one alert`); assert(!/Taylor|Sam|SECRET|503\D{0,2}555/.test(pushes[0]), 'no name, number or words'); return JSON.parse(pushes[0]).url; };
      // The join comes between saving the message and the alert.
      let { thread, keep } = await start(); beforeAlert(() => join(keep, thread)); assert.equal(await comesIn(channel, CRISIS, 'crisis-1'), 200); assert.equal(beforeDb, null, 'the join happened'); assert.equal(rowsOf('msgConversation').length, 1);
      assert.equal(link(), `/inbox?tab=messages&thread=${keep.id}`); assert(keep.tags.includes('crisis') && keep.crisisAt, channel); assert.equal(lines(keep), 1);
      if (channel !== 'web') { await comesIn(channel, CRISIS, 'crisis-1'); assert.equal(pushes.length, 1, 'a repeat gives no second alert'); assert.equal(lines(keep), 1); await comesIn(channel, CRISIS, 'crisis-2'); assert.equal(pushes.length, 2, 'another message does'); }
      // The join comes between looking and holding.
      ({ thread, keep } = await start()); beforeTx = async () => { if (threadWith(CRISIS)) { beforeTx = null; await join(keep, thread); } }; await comesIn(channel, CRISIS); assert.equal(beforeTx, null); assert.equal(rowsOf('msgConversation').length, 1); assert.equal(link(), `/inbox?tab=messages&thread=${keep.id}`); assert.equal(lines(keep), 1);
      // Marking the thread fails, or the line does.
      for (const broken of ['msgConversation', 'msgMessage']) { ({ thread, keep } = await start()); failDb = (t, act, args) => (t === broken && (act === 'update' ? args.data.tags && !args.data.unreadCount : act === 'create' && args.data.body === LINE) ? new Error(`${SECRET_TOKEN} SECRET-WORDS`) : null); assert.equal(await comesIn(channel, CRISIS), 200); assert.equal(link(), `/inbox?tab=messages&thread=${thread.id}`); assert(thread.tags.includes('crisis')); assert(!logged.join().includes('SECRET')); noLeaks(logged.join()); }
      // Both: a join, and then the marking fails. The link still opens the right thread.
      ({ thread, keep } = await start()); beforeTx = async () => { if (threadWith(CRISIS)) { beforeTx = null; await join(keep, thread); } }; failDb = (t, act, args) => (t === 'msgMessage' && act === 'create' && args.data.body === LINE ? new Error('x') : null); await comesIn(channel, CRISIS); assert.equal(link(), `/inbox?tab=messages&thread=${keep.id}`);
      // The message cannot be found any more.
      await start(); beforeAlert(() => { tables.msgMessage = rowsOf('msgMessage').filter((m) => m.body !== CRISIS); }); await comesIn(channel, CRISIS); assert.equal(link(), '/inbox?tab=messages');
      // The database cannot even look.
      await start(); failDb = (t, act, args) => (t === 'msgMessage' && act.startsWith('find') && args.where.id ? new Error('x') : null); await comesIn(channel, CRISIS); assert.equal(link(), '/inbox?tab=messages');
      // The push service fails with a text of its own.
      await start(); pushWorks = false; assert.equal(await comesIn(channel, CRISIS), 200); assert(logged.some((l) => l.includes('[push] send failed')) && !logged.join().includes('push down'));
    }
    // A message of another practice is never touched, and that practice is never alerted.
    reset(); everything(); connected('b'); await receive(written('Hello b'), '900200'); const theirs = threadWith('Hello b'), id = rowsOf('msgMessage').find((m) => m.body === 'Hello b')!.id; const was = structuredClone(theirs);
    const { flagCrisis } = require('../lib/messaging/alerts'), webpush = require('web-push').default, send = webpush.sendNotification, to: string[] = []; webpush.sendNotification = async (sub: Row, payload: string) => { to.push(sub.endpoint); return send(sub, payload); };
    try { await flagCrisis(theirs.id, '', new Date(), { userId: 'a', id }); assert.deepEqual(to, ['https://push.test/a']); assert.equal(JSON.parse(pushes[0]).url, '/inbox?tab=messages'); assert.deepEqual(theirs, was); assert.equal(lines(theirs), 0);
      failDb = (t, act) => (t === 'msgMessage' && act === 'findUnique' ? new Error('x') : null); await flagCrisis(theirs.id, '', new Date(), { userId: 'a', id }); failDb = null; assert.equal(JSON.parse(pushes[1]).url, '/inbox?tab=messages', 'also when marking fails'); to.length = 1;
      await comesIn('sms', CRISIS); await receive(written(CRISIS), '900200'); assert.deepEqual(to, ['https://push.test/a', 'https://push.test/a', 'https://push.test/b']); } finally { webpush.sendNotification = send; }
  });

  await part('19. the admin test message goes to the contact the person belongs to now', async () => {
    for (const channel of ['fb', 'wa']) for (const during of [false, true]) {
      reset(); Object.assign(env, { INBOX_WHATSAPP_ENABLED: 'false' }); as('admin'); const first = await simulate({ channel, body: 'one' }); assert.equal(first.status, 200, JSON.stringify(first.body)); const thread = threadWith('one');
      const c = add('msgContact', { userId: 'admin', phone: '+15035552999', name: 'Sam' }), keep = add('msgConversation', { userId: 'admin', contactId: c.id, channel: 'sms' }); add('msgMessage', { conversationId: keep.id, direction: 'inbound', body: 'text' });
      if (during) beforeDb = async (t, act, args) => { if (t === 'msgContact' && act === 'update' && args.data.updatedAt) { beforeDb = null; } else if (t === 'msgContact' && act === 'upsert') { beforeDb = null; const run = join(keep, thread); await run; } }; else await join(keep, thread);
      const second = await simulate({ channel, body: 'two' }); assert.equal(second.status, 200); const opened = threadWith('two'); assert.equal(opened.id, second.body.conversationId); assert.equal(opened.contactId, c.id, 'the main contact'); assert.deepEqual([opened.lastPreview, opened.unreadCount], ['two', 1]);
    }
  });

  await part('20. a contact joined away between two steps of a WhatsApp message', async () => {
    for (const keepWhatsApp of [true, false]) {
      reset(); connected('a'); as('a'); await receive(written('hi')); const wa = waThreads('a')[0], other = otherThread(), [keep, gone] = keepWhatsApp ? [wa, other] : [other, wa];
      beforeDb = async (t, act, args) => { if (t === 'msgContact' && act === 'findUnique' && args.where.userId_externalChannel_externalId) { beforeDb = null; await join(keep, gone); } };
      assert.equal(await receive(written('crossing', { phone: null })), 200); assert.equal(beforeDb, null); assert.equal(threadWith('crossing').id, keep.id); assert.equal(rowsOf('msgConversation').length, 1);
      await reply(keep.id, 'ok', 'req-cross-001'); assert.equal(meta.sent.at(-1)!.to, PHONE);
    }
  });

  const { metaReplyTag } = require('../lib/messaging/member-inbound');
  await part('21. thread list: an uncertain reply is no answer and no failure, until a report settles it', async () => {
    const listed = async (id: string) => { const r = await json(await threadsRoute.GET(new NextRequest('https://npsprout.test/api/messaging/threads'))), t = r.body.threads.find((x: Row) => x.id === id), one = await getThread(id); assert.deepEqual([one.waiting, one.replyFailed], [t.waiting, t.replyFailed], 'list and thread agree'); return { waiting: t.waiting, replyFailed: t.replyFailed }; };
    const OPEN = { waiting: true, replyFailed: false }, FAILED = { waiting: true, replyFailed: true }, DONE = { waiting: false, replyFailed: false };
    for (const channel of ['fb', 'ig', 'wa'] as const) {
      reset(); everything(); await comesIn(channel, 'Hello'); const t = threadWith('Hello'), working = metaHandler; let minute = 0;
      rowsOf('msgMessage')[0].createdAt = new Date(Date.now() - HOUR);
      /** One reply, a minute after the one before. */
      const answers = async (how: 'unsure' | 'refused' | 'fine') => {
        const req = `req-list-000${++minute}`; metaHandler = how === 'fine' ? working : async () => (how === 'unsure' ? refusal(131000, 500) : refusal(100, 400));
        const r = await reply(t.id, `Reply ${minute}`, req), row = byRequest(req)[0]; metaHandler = working; assert.equal(r.body.uncertain, how === 'unsure' ? true : undefined, `${channel} ${how}`); assert.equal(row.deliveryStatus, how === 'fine' ? 'sent' : 'failed');
        row.createdAt = new Date(Date.now() - HOUR + minute * 60_000); return row;
      };
      const settle = async (row: Row, status: 'delivered' | 'failed') => {
        if (channel === 'wa') await receive(report(`wamid.late${minute}`, status, { biz_opaque_callback_data: `np-reply:${row.providerSid.split(':').pop()}` }));
        else if (status === 'failed') Object.assign(row, { deliveryStatus: 'failed', error: 'This reply could not be delivered.' });
        else { const page = channel === 'fb' ? 'page-a' : 'ig-a'; await postMetaWebhook({ object: channel === 'fb' ? 'page' : 'instagram', entry: [{ id: page, messaging: [{ sender: { id: page }, recipient: { id: 'person-1' }, timestamp: +row.createdAt, message: { mid: `mid.late${minute}`, text: row.body, is_echo: true, ...(channel === 'fb' ? { metadata: metaReplyTag(row.id) } : {}) } }] }] }, channel === 'fb' ? 'fb-app-secret-made-up' : 'ig-app-secret-made-up'); }
      };
      assert.deepEqual(await listed(t.id), OPEN, channel);
      const first = await answers('unsure'); assert.deepEqual(await listed(t.id), OPEN, `${channel}: uncertain`);
      await settle(first, 'delivered'); assert(['sent', 'delivered'].includes(first.deliveryStatus), channel); assert.deepEqual(await listed(t.id), DONE, `${channel}: it arrived`);
      Object.assign(first, { deliveryStatus: 'failed', error: 'x' }); assert.deepEqual(await listed(t.id), FAILED, `${channel}: a plain failure, as before`);
      const second = await answers('unsure'); assert.deepEqual(await listed(t.id), OPEN, `${channel}: the newest is uncertain, the older failure does not count`);
      await settle(second, 'failed'); assert.deepEqual(await listed(t.id), FAILED, `${channel}: it did not arrive`);
      await answers('unsure'); await answers('refused'); assert.deepEqual(await listed(t.id), FAILED, `${channel}: the newest is a plain failure`);
      await answers('fine'); assert.deepEqual(await listed(t.id), DONE); await answers('unsure'); assert.deepEqual(await listed(t.id), DONE, `${channel}: answered before`);
    }
  });

  await part('22. joining: a WhatsApp person without a name shows their number, never one of another practice', async () => {
    reset(); connected('a'); connected('b'); as('a');
    const nameless = async (text: string, phone: string | null, user: string, to?: string) => { await receive(written(text, { phone, user, name: '' }), to); const t = threadWith(text); rowsOf('msgContact').find((c) => c.id === t.contactId)!.name = null; return t; };
    const shown = await nameless('one', PHONE, 'US.1'), hidden = await nameless('two', null, 'US.2'), theirs = await nameless('three', '15035550177', 'US.3', '900200'), open = otherThread(), saved = otherThread();
    const candidates = async (id: string) => { const r = await json(await mergeRoute.GET(new NextRequest('https://npsprout.test/x'), params(id))); assert.equal(r.status, 200); return r.body.candidates as Row[]; };
    const list = await candidates(open.id), of = (t: Row) => list.find((c) => c.id === t.id)!;
    assert.deepEqual(list.map((c) => c.id).sort(), [shown.id, hidden.id, saved.id].sort()); assert(!JSON.stringify(list).includes('0177'));
    assert.deepEqual(of(shown).contact, { name: null, phone: null, phoneDisplay: '(503) 555-0142', email: null }); assert.equal(of(hidden).contact.phoneDisplay, '');
    const phone = rowsOf('msgContact').find((c) => c.id === saved.contactId)!.phone; assert.deepEqual([of(saved).contact.phone, of(saved).contact.phoneDisplay], [phone, `(503) 555-${phone.slice(-4)}`]);
    // The same as in the thread list.
    const threads = (await json(await threadsRoute.GET(new NextRequest('https://npsprout.test/x')))).body.threads; for (const c of list) assert.equal(c.contact.phoneDisplay, threads.find((t: Row) => t.id === c.id).contact.phoneDisplay);
    // A number row of another practice that points at our person is never read.
    add('msgContact', { userId: 'b', externalChannel: 'wa_id', externalId: 'x:15035550177', mergedIntoId: hidden.contactId }); assert.equal((await candidates(open.id)).find((c) => c.id === hidden.id)!.contact.phoneDisplay, '');
    // Still there after a join.
    await join(saved, shown); rowsOf('msgContact').find((c) => c.id === saved.contactId)!.phone = null; assert.equal((await candidates(open.id)).find((c) => c.id === saved.id)!.contact.phoneDisplay, '(503) 555-0142');
    as('b'); assert.deepEqual((await candidates('none')).map((c) => [c.id, c.contact.phoneDisplay]), [[theirs.id, '(503) 555-0177']]); as(null); assert.equal((await json(await mergeRoute.GET(new NextRequest('https://npsprout.test/x'), params(open.id)))).status, 401);
  });

  realLog(`\nPASS WhatsApp server: ${done}/22 parts, ${aiCalls} AI calls, no network and no database.`);
  assert.equal(aiCalls, 0);
})().catch((e) => {
  realLog(e);
  process.exit(1);
});
