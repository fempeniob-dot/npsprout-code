import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import Module from 'node:module';
import { Prisma } from '@prisma/client';
import { SAFE_URGENT_PUSH } from '../lib/messaging/channel-contracts';

/**
 * Texts in the inbox, through the real routes. Every person and number is made up (555-01xx), the database is in memory,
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
  msgMessage: [['providerSid'], ['conversationId', 'clientRequestId']], visualWebsiteRevision: [['websiteId', 'requestId']], msgPhoneNumber: [['userId'], ['number']], msgWebhookEvent: [['eventKey']],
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
  msgCall: () => ({ conversationId: null, textBackAt: null }),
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
  const lazy = (now: () => any) => ({ now, then: (ok: any, no: any) => (async () => { if (inside.getStore() !== (token ?? undefined)) throw new Error('The wrong client was used inside a transaction. This would hang.'); if (!token) await turn; await null; return now(); })().then(ok, no) });
  return new Proxy({}, { get: (_t, key: string) => {
    if (key === '$queryRaw') return () => lazy(() => []);
    if (key === '$transaction') return (work: any) => (Array.isArray(work) ? atomic(async () => work.map(op => op.now())) : atomic(() => { const own = {}; return inside.run(own, () => work(client(own))); }));
    return new Proxy({}, { get: (_m, action: string) => (args: any) => lazy(() => run(key, action, args)) });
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
const webhook = require('../app/api/webhooks/twilio/sms/route'), voice = require('../app/api/webhooks/twilio/voice/route'), channelsRoute = require('../app/api/messaging/channels/route'), simulateRoute = require('../app/api/messaging/simulate/route');
const replyRoute = require('../app/api/messaging/threads/[id]/reply/route'), threadRoute = require('../app/api/messaging/threads/[id]/route'), mergeRoute = require('../app/api/messaging/threads/[id]/merge/route'), threadsRoute = require('../app/api/messaging/threads/route');
const pretend = require('../lib/messaging/providers/simulated'), sms = require('../lib/messaging/twilio'), { smsKeyword } = require('../lib/messaging/inbound');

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
const open = async (id: string) => (await said(await threadRoute.GET(ask('GET'), at(id)))).body.thread;
const join = async (keep: string, other: string) => said(await mergeRoute.POST(ask('POST', { otherId: other }), at(keep)));
const change = async (body: unknown) => said(await channelsRoute.PATCH(ask('PATCH', body)));
const row = async () => (await said(await channelsRoute.GET())).body.channels.find((c: Row) => c.kind === 'sms');
const simulate = async (body: unknown) => said(await simulateRoute.POST(ask('POST', body)));
const sign = (url: string, params: Row, key = 'made-up-key') => crypto.createHmac('sha1', key).update(url + Object.keys(params).sort().map(k => k + params[k]).join('')).digest('base64');
const HOOK = 'https://npsprout.test/api/webhooks/twilio/sms';
async function hook(params: Record<string, string>, signature: string | null = sign(HOOK, params), route = webhook, url = HOOK) {
  const r: Response = await route.POST(new NextRequest(url, { method: 'POST', body: new URLSearchParams(params).toString(), headers: { host: 'npsprout.test', 'content-type': 'application/x-www-form-urlencoded', ...(signature ? { 'x-twilio-signature': signature } : {}) } }));
  return { status: r.status, text: await r.text() };
}
let sids = 0; const nextSid = () => `SMin${sids += 1}`;
const text = (n: number, body: string, more: Record<string, string> = {}) => hook({ MessageSid: nextSid(), SmsStatus: 'received', AccountSid: 'ACmadeup', From: person(n), To: NUMBER.a, Body: body, ...more });
const status = (sid: string, now: string, more: Record<string, string> = {}) => hook({ MessageSid: sid, SmsSid: sid, MessageStatus: now, SmsStatus: now, From: NUMBER.a, To: person(1), ...more });
const person = (n: number) => `+1555010${String(n).padStart(4, '0')}`;
const contact = (n: number, user = 'a') => tables.msgContact?.find(c => c.userId === user && c.phone === person(n)) as Row;
const events = (n: number) => (tables.msgConsentEvent ?? []).filter(e => e.contactId === contact(n).id).map(e => `${e.state}:${e.source}`);
const threads = (n: number) => (tables.msgConversation ?? []).filter(c => c.contactId === contact(n).id);
const messages = (n: number) => (tables.msgMessage ?? []).filter(m => threads(n).some(t => t.id === m.conversationId) && m.kind !== 'system');
const last = (n: number) => messages(n).at(-1)!;
const TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
const STOPPED = 'This contact replied STOP; texting them again is blocked.', ONLY_THEY = 'This person texted STOP. Only they can allow texts again, by texting START.';
const all = () => JSON.stringify(tables);

let done = 0;
const part = async (name: string, work: () => Promise<void>) => { try { await work(); done += 1; real.log(`ok   ${name}`); } catch (e) { real.log(`FAIL ${name}`); throw e; } finally { breakOn = null; before = null; pushWorks = true; accepts(); } };

(async () => {
  as('a');
  await part('only a signed webhook counts', async () => {
    const p = { MessageSid: 'SMforged', From: person(1), To: NUMBER.a, Body: 'Hello' }, empty = all();
    for (const bad of [null, '', 'x', sign(HOOK, p, 'another key'), sign(HOOK, { ...p, Body: 'Other' }), sign(`${HOOK}?x=1`, p)]) assert.equal((await hook(p, bad)).status, 403);
    assert.equal(all(), empty, 'nothing is saved');
    // The example from Twilio's own documentation
    env.TWILIO_AUTH_TOKEN = '12345'; const theirs = { CallSid: 'CA1234567890ABCDE', Caller: '+12349013030', Digits: '1234', From: '+12349013030', To: '+18005551212' };
    assert.equal(sms.verifyTwilioSignature('https://mycompany.com/myapp.php?foo=1&bar=2', theirs, '0/KCTR6DLpKmkAf8muzZqo1nDgQ='), true); mode('real');
    const ok = await hook(p); assert.deepEqual([ok.status, ok.text], [200, TWIML]); assert.equal(last(1).body, 'Hello'); assert.equal(contact(1).userId, 'a');
    assert.deepEqual(events(1), ['opted_in:first_text']); assert.equal(threads(1)[0].unreadCount, 1);
    assert.equal((await text(1, 'x', { To: '+15035550100' })).status, 200, 'a number nobody has'); assert.equal(messages(1).length, 1);
    await text(1, 'For b', { To: NUMBER.b }); assert.equal(messages(1).length, 1); assert.equal(tables.msgConversation.filter(c => c.userId === 'b').length, 1, 'each practice has its own thread');
  });

  await part('the same text twice, one after the other or at once, is saved once', async () => {
    const again = { MessageSid: 'SMtwice' }; for (let i = 0; i < 3; i++) assert.equal((await text(2, 'Once', again)).status, 200);
    assert.equal(messages(2).length, 1); assert.equal(threads(2)[0].unreadCount, 1);
    const both = await Promise.all([1, 2, 3].map(() => text(3, 'At once', { MessageSid: 'SMatonce' }))); assert.deepEqual(both.map(r => r.status), [200, 200, 200]);
    assert.equal(messages(3).length, 1); assert.equal(threads(3).length, 1, 'no empty second thread'); assert.deepEqual(events(3), ['opted_in:first_text']);
    await Promise.all([text(4, 'One'), text(4, 'Two')]); assert.equal(messages(4).length, 2); assert.equal(threads(4).length, 1, 'two texts of a new person open one thread');
  });

  await part('after a failure, the next delivery finishes the work', async () => {
    let n = 10;
    for (const [table, action] of [['msgContact', 'create'], ['msgContact', 'updateMany'], ['msgConsentEvent', 'create'], ['msgWebhookEvent', 'create'], ['msgConversation', 'create'], ['msgMessage', 'create'], ['msgConversation', 'update']]) {
      for (const body of ['Is Monday free?', 'STOP']) {
        n += 1; const sid = { MessageSid: `SMfail${n}` }, name = `${table}.${action} ${body}`;
        breakOn = (t, a) => t === table && a === action; assert.equal((await text(n, body, sid)).status, 500, name);
        const saved = table !== 'msgConversation' && table !== 'msgMessage' ? null : contact(n).smsConsent; if (body === 'STOP' && saved) assert.equal(saved, 'opted_out', 'STOP counts even when the message is not saved');
        breakOn = null; assert.equal((await text(n, body, sid)).status, 200, name); assert.equal((await text(n, body, sid)).status, 200);
        assert.equal(messages(n).length, 1, name); assert.equal(threads(n).length, 1, name); assert.equal(threads(n)[0].unreadCount, 1);
        assert.equal(contact(n).smsConsent, body === 'STOP' ? 'opted_out' : 'opted_in', name); assert.equal(events(n).length, 1, name);
      }
    }
    // A repeated STOP that was already counted does not undo a START that came in between
    breakOn = (t, a) => t === 'msgMessage' && a === 'create'; await text(30, 'STOP', { MessageSid: 'SMlate' }); breakOn = null; await text(30, 'START'); await text(30, 'STOP', { MessageSid: 'SMlate' });
    assert.equal(contact(30).smsConsent, 'opted_in'); assert.equal(messages(30).length, 2);
  });

  await part('STOP and START words', async () => {
    for (const w of ['STOP', 'stop', ' Stop \n', 'STOPALL', 'Stop all', 'unsubscribe', 'Cancel', 'END', 'quit', 'Revoke', 'OPTOUT', 'opt out', 'Opt-Out', 'Stop.', 'STOP!!', '"stop"', 'Stop \u{1F6D1}', '\u200BSTOP', '\uFF33\uFF34\uFF2F\uFF30']) assert.equal(smsKeyword(w)?.choice, 'stop', JSON.stringify(w));
    for (const w of ['START', 'start', ' Unstop ']) assert.equal(smsKeyword(w)?.choice, 'start', w);
    for (const w of ['', '.', 'Please stop by at 5', 'I want to stop smoking', 'stop it', 'Can I stop in?', "Don't stop", 'nonstop', 'The end', 'cancel my visit', 'yes', 'Yes!', 'start?', 'Start.', 'When do we start', 'help', 'stop start', 'optional']) assert.equal(smsKeyword(w), null, w);
    await text(40, 'Hello'); as('a'); const t = threads(40)[0];
    await text(40, ' stop. '); assert.equal(contact(40).smsConsent, 'opted_out'); assert.deepEqual(events(40), ['opted_in:first_text', 'opted_out:keyword']); assert.equal(last(40).body, 'stop.', 'the member sees it in the thread');
    const no = await reply(t.id, 'Are you sure?'); assert.deepEqual([no.status, no.body.error], [400, STOPPED]); assert.equal(requests.length, 0);
    for (const w of ['Yes', 'ok thanks', 'I would like to start again', 'Do not stop']) { await text(40, w); assert.equal(contact(40).smsConsent, 'opted_out', w); } assert.equal((await reply(t.id, 'Hi')).status, 400);
    await text(40, 'start'); assert.equal(contact(40).smsConsent, 'opted_in'); assert.equal(events(40).at(-1), 'opted_in:keyword');
    const yes = await reply(t.id, 'Welcome back'); assert.deepEqual([yes.status, yes.body.deliveryStatus, requests.length], [200, 'sent', 1]);
    assert.deepEqual([requests[0].get('From'), requests[0].get('To'), requests[0].get('Body'), requests[0].get('StatusCallback')], [NUMBER.a, person(40), 'Welcome back', HOOK]);
    await text(41, 'STOP'); assert.equal(contact(41).smsConsent, 'opted_out', 'a new person'); assert.equal(contact(41, 'b'), undefined);
  });

  await part('staff cannot lift a STOP', async () => {
    await text(42, 'Hi'); const t = threads(42)[0]; const set = (to: string) => patch(t.id, { smsConsent: to, contactName: 'New name' });
    assert.equal((await patch(t.id, { smsConsent: 'opted_out' })).status, 200); assert.equal((await patch(t.id, { smsConsent: 'opted_in' })).status, 200, 'what staff set, staff can undo'); assert.equal(contact(42).smsConsent, 'opted_in');
    await text(42, 'STOP'); const no = await set('opted_in'); assert.deepEqual([no.status, no.body.error], [400, ONLY_THEY]); assert.equal(contact(42).smsConsent, 'opted_out'); assert.equal(contact(42).name, null, 'a refused change changes nothing');
    await text(42, 'START'); assert.equal((await set('opted_out')).status, 200); assert.equal((await set('opted_in')).status, 200);
    // STOP arrives while staff allow texts for someone who has not chosen yet
    contact(42).smsConsent = 'unknown'; tables.msgConsentEvent = tables.msgConsentEvent.filter(e => e.contactId !== contact(42).id);
    before = (table, action) => { if (table === 'msgContact' && action === 'updateMany') { before = null; contact(42).smsConsent = 'opted_out'; } };
    assert.equal((await patch(t.id, { smsConsent: 'opted_in' })).status, 400); assert.equal(contact(42).smsConsent, 'opted_out', 'the STOP stays');
    // STOP and an ordinary first text at the same moment
    await text(43, 'x'); contact(43).smsConsent = 'unknown'; before = (table, action) => { if (table === 'msgContact' && action === 'updateMany') { before = null; contact(43).smsConsent = 'opted_out'; } };
    await text(43, 'Hello'); assert.equal(contact(43).smsConsent, 'opted_out');
  });

  await part('a STOP between the check and the send, and before Try again', async () => {
    await text(44, 'Hi'); const t = threads(44)[0]; let n = requests.length;
    before = (table, action) => { if (table === 'msgPhoneNumber' && action === 'findUnique') { before = null; contact(44).smsConsent = 'opted_out'; } };
    const r = await reply(t.id, 'Too late', 'request-stop-1'); assert.deepEqual([r.body.deliveryStatus, r.body.warning, requests.length], ['failed', STOPPED, n]); assert.equal(last(44).deliveryStatus, 'failed');
    assert.equal((await reply(t.id, 'Too late', 'request-stop-1')).status, 400);
    await text(45, 'Hi'); const u = threads(45)[0]; twilio = () => [500, {}]; assert.equal((await reply(u.id, 'Hello', 'request-stop-2')).body.deliveryStatus, 'failed'); accepts(); await text(45, 'STOP'); n = requests.length;
    const no = await reply(u.id, 'Hello', 'request-stop-2'); assert.deepEqual([no.status, requests.length], [400, n]);
  });

  await part('joined contacts', async () => {
    const two = async (x: number, y: number) => { await text(x, 'First number'); await text(y, 'Second number'); const [k, o] = [threads(x)[0].id, threads(y)[0].id]; const r = await join(k, o); assert.equal(r.status, 200, JSON.stringify(r.body)); return k; };
    const keep = await two(50, 51); await text(51, 'STOP'); assert.equal(contact(50).smsConsent, 'opted_out', 'STOP from the other number counts'); assert.equal(last(50).body, 'STOP', 'in the joined thread'); assert.equal((await reply(keep, 'Hi')).status, 400);
    await text(51, 'START'); assert.equal(contact(50).smsConsent, 'opted_out', 'texts go to the first number, and that one did not start again'); assert.equal((await patch(keep, { smsConsent: 'opted_in' })).status, 400);
    await text(50, 'START'); assert.equal(contact(50).smsConsent, 'opted_in');
    // Stopped before the join, and joined twice
    await text(52, 'STOP'); const second = await two(53, 52); assert.equal(contact(53).smsConsent, 'opted_out'); await text(52, 'START'); assert.equal((await patch(second, { smsConsent: 'opted_in' })).status, 400);
    // One number stopped, then the other one started, then they were joined: nobody can tell any more which number wrote what
    await text(57, 'STOP'); await text(58, 'START'); const mixed = threads(57)[0].id; assert.equal((await join(mixed, threads(58)[0].id)).status, 200); assert.equal(contact(57).smsConsent, 'opted_out'); assert.equal((await patch(mixed, { smsConsent: 'opted_in' })).status, 400);
    const chain = await two(54, 55); await text(56, 'Third'); const top = threads(56)[0].id; assert.equal((await join(top, chain)).status, 200); await text(55, 'STOP'); assert.equal(contact(56).smsConsent, 'opted_out', 'through two joins'); assert.equal((await reply(top, 'Hi')).status, 400);
  });

  await part('texts switched off: only STOP is saved, and nothing is sent', async () => {
    await text(60, 'Hi'); const t = threads(60)[0], n = requests.length; texting(false);
    const messagesBefore = tables.msgMessage.length, people = tables.msgContact.length;
    for (const body of ['Hello', 'START', 'kill myself']) assert.equal((await text(61, body)).status, 200); assert.equal(tables.msgContact.length, people); assert.equal(tables.msgMessage.length, messagesBefore);
    assert.equal((await hook({ MessageSid: 'SMoff', From: person(61), To: NUMBER.a, Body: 'STOP' }, 'x')).status, 403); assert.equal(contact(61), undefined, 'unsigned');
    const off = { MessageSid: 'SMoffstop' }; await text(61, ' Stop ', off); await text(61, ' Stop ', off); assert.equal(contact(61).smsConsent, 'opted_out', 'a new number'); assert.deepEqual(events(61), ['opted_out:keyword'], 'once');
    breakOn = t => t === 'msgConsentEvent'; assert.equal((await text(62, 'STOP', { MessageSid: 'SMoff2' })).status, 500); breakOn = null; await text(62, 'STOP', { MessageSid: 'SMoff2' }); assert.equal(contact(62).smsConsent, 'opted_out');
    const r = await reply(t.id, 'Anyone there?', 'request-off-1'); assert.deepEqual([r.body.deliveryStatus, r.body.warning, requests.length], ['not_connected', 'Texting is not available yet.', n]);
    assert.equal((await sms.sendSms({ from: NUMBER.a, to: person(60), body: 'x' })).ok, false); assert.equal(requests.length, n, 'the last door is closed too');
    await text(60, 'STOP'); assert.equal(contact(60).smsConsent, 'opted_out'); assert.equal(tables.msgMessage.filter(m => m.direction === 'inbound').length, messagesBefore - tables.msgMessage.filter(m => m.direction === 'outbound' && m.body !== 'Anyone there?').length);
    texting(true); assert.equal((await reply(t.id, 'Anyone there?', 'request-off-1')).status, 400, 'STOP still counts when texts are on again'); await text(60, 'START');
    assert.equal((await reply(t.id, 'Anyone there?', 'request-off-1')).body.deliveryStatus, 'sent'); assert.equal(requests.length, n + 1);
  });

  await part('Try again sends once, and errors are plain', async () => {
    await text(70, 'Hi'); const t = threads(70)[0]; let n = requests.length; const mine = () => messages(70).filter(m => m.direction === 'outbound');
    twilio = to => [400, { code: 21211, message: `The number ${to.get('To')} is not a valid phone number.` }];
    const bad = await reply(t.id, 'My words', 'request-again-1'); assert.deepEqual([bad.status, bad.body.deliveryStatus, bad.body.warning], [200, 'failed', 'This phone number cannot get texts.']); assert.equal(bad.body.thread.messages.at(-1).body, 'My words'); assert.equal(bad.body.thread.waiting, true);
    twilio = to => { throw new Error(`connect failed for ${to.get('To')}`); }; assert.equal((await reply(t.id, 'My words', 'request-again-1')).body.warning, 'The phone company could not be reached.');
    twilio = async () => { await new Promise(r => setTimeout(r, 5)); return [201, { sid: 'SMagain', status: 'queued' }]; }; n = requests.length;
    await Promise.all([1, 2, 3].map(() => reply(t.id, 'My words', 'request-again-1'))); const later = await reply(t.id, 'My words', 'request-again-1');
    assert.equal(requests.length, n + 1); assert.equal(later.body.deduplicated, true); assert.deepEqual(mine().map(m => [m.deliveryStatus, m.error]), [['sent', null]]); assert.equal((await open(t.id)).waiting, false);
    twilio = () => [400, { code: 21610 }]; assert.equal((await reply(t.id, 'x')).body.warning, 'This person asked the phone company to stop texts from you.');
    twilio = () => [201, { sid: 'SMdead', status: 'failed' }]; assert.equal((await reply(t.id, 'x')).body.deliveryStatus, 'failed');
    const noNumber = tables.msgPhoneNumber; tables.msgPhoneNumber = []; assert.equal((await reply(t.id, 'x')).body.deliveryStatus, 'not_connected'); tables.msgPhoneNumber = noNumber;
    env.TWILIO_AUTH_TOKEN = ''; assert.equal((await reply(t.id, 'x')).body.warning, 'Texts are not working right now.'); mode('real');
  });

  await part('delivery reports: late, early, out of order and repeated', async () => {
    await text(80, 'Hi'); const t = threads(80)[0]; let n = 0;
    const send = async (id?: string) => { const sid = `SMd${n += 1}`; twilio = () => [201, { sid, status: 'queued' }]; const r = await reply(t.id, `Reply ${n}`, id); return { sid, r }; };
    const is = async (now: string, waiting: boolean, why = '') => { assert.equal(last(80).deliveryStatus, now, why); assert.equal((await open(t.id)).waiting, waiting, why); };
    const calm = messages(80).length; let x = await send(); assert.deepEqual([(await status(x.sid, 'sent')).status, (await status(x.sid, 'delivered')).text], [200, TWIML]); await is('delivered', false);
    for (const late of ['sent', 'queued', 'sending', 'undelivered', 'failed']) await status(x.sid, late); await is('delivered', false, 'delivered is final'); assert.equal(last(80).error, null);
    x = await send(); await text(80, 'And Friday?'); x = await send(); await is('sent', false); await status(x.sid, 'undelivered', { ErrorCode: '30006' }); await is('failed', true); assert.equal(last(80).error, 'This phone number cannot get texts.');
    await status(x.sid, 'sent'); await is('failed', true, 'a late "sent"'); await status(x.sid, 'delivered'); await is('delivered', false); assert.equal(last(80).error, null);
    // The report is faster than our own save
    for (const [now, waiting] of [['delivered', false], ['failed', true]] as const) {
      await text(80, 'One more'); const sid = `SMearly-${now}`; twilio = async () => { assert.equal((await status(sid, now)).status, 200); return [201, { sid, status: 'queued' }]; };
      const r = await reply(t.id, 'Fast'); assert.equal(r.body.deliveryStatus, now); await is(now, waiting);
    }
    // The report is saved, but applying it fails: the next delivery of the same report finishes it
    await text(80, 'Next'); x = await send(); breakOn = (table, action) => table === 'msgMessage' && action === 'updateMany'; assert.equal((await status(x.sid, 'delivered')).status, 500); breakOn = null; await is('sent', false); await status(x.sid, 'delivered'); await is('delivered', false);
    // A late report for the first try does not touch the second
    await text(80, 'Again'); const first = await send('request-late-1'); await status(first.sid, 'failed'); await is('failed', true);
    const second = await send('request-late-1'); await is('sent', false); assert.equal(last(80).providerSid, second.sid); for (const s of ['failed', 'delivered', 'undelivered']) await status(first.sid, s); await is('sent', false, 'still the second try');
    // Reading an early report fails: the text did go out
    breakOn = (table, action) => table === 'msgWebhookEvent' && action === 'findMany'; assert.equal((await send()).r.body.deliveryStatus, 'sent'); breakOn = null;
    // An incoming text never counts as a report, and a report never touches an incoming text
    await text(80, 'STOP by accident', { MessageSid: 'SMreceived', SmsStatus: 'received' }); assert.equal(last(80).body, 'STOP by accident'); await status('SMreceived', 'failed'); assert.equal(last(80).deliveryStatus, 'received');
    await text(82, 'STOP', { SmsStatus: 'delivered' }); assert.equal(contact(82).smsConsent, 'opted_out', 'words are never taken for a report');
    const size = messages(80).length; await text(80, '', { MessageSid: 'SMempty', NumMedia: '1' }); assert.equal(messages(80).length, size + 1, 'a picture without words'); assert(calm < size);
    assert.equal((await status('SMd1', 'delivered')).status, 200); assert.equal((await hook({ MessageSid: 'SMd1', MessageStatus: 'failed' }, 'x')).status, 403, 'reports are signed too');
  });

  await part('replyFailed: the newest reply of a person did not arrive', async () => {
    await text(85, 'Hi'); const t = threads(85)[0]; let clock = Date.now() + 1000; const put = (now: string, more: Row = {}) => add('msgMessage', { conversationId: t.id, direction: 'outbound', authorType: 'staff', body: 'x', deliveryStatus: now, createdAt: new Date(clock += 1000), ...more });
    const listed = async () => (await said(await threadsRoute.GET(new NextRequest(`https://x.test/x?filter=${t.status === 'closed' ? 'closed' : 'all'}`)))).body.threads.find((x: Row) => x.id === t.id);
    const is = async (want: boolean, why: string) => { const [one, two] = [await listed(), await open(t.id)]; assert.deepEqual([one.replyFailed, two.replyFailed], [want, want], why); assert.equal(one.waiting, two.waiting, why); };
    await is(false, 'no reply yet'); put('sent'); await is(false, 'sent'); put('failed'); await is(true, 'failed'); put('queued'); await is(true, 'then queued'); put('not_connected'); await is(true, 'then not connected');
    for (const more of [{ authorType: 'ai' }, { authorType: 'system', kind: 'system' }, { kind: 'text_back' }, { authorType: 'system', kind: 'crisis_notice' }, { direction: 'inbound', authorType: 'contact' }]) { put('delivered', more); await is(true, `then ${JSON.stringify(more)}`); }
    put('sent'); await is(false, 'a newer one was sent'); put('failed'); put('delivered'); await is(false, 'a newer one was delivered');
    for (const more of [{ authorType: 'ai' }, { authorType: 'system', kind: 'system' }, { kind: 'text_back' }]) { put('failed', more); await is(false, `failed ${JSON.stringify(more)}`); }
    put('failed', { kind: 'template' }); await is(true, 'a template'); for (let i = 0; i < 510; i++) put('received', { direction: 'inbound', authorType: 'contact' }); await is(true, 'before 510 newer messages'); put('sent'); await is(false, 'over all messages');
    // Through the real routes: refused, tried again, then reported as not delivered after the conversation was closed
    tables.msgMessage = tables.msgMessage.filter(m => m.conversationId !== t.id); twilio = () => [500, {}]; await reply(t.id, 'Hello', 'request-failed-1'); await is(true, 'refused'); twilio = () => [201, { sid: 'SMclosed', status: 'queued' }]; await reply(t.id, 'Hello', 'request-failed-1'); await is(false, 'Try again worked');
    assert.equal((await patch(t.id, { status: 'closed' })).status, 200); await is(false, 'closed'); await status('SMclosed', 'undelivered', { ErrorCode: '30003' }); assert.equal(t.status === 'closed' && last(85).deliveryStatus, 'failed'); await is(true, 'failed after closing');
    // One query for the whole list
    calls.length = 0; await said(await threadsRoute.GET(new NextRequest('https://x.test/x'))); assert.equal(calls.filter(c => c === 'msgMessage.groupBy').length, 1);
  });

  await part('where reports are sent', async () => {
    for (const [address, want] of [['https://npsprout.test/', HOOK], ['https://npsprout.test/some/page', HOOK], ['', null], [undefined, null], ['http://npsprout.test', null], ['https://localhost:3000', null], ['npsprout.test', null]]) assert.equal(sms.smsStatusCallback({ NEXTAUTH_URL: address as string }), want, String(address));
    await text(81, 'Hi'); env.NEXTAUTH_URL = ''; const r = await reply(threads(81)[0].id, 'Still sent'); assert.equal(r.body.deliveryStatus, 'sent'); assert.equal(requests.at(-1)!.has('StatusCallback'), false); mode('real');
  });

  await part('crisis words mark the thread, even when the alert fails', async () => {
    for (const [i, body] of ['I want to kill myself', 'I have chest pain'].entries()) {
      const n = 90 + i, sent = requests.length; pushes.length = 0; await text(n, body); const t = threads(n)[0]; assert(t.crisisAt); assert.deepEqual(t.tags, ['crisis']); assert.equal(pushes.length, 1); const push = JSON.parse(pushes[0]);
      assert.deepEqual([push.title, push.body], [SAFE_URGENT_PUSH.title, SAFE_URGENT_PUSH.body]); assert.equal(requests.length, sent, 'no automatic text'); assert.equal(messages(n).length, 1);
    }
    breakOn = (table, action) => table === 'msgConversation' && action === 'findUnique'; assert.equal((await text(92, 'I want to die')).status, 200); breakOn = null; assert(threads(92)[0].crisisAt); assert.deepEqual(threads(92)[0].tags, ['crisis']);
    pushWorks = false; await text(93, 'I want to die'); assert(threads(93)[0].crisisAt);
  });

  await part('a missed call still leads to its thread', async () => {
    const url = 'https://npsprout.test/api/webhooks/twilio/voice', p = { CallSid: 'CA1', CallStatus: 'no-answer', From: person(95), To: NUMBER.a }; assert.equal((await hook(p, sign(url, p), voice, url)).status, 200);
    await text(95, 'You missed my call'); assert.deepEqual(threads(95)[0].tags, ['missed_call']); assert.equal(contact(95).leadSource, 'missed_call'); assert.equal(tables.msgCall[0].conversationId, threads(95)[0].id);
  });

  await part('the Texts row, with a real number', async () => {
    const row1 = await row(); assert.deepEqual([row1.status, row1.accountName, row1.canSimulate], ['connected', '(503) 555-0199', false]);
    env.TWILIO_AUTH_TOKEN = ''; assert.equal((await row()).status, 'needs_attention'); mode('real'); texting(false); const off = await row(); assert.deepEqual([off.status, off.accountName], ['not_available', null]);
    for (const action of ['connect_simulated', 'disconnect']) assert.equal((await change({ kind: 'sms', action })).status, 403); texting(true);
    as('c'); assert.equal((await row()).status, 'not_connected'); assert.equal((await change({ kind: 'sms', action: 'connect_simulated' })).status, 403); assert.equal((await change({ kind: 'sms', action: 'x' })).status, 400); assert.equal((await change({ kind: 'sms', action: 'disconnect' })).status, 200);
    as('a'); assert.equal((await change({ kind: 'sms', action: 'disconnect' })).status, 409); assert(tables.msgPhoneNumber.some(p => p.userId === 'a'), 'a real number stays, so STOP can still be matched');
  });

  await part('when pretend mode can run', async () => {
    const on = (e: Row) => pretend.pretendTextsEnabled({ INBOX_FAKE_PROVIDERS: 'true', ...e }), here = 'http://localhost:3000', live = 'https://npsprout.test';
    assert.equal(on({ NODE_ENV: 'development' }), true); assert.equal(on({ NODE_ENV: 'development', NEXTAUTH_URL: here }), true); assert.equal(on({ NODE_ENV: 'development', NEXTAUTH_URL: live }), false, 'a hosted preview'); assert.equal(on({ NODE_ENV: 'development', NEXTAUTH_URL: 'nonsense' }), false);
    assert.equal(on({ NODE_ENV: 'development', NEXTAUTH_URL: 'https://localhost.example.test' }), false); assert.equal(pretend.pretendTextsEnabled({ NODE_ENV: 'development', NEXTAUTH_URL: here }), false);
    for (const url of [undefined, here, live]) assert.equal(on({ NODE_ENV: 'production', NEXTAUTH_URL: url }), false, 'production');
    assert.equal(on({ NODE_ENV: 'production', ALLOW_LOCAL_SIMULATION: 'true', NEXTAUTH_URL: live }), false); assert.equal(on({ NODE_ENV: 'production', ALLOW_LOCAL_SIMULATION: 'true' }), false); assert.equal(on({ NODE_ENV: 'production', ALLOW_LOCAL_SIMULATION: 'true', NEXTAUTH_URL: here }), false, 'a production build on this computer');
  });

  await part('pretend mode: numbers', async () => {
    mode('pretend'); as('c'); const n = requests.length; assert.deepEqual([(await row()).status, (await row()).canSimulate], ['not_connected', true]);
    as('c', { previewActor: 'free_new_user' }); assert.equal((await change({ kind: 'sms', action: 'connect_simulated' })).status, 403); assert.equal((await simulate({ body: 'x' })).status, 403); as(null); assert.equal((await simulate({})).status, 401); assert.equal((await change({ kind: 'sms', action: 'connect_simulated' })).status, 401);
    as('c'); assert.equal((await simulate({ body: 'x' })).status, 409, 'connect first');
    // Another member already has the number that would be next
    const taken = add('msgPhoneNumber', { userId: 'someone', number: pretend.pretendNumberFor('c'), provider: 'simulated' });
    const [x, y] = await Promise.all([1, 2].map(() => change({ kind: 'sms', action: 'connect_simulated' }))); assert.deepEqual([x.status, y.status], [200, 200]); assert.equal(x.body.channel.accountName, y.body.channel.accountName); assert.equal(x.body.channel.status, 'connected');
    const own = tables.msgPhoneNumber.filter(p => p.userId === 'c'); assert.equal(own.length, 1); assert.notEqual(own[0].number, taken.number); assert(pretend.isPretendNumber(own[0].number)); assert.match(x.body.channel.accountName, /^\(555\) 019-\d{4}$/);
    as('d'); await change({ kind: 'sms', action: 'connect_simulated' }); assert.equal(new Set(tables.msgPhoneNumber.map(p => p.number)).size, tables.msgPhoneNumber.length);
    as('a'); assert.equal((await change({ kind: 'sms', action: 'connect_simulated' })).status, 409, 'never replaces a real number'); assert.equal((await row()).status, 'needs_attention'); assert.equal((await simulate({ body: 'x' })).status, 409);
    const t = threads(1)[0]; assert.equal((await reply(t.id, 'From a real number')).body.deliveryStatus, 'not_connected'); assert.equal(requests.length, n, 'the real provider is never asked');
  });

  await part('pretend mode: text, reply, refusal, report, STOP, START and crisis', async () => {
    as('c'); const n = requests.length, number = tables.msgPhoneNumber.find(p => p.userId === 'c')!.number, from = person(100), mine = () => contact(100, 'c');
    for (const real of ['+12125551234', '+15035551234', 'abc']) assert.equal((await simulate({ from: real, body: 'START' })).status, 400, real);
    const { body: { conversationId: id } } = await simulate({ from, body: 'Hello' }); assert.equal((await open(id)).contact.phone, from); assert.equal(tables.msgConversation.find(c => c.id === id)!.userId, 'c');
    assert.equal((await said(await threadsRoute.GET(new NextRequest('https://x.test/x')))).body.connected, true);
    assert.equal((await simulate({ status: 'delivered' })).status, 409, 'nothing sent yet'); assert.equal((await simulate({ status: 'nonsense' })).status, 400);
    await simulate({ failNext: true }); assert.equal((await reply(id, 'Hi there', 'request-pretend-1')).body.warning, 'The phone company did not accept it.'); assert.equal((await reply(id, 'Hi there', 'request-pretend-1')).body.deliveryStatus, 'sent'); assert.deepEqual(pretend.pretendTextsFrom(number).map((m: Row) => [m.to, m.body]), [[from, 'Hi there']]);
    await simulate({ rateLimitNext: true }); assert.equal((await reply(id, 'x')).body.deliveryStatus, 'failed'); assert.equal((await reply(id, 'y')).body.deliveryStatus, 'sent');
    as('d'); assert.equal((await simulate({ status: 'failed' })).status, 409, 'not the text of another member'); assert.equal((await reply(id, 'x')).status, 404); as('c');
    await simulate({ status: 'undelivered' }); assert.equal((await open(id)).messages.at(-1).deliveryStatus, 'failed'); await simulate({ status: 'delivered' }); assert.equal((await open(id)).messages.at(-1).deliveryStatus, 'delivered');
    await simulate({ from, body: 'stop' }); assert.equal(mine().smsConsent, 'opted_out'); assert.equal((await reply(id, 'x')).status, 400); await simulate({ from, body: 'START' }); assert.equal((await reply(id, 'x')).status, 200);
    await simulate({ from, crisis: true }); assert(tables.msgConversation.find(c => c.id === id)!.crisisAt); assert.equal(requests.length, n);
    for (const channel of ['fb', 'wa']) assert.equal((await simulate({ channel })).status, 403, 'members only test texts');
    texting(false); assert.equal((await simulate({ from, body: 'x' })).status, 403); texting(true);
    assert.equal((await sms.sendSms({ from: number, to: '+12125551234', body: 'x' })).ok, false, 'never to a real number'); assert.equal((await sms.sendSms({ from: NUMBER.a, to: from, body: 'x' })).ok, false);
  });

  await part('pretend things do not work outside pretend mode', async () => {
    const p = { MessageSid: 'SMcross', From: person(101), To: NUMBER.a, Body: 'Hello' }, theirs = pretend.signPretendWebhook(HOOK, p), key = pretend.pretendSigningKey(); assert.equal(sms.verifyTwilioSignature(HOOK, p, theirs), true);
    env.TWILIO_AUTH_TOKEN = 'made-up-key'; assert.equal(sms.verifyTwilioSignature(HOOK, p, sign(HOOK, p)), false, 'the real key does not count in pretend mode'); assert.equal((await hook(p, theirs)).status, 200, 'the webhook itself takes a pretend text'); assert.equal(contact(101), undefined, 'but not for a real number');
    mode('real'); assert.equal((await hook(p, theirs)).status, 403); assert.equal((await hook(p, sign(HOOK, p, key))).status, 403); assert.equal(pretend.pretendSigningKey(), null); assert.throws(() => pretend.signPretendWebhook(HOOK, p)); assert.equal(pretend.sendPretendText({ from: '+15550190001', to: person(1), body: 'x' }).ok, false);
    env.TWILIO_AUTH_TOKEN = ''; assert.equal(sms.verifyTwilioSignature(HOOK, p, sign(HOOK, p, '')), false); mode('real');
    as('c'); const n = requests.length, id = threads2('c'); assert.equal((await row()).status, 'not_connected'); assert.equal((await reply(id, 'x')).body.deliveryStatus, 'not_connected'); assert.equal((await sms.sendSms({ from: tables.msgPhoneNumber.find(x => x.userId === 'c')!.number, to: person(1), body: 'x' })).ok, false); assert.equal(requests.length, n);
    await text(102, 'x', { To: tables.msgPhoneNumber.find(x => x.userId === 'c')!.number }); assert.equal(contact(102, 'c'), undefined); assert.equal((await simulate({ body: 'x' })).status, 403);
    assert.equal((await change({ kind: 'sms', action: 'disconnect' })).status, 200); assert(!tables.msgPhoneNumber.some(x => x.userId === 'c')); assert(tables.msgConversation.some(c => c.id === id), 'the conversation stays');
    as('admin'); assert.equal((await simulate({ from: '+12125551234', body: 'START' })).status, 400); assert.equal((await simulate({})).status, 200); assert.equal((await simulate({ channel: 'wa' })).status, 200); as('admin', { previewActor: 'free_new_user' }); assert.equal((await simulate({})).status, 403);
  });

  await part('no number, name or words in logs, webhook records or alerts', async () => {
    as('a'); await text(110, 'Private words of Morgan Sample'); assert.equal((await patch(threads(110)[0].id, { contactName: 'Morgan Sample' })).status, 200); await text(110, 'I want to die, Morgan Sample'); breakOn = t => t === 'msgMessage'; await text(110, 'Private words'); await text(110, 'x', { To: '+15035550123' }); breakOn = null;
    const kept = JSON.stringify(tables.msgWebhookEvent.map(e => ({ ...e, receivedAt: null, createdAt: null, updatedAt: null }))), log = logged.join('\n'); assert(logged.length > 10, 'the failures above were logged'); assert(tables.msgWebhookEvent.some(e => e.payload.code === '30006')); assert(tables.msgWebhookEvent.some(e => e.kind === 'voice'));
    for (const [where, words] of [['logs', log], ['records', kept], ['alerts', pushes.join('\n')]]) assert(!/555.?01|\+1|Morgan|Private|Hello|My words|kill|want to die|Clinician|not a valid phone/i.test(words), `${where}: ${words.match(/.{0,80}(555.?01|\+1|Morgan|Private|Hello|My words|kill|want to die|Clinician|not a valid phone).{0,80}/i)?.[0]}`);
    const errors = tables.msgMessage.map(m => m.error).filter(Boolean).join(); assert(!/555|\+1|21211|Twilio/i.test(errors), errors);
  });
  real.log(`inbox part 2, texts: ${done} parts ok`);
})().catch(e => { real.log(e?.stack || e); process.exit(1); });
function threads2(user: string): string { return tables.msgConversation.find(c => c.userId === user)!.id; }
