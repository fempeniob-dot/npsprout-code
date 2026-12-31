import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import Module from 'node:module';
import { Prisma } from '@prisma/client';

/**
 * Three repairs to texts in the inbox, through the real routes: a STOP at the moment of a join, missed calls, and leftover numbers.
 * The small database is the one of inbox-part2-sms.test.ts. It runs one transaction at a time, so it cannot prove real row locks. Every person and number is made up (555-01xx), the database is in memory,
 * and Twilio, email and push are pretend. Nothing leaves this computer.
 */
const env = process.env as Record<string, string | undefined>;
Object.assign(env, { NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'made-up', VAPID_PRIVATE_KEY: 'made-up', ALLOW_LOCAL_SIMULATION: '', NODE_ENV: 'test' });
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
  '@/lib/np-inbox/reply': { sendNpReply: async () => { throw new Error('no email in this test'); } },
  'web-push': { __esModule: true, default: { setVapidDetails: () => {}, sendNotification: async (_to: unknown, payload: string) => { pushes.push(payload); if (!pushWorks) throw new Error('push is down'); } } },
  '@/lib/content-engine/llm': new Proxy({}, { get: () => async () => { throw new Error('no AI in this test'); } }),
};
const loader = Module as any, load = loader._load;
loader._load = function (id: string, ...rest: unknown[]) { return id in stubs ? stubs[id] : load.call(this, id, ...rest); };
const requests: URLSearchParams[] = [];
let twilio: (to: URLSearchParams) => [number, Row] | Promise<[number, Row]>, count = 0;
const accepts = () => { twilio = () => [201, { sid: `SMout${count += 1}`, status: 'queued' }]; }; accepts();
globalThis.fetch = (async (url: string, init: RequestInit) => {
  assert(String(url).startsWith('https://api.twilio.com/'), 'only the pretend Twilio'); const sent = new URLSearchParams(String(init.body)); requests.push(sent);
  const [status, body] = await twilio(sent); return new Response(JSON.stringify(body), { status });
}) as typeof fetch;
const logged: string[] = [], real = { log: console.log };
for (const level of ['log', 'info', 'warn', 'error'] as const) console[level] = (...args: unknown[]) => { logged.push(args.map(a => (a instanceof Error ? `${a.name} ${a.message} ${a.stack}` : typeof a === 'string' ? a : JSON.stringify(a))).join(' ')); };

const { NextRequest } = require('next/server');
const webhook = require('../app/api/webhooks/twilio/sms/route'), voice = require('../app/api/webhooks/twilio/voice/route');
const replyRoute = require('../app/api/messaging/threads/[id]/reply/route'), threadRoute = require('../app/api/messaging/threads/[id]/route'), mergeRoute = require('../app/api/messaging/threads/[id]/merge/route'), threadsRoute = require('../app/api/messaging/threads/route');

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
  try { await work(); done += 1; real.log(`ok   ${name}`); } catch (e) { failed += 1; real.log(`FAIL ${name}: ${e instanceof Error ? e.message.split('\n').slice(0, 6).join(' | ') : e}`); } finally { breakOn = null; before = null; afterRead = null; beforeTransaction = null; mode('real'); texting(true); as('a'); accepts(); }
};

(async () => {
  as('a');
  await part('a STOP just before the join is saved', async () => {
    for (const [x, y, who] of [[1, 2, 2], [3, 4, 3]]) {
      const [keep, other] = await two(x, y); let fired = false;
      beforeTransaction = async () => { fired = true; await text(who, 'STOP'); }; await joined(keep, other);
      assert(fired); assert.equal(consent(x), 'opted_out'); await blocked(keep);
      assert.equal(events(x).filter(e => e === 'opted_out:keyword').length, 1);
    }
  });
  await part('a STOP that looked up its contact before the join, and is saved after it', async () => {
    for (const on of [true, false]) {
      const n = on ? 11 : 13, [keep, other] = await two(n, n + 1); let fired = false; texting(on);
      afterRead = { table: 'msgContact', action: 'findUnique', work: async () => { fired = true; await joined(keep, other); } };
      await text(n + 1, 'STOP'); texting(true);
      assert(fired); assert.deepEqual([consent(n), consent(n + 1)], ['opted_out', 'opted_out']); await blocked(keep);
      assert.equal(events(n).filter(e => e === 'opted_out:keyword').length, 1); assert.equal(events(n + 1).at(-1), 'opted_out:keyword');
    }
  });
  await part('a STOP follows every join to the last contact', async () => {
    const [b, a] = await two(21, 22); await text(23, 'Third'); const c = threads(23)[0].id; await joined(b, a);
    afterRead = { table: 'msgContact', action: 'findUnique', work: () => joined(c, b) };
    await text(22, 'STOP'); assert.deepEqual([21, 22, 23].map(consent), ['opted_out', 'opted_out', 'opted_out']); await blocked(c);
    // Two contacts that point at each other, as an earlier fault could leave them, do not keep it busy for good.
    await two(24, 25); contact(24).mergedIntoId = contact(25).id; contact(25).mergedIntoId = contact(24).id; await text(24, 'STOP'); assert.deepEqual([consent(24), consent(25)], ['opted_out', 'opted_out']); for (const n of [24, 25]) assert.equal(events(n).filter(e => e === 'opted_out:keyword').length, 1);
    // A link to a contact of another practice is never followed.
    await text(26, 'Hi'); await text(26, 'Hi', { To: NUMBER.b }); contact(26).mergedIntoId = contact(26, 'b').id; await text(26, 'STOP'); assert.deepEqual([consent(26), contact(26, 'b').smsConsent], ['opted_out', 'opted_in']);
  });
  await part('a join counts an opt-out on either contact and on earlier ones', async () => {
    for (const [n, who] of [[31, 31], [33, 34]]) { const [keep, other] = await two(n, n + 1); await text(who, 'STOP'); await joined(keep, other); assert.equal(consent(n), 'opted_out'); await blocked(keep); }
    // What the old fault left behind: the STOP is only on a contact that was joined away earlier, two joins back.
    for (const side of ['keep', 'other']) {
      const n = side === 'keep' ? 40 : 45, [p, q] = await two(n, n + 1), [r, s] = await two(n + 2, n + 3); await joined(p, q); await joined(r, p);
      const at = new Date('2026-01-05T10:00:00Z'); Object.assign(contact(n + 1), { smsConsent: 'opted_out', smsConsentAt: at }); add('msgConsentEvent', { contactId: contact(n + 1).id, channel: 'sms', state: 'opted_out', source: 'keyword', at });
      assert.equal(consent(n + 2), 'opted_in'); const top = side === 'keep' ? await joined(r, s) : await joined(s, r), main = contact(side === 'keep' ? n + 2 : n + 3);
      assert.equal(main.smsConsent, 'opted_out'); assert.equal(+main.smsConsentAt, +at); await blocked(top);
    }
    const [keep, other] = await two(51, 52); contact(51).smsConsent = 'unknown'; await joined(keep, other); assert.equal(consent(51), 'opted_in', 'an opt-in still carries over'); assert.equal((await reply(keep, 'Hello')).status, 200);
  });
  await part('both sides hold the contacts before they read, and joins always in the same order', async () => {
    for (const turned of [false, true]) {
      const n = turned ? 63 : 61, [x, y] = await two(n, n + 1), log: string[] = []; if (turned) tables.msgConversation.reverse();
      before = (t, a, args) => { if (inside.getStore() && (t === 'msgContact' || (t === 'msgConversation' && a === 'findFirst'))) log.push(a === 'updateMany' ? `hold ${args.where.id}` : 'read'); };
      await (turned ? joined(y, x) : joined(x, y));
      assert.deepEqual(log.slice(0, 3), [...[contact(n).id, contact(n + 1).id].sort().map(id => `hold ${id}`), 'read']);
      log.length = 0; await text(turned ? n : n + 1, 'STOP'); assert.deepEqual(log.slice(0, 4), [`hold ${contact(turned ? n : n + 1).id}`, 'read', `hold ${contact(turned ? n + 1 : n).id}`, 'read']);
    }
    // While it waited, another join moved one of the threads to a contact that it does not hold: it starts again.
    const [x, y] = await two(65, 66), [z] = await two(67, 68); const target = contact(67).id; let moved = false;
    before = (t, a) => { if (!moved && inside.getStore() && t === 'msgContact' && a === 'updateMany') { moved = true; tables.msgConversation.find(c => c.id === y)!.contactId = target; contact(67).smsConsent = 'opted_out'; } };
    await joined(x, y); assert(moved); assert.equal(contact(67).mergedIntoId, contact(65).id); assert.equal(consent(65), 'opted_out'); assert(z);
    // Two at once: one join, and an answer instead of a fault.
    const [k, o] = await two(69, 70), both = await Promise.all([join(k, o), join(k, o)]); assert.deepEqual(both.map(r => r.status).sort(), [200, 400]);
    // A thread that keeps moving ends with an answer too.
    const [m, w] = await two(71, 72); let hops = 0; before = (t, a) => { if (inside.getStore() && t === 'msgContact' && a === 'updateMany') { hops += 1; const row = tables.msgConversation.find(c => c.id === w)!; row.contactId = contact(66 + (hops % 3)).id; } };
    const gaveUp = await join(m, w); assert.deepEqual([gaveUp.status, gaveUp.body.error], [400, 'These threads are changing right now. Please try again.']); assert(hops <= 10);
  });
  await part('when the database stops one of them, it runs again', async () => {
    let n = 81;
    for (const error of [conflict, raw('40P01'), raw('40001'), raw('57014'), () => known('P2028', 'Transaction already closed')]) {
      const [keep, other] = await two(n, n + 1); await joined(keep, other);
      stopsAt('msgConsentEvent', 'create', error, 2); assert.equal((await text(n + 1, 'STOP')).status, 200); before = null;
      assert.deepEqual([consent(n), consent(n + 1)], ['opted_out', 'opted_out']); assert.equal(events(n).filter(e => e === 'opted_out:keyword').length, 1); n += 2;
    }
    for (const error of [conflict, raw('40P01')]) {
      const [keep, other] = await two(n, n + 1); let fired = false;
      before = (t, a) => { if (!fired && t === 'msgConversation' && a === 'delete') { fired = true; throw error(); } };
      await joined(keep, other); assert(fired); assert.equal(tables.msgMessage.filter(m => m.conversationId === keep && m.kind === 'system').length, 1); assert.equal(contact(n + 1).mergedIntoId, contact(n).id); n += 2;
    }
    // Not for good, and not for another fault. After that a repeat of the same text still saves the STOP.
    await text(n, 'Hi'); const p = { MessageSid: 'SMagain', From: person(n), To: NUMBER.a, Body: 'STOP' };
    let tries = 0; before = (t, a) => { if (t === 'msgConsentEvent' && a === 'create') { tries += 1; throw conflict(); } }; assert.equal((await hook(p)).status, 500); assert.equal(tries, 4);
    tries = 0; before = (t, a) => { if (t === 'msgConsentEvent' && a === 'create') { tries += 1; throw new Error('other'); } }; assert.equal((await hook(p)).status, 500); assert.equal(tries, 1);
    before = null; assert.equal(consent(n), 'opted_in'); assert.equal((await hook(p)).status, 200); assert.equal(consent(n), 'opted_out');
  });
  await part('START lifts only what it lifted before', async () => {
    const [keep, other] = await two(101, 102); await joined(keep, other); await text(102, 'STOP');
    await text(102, 'START'); assert.deepEqual([consent(101), consent(102)], ['opted_out', 'opted_in'], 'not from the other number'); await blocked(keep);
    await text(101, 'START'); assert.equal(consent(101), 'opted_in', 'from the number that our texts go to'); assert.equal((await reply(keep, 'Welcome back')).status, 200);
    const [k, o] = await two(103, 104); await joined(k, o); contact(103).smsConsent = 'unknown'; await text(104, 'START'); assert.equal(consent(103), 'opted_in');
    // A START that crosses a join does not lift the STOP on the main contact.
    const [x, y] = await two(105, 106); await text(105, 'STOP'); afterRead = { table: 'msgContact', action: 'findUnique', work: () => joined(x, y) }; await text(106, 'START'); assert.equal(consent(105), 'opted_out'); await blocked(x);
    // Staff block a contact: only that is saved, with their name.
    const [s] = await two(107, 108); assert.equal((await patch(s, { smsConsent: 'opted_out' })).status, 200); assert.equal(consent(107), 'opted_out'); assert.deepEqual(events(107), ['opted_in:first_text', 'opted_out:staff']);
  });
  await part('a missed call is not lost, and is saved once', async () => {
    let n = 121;
    for (const [table, action] of [['msgPhoneNumber', 'findUnique'], ['msgContact', 'create'], ['msgCall', 'findUnique'], ['msgCall', 'create'], ['msgWebhookEvent', 'create']]) {
      const sid = `CAlost${n}`; breakOn = (t, a) => t === table && a === action; const from = logged.length;
      assert.equal((await call(sid, n)).status, 500, `${table}.${action}`); assert.deepEqual(logged.slice(from), ['[twilio/voice] failed Error'], 'only the kind of error');
      breakOn = null; assert.equal((await call(sid, n)).status, 200); assert.equal(callsOf(sid).length, 1); assert.equal(callsOf(sid)[0].contactId, contact(n).id); n += 1;
    }
    // An event that the old version had claimed without saving the call
    add('msgWebhookEvent', { eventKey: 'call:CAold:no-answer', kind: 'voice', payload: {} }); assert.equal((await call('CAold', 130)).status, 200); assert.equal(callsOf('CAold').length, 1);
    calls.length = 0; const both = await Promise.all([call('CAtwo', 131), call('CAtwo', 131)]); assert.deepEqual(both.map(r => r.status), [200, 200]); assert.equal(callsOf('CAtwo').length, 1); assert.equal(calls.filter(c => c === 'msgCall.create').length, 2, 'both really tried');
    calls.length = 0; assert.equal((await call('CAtwo', 131)).status, 200); assert(!calls.includes('msgCall.create'), 'a later repeat does nothing');
    assert.equal((await call('CAtwo', 131, { CallStatus: 'busy' })).status, 200, 'another status of the same call'); assert.equal(callsOf('CAtwo').length, 1); assert.equal(callsOf('CAtwo')[0].outcome, 'missed');
    assert.equal((await call('CAnobody', 132, { To: '+15035550100' })).status, 200); assert.equal(callsOf('CAnobody').length, 0);
    assert.equal((await call('CAdone', 132, { CallStatus: 'completed' })).status, 200); assert.equal(callsOf('CAdone').length, 0);
    await text(131, 'You missed my call'); assert.deepEqual(threads(131)[0].tags, ['missed_call'], 'the next text opens a missed call thread');
    assert.deepEqual(tables.msgWebhookEvent.filter(e => e.eventKey.startsWith('call:CAtwo')).map(e => JSON.stringify(e.payload)).sort(), ['{"status":"busy"}', '{"status":"no-answer"}']);
  });
  await part('the thread list shows a number only when it works here', async () => {
    const list = async (user: string) => { as(user); const { status, body } = await said(await threadsRoute.GET(new NextRequest('https://npsprout.test/api/messaging/threads'))); assert.equal(status, 200); return body; };
    add('msgPhoneNumber', { userId: 'c', number: '+15005550123', provider: 'simulated' });
    const seen = async (user: string) => { const b = await list(user); return [b.number, b.connected]; };
    assert.deepEqual(await seen('a'), [NUMBER.a, true]); assert.deepEqual(await seen('c'), [null, false], 'a leftover pretend number'); assert.deepEqual(await seen('d'), [null, false]);
    env.TWILIO_AUTH_TOKEN = ''; assert.deepEqual(await seen('a'), [NUMBER.a, false], 'a real number without keys is shown, not connected');
    mode('pretend'); assert.deepEqual(await seen('a'), [null, false], 'a real number in pretend mode'); assert.deepEqual(await seen('c'), ['+15005550123', true]);
    assert.deepEqual(Object.keys(await list('c')).sort(), ['canSimulate', 'connected', 'counts', 'number', 'practice', 'savedReplies', 'staff', 'threads']); assert.equal(typeof (await list('admin')).canSimulate, 'boolean');
  });
  await part('no number, name or words in the logs', async () => { const text = logged.join('\n'); assert(!/\+?1?5550\d{5}|\+1503|made-up-key|First number|Invalid msg/.test(text), text.slice(0, 400)); });
  if (failed) { real.log(`${failed} of ${done + failed} parts FAILED`); process.exit(1); }
  real.log(`inbox part 2, follow-up: ${done} parts ok`); process.exit(0);
})().catch(e => { real.log(e); process.exit(1); });
