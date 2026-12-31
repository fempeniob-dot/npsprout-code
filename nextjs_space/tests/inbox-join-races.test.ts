import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import Module from 'node:module';
import { Prisma } from '@prisma/client';

/**
 * Messages that cross a join, and joins the other way round, through the real routes: texts, missed calls, website chat, Messenger,
 * Instagram and replies typed in Meta's inbox. The small database is the one of inbox-part2-followup.test.ts. It runs one transaction at
 * a time, so it proves the order of the steps, not that real rows wait for each other. Every person and number is made up (555-01xx),
 * the database is in memory, and Twilio, Meta, email and push are pretend. Nothing leaves this computer.
 */
const env = process.env as Record<string, string | undefined>;
Object.assign(env, { NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'made-up', VAPID_PRIVATE_KEY: 'made-up', ALLOW_LOCAL_SIMULATION: '', NODE_ENV: 'test', INBOX_WEB_CHAT_ENABLED: 'true', INBOX_META_ENABLED: 'true', NEXTAUTH_SECRET: 'made-up-secret', LISTING_VAULT_KEY: 'made-up-vault-key',
  META_APP_ID: '100001', META_APP_SECRET: 'made-up-app', META_GRAPH_BASE: 'https://graph.facebook.com', META_INSTAGRAM_GRAPH_BASE: 'https://graph.instagram.com' });
const texting = (on: boolean) => { env.INBOX_SMS_ENABLED = String(on); };
/** 'real' is the way of the live app, with a made-up key and a pretend Twilio behind `fetch`. */
const mode = (how: 'real' | 'pretend') => Object.assign(env, how === 'real'
  ? { INBOX_FAKE_PROVIDERS: 'false', NEXTAUTH_URL: 'https://npsprout.test', TWILIO_ACCOUNT_SID: 'ACmadeup', TWILIO_AUTH_TOKEN: 'made-up-key' }
  : { INBOX_FAKE_PROVIDERS: 'true', NEXTAUTH_URL: 'http://localhost:3000', TWILIO_ACCOUNT_SID: '', TWILIO_AUTH_TOKEN: '' });
texting(true); mode('real');

// ---------- a small database, strict where Postgres and Prisma are ----------
type Row = Record<string, any>;
const tables: Record<string, Row[]> = {};
const rowsOf = (table: string) => (tables[table] ??= []);
const UNIQUE: Record<string, string[][]> = {
  brandVoiceAgent: [['userId']], brandVoiceChannel: [['widgetKey'], ['kind', 'externalId']], msgContact: [['userId', 'phone'], ['userId', 'externalChannel', 'externalId']],
  msgMessage: [['providerSid'], ['conversationId', 'clientRequestId']], visualWebsiteRevision: [['websiteId', 'requestId']], msgPhoneNumber: [['userId'], ['number']], msgWebhookEvent: [['eventKey']], msgCall: [['providerSid']],
};
const REQUIRED: Record<string, string[]> = { brandVoiceAgent: ['name', 'tone', 'templates', 'createdById'], brandVoiceChannel: ['agentId', 'kind', 'name'], msgContact: ['userId'], msgConversation: ['userId', 'contactId'], msgMessage: ['conversationId', 'direction', 'body'] };
const DEFAULTS: Record<string, () => Row> = {
  brandVoiceAgent: () => ({ mode: 'draft', voiceApproved: false, crisisAutoSend: true, userId: null, practiceName: '' }),
  brandVoiceChannel: () => ({ userId: null, externalId: null, widgetKey: null, allowedOrigins: [], status: 'pending', lastError: null, tokenSealed: null, meta: null }),
  msgContact: () => ({ phone: null, email: null, externalChannel: null, externalId: null, name: null, leadSource: null, smsConsent: 'unknown', smsConsentAt: null, status: 'new', mergedIntoId: null }),
  msgConversation: () => ({ channel: 'sms', channels: [], channelAccountId: null, status: 'open', handling: 'staff', tags: [], crisisAt: null, missedCallAt: null, textBackAt: null, assignedToId: null, lastMessageAt: new Date(), lastPreview: '', unreadCount: 0 }),
  msgMessage: () => ({ channel: null, kind: 'message', authorType: 'contact', authorName: null, providerSid: null, clientRequestId: null, deliveryStatus: 'received', error: null }),
  visualWebsiteRevision: () => ({ requestId: null }),
  msgPhoneNumber: () => ({ provider: 'twilio' }),
  msgCall: () => ({ contactId: null, conversationId: null, textBackAt: null }),
};
const ONE: Record<string, Record<string, [string, string, string]>> = {
  msgConversation: { contact: ['msgContact', 'contactId', 'id'], assignedTo: ['msgStaff', 'assignedToId', 'id'] }, msgMessage: { conversation: ['msgConversation', 'conversationId', 'id'] },
  brandVoiceChannel: { agent: ['brandVoiceAgent', 'agentId', 'id'] }, user: { practiceProfile: ['practiceProfile', 'id', 'userId'] }, websiteSettings: { user: ['user', 'userId', 'id'] },
};
const MANY: Record<string, Record<string, [string, string]>> = {
  msgConversation: { messages: ['msgMessage', 'conversationId'], calls: ['msgCall', 'conversationId'], notes: ['msgNote', 'conversationId'] }, msgContact: { consentEvents: ['msgConsentEvent', 'contactId'], bookings: ['msgBooking', 'contactId'] },
};
const isPlain = (v: any) => !!v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date);
const same = (a: any, b: any) => (a instanceof Date && b instanceof Date ? +a === +b : (a ?? null) === (b ?? null));
const parent = (table: string, row: Row, key: string) => { const [to, from, id] = ONE[table][key]; return rowsOf(to).find(r => r[id] === row[from]) ?? null; };
function matches(table: string, row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'OR') return want.some((w: Row) => matches(table, row, w));
    if (ONE[table]?.[key]) { const other = parent(table, row, key); return !!other && matches(ONE[table][key][0], other, want); }
    if (MANY[table]?.[key]) { const [to, by] = MANY[table][key]; return rowsOf(to).some(r => r[by] === row.id && matches(to, r, want.some)); }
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
      throw new Error(`The test database does not know "${op}"`);
    });
  });
}
function sorted(list: Row[], by: any): Row[] {
  const rules = [by].flat().filter(Boolean).flatMap((r: any) => Object.entries<any>(r));
  return [...list].sort((a, b) => {
    for (const [key, how] of rules) {
      const x = a[key] ?? null, y = b[key] ?? null, down = (how.sort ?? how) === 'desc';
      if (same(x, y)) continue;
      // Postgres puts empty values first when it sorts downwards, unless it is told otherwise.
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
    else if (MANY[table]?.[key]) { const [to, by] = MANY[table][key]; out[key] = sorted(rowsOf(to).filter(r => r[by] === row.id && matches(to, r, inner.where)), inner.orderBy).slice(0, inner.take).map(r => show(to, r, inner)); }
    else out[key] = structuredClone(row[key] ?? null);
  }
  return out;
}
const calls: string[] = [];
let serial = 0, breakOn: ((table: string, action: string) => boolean) | null = null, before: ((table: string, action: string, args: Row) => void) | null = null;
/** Something that happens at an exact moment: after a read outside a transaction, or just before a transaction starts. It happens once. */
let afterRead: { table: string; action: string; work: () => Promise<unknown> } | null = null, beforeTransaction: (() => Promise<unknown>) | null = null;
const once = async () => { const work = beforeTransaction; beforeTransaction = null; await work?.(); };
const known = (code: string, message: string) => new Prisma.PrismaClientKnownRequestError(message, { code, clientVersion: 'test' });
function check(table: string, row: Row) {
  for (const key of REQUIRED[table] ?? []) if (row[key] === undefined || row[key] === null) throw new Error(`${table}.${key} is required`);
  for (const keys of UNIQUE[table] ?? []) if (rowsOf(table).some(r => r !== row && keys.every(k => row[k] != null && r[k] === row[k]))) throw known('P2002', `Unique: ${table} ${keys}`);
}
const put = (row: Row, data: Row) => { for (const [k, v] of Object.entries<any>(data)) if (v !== undefined) row[k] = isPlain(v) && 'increment' in v ? (row[k] ?? 0) + v.increment : structuredClone(v); };
const add = (table: string, data: Row) => { serial += 1; const row: Row = { id: `${table}-${serial}`, createdAt: new Date(), updatedAt: new Date(), ...DEFAULTS[table]?.() }; put(row, data); check(table, row); rowsOf(table).push(row); return row; };
const edit = (table: string, row: Row, data: Row) => { const old = { ...row }; put(row, data); try { check(table, row); } catch (e) { Object.assign(row, old); throw e; } return row; };
function run(table: string, action: string, args: Row = {}): any {
  calls.push(`${table}.${action}`);
  // Like a real Prisma error, this one repeats the data.
  if (breakOn?.(table, action)) throw new Error(`Invalid ${table}.${action}() invocation: ${JSON.stringify(args)}`);
  before?.(table, action, args);
  const found = () => sorted(rowsOf(table).filter(r => matches(table, r, args.where)), args.orderBy).slice(0, args.take);
  switch (action) {
    case 'findMany': return found().map(r => show(table, r, args));
    case 'findFirst': case 'findUnique': return show(table, found()[0], args);
    case 'count': return found().length;
    case 'groupBy': {
      const groups = new Map<string, Row[]>();
      for (const r of found()) { const key = JSON.stringify(args.by.map((k: string) => r[k])); groups.set(key, [...(groups.get(key) ?? []), r]); }
      return [...groups.values()].map(list => ({ ...Object.fromEntries(args.by.map((k: string) => [k, list[0][k]])), _max: Object.fromEntries(Object.keys(args._max).map(k => [k, new Date(Math.max(...list.map(r => +r[k])))])) }));
    }
    case 'aggregate': return { _sum: {} };
    case 'create': return show(table, add(table, args.data), args);
    case 'update': { const row = found()[0]; if (!row) throw known('P2025', `No ${table}`); return show(table, edit(table, row, args.data), args); }
    case 'updateMany': { const list = found(); for (const r of list) edit(table, r, args.data); return { count: list.length }; }
    case 'upsert': { const row = found()[0]; return show(table, row ? edit(table, row, args.update) : add(table, args.create), args); }
    case 'delete': case 'deleteMany': { const list = found(); tables[table] = rowsOf(table).filter(r => !list.includes(r)); return { count: list.length }; }
    default: throw new Error(`The test database has no ${table}.${action}`);
  }
}
const inside = new AsyncLocalStorage<object>();
let turn: Promise<unknown> = Promise.resolve();
async function atomic<T>(work: () => Promise<T>): Promise<T> {
  const next = turn.then(async () => {
    const was = structuredClone(tables);
    try { return await work(); } catch (e) { for (const t of Object.keys(tables)) tables[t] = was[t] ?? []; throw e; }
  });
  turn = next.catch(() => {}); return next;
}
/** Like Prisma, nothing runs before it is awaited. There is one connection, so the normal client inside a transaction would hang: here it fails. */
function client(token: object | null): any {
  const lazy = (now: () => any, at?: [string, string]) => ({ now, then: (ok: any, no: any) => (async () => { if (inside.getStore() !== (token ?? undefined)) throw new Error('The wrong client was used inside a transaction. This would hang.'); if (!token) await turn; await null; const result = now(); if (!token && at && afterRead?.table === at[0] && afterRead.action === at[1]) { const { work } = afterRead; afterRead = null; await work(); } return result; })().then(ok, no) });
  return new Proxy({}, { get: (_t, key: string) => {
    if (key === '$queryRaw') return () => lazy(() => []);
    if (key === '$transaction') return async (work: any) => { await once(); return Array.isArray(work) ? atomic(async () => work.map(op => op.now())) : atomic(() => { const own = {}; return inside.run(own, () => work(client(own))); }); };
    return new Proxy({}, { get: (_m, action: string) => (args: any) => lazy(() => run(key, action, args), [key, action]) });
  } });
}

// ---------- pretend sign-in, push and Twilio ----------
let who: { user: { id: string; email: string; name: string; previewActor?: string } } | null = null, pushWorks = true;
const pushes: string[] = [];
const stubs: Record<string, any> = {
  '@/lib/db': { prisma: client(null) }, '@/auth': { auth: async () => who }, 'server-only': {},
  '@/lib/request-throttle': { clientIp: () => '203.0.113.9', isThrottled: async () => false }, './pipeline': {}, '@/lib/brand-voice/pipeline': {},
  '@/lib/np-inbox/reply': { sendNpReply: async () => { throw new Error('no email in this test'); } },
  'web-push': { __esModule: true, default: { setVapidDetails: () => {}, sendNotification: async (_to: unknown, payload: string) => { pushes.push(payload); if (!pushWorks) throw new Error('push is down'); } } },
  '@/lib/content-engine/llm': new Proxy({}, { get: () => async () => { throw new Error('no AI in this test'); } }),
};
const loader = Module as any, load = loader._load;
loader._load = function (id: string, ...rest: unknown[]) { return id in stubs ? stubs[id] : load.call(this, id, ...rest); };
const requests: URLSearchParams[] = [], toMeta: { url: string; to: string; auth: string }[] = [];
let duringSend: ((sent: Row) => Promise<unknown>) | null = null;
let twilio: (to: URLSearchParams) => [number, Row] | Promise<[number, Row]>, count = 0;
const accepts = () => { twilio = () => [201, { sid: `SMout${count += 1}`, status: 'queued' }]; }; accepts();
globalThis.fetch = (async (url: string, init: RequestInit) => {
  if (String(url).startsWith('https://graph.')) { const sent = JSON.parse(String(init.body)); toMeta.push({ url: String(url), to: sent.recipient.id, auth: `${url} ${JSON.stringify(init.headers ?? {})}` }); await duringSend?.(sent); return new Response(JSON.stringify({ message_id: `mout${toMeta.length}` })); }
  assert(String(url).startsWith('https://api.twilio.com/'), 'only the pretend Twilio'); const sent = new URLSearchParams(String(init.body)); requests.push(sent);
  const [status, body] = await twilio(sent); return new Response(JSON.stringify(body), { status });
}) as typeof fetch;
const logged: string[] = [], real = { log: console.log };
for (const level of ['log', 'info', 'warn', 'error'] as const) console[level] = (...args: unknown[]) => { logged.push(args.map(a => (a instanceof Error ? `${a.name} ${a.message} ${a.stack}` : typeof a === 'string' ? a : JSON.stringify(a))).join(' ')); };

const { NextRequest } = require('next/server');
const webhook = require('../app/api/webhooks/twilio/sms/route'), voice = require('../app/api/webhooks/twilio/voice/route');
const replyRoute = require('../app/api/messaging/threads/[id]/reply/route'), threadRoute = require('../app/api/messaging/threads/[id]/route'), mergeRoute = require('../app/api/messaging/threads/[id]/merge/route');
const widget = require('../app/api/brand-voice/widget/[key]/route'), metaHook = require('../app/api/webhooks/meta/route'), { sealSecret } = require('../lib/listings/vault'), { META_UNSURE, metaMessageKey, metaReplyTag, recordMemberInboundMessage } = require('../lib/messaging/member-inbound');

// ---------- made-up practices ----------
const NUMBER: Record<string, string> = { a: '+15035550199', b: '+15035550188' };
for (const id of ['a', 'b', 'c', 'd', 'admin']) {
  add('user', { id, email: `${id}@practice.test`, name: `Clinician ${id}`, role: id === 'admin' ? 'admin' : 'user' }); add('practiceProfile', { userId: id, practiceName: `Practice ${id}`, bookingLink: null });
  if (NUMBER[id]) add('msgPhoneNumber', { userId: id, number: NUMBER[id] });
  add('msgPushSubscription', { userId: id, endpoint: `https://push.test/${id}`, p256dh: 'x', auth: 'y' });
}
const as = (id: string | null, more: Row = {}) => { who = id ? { user: { id, email: `${id}@practice.test`, name: `Clinician ${id}`, ...more } } : null; };
const said = async (response: Response) => ({ status: response.status, body: await response.json() as any });
const ask = (method: string, body?: unknown) => new NextRequest('https://npsprout.test/x', { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const reply = async (id: string, body: string, clientRequestId?: string) => said(await replyRoute.POST(ask('POST', { body, clientRequestId }), at(id)));
const patch = async (id: string, body: unknown) => said(await threadRoute.PATCH(ask('PATCH', body), at(id)));
const join = async (keep: string, other: string) => said(await mergeRoute.POST(ask('POST', { otherId: other }), at(keep)));
const sign = (url: string, params: Row, key = 'made-up-key') => crypto.createHmac('sha1', key).update(url + Object.keys(params).sort().map(k => k + params[k]).join('')).digest('base64');
const HOOK = 'https://npsprout.test/api/webhooks/twilio/sms';
async function hook(params: Record<string, string>, signature: string | null = sign(HOOK, params), route = webhook, url = HOOK) {
  const r: Response = await route.POST(new NextRequest(url, { method: 'POST', body: new URLSearchParams(params).toString(), headers: { host: 'npsprout.test', 'content-type': 'application/x-www-form-urlencoded', ...(signature ? { 'x-twilio-signature': signature } : {}) } }));
  return { status: r.status, text: await r.text() };
}
let sids = 0; const nextSid = () => `SMin${sids += 1}`;
const text = (n: number, body: string, more: Record<string, string> = {}) => hook({ MessageSid: nextSid(), SmsStatus: 'received', AccountSid: 'ACmadeup', From: person(n), To: NUMBER.a, Body: body, ...more });
const person = (n: number) => `+1555010${String(n).padStart(4, '0')}`;
const contact = (n: number, user = 'a') => tables.msgContact?.find(c => c.userId === user && c.phone === person(n)) as Row;
const events = (n: number) => (tables.msgConsentEvent ?? []).filter(e => e.contactId === contact(n).id).map(e => `${e.state}:${e.source}`);
const threads = (n: number) => (tables.msgConversation ?? []).filter(c => c.contactId === contact(n).id);
const ONLY_THEY = 'This person texted STOP. Only they can allow texts again, by texting START.';

const VOICE = 'https://npsprout.test/api/webhooks/twilio/voice';
const call = (sid: string, n: number, more: Record<string, string> = {}) => { const p = { CallSid: sid, CallStatus: 'no-answer', From: person(n), To: NUMBER.a, ...more }; return hook(p, sign(VOICE, p), voice, VOICE); };
const callsOf = (sid: string) => (tables.msgCall ?? []).filter(c => c.providerSid === sid);
const consent = (n: number) => contact(n).smsConsent;
/** Two people who both texted: [thread, thread]. */
const two = async (x: number, y: number) => { await text(x, 'First number'); await text(y, 'Second number'); return [threads(x)[0].id, threads(y)[0].id] as [string, string]; };
const joined = async (keep: string, other: string) => { const r = await join(keep, other); assert.equal(r.status, 200, JSON.stringify(r.body)); return keep; };
const blocked = async (thread: string) => { const sent = requests.length; assert.equal((await reply(thread, 'Are you there?')).status, 400); assert.equal(requests.length, sent, 'nothing went to Twilio'); const r = await patch(thread, { smsConsent: 'opted_in' }); assert.deepEqual([r.status, r.body.error], [400, ONLY_THEY]); };
/** Throws the first `times` times that `table.action` runs. */
const stopsAt = (table: string, action: string, error: () => Error, times = 1) => { let left = times; before = (t, a) => { if (t === table && a === action && left > 0) { left -= 1; throw error(); } }; };
const conflict = () => known('P2034', 'Transaction failed due to a write conflict or a deadlock'), raw = (code: string) => () => new Prisma.PrismaClientUnknownRequestError(`Error occurred during query execution: QueryError(PostgresError { code: "${code}", message: "stopped" })`, { clientVersion: 'test' });

let done = 0, failed = 0;
const part = async (name: string, work: () => Promise<void>) => {
  for (const t of ['msgContact', 'msgConversation', 'msgMessage', 'msgCall', 'msgBooking', 'msgConsentEvent', 'msgWebhookEvent']) tables[t] = []; // every part starts without people
  try { await work(); done += 1; real.log(`ok   ${name}`); } catch (e) { failed += 1; real.log(`FAIL ${name}: ${e instanceof Error ? e.message.split('\n').slice(0, 6).join(' | ') : e}`); } finally { breakOn = null; before = null; duringSend = null; afterRead = null; beforeTransaction = null; mode('real'); texting(true); as('a'); accepts(); }
};

// ---------- the channels ----------
const KEY = 'bvw_made_up_key_123';
add('brandVoiceAgent', { id: 'agent', userId: 'a', name: 'A', tone: 'warm', templates: {}, createdById: 'a', mode: 'off' });
const account: Record<string, Row> = {
  web: add('brandVoiceChannel', { userId: 'a', agentId: 'agent', kind: 'website', name: 'Website', status: 'active', widgetKey: KEY }),
  fb: add('brandVoiceChannel', { userId: 'a', agentId: 'agent', kind: 'facebook', name: 'Page', externalId: 'page-a', authMode: 'page', status: 'active', tokenSealed: sealSecret('page-key') }),
  ig: add('brandVoiceChannel', { userId: 'a', agentId: 'agent', kind: 'instagram', name: 'Insta', externalId: 'ig-a', authMode: 'page', status: 'active', tokenSealed: sealSecret('insta-key') }),
};
const visitor = (n: number) => `v_visitor_${String(n).padStart(10, '0')}`, social = (n: number) => `person-${n}`;
async function meta(kind: 'fb' | 'ig', n: number, words: string, mid: string, more: Row = {}) {
  const page = account[kind].externalId, them = { id: social(n) }, us = { id: page }, echo = !!more.is_echo;
  const raw = JSON.stringify({ object: kind === 'fb' ? 'page' : 'instagram', entry: [{ id: page, messaging: [{ sender: echo ? us : them, recipient: echo ? them : us, timestamp: Date.now(), message: { mid, text: words, ...more } }] }] });
  const r: Response = await metaHook.POST(new NextRequest('https://npsprout.test/api/webhooks/meta', { method: 'POST', body: raw, headers: { 'x-hub-signature-256': `sha256=${crypto.createHmac('sha256', 'made-up-app').update(raw).digest('hex')}` } }));
  return r.status;
}
const chat = async (n: number, body: Row) => said(await widget.POST(ask('POST', { visitorId: visitor(n), ...body }), { params: Promise.resolve({ key: KEY }) }));
const look = async (n: number) => (await said(await widget.GET(new NextRequest(`https://npsprout.test/x?visitor=${visitor(n)}`), { params: Promise.resolve({ key: KEY }) }))).body.messages.map((m: Row) => m.text);

type Way = { from: 'sms' | 'web' | 'fb' | 'ig'; send: (n: number, words: string, id: string) => Promise<number>; repeats: boolean };
/** Every way in which something arrives for a contact. `words` ends up in the thread; a missed call and a left address have words of their own. */
const WAYS: Record<string, Way> = {
  'a text': { from: 'sms', repeats: true, send: async (n, words, id) => (await text(n, words, { MessageSid: id })).status },
  'a website chat message': { from: 'web', repeats: false, send: async (n, words) => (await chat(n, { text: words })).status },
  'an address left in the website chat': { from: 'web', repeats: true, send: async (n) => (await chat(n, { contact: `visitor${n}@example.test` })).status },
  'a Messenger message': { from: 'fb', repeats: true, send: (n, words, id) => meta('fb', n, words, id) },
  'an Instagram message': { from: 'ig', repeats: true, send: (n, words, id) => meta('ig', n, words, id) },
  "a reply typed in Messenger's inbox": { from: 'fb', repeats: true, send: (n, words, id) => meta('fb', n, words, id, { is_echo: true }) },
  "a reply typed in Instagram's inbox": { from: 'ig', repeats: true, send: (n, words, id) => meta('ig', n, words, id, { is_echo: true }) },
};
const FIRST: Record<string, (n: number) => Promise<unknown>> = {
  sms: (n) => text(n, 'Hello first'), web: (n) => chat(n, { text: 'Hello first' }), fb: (n) => meta('fb', n, 'Hello first', `first-fb-${n}`), ig: (n) => meta('ig', n, 'Hello first', `first-ig-${n}`),
};
const own = (from: string, n: number): Row => (from === 'sms' ? contact(n) : tables.msgContact.find(c => c.externalChannel === from && c.externalId === (from === 'web' ? visitor(n) : social(n)))!);
const row = (id: string) => tables.msgContact.find(c => c.id === id)!;
const threadsOf = (id: string) => tables.msgConversation.filter(c => c.contactId === id), thread = (id: string) => tables.msgConversation.find(c => c.id === id)!;
const inThread = (id: string, words: string) => tables.msgMessage.filter(m => m.conversationId === id && m.body.includes(words)).length, everywhere = (words: string) => tables.msgMessage.filter(m => m.body.includes(words)).length;
let people = 1000; const next = () => (people += 1);
/** A person on this channel and another one who texts: [number, contact id, thread], twice. */
const pause = () => new Promise(done => setTimeout(done, 3)); // so that no two messages have the same time
const pair = async (from: string) => { const n = next(), m = next(); await FIRST[from](n); await pause(); await text(m, 'Hello first'); await pause(); const a = own(from, n).id, b = contact(m).id; return [n, a, threadsOf(a)[0].id, m, b, threadsOf(b)[0].id] as [number, string, string, number, string, string]; };
/** Follows the links with its own steps, and fails on a circle. */
const end = (id: string) => { const seen: string[] = []; let c = row(id); while (c.mergedIntoId) { assert(!seen.includes(c.id), `a circle: ${seen}`); seen.push(c.id); c = row(c.mergedIntoId); } return c.id; };
const noCircle = () => { for (const c of tables.msgContact) end(c.id); };
const extra = (contactId: string, more: Row = {}) => add('msgConversation', { userId: 'a', contactId, channel: 'sms', lastPreview: 'extra', ...more }).id as string;
const ring = (...ids: string[]) => ids.forEach((id, i) => { row(id).mergedIntoId = ids[(i + 1) % ids.length]; });
/** The rule for an old circle: with a phone number first, then the lowest id. */
const chosen = (...ids: string[]) => [...ids].sort((x, y) => Number(!row(x).phone) - Number(!row(y).phone) || (x < y ? -1 : 1))[0];
type Moment = 'after it looked up the contact' | 'just before it saves';
const cross = (when: Moment, work: () => Promise<unknown>) => { if (when === 'just before it saves') beforeTransaction = work; else afterRead = { table: 'msgContact', action: 'findUnique', work }; };
const MOMENTS: Moment[] = ['after it looked up the contact', 'just before it saves'];
const wordsOf = (name: string, words: string) => (name.startsWith('an address') ? 'The visitor left an email address' : words);

(async () => {
  as('a');
  for (const [name, way] of Object.entries(WAYS)) {
    await part(`${name}: the join first, then the message`, async () => {
      for (const when of MOMENTS) for (const hops of [1, 2]) {
        const [n, mine, t, , main, keep] = await pair(way.from), words = `crossing ${n}`; let last = keep, top = main, fired = false;
        const m = next(); await text(m, 'Hello first'); const far = threads(m)[0].id, farId = contact(m).id;
        cross(when, async () => { fired = true; await joined(keep, t); if (hops === 2) { await joined(far, keep); last = far; top = farId; } });
        const id = `cross-${n}`; assert.equal(await way.send(n, words, id), 200);
        const label = `${when}, ${hops}`; assert(fired, label); assert.equal(threadsOf(mine).length, 0, `${label}: nothing on the contact that was joined away`);
        assert.deepEqual(threadsOf(top).map(c => c.id), [last], label); assert.equal(inThread(last, wordsOf(name, words)), 1, label); noCircle();
        if (way.repeats) { assert.equal(await way.send(n, words, id), 200); assert.equal(inThread(last, wordsOf(name, words)), 1, `${label}: a repeat`); assert.equal(threadsOf(top).length, 1); }
        if (way.from === 'web' && !name.startsWith('an address')) assert((await look(n)).includes(words), 'the visitor sees it');
        if (name.startsWith('an address')) assert.equal(row(top).email, `visitor${n}@example.test`);
      }
    });
    await part(`${name}: the message first, then the join, in both directions`, async () => {
      for (const kept of ['theirs', 'the other']) {
        const [n, mine, t, , main, u] = await pair(way.from), words = `before ${n}`; assert.equal(await way.send(n, words, `b-${n}`), 200);
        const keep = kept === 'theirs' ? t : u; await joined(keep, keep === t ? u : t); assert.equal(inThread(keep, wordsOf(name, words)), 1);
        assert.equal(await way.send(n, `later ${n}`, `l-${n}`), 200); const top = kept === 'theirs' ? mine : main; assert.equal(end(mine), top); assert.equal(end(main), top); assert.deepEqual(threadsOf(top).map(c => c.id), [keep]); assert.equal(threadsOf(kept === 'theirs' ? main : mine).length, 0);
        if (!name.startsWith('an address')) assert.equal(inThread(keep, `later ${n}`), 1);
      }
    });
    await part(`${name}: not lost when saving fails or the database stops it`, async () => {
      const table = 'msgMessage';
      for (const [t2, action] of [['msgContact', 'update'], [table, 'create']]) {
        const [n, mine, t, , main, keep] = await pair(way.from), words = `fails ${n}`, had = tables.msgMessage.length; let fired = false; cross('after it looked up the contact', async () => { await joined(keep, t); fired = true; });
        before = (x, a) => { if (fired && x === t2 && a === action && inside.getStore()) throw new Error('the database is down'); };
        assert.equal(await way.send(n, words, `f-${n}`), 500, `${t2}.${action}`); before = null; assert(fired); assert.equal(everywhere(words), 0); assert.equal(tables.msgMessage.length, had + 1, 'only the line of the join'); assert.equal(threadsOf(mine).length, 0);
        assert.equal(await way.send(n, words, `f-${n}`), 200); assert.equal(inThread(keep, wordsOf(name, words)), 1); assert.equal(threadsOf(main).length, 1);
      }
      for (const error of [conflict, raw('40P01'), raw('40001')]) {
        const [n, , t, , main, keep] = await pair(way.from), words = `stopped ${n}`; let left = 2, fired = false; cross('after it looked up the contact', async () => { await joined(keep, t); fired = true; });
        before = (x, a) => { if (fired && left > 0 && x === table && a === 'create') { left -= 1; throw error(); } };
        assert.equal(await way.send(n, words, `s-${n}`), 200); before = null; assert.equal(left, 0); assert.equal(inThread(keep, wordsOf(name, words)), 1); assert.equal(threadsOf(main).length, 1);
      }
      const [n] = await pair(way.from); let tries = 0; before = (x, a) => { if (x === table && a === 'create') { tries += 1; throw conflict(); } };
      assert.equal(await way.send(n, 'never', `n-${n}`), 500, 'not for good'); assert.equal(tries, 4);
    });
    await part(`${name}: from every contact in an old circle to the same main one`, async () => {
      for (const size of [2, 3, 4]) for (const phoneless of way.from === 'sms' ? [false] : [false, true]) {
        const [n, mine] = await pair(way.from), ids = [mine];
        for (let i = 1; i < size; i++) { const m = next(); if (phoneless) { await FIRST.web(m); ids.push(own('web', m).id); } else { await text(m, 'Hello first'); ids.push(contact(m).id); } }
        ring(...ids); const main = chosen(...ids), words = `round ${n}`; assert.equal(await way.send(n, words, `r-${n}`), 200);
        assert.equal(threadsOf(main).filter(c => inThread(c.id, wordsOf(name, words)) === 1).length, 1, `circle of ${size}`);
        if (way.from === 'web' && !name.startsWith('an address')) assert((await look(n)).includes(words));
        // A tail that leads into the circle
        const tail = next(); await FIRST[way.from](tail); own(way.from, tail).mergedIntoId = ids[size - 1]; assert.equal(await way.send(tail, `tail ${tail}`, `t-${tail}`), 200); assert(threadsOf(main).some(c => inThread(c.id, name.startsWith('an address') ? 'visitor' : `tail ${tail}`) >= 1));
      }
    });
  }

  await part('a missed call belongs to the contact of now, in both orders, in a circle, and after a stop', async () => {
    const [n, , t, , main, keep] = await pair('sms'); cross('after it looked up the contact', () => joined(keep, t)); assert.equal((await call('CAcross', n)).status, 200); assert.equal(callsOf('CAcross')[0].contactId, main);
    assert.equal((await call('CAcross', n)).status, 200); assert.equal(callsOf('CAcross').length, 1);
    const [p, , t2, , main2, keep2] = await pair('sms'); assert.equal((await call('CAfirst', p)).status, 200); await joined(keep2, t2); assert.equal(callsOf('CAfirst')[0].contactId, main2);
    const [q, a, , , b] = await pair('sms'); ring(a, b); assert.equal((await call('CAround', q)).status, 200); assert.equal(callsOf('CAround')[0].contactId, chosen(a, b));
    const [s] = await pair('sms'); stopsAt('msgCall', 'create', conflict, 2); assert.equal((await call('CAstop', s)).status, 200); before = null; assert.equal(callsOf('CAstop').length, 1);
    breakOn = (x, a2) => x === 'msgCall' && a2 === 'create'; assert.equal((await call('CAfail', s)).status, 500); breakOn = null; assert.equal((await call('CAfail', s)).status, 200); assert.equal(callsOf('CAfail').length, 1);
    // The next text of a caller whose contact is joined away meanwhile still opens a thread for the missed call.
    const [c, , ct, , cMain, cKeep] = await pair('sms'); assert.equal((await call('CAthen', c)).status, 200); cross('after it looked up the contact', async () => { await joined(cKeep, ct); thread(cKeep).status = 'closed'; }); await text(c, 'You missed my call');
    const opened = threadsOf(cMain).find(x => x.id !== cKeep)!; assert.deepEqual(opened.tags, ['missed_call']); assert.equal(callsOf('CAthen')[0].conversationId, opened.id);
  });

  await part('a reply goes to the person and the account of that conversation, also after a crossing', async () => {
    for (const kind of ['fb', 'ig'] as const) {
      const [n, , t, , , keep] = await pair(kind); cross('just before it saves', () => joined(keep, t)); assert.equal(await meta(kind, n, 'Are you open?', `q-${n}`), 200); assert.equal(thread(keep).channel, kind);
      const sent = toMeta.length, texts = requests.length; assert.equal((await reply(keep, 'Yes, we are')).status, 200); assert.equal(toMeta.length, sent + 1); assert.equal(requests.length, texts);
      assert.equal(toMeta[sent].to, social(n)); assert(toMeta[sent].auth.includes(kind === 'fb' ? 'page-key' : 'insta-key'));
      // Joined the other way round, onto the contact that has another number: still the same person.
      const stray = extra(own(kind, n).id, { channel: kind, channelAccountId: account[kind].id }); await joined(stray, keep); assert.equal((await reply(stray, 'Still us')).status, 200); assert.equal(toMeta.at(-1)!.to, social(n)); assert.equal(requests.length, texts);
    }
    const [n, , t, m, , keep] = await pair('sms'); cross('just before it saves', () => joined(keep, t)); await text(n, 'Are you open?'); assert.equal((await reply(keep, 'Yes')).status, 200); assert.equal(requests.at(-1)!.get('To'), person(m), 'a text goes to the number of the joined contact, as after any join');
  });

  await part('the echo of our own reply finds its row, also when a join comes between', async () => {
    for (const kind of ['fb', 'ig'] as const) for (const when of MOMENTS) {
      const [n, , t, , main, keep] = await pair(kind); let echo = 0;
      duringSend = async (sent) => { duringSend = null; cross(when, () => joined(keep, t)); echo = await meta(kind, n, 'See you then', `mout${toMeta.length}`, { is_echo: true, app_id: '100001', ...(sent.message?.metadata ?? sent.metadata ? { metadata: sent.message?.metadata ?? sent.metadata } : {}) }); };
      const r = await reply(t, 'See you then'); assert.equal(r.status, 200); assert.equal(echo, 200); beforeTransaction = null; afterRead = null;
      const rows = tables.msgMessage.filter(x => x.conversationId === keep && x.body === 'See you then'); assert.deepEqual(rows.map(x => [x.providerSid, x.deliveryStatus]), [[metaMessageKey(account[kind].id, social(n), `mout${toMeta.length}`), 'sent']], when); assert.equal(threadsOf(main).length, 1);
    }
  });

  await part('an echo settles a reply without a clear answer, also when a join comes between', async () => {
    for (const kind of ['fb', 'ig'] as const) for (const when of MOMENTS) {
      const [n, , t, , , keep] = await pair(kind), unsure = add('msgMessage', { conversationId: t, direction: 'outbound', authorType: 'staff', body: 'Friday at 2', deliveryStatus: 'failed', error: META_UNSURE }).id;
      cross(when, () => joined(keep, t)); assert.equal(await meta(kind, n, 'Friday at 2', `u-${n}`, { is_echo: true, app_id: '100001', ...(kind === 'fb' ? { metadata: metaReplyTag(unsure) } : {}) }), 200);
      const rows = tables.msgMessage.filter(m => m.body === 'Friday at 2' && m.conversationId === keep); assert.deepEqual(rows.map(m => [m.id, m.deliveryStatus, m.error]), [[unsure, 'sent', null]], when); tables.msgMessage = tables.msgMessage.filter(m => m.body !== 'Friday at 2');
    }
  });

  await part('two deliveries at once, and two people at once, make one of each', async () => {
    for (const when of MOMENTS) for (const name of ['a text', 'a Messenger message', 'an Instagram message', "a reply typed in Messenger's inbox"]) {
      const way = WAYS[name], [n, mine, t, , main, keep] = await pair(way.from), words = `twice ${n}`; cross(when, () => joined(keep, t));
      assert.deepEqual(await Promise.all([way.send(n, words, `w-${n}`), way.send(n, words, `w-${n}`)]), [200, 200]); assert.equal(everywhere(words), 1, name); assert.equal(threadsOf(mine).length, 0); assert.equal(threadsOf(main).length, 1);
    }
    const n = next(); await Promise.all([meta('fb', n, 'One', `x1-${n}`), meta('fb', n, 'Two', `x2-${n}`)]); assert.equal(threadsOf(own('fb', n).id).length, 1); assert.equal(tables.msgContact.filter(c => c.externalId === social(n)).length, 1);
  });

  await part('a message holds one contact at a time, and reads where it belongs after that', async () => {
    for (const [name, way] of Object.entries(WAYS)) {
      const [n, mine, t, , main, keep] = await pair(way.from); let joining = false; const log = new Map<object, string[]>();
      cross('just before it saves', async () => { joining = true; await joined(keep, t); joining = false; });
      before = (x, a, args) => { const tx = inside.getStore(); if (!tx || joining || x !== 'msgContact') return; const list = log.get(tx) ?? []; list.push(a.startsWith('update') ? `hold ${args.where.id}` : `read ${args.where.id}`); log.set(tx, list); };
      await way.send(n, 'Which one?', `h-${n}`); before = null; const steps = [...log.values()];
      assert.deepEqual(steps[0].slice(0, 2), [`hold ${mine}`, `read ${mine}`], name); assert(steps[0].every(s => s !== `hold ${main}`), `${name}: it lets go of the first one`); assert.deepEqual(steps[1].slice(0, 2), [`hold ${main}`, `read ${main}`], name);
      for (const list of steps) assert.equal(new Set(list.filter(s => s.startsWith('hold'))).size, 1, name);
    }
    // A contact that never stops moving ends in an error, so that the message is sent again.
    const [n, a, , , b] = await pair('fb'); let hops = 0; before = (x, act, args) => { if (inside.getStore() && x === 'msgContact' && act === 'update') { hops += 1; const id = args.where.id; row(id).mergedIntoId = id === a ? b : a; row(id === a ? b : a).mergedIntoId = null; } };
    assert.equal(await meta('fb', n, 'Dizzy', `d-${n}`), 500); assert(hops <= 10);
    // One that moves a few times is followed to the end.
    row(b).mergedIntoId = a; row(a).mergedIntoId = null; hops = 0; const always = before; before = (x, act, args) => { if (hops < 4) always!(x, act, args); }; assert.equal(await meta('fb', n, 'Followed', `e-${n}`), 200); before = null; assert.equal(hops, 4); assert.equal(threadsOf(end(a)).filter(c => inThread(c.id, 'Followed') === 1).length, 1);
    const [w, , t, , main, keep] = await pair('web'); cross('just before it saves', () => joined(keep, t)); const r = await recordMemberInboundMessage({ channel: { id: account.web.id, userId: 'a', kind: 'website' }, externalUserId: visitor(w), text: 'Where am I?' }); assert.deepEqual([r.contactId, r.conversationId], [main, keep], 'the answer names the contact of now');
  });

  await part('a join holds the main contacts first, always in the same order', async () => {
    for (const turned of [false, true]) {
      const [, a, t, , b, u] = await pair('sms'), [, c, v, , d, w] = await pair('sms'); await joined(t, u); await joined(v, w); const s1 = extra(b), s2 = extra(d), log: string[] = []; if (turned) tables.msgConversation.reverse();
      before = (x, act, args) => { if (inside.getStore() && x === 'msgContact') log.push(act === 'updateMany' ? `hold ${args.where.id}` : 'read'); };
      await (turned ? joined(s2, s1) : joined(s1, s2)); before = null; assert.deepEqual(log.slice(0, 3), [...[a, c].sort().map(id => `hold ${id}`), 'read']); assert.equal(end(b), turned ? c : a); assert.equal(end(d), turned ? c : a);
    }
    // While it waited, one of the main contacts was joined into a third: it starts again and no one is left out.
    const [, a, t, , b, u] = await pair('sms'), [, c] = await pair('sms'); let moved = false; const holds: string[] = []; before = (x, act, args) => { if (inside.getStore() && x === 'msgContact' && act === 'updateMany') holds.push(args.where.id); if (!moved && inside.getStore() && x === 'msgContact' && act === 'updateMany') { moved = true; row(b).mergedIntoId = c; } };
    await joined(t, u); before = null; assert(moved); assert.deepEqual(holds.slice(2), [a, c].sort(), 'it holds the third one too'); for (const id of [a, b, c]) assert.equal(end(id), a);
  });

  await part('joining the other way round makes no circle, and the person keeps one main contact', async () => {
    const [n, a, t, m, b, u] = await pair('sms'); await joined(t, u); const stray = extra(b); await joined(stray, t); noCircle(); assert.equal(end(a), end(b)); assert.equal(thread(stray).contactId, end(a), 'the kept thread is on the main contact');
    for (const who of [n, m]) { await text(who, `after ${who}`); assert.equal(inThread(stray, `after ${who}`), 1); } assert.equal(threadsOf(a).length + threadsOf(b).length, 1);
    // Longer: b into a, a into c, and then the oldest one is kept.
    const [n1, a1, t1, m1, b1, u1] = await pair('sms'), k = next(); await text(k, 'Hello first'); const c1 = contact(k).id, v1 = threads(k)[0].id; await joined(t1, u1); await joined(v1, t1); const old = extra(b1); await joined(old, v1); noCircle();
    assert.equal(end(a1), c1); assert.equal(end(b1), c1); for (const who of [n1, m1, k]) { await text(who, `long ${who}`); assert.equal(inThread(old, `long ${who}`), 1); }
    // Two families: everyone who was joined before comes along, whichever thread is picked.
    const [n2, , t2, m2, b2, u2] = await pair('sms'), [n3, , t3, m3, b3, u3] = await pair('sms'); await joined(t2, u2); await joined(t3, u3); const x = extra(b2), y = extra(b3); await joined(x, y); noCircle(); await joined(x, t3); await joined(x, t2);
    for (const who of [n2, m2, n3, m3]) { await text(who, `family ${who}`); assert.equal(inThread(x, `family ${who}`), 1); }
    // The number, the email, the calls and the visits are on the main contact.
    const w = next(); await FIRST.web(w); const web = own('web', w).id, [, , , , s, st] = await pair('sms'), phone = row(s).phone; await joined(threadsOf(web)[0].id, st); assert.deepEqual([row(web).phone, row(s).phone], [phone, null]);
    const back = extra(s); add('msgCall', { userId: 'a', contactId: s, conversationId: back, fromNumber: phone, toNumber: NUMBER.a, outcome: 'missed', occurredAt: new Date() }); const call1 = tables.msgCall.at(-1)!; add('msgBooking', { userId: 'a', contactId: s, conversationId: null, startsAt: new Date() }); await joined(back, threadsOf(web)[0].id);
    noCircle(); assert.deepEqual([row(web).phone, row(s).phone, thread(back).contactId, call1.contactId === web || tables.msgCall.at(-1)!.contactId === web, tables.msgBooking.at(-1)!.contactId], [phone, null, web, true, web]);
  });

  await part('a join opens a circle that was left behind, and everyone comes along', async () => {
    for (const size of [2, 3, 5]) {
      const numbers: number[] = []; for (let i = 0; i < size; i++) { const m = next(); await text(m, 'Hello first'); numbers.push(m); } const ids = numbers.map(m => contact(m).id); ring(...ids); const main = chosen(...ids), [k, , out] = await pair('sms');
      const [p, q] = [threads(numbers[0])[0].id, threads(numbers[1])[0].id]; await joined(p, q); for (const id of ids) assert.equal(end(id), main, 'the same main contact as before'); assert.equal(thread(p).contactId, main); for (const id of ids) if (id !== main) assert.equal(threadsOf(id).length, 0, 'no thread is left behind');
      await joined(out, p); for (const id of ids) assert.equal(end(id), contact(k).id); for (const m of numbers) { await text(m, `open ${m}`); assert.equal(tables.msgConversation.filter(c => inThread(c.id, `open ${m}`) && c.contactId === contact(k).id).length, 1); }
    }
    // The kept thread is in the circle and the other one is not
    const round: string[] = []; for (let i = 0; i < 4; i++) { const m = next(); await text(m, 'Hello first'); round.push(contact(m).id); } ring(...round); const [, , , , , single] = await pair('sms'); await joined(threadsOf(round[1])[0].id, single); for (const id of round) { assert.equal(end(id), chosen(...round)); if (id !== chosen(...round)) assert.equal(threadsOf(id).length, 0); }
    // A circle joined into someone else, and two circles joined to each other
    const [, a, t, , b, u] = await pair('sms'), [, c, v, , d] = await pair('sms'); ring(a, b); ring(c, d); await joined(v, t); const top = chosen(c, d); for (const id of [a, b, c, d]) assert.equal(end(id), top); assert(thread(u) && threadsOf(top).some(x => x.id === v));
  });

  await part('whatever is joined, no circle, and joined people stay together', async () => {
    let seed = 79; const pick = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
    for (let round = 0; round < 6; round++) {
      const numbers: number[] = []; for (let i = 0; i < 6; i++) { const m = next(); await text(m, 'Hello first'); numbers.push(m); } const ids = numbers.map(m => contact(m).id), group = new Map(ids.map((id, i) => [id, i]));
      for (let step = 0; step < 14; step++) {
        const [x, y] = [ids[pick(6)], ids[pick(6)]], [t, u] = [extra(x), extra(y)]; await joined(t, u); const [g, h] = [group.get(x)!, group.get(y)!]; for (const id of ids) if (group.get(id) === h) group.set(id, g);
        noCircle(); assert.equal(thread(t).contactId, end(x)); for (const p of ids) for (const q of ids) assert.equal(end(p) === end(q), group.get(p) === group.get(q));
      }
      const stop = pick(6); await text(numbers[stop], 'STOP'); assert.equal(row(end(ids[stop])).smsConsent, 'opted_out'); await blocked(threadsOf(end(ids[stop]))[0].id);
    }
  });

  await part('STOP in every order', async () => {
    const orders = ['before', 'after it looked up the contact', 'just before it saves', 'after'] as const;
    for (const order of orders) for (const kept of [0, 1]) for (const who of [0, 1]) for (const reversed of [false, true]) {
      const [n, a, t, m, b, u] = await pair('sms'); let [keep, other] = kept ? [t, u] : [u, t]; const label = `${order} ${kept} ${who} ${reversed}`;
      // `reversed`: they were joined before, and now a leftover thread on the contact that was joined away is kept.
      if (reversed) { await joined(keep, other); const away = kept ? b : a; [keep, other] = [extra(away), keep]; }
      const stop = async () => { assert.equal((await text(who ? n : m, 'STOP')).status, 200); };
      if (order === 'before') { await stop(); await joined(keep, other); } else if (order === 'after') { await joined(keep, other); await stop(); } else { cross(order, () => joined(keep, other)); await stop(); }
      noCircle(); const main = end(a); assert.equal(end(b), main); assert.equal(row(main).smsConsent, 'opted_out', label); assert.equal(row(who ? a : b).smsConsent, 'opted_out', label); await blocked(keep);
      assert.equal(inThread(keep, 'STOP'), 1, `${label}: the member sees it`); assert.equal(threadsOf(a).length + threadsOf(b).length, 1, label);
      // START lifts it only from the number that our texts go to.
      const [mainNumber, otherNumber] = main === a ? [n, m] : [m, n]; await text(otherNumber, 'START'); assert.equal(row(main).smsConsent, 'opted_out', label); await text(mainNumber, 'START'); assert.equal(row(main).smsConsent, 'opted_in', label); assert.equal((await reply(keep, 'Welcome back')).status, 200);
    }
    for (const size of [2, 3]) for (let from = 0; from < size; from++) {
      const numbers: number[] = []; for (let i = 0; i < size; i++) { const m = next(); await text(m, 'Hello first'); numbers.push(m); } const ids = numbers.map(m => contact(m).id); ring(...ids); const main = chosen(...ids);
      await text(numbers[from], 'STOP'); for (const id of ids) assert.equal(row(id).smsConsent, 'opted_out'); for (const c of ids.flatMap(threadsOf)) assert.equal((await reply(c.id, 'Hello?')).status, 400); assert.equal(threadsOf(main).filter(c => inThread(c.id, 'STOP')).length, 1);
      await joined(threadsOf(ids[1])[0].id, threadsOf(ids[0])[0].id); assert.equal(row(main).smsConsent, 'opted_out'); await blocked(threadsOf(main)[0].id);
    }
    // While texts are switched off, only the STOP counts, also across a join.
    const [n, a, t, , b, keep] = await pair('sms'); texting(false); cross('after it looked up the contact', () => joined(keep, t)); await text(n, 'STOP'); texting(true); assert.deepEqual([row(a).smsConsent, row(b).smsConsent], ['opted_out', 'opted_out']); assert.equal(inThread(keep, 'STOP'), 0);
  });

  await part('the first text allows a reply on the contact of now, and never lifts a STOP', async () => {
    const w = next(), n = next(); await FIRST.web(w); await text(n, 'Hello first'); const web = own('web', w).id, keep = threadsOf(web)[0].id, mine = contact(n).id; row(mine).smsConsent = 'unknown';
    cross('just before it saves', () => joined(keep, threadsOf(mine)[0].id)); await text(n, 'Hi'); assert.equal(row(web).smsConsent, 'opted_in'); assert.equal(tables.msgConsentEvent.filter(e => e.contactId === web && e.source === 'first_text').length, 2, 'one came along with the join, one is new');
    const [p, q, t, , main, u] = await pair('sms'); row(q).smsConsent = 'unknown'; row(main).smsConsent = 'opted_out'; cross('just before it saves', () => joined(u, t)); await text(p, 'Hi'); assert.equal(row(main).smsConsent, 'opted_out');
    const [x] = await pair('sms'); await text(x, 'Second text'); await text(x, 'STOP'); await text(x, 'One more thing'); assert.deepEqual(events(x), ['opted_in:first_text', 'opted_out:keyword'], 'only the first text is recorded'); assert.equal(contact(x).smsConsent, 'opted_out');
  });

  await part('a visitor: name and number go to the contact of now, and a number of someone else stays theirs', async () => {
    const [n, , t, , main, keep] = await pair('web'); cross('just before it saves', () => joined(keep, t)); await chat(n, { text: 'It is me', name: 'Morgan Sample' }); assert.equal(row(main).name, 'Morgan Sample');
    const v = next(); await FIRST.web(v); const id = own('web', v).id, late = person(next()); let taken = false;
    before = (x, a, args) => { if (!taken && inside.getStore() && x === 'msgContact' && a === 'update' && args.data.phone) { taken = true; throw known('P2002', 'Unique: msgContact phone'); } };
    const r = await chat(v, { contact: late }); before = null; assert(taken); assert.deepEqual([r.status, r.body.contactSaved, row(id).phone], [200, true, null]); assert.equal(inThread(threadsOf(id)[0].id, `${late}. It was not added`), 1); assert.equal(inThread(threadsOf(id)[0].id, 'The visitor left a phone number'), 1);
    // The chat of someone who was joined twice is still there.
    const [z, , a, , , b] = await pair('web'), [, , c] = await pair('sms'); await joined(b, a); await joined(c, b); assert.deepEqual(await look(z), ['Hello first']);
  });

  await part('another practice is never touched', async () => {
    const [n, a] = await pair('sms'); await text(n, 'Hi', { To: NUMBER.b }); const other = contact(n, 'b').id; row(a).mergedIntoId = other; const had = threadsOf(other).length;
    assert.equal((await text(n, 'Mine')).status, 200); assert.equal((await call('CAother', n)).status, 200); assert.equal(threadsOf(other).length, had); assert.equal(threadsOf(a).filter(c => inThread(c.id, 'Mine')).length, 1); assert.equal(callsOf('CAother')[0].contactId, a);
  });

  await part('no number, name or words in the logs', async () => { const text = logged.join('\n'); assert(!/\+?1?5550\d{5}|\+1503|made-up|person-\d|example\.test|Morgan|crossing|Hello first|the database is down/.test(text), text.slice(0, 400)); });
  if (failed) { real.log(`${failed} of ${done + failed} parts FAILED`); process.exit(1); }
  real.log(`inbox join races: ${done} parts ok`); process.exit(0);
})().catch(e => { real.log(e); process.exit(1); });
