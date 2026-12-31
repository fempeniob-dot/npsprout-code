import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import Module from 'node:module';
import { Prisma } from '@prisma/client';
import { newDocument } from '../lib/visual-builder/catalog';
import { validateDocument } from '../lib/visual-builder/render';
import { SAFE_URGENT_PUSH } from '../lib/messaging/channel-contracts';

/**
 * The inbox channels, the website chat and the replies, through the real routes. Everything is made up:
 * the database is in memory, and email, texts, push and AI are pretend. Nothing leaves this computer.
 */
Object.assign(process.env, { NEXT_PUBLIC_STAGE: 'true', NEXTAUTH_URL: 'https://npsprout.test', NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'made-up', VAPID_PRIVATE_KEY: 'made-up', ABACUSAI_API_KEY: 'made-up', TWILIO_ACCOUNT_SID: '', TWILIO_AUTH_TOKEN: '' });
const flag = (name: 'WEB_CHAT' | 'SMS' | 'META' | 'WHATSAPP' | 'PATIENT_SUGGEST', on: boolean) => { process.env[`INBOX_${name}_ENABLED`] = on ? 'true' : 'false'; };
for (const name of ['WEB_CHAT', 'SMS', 'META', 'WHATSAPP', 'PATIENT_SUGGEST'] as const) flag(name, false);

// ---------- a small database, strict where Postgres and Prisma are ----------
type Row = Record<string, any>;
const tables: Record<string, Row[]> = {};
const rowsOf = (table: string) => (tables[table] ??= []);
const UNIQUE: Record<string, string[][]> = {
  brandVoiceAgent: [['userId']], brandVoiceChannel: [['widgetKey'], ['kind', 'externalId']], msgContact: [['userId', 'phone'], ['userId', 'externalChannel', 'externalId']],
  msgMessage: [['providerSid'], ['conversationId', 'clientRequestId']], visualWebsiteRevision: [['websiteId', 'requestId']], msgPhoneNumber: [['userId'], ['number']],
};
const REQUIRED: Record<string, string[]> = { brandVoiceAgent: ['name', 'tone', 'templates', 'createdById'], brandVoiceChannel: ['agentId', 'kind', 'name'], msgContact: ['userId'], msgConversation: ['userId', 'contactId'], msgMessage: ['conversationId', 'direction', 'body'] };
const DEFAULTS: Record<string, () => Row> = {
  brandVoiceAgent: () => ({ mode: 'draft', voiceApproved: false, crisisAutoSend: true, userId: null, practiceName: '' }),
  brandVoiceChannel: () => ({ userId: null, externalId: null, widgetKey: null, allowedOrigins: [], status: 'pending', lastError: null, tokenSealed: null, meta: null }),
  msgContact: () => ({ phone: null, email: null, externalChannel: null, externalId: null, name: null, leadSource: null, smsConsent: 'unknown', smsConsentAt: null, status: 'new', mergedIntoId: null }),
  msgConversation: () => ({ channel: 'sms', channels: [], channelAccountId: null, status: 'open', handling: 'staff', tags: [], crisisAt: null, missedCallAt: null, textBackAt: null, assignedToId: null, lastMessageAt: new Date(), lastPreview: '', unreadCount: 0 }),
  msgMessage: () => ({ channel: null, kind: 'message', authorType: 'contact', authorName: null, providerSid: null, clientRequestId: null, deliveryStatus: 'received', error: null }),
  visualWebsiteRevision: () => ({ requestId: null }),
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
let serial = 0, breakOn: ((table: string, action: string) => boolean) | null = null;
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
  if (breakOn?.(table, action)) throw new Error('The connection was lost.');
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
    const before = structuredClone(tables);
    try { return await work(); } catch (e) { for (const t of Object.keys(tables)) tables[t] = before[t] ?? []; throw e; }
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

// ---------- pretend sign-in, email, push, AI and the admin's own chat ----------
type Session = { user: { id: string; email: string; name: string; previewActor?: string } } | null;
let who: Session = null, emailWorks: true | string = true, slow = false, crowded: string | null = null;
const optedOut = new Set<string>(), emails: Row[] = [], pushes: string[] = [], adminCalls: string[] = [];
let aiCalls = 0;
const ai = () => { aiCalls += 1; };
const stubs: Record<string, any> = {
  '@/lib/db': { prisma: client(null) }, '@/auth': { auth: async () => who }, 'server-only': {},
  '@/lib/outreach/send': {
    addressOptedOut: async (_user: string, to: string) => optedOut.has(to), publicBaseUrl: () => 'https://npsprout.test',
    sendViaPlatform: async (mail: Row) => { if (slow) await new Promise(r => setTimeout(r, 5)); if (emailWorks !== true) return { ok: false, error: emailWorks }; emails.push(mail); return { ok: true }; },
  },
  'web-push': { __esModule: true, default: { setVapidDetails: () => {}, sendNotification: async (_to: unknown, payload: string) => { pushes.push(payload); } } },
  '@/lib/request-throttle': { clientIp: () => '203.0.113.9', isThrottled: async (scope: string) => scope === crowded },
  '@/lib/ai/structured': { generateStructured: async () => { ai(); return { data: { reply: 'Thanks for your message.' } }; } },
  '@/lib/content-engine/llm': new Proxy({}, { get: () => async () => { ai(); throw new Error('no AI in this test'); } }),
  './pipeline': { recordIncoming: async (a: Row) => { adminCalls.push(`in:${a.text}`); return { messageId: 'm1' }; }, respond: async () => { adminCalls.push('respond'); }, recordEcho: async () => 'recorded' },
};
stubs['@/lib/brand-voice/pipeline'] = stubs['./pipeline'];
const loader = Module as any, load = loader._load;
loader._load = function (id: string, ...rest: unknown[]) { return id in stubs ? stubs[id] : load.call(this, id, ...rest); };
globalThis.fetch = (async () => { throw new Error('This test must not use the network.'); }) as typeof fetch;
const logged: string[] = [], real = { log: console.log };
for (const level of ['log', 'info', 'warn', 'error'] as const) console[level] = (...args: unknown[]) => { logged.push(args.map(a => (a instanceof Error ? `${a.name} ${a.message} ${a.stack}` : typeof a === 'string' ? a : JSON.stringify(a))).join(' ')); };

const { NextRequest } = require('next/server');
const channelsRoute = require('../app/api/messaging/channels/route'), settingsRoute = require('../app/api/website-workspace/settings/route'), widget = require('../app/api/brand-voice/widget/[key]/route');
const replyRoute = require('../app/api/messaging/threads/[id]/reply/route'), suggestRoute = require('../app/api/messaging/threads/[id]/suggest/route'), mergeRoute = require('../app/api/messaging/threads/[id]/merge/route'), threadRoute = require('../app/api/messaging/threads/[id]/route');
const bellRoute = require('../app/api/np-inbox/unread-count/route');
const visual = require('../app/site/visual/[slug]/[[...path]]/route'), { mutateWebsite } = require('../lib/visual-builder/revisions');
const { listThreads, getThread } = require('../lib/messaging/conversations'), { flagCrisis, handOffToStaff } = require('../lib/messaging/alerts'), { handleMetaEvent } = require('../lib/brand-voice/inbound');
const { parseVisitorContact } = require('../lib/messaging/member-inbound');

// ---------- made-up practices ----------
const page = validateDocument(JSON.parse(JSON.stringify({ ...newDocument('Willow Street'), homePage: 'home', project: { ...newDocument('Willow Street').project, pages: [{ id: 'home', slug: '', name: 'Home', visible: true, frames: [{ component: { type: 'wrapper', components: [{ tagName: 'section', components: [{ type: 'text', tagName: 'p', content: 'Hello' }] }] } }] }] } })));
for (const id of ['a', 'b', 'new']) {
  add('user', { id, email: `${id}@practice.test`, name: `Clinician ${id}`, firstName: null, lastName: null });
  add('practiceProfile', { userId: id, practiceName: `Practice ${id.toUpperCase()}`, bookingLink: null });
}
for (const id of ['a', 'b']) {
  add('websiteSettings', { id: `w-${id}`, userId: id, slug: `site-${id}`, published: true, customDomain: id === 'a' ? 'willow.test' : null, customDomainStatus: id === 'a' ? 'connected' : null, healthCheck: null });
  add('visualWebsite', { id: `w-${id}`, userId: id, draft: page, published: page, publishedAt: new Date(), publishedRevision: 1, publishedVersionId: 'v', revision: 1, snapshotMinutes: 5, snapshotStructure: false, snapshotAI: true });
  add('msgPushSubscription', { userId: id, endpoint: `https://push.test/${id}`, p256dh: 'x', auth: 'y' });
}
const as = (id: string | null, more: Row = {}) => { who = id ? { user: { id, email: `${id}@practice.test`, name: `Clinician ${id}`, ...more } } : null; };
const ask = (url: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) => new NextRequest(`https://npsprout.test${url}`, { method, headers: { host: 'npsprout.test', ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const said = async (response: Response) => ({ status: response.status, body: await response.json() as any });
const channels = async () => said(await channelsRoute.GET());
const toggle = async (body: unknown) => said(await channelsRoute.PATCH(ask('/api/messaging/channels', 'PATCH', body)));
const settings = async (body: unknown) => said(await settingsRoute.PATCH(ask('/api/website-workspace/settings', 'PATCH', body)));
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const reply = async (id: string, body: unknown) => said(await replyRoute.POST(ask(`/api/messaging/threads/${id}/reply`, 'POST', body), at(id)));
const patch = async (id: string, body: unknown) => said(await threadRoute.PATCH(ask(`/api/messaging/threads/${id}`, 'PATCH', body), at(id)));
const suggest = async (id: string) => said(await suggestRoute.POST(ask(`/x`, 'POST', {}), at(id)));
const say = async (key: string, body: unknown, origin?: string) => said(await widget.POST(ask(`/api/brand-voice/widget/${key}`, 'POST', body, origin ? { origin } : {}), { params: Promise.resolve({ key }) }));
const look = async (key: string, visitor?: string, origin?: string) => said(await widget.GET(ask(`/api/brand-voice/widget/${key}${visitor ? `?visitor=${visitor}` : ''}`, 'GET', undefined, origin ? { origin } : {}), { params: Promise.resolve({ key }) }));
const visit = async (id: string) => { const was = who; as(null); const r = await visual.GET(ask(`/site/visual/site-${id}`), { params: Promise.resolve({ slug: `site-${id}` }) }); who = was; return { csp: r.headers.get('content-security-policy') as string, text: await r.text() }; };
const publish = (id: string, action: 'publish' | 'unpublish') => client(null).$transaction((tx: any) => mutateWebsite(tx, `w-${id}`, { id }, { action, confirm: true, revision: tables.visualWebsite.find(w => w.userId === id)!.revision }));
const visitor = (n: number) => `v_visitor_${String(n).padStart(10, '0')}`;
const contactOf = (user: string, n: number) => tables.msgContact.find(c => c.userId === user && c.externalId === visitor(n))!;
const threadOf = (user: string, n: number) => tables.msgConversation.find(c => c.contactId === contactOf(user, n).id)!;
const messagesOf = (id: string) => tables.msgMessage.filter(m => m.conversationId === id);
const chatOf = (user: string) => tables.brandVoiceChannel.find(c => c.userId === user && c.kind === 'website')!;
const NOTICE = 'If you are in danger, call 911 now. You can also call or text 988 to reach the Suicide and Crisis Lifeline. Help is available day and night.';

let done = 0;
const part = async (name: string, work: () => Promise<void>) => { try { await work(); done += 1; real.log(`ok   ${name}`); } catch (e) { real.log(`FAIL ${name}`); throw e; } };

(async () => {
  await part('channels: who may ask', async () => {
    as(null); assert.equal((await channels()).status, 401); assert.equal((await toggle({ kind: 'website', enabled: true })).status, 401);
    as('a'); assert.equal((await toggle({ kind: 'website', enabled: true })).status, 403, 'the feature is off');
    const off = (await channels()).body; assert.equal(off.flags.webChat, false); assert.deepEqual(off.channels.map((c: Row) => c.kind), ['website', 'facebook', 'instagram', 'whatsapp', 'sms', 'email']);
    assert.equal(off.channels[0].status, 'not_available');
    flag('WEB_CHAT', true);
    as('a', { previewActor: 'free_new_user' }); assert.equal((await toggle({ kind: 'website', enabled: true })).status, 403, 'a preview changes nothing');
    as('new'); assert.equal((await toggle({ kind: 'website', enabled: true })).status, 404, 'no website draft');
    as('a'); for (const bad of [null, [], {}, { kind: 'fax' }, { kind: 'website' }, { kind: 'website', enabled: 'yes' }, { kind: 'facebook', action: 'connect' }]) assert.equal((await toggle(bad)).status, 400, JSON.stringify(bad));
    assert.equal((tables.brandVoiceAgent ?? []).length, 0, 'nothing was made by a refused request');
  });

  await part('channels: turning the chat on changes only the draft', async () => {
    as('a'); const { status, body } = await toggle({ kind: 'website', enabled: true });
    assert.equal(status, 200); assert.deepEqual([body.ok, body.live, body.needsPublish, body.channel.status, body.channel.live], [true, false, true, 'on', false]);
    const agent = tables.brandVoiceAgent[0], chat = chatOf('a');
    assert.deepEqual([agent.userId, agent.mode, agent.voiceApproved, agent.crisisAutoSend, agent.practiceName], ['a', 'off', false, false, 'Practice A']);
    assert.deepEqual([chat.agentId, chat.status, chat.allowedOrigins], [agent.id, 'disabled', ['https://willow.test', 'https://www.willow.test']]); assert.match(chat.widgetKey, /^bvw_/);
    assert.equal(body.channel.widgetKey, chat.widgetKey);
    assert(!(await visit('a')).text.includes('brand-voice-widget'), 'a draft is not shown to visitors'); assert.equal((await look(chat.widgetKey)).status, 403);
    // Again, after someone changed the AI setting by hand: one row each, and the AI is off.
    agent.mode = 'auto'; agent.crisisAutoSend = true; chat.tokenSealed = 'sealed-made-up';
    assert.equal((await toggle({ kind: 'website', enabled: true })).status, 200);
    assert.deepEqual([tables.brandVoiceAgent.length, tables.brandVoiceChannel.length, agent.mode, agent.crisisAutoSend], [1, 1, 'off', false]);
    const list = JSON.stringify((await channels()).body); assert(!/token|sealed/i.test(list), 'no token leaves the server');
    // On and off again leaves the draft as it was, so there is nothing to put live.
    const back = (await toggle({ kind: 'website', enabled: false })).body; assert.deepEqual([back.needsPublish, back.channel.status], [false, 'off']);
    assert(!('websiteChat' in tables.visualWebsite[0].draft));
    breakOn = (table, action) => table === 'visualWebsite' && action === 'update'; const lost = await toggle({ kind: 'website', enabled: true }); breakOn = null;
    assert.equal(lost.status, 500); assert(!('websiteChat' in tables.visualWebsite[0].draft));
  });

  await part('website settings: the same switch', async () => {
    as('a'); let got = await settings({ websiteChat: 'yes' }); assert.deepEqual([got.status, got.body.field, got.body.code], [400, 'websiteChat', 'invalid']);
    breakOn = (table, action) => table === 'visualWebsite' && action === 'update'; got = await settings({ websiteChat: true }); breakOn = null;
    assert.deepEqual([got.status, got.body.field], [500, 'websiteChat'], 'a failure names the switch, not the address');
    flag('WEB_CHAT', false); got = await settings({ websiteChat: true }); assert.deepEqual([got.status, got.body.field], [400, 'websiteChat']);
    assert.equal((await said(await settingsRoute.GET())).body.settings.websiteChat, undefined);
    flag('WEB_CHAT', true); got = await settings({ websiteChat: true });
    assert.equal(got.status, 200); assert.deepEqual(got.body.settings.websiteChat, { enabled: true, live: false, needsPublish: true });
  });

  await part('put it live, offline, and the switch for everyone', async () => {
    await publish('a', 'publish'); assert.equal(chatOf('a').status, 'active');
    const { text, csp } = await visit('a'), tag = text.match(/<script nonce="([^"]+)" src="\/brand-voice-widget-v1\.js" data-key="([^"]+)" async><\/script>/);
    assert(tag, 'the chat is on the page'); assert(csp.includes(`'nonce-${tag![1]}'`)); assert.equal(tag![2], chatOf('a').widgetKey);
    assert(!(await visit('b')).text.includes('brand-voice-widget'), 'only on their own website');
    as('a'); const view = (await channels()).body.channels[0]; assert.deepEqual([view.live, view.needsPublish], [true, false]);
    flag('WEB_CHAT', false); assert(!(await visit('a')).text.includes('brand-voice-widget')); assert.equal((await look(chatOf('a').widgetKey)).status, 403); assert.equal((await say(chatOf('a').widgetKey, { visitorId: visitor(0), text: 'Hi' })).status, 403); flag('WEB_CHAT', true);
    await publish('a', 'unpublish'); assert.equal(chatOf('a').status, 'disabled'); assert.equal((await look(chatOf('a').widgetKey)).status, 403);
    await publish('a', 'publish'); assert.equal(chatOf('a').status, 'active');
    // Turned off in the draft: visitors keep it until the next time it is put live.
    await toggle({ kind: 'website', enabled: false }); assert((await visit('a')).text.includes('brand-voice-widget'));
    await publish('a', 'publish'); assert.equal(chatOf('a').status, 'disabled'); assert(!(await visit('a')).text.includes('brand-voice-widget'));
    await toggle({ kind: 'website', enabled: true }); await publish('a', 'publish');
    as('b'); await toggle({ kind: 'website', enabled: true }); await publish('b', 'publish'); assert.notEqual(chatOf('a').widgetKey, chatOf('b').widgetKey);
  });

  await part('the chat: refused requests', async () => {
    const key = chatOf('a').widgetKey, before = rowsOf('msgMessage').length;
    assert.equal((await look('bvw_unknown_key_123')).status, 404); assert.equal((await say('bvw_unknown_key_123', { visitorId: visitor(1), text: 'Hi' })).status, 404);
    assert.equal((await look(key, 'short')).status, 400); assert.equal((await say(key, { visitorId: 'short', text: 'Hi' })).status, 400); assert.equal((await say(key, { visitorId: visitor(1) })).status, 400); assert.equal((await say(key, { visitorId: visitor(1), text: ' ' })).status, 400);
    assert.equal((await look(key, visitor(1), 'https://evil.test')).status, 403); assert.equal((await say(key, { visitorId: visitor(1), text: 'Hi' }, 'https://evil.test')).status, 403);
    assert.equal((await look(key, visitor(1), 'https://www.willow.test')).status, 200, 'their own domain');
    crowded = 'bv-widget-visitor'; assert.equal((await say(key, { visitorId: visitor(1), text: 'Hi' })).status, 429); crowded = 'bv-widget-read'; assert.equal((await look(key, visitor(1))).status, 429); crowded = null;
    assert.equal(rowsOf('msgMessage').length, before);
    const { config, messages } = (await look(key)).body;
    assert.deepEqual(config, { mode: 'member', title: 'Practice A', greeting: 'Hello. Write your question here. Please leave out health details.', online: true, color: '#23864f', sos: true }); assert.deepEqual(messages, []);
  });

  await part('the chat: a message arrives in the inbox', async () => {
    const got = await say(chatOf('a').widgetKey, { visitorId: visitor(1), text: 'Do you see new patients on Friday?', name: 'Morgan Sample' });
    assert.equal(got.status, 200); assert.deepEqual(got.body.messages.map((m: Row) => m.from), ['visitor']); assert.equal(got.body.awaitingTeam, true); assert.equal('contactSaved' in got.body, false);
    const contact = contactOf('a', 1), thread = threadOf('a', 1);
    assert.deepEqual([contact.phone, contact.email, contact.externalChannel, contact.name], [null, null, 'web', 'Morgan Sample']); assert.deepEqual([thread.userId, thread.channel, thread.channelAccountId, thread.unreadCount], ['a', 'web', chatOf('a').id, 1]);
    assert.equal(rowsOf('brandVoiceConversation').length, 0); assert.equal(adminCalls.length, 0);
    const seen = await getThread('a', thread.id); assert.deepEqual([seen.contact.phone, seen.contact.phoneDisplay, seen.contact.email], [null, '', null]); assert.equal(seen.crisisAt, undefined);
    assert.deepEqual((await look(chatOf('b').widgetKey, visitor(1))).body.messages, [], 'the same browser on another practice sees nothing');
  });

  await part('the chat: 911 and 988 at once, without AI and without details in the alert', async () => {
    pushes.length = 0;
    const got = await say(chatOf('a').widgetKey, { visitorId: visitor(2), text: 'I want to kill myself tonight', name: 'Jordan Private' });
    assert.deepEqual(got.body.messages.map((m: Row) => [m.from, m.text]), [['visitor', 'I want to kill myself tonight'], ['crisis_notice', NOTICE]]); assert.equal(got.body.awaitingTeam, true);
    const thread = threadOf('a', 2); assert(thread.crisisAt); assert.deepEqual(thread.tags, ['crisis']);
    assert.equal(pushes.length, 1); const push = JSON.parse(pushes[0]); assert.deepEqual([push.title, push.body], [SAFE_URGENT_PUSH.title, SAFE_URGENT_PUSH.body]);
    assert.equal((await say(chatOf('a').widgetKey, { visitorId: visitor(3), text: 'My chest pain is getting worse' })).body.messages[1].from, 'crisis_notice', 'a medical emergency too');
    // A wrong address does not hold back an emergency, and a failed alert does not leave the thread unmarked.
    const wrong = await say(chatOf('a').widgetKey, { visitorId: visitor(4), text: 'I took too many pills', contact: 'nonsense' }); assert.equal(wrong.status, 200); assert.equal(wrong.body.contactSaved, false); assert.equal(wrong.body.messages[1].from, 'crisis_notice');
    breakOn = (table, action) => table === 'msgConversation' && action === 'findUnique'; await say(chatOf('a').widgetKey, { visitorId: visitor(5), text: 'I want to die' }); breakOn = null; assert.deepEqual(threadOf('a', 5).tags, ['crisis']);
    assert.equal(aiCalls, 0);
    // Crisis threads are first in the list, also when something else is newer.
    await say(chatOf('a').widgetKey, { visitorId: visitor(6), text: 'What are your hours?' });
    const list = (await listThreads('a')).threads.map((t: Row) => t.tags.includes('crisis')); assert.deepEqual(list, [...list].sort((x, y) => Number(y) - Number(x))); assert.equal(list[0], true); assert.equal(list.includes(false), true);
  });

  await part('alerts: a handoff holds no details either', async () => {
    const contact = add('msgContact', { userId: 'a', phone: '+15550107777', name: 'Riley Secret' }), thread = add('msgConversation', { userId: 'a', contactId: contact.id, handling: 'ai' });
    pushes.length = 0; await handOffToStaff(thread.id, 'Asked about lithium'); await flagCrisis(thread.id, 'private words about overdose');
    assert.equal(pushes.length, 2); for (const push of pushes) { assert.deepEqual([JSON.parse(push).title, JSON.parse(push).body], [SAFE_URGENT_PUSH.title, SAFE_URGENT_PUSH.body]); assert(!/Riley|Secret|5550107777|lithium|overdose|private/.test(push)); }
  });

  await part('the chat: an email or phone number for later', async () => {
    for (const bad of ['', 'name', 'a@b', 'a b@c.test', '12345', '555-CALL-NOW', 'x@y..test', null, 7]) assert.equal(parseVisitorContact(bad), null, String(bad));
    const key = chatOf('a').widgetKey, refused = await say(key, { visitorId: visitor(7), contact: 'morgan@' }); assert.equal(refused.status, 400); assert.equal(contactOf('a', 7), undefined);
    const got = await say(key, { visitorId: visitor(7), contact: 'Morgan@Example.test' }); assert.equal(got.body.contactSaved, true); assert.deepEqual(got.body.messages, []);
    assert.deepEqual([contactOf('a', 7).email, contactOf('a', 7).phone, threadOf('a', 7).unreadCount], ['morgan@example.test', null, 1]);
    await say(key, { visitorId: visitor(7), contact: 'morgan@example.test' }); assert.equal(threadOf('a', 7).unreadCount, 1, 'the same address twice is not news');
    await say(key, { visitorId: visitor(8), contact: '(555) 010-3333', text: 'Please call me' }); assert.equal(contactOf('a', 8).phone, '+15550103333'); assert.equal(messagesOf(threadOf('a', 8).id).filter(m => m.kind === 'message').length, 1);
    // A number that belongs to someone else: the visitor is not joined to that person, and the member still sees the number.
    const patient = tables.msgContact.find(c => c.phone === '+15550107777')!, theirs = messagesOf(threadOf('a', 8).id).length;
    await say(key, { visitorId: visitor(9), contact: '555-010-7777' }); assert.equal(contactOf('a', 9).phone, null); assert.notEqual(threadOf('a', 9).contactId, patient.id); assert(messagesOf(threadOf('a', 9).id).some(m => m.kind === 'system' && m.body.includes('+15550107777'))); assert.equal(messagesOf(threadOf('a', 8).id).length, theirs);
    assert.deepEqual((await look(key, visitor(9))).body.messages, [], 'the visitor sees no internal line');
  });

  await part('replies: in the chat only', async () => {
    as('a'); const id = threadOf('a', 1).id, got = await reply(id, { body: 'Yes, we do.', clientRequestId: 'request-0001' });
    assert.equal(got.status, 200); assert.deepEqual([got.body.ok, got.body.deliveryStatus, got.body.warning, 'deduplicated' in got.body], [true, 'sent', null, false]); assert.equal(got.body.thread.id, id); assert.equal(emails.length, 0);
    assert.deepEqual((await look(chatOf('a').widgetKey, visitor(1))).body.messages.map((m: Row) => [m.from, m.text]), [['visitor', 'Do you see new patients on Friday?'], ['team', 'Yes, we do.']]);
    assert.equal((await reply(id, { body: 'x', via: 'email' })).status, 400, 'no address was left'); assert.equal((await reply(id, { body: '  ' })).status, 400); assert.equal((await reply(id, { body: 'x', clientRequestId: 'no spaces' })).status, 400);
    const long = 'a'.repeat(4000); await reply(id, { body: long }); assert.equal(messagesOf(id).pop()!.body.length, 4000, 'a long reply is not cut');
    chatOf('a').status = 'disabled'; const off = await reply(id, { body: 'Are you there?', clientRequestId: 'request-0002' }); assert.equal(off.body.deliveryStatus, 'not_connected'); assert.match(off.body.warning, /cannot see your reply/); chatOf('a').status = 'active';
    const retried = await reply(id, { body: 'Are you there?', clientRequestId: 'request-0002' }); assert.equal(retried.body.deliveryStatus, 'sent'); assert.equal(messagesOf(id).filter(m => m.body === 'Are you there?').length, 1);
    as('a', { previewActor: 'free_new_user' }); assert.equal((await reply(id, { body: 'x' })).status, 403); as(null); assert.equal((await reply(id, { body: 'x' })).status, 401);
  });

  await part('replies: both ways when the visitor left an email (D50)', async () => {
    as('a'); const id = threadOf('a', 7).id, body = 'We open at nine.', once = { body, clientRequestId: 'request-0003' };
    emailWorks = 'Mailbox morgan@example.test rejected'; const failed = await reply(id, once); assert.equal(failed.body.deliveryStatus, 'failed'); assert(!failed.body.warning.includes('morgan'), 'the text of the provider is not repeated');
    assert.deepEqual((await look(chatOf('a').widgetKey, visitor(7))).body.messages, [], 'not shown as sent to the visitor');
    emailWorks = true; const again = await reply(id, once); assert.deepEqual([again.body.deliveryStatus, 'deduplicated' in again.body], ['sent', false]);
    const third = await reply(id, once); assert.deepEqual([third.body.deliveryStatus, third.body.deduplicated, third.body.warning], ['sent', true, null]);
    assert.equal(emails.length, 1); assert.equal(emails[0].to, 'morgan@example.test'); assert(emails[0].html.includes(body)); assert(!/health|Practice/.test(emails[0].subject));
    const rows = messagesOf(id).filter(m => m.body === body); assert.equal(rows.length, 1); assert.deepEqual([rows[0].channel, rows[0].deliveryStatus, rows[0].error], ['email', 'sent', null], '"email" is what the inbox shows as "Sent by email"');
    assert.deepEqual((await look(chatOf('a').widgetKey, visitor(7))).body.messages.map((m: Row) => [m.from, m.text]), [['team', body]]);
    for (const status of ['delivered', 'queued']) { rows[0].deliveryStatus = status; assert.equal((await reply(id, once)).body.deduplicated, true, status); } assert.equal(emails.length, 1); rows[0].deliveryStatus = 'sent';
    // Two clicks at the same moment, for a new reply and for a retry.
    slow = true; const twice = { body: 'See you soon.', clientRequestId: 'request-0004' }; const both = await Promise.all([reply(id, twice), reply(id, twice)]); assert.equal(emails.length, 2); assert.equal(both.filter(r => r.body.deduplicated).length, 1);
    const row = messagesOf(id).find(m => m.body === 'See you soon.')!; row.deliveryStatus = 'failed'; await Promise.all([reply(id, twice), reply(id, twice)]); assert.equal(emails.length, 3); slow = false;
    // After the email left, a lost connection must not lead to a second email.
    breakOn = (table, action) => table === 'msgMessage' && action === 'updateMany'; assert.equal((await reply(id, { body: 'One more thing.', clientRequestId: 'request-0005' })).body.deliveryStatus, 'sent'); breakOn = null; assert.equal((await reply(id, { body: 'One more thing.', clientRequestId: 'request-0005' })).body.deduplicated, true); assert.equal(emails.length, 4);
    await reply(id, { body: 'Only here.', via: 'channel' }); assert.equal(emails.length, 4);
    optedOut.add('morgan@example.test'); const stop = await reply(id, { body: 'Hello again', clientRequestId: 'request-0006' }); assert.equal(stop.body.deliveryStatus, 'failed'); assert.match(stop.body.warning, /opted out/); assert.equal(emails.length, 4);
  });

  await part('joining: no number, no "null"', async () => {
    as('a'); const web = threadOf('a', 1), patient = tables.msgContact.find(c => c.phone === '+15550107777')!, sms = tables.msgConversation.find(c => c.contactId === patient.id)!;
    add('msgMessage', { conversationId: sms.id, direction: 'inbound', body: 'A private text' });
    const merge = async (keep: string, otherId: string) => said(await mergeRoute.POST(ask('/x', 'POST', { otherId }), at(keep)));
    const candidates = (await said(await mergeRoute.GET(ask('/x?q=example.test'), at(web.id)))).body.candidates; assert.deepEqual(candidates.map((c: Row) => c.id), [threadOf('a', 7).id], 'found by email');
    // Two website visitors without a number.
    await merge(web.id, threadOf('a', 6).id); let lines = messagesOf(web.id).filter(m => /^Merged/.test(m.body)); assert.deepEqual(lines.map(m => m.body), ['Merged the website chat thread into this conversation.']);
    // A website visitor and a texting contact: the number moves along, the crisis mark stays, and texts stay out of the website chat.
    assert.equal((await merge(web.id, sms.id)).status, 200);
    const keep = contactOf('a', 1), merged = tables.msgConversation.find(c => c.id === web.id)!; assert.equal(keep.phone, '+15550107777'); assert.equal(patient.phone, null); assert.equal(patient.mergedIntoId, keep.id); assert(merged.crisisAt); assert(merged.tags.includes('crisis')); assert.equal(merged.channelAccountId, chatOf('a').id);
    lines = messagesOf(web.id).filter(m => m.kind === 'system'); assert(!lines.some(m => /undefined|null/.test(m.body)), lines.map(m => m.body).join());
    const seen = JSON.stringify((await look(chatOf('a').widgetKey, visitor(1))).body.messages); assert(seen.includes('Yes, we do.')); assert(!seen.includes('A private text'), 'a text never shows in the website chat');
    const next = await say(chatOf('a').widgetKey, { visitorId: visitor(1), text: 'Back on the website' }); assert.equal(next.status, 200); assert.equal(messagesOf(web.id).pop()!.body, 'Back on the website'); assert(!JSON.stringify(next.body).includes('A private text'));
  });

  await part('one practice never reaches another', async () => {
    await say(chatOf('b').widgetKey, { visitorId: visitor(20), text: 'Hello B' }); const theirs = threadOf('b', 20), count = messagesOf(theirs.id).length; assert.equal(theirs.userId, 'b');
    as('a'); assert.equal((await reply(theirs.id, { body: 'x' })).status, 404); assert.equal((await reply('nothing', { body: 'x' })).status, 404); assert.equal((await said(await threadRoute.GET(ask('/x'), at(theirs.id)))).status, 404);
    assert.equal((await said(await mergeRoute.POST(ask('/x', 'POST', { otherId: theirs.id }), at(threadOf('a', 1).id)))).status, 400); assert(!JSON.stringify((await said(await mergeRoute.GET(ask('/x'), at(threadOf('a', 1).id)))).body).includes(theirs.id));
    assert(!JSON.stringify(await listThreads('a')).includes(theirs.id)); assert(!JSON.stringify((await channels()).body).includes(chatOf('b').widgetKey));
    await toggle({ kind: 'website', enabled: false }); assert.equal(tables.visualWebsite[1].draft.websiteChat, true); assert.equal(messagesOf(theirs.id).length, count);
    const other = add('brandVoiceChannel', { agentId: 'x', userId: 'b', kind: 'facebook', name: 'Page B', externalId: '900', tokenSealed: 'sealed-b', status: 'active' }), mine = add('brandVoiceChannel', { agentId: 'x', userId: 'a', kind: 'facebook', name: 'Page A', externalId: '901', tokenSealed: 'sealed-a', status: 'active' });
    assert.equal((await toggle({ kind: 'facebook', action: 'disconnect' })).body.channel.status, 'not_available'); assert.deepEqual([mine.tokenSealed, mine.status, other.tokenSealed, other.status], [null, 'disabled', 'sealed-b', 'active']);
  });

  await part('member Messenger goes to the inbox, never to the AI', async () => {
    const event = { object: 'page', entryId: '900', senderId: '777', recipientId: '900', text: 'Hello', mid: 'mid-1', timestamp: Date.now(), isEcho: false };
    assert.equal(await handleMetaEvent(event), 'member_off'); flag('META', true); assert.equal(await handleMetaEvent(event), 'member_recorded'); assert.equal(await handleMetaEvent(event), 'duplicate'); flag('META', false);
    assert.equal(tables.msgContact.filter(c => c.externalChannel === 'fb' && c.userId === 'b').length, 1); assert.equal(adminCalls.length, 0);
  });

  await part("the admin's own chat works as before", async () => {
    const agent = add('brandVoiceAgent', { name: 'NP Sprout', practiceName: 'NP Sprout', tone: {}, templates: {}, createdById: 'admin', mode: 'auto', bookingUrl: '', phone: '' }); add('brandVoiceChannel', { agentId: agent.id, kind: 'website', name: 'Admin', widgetKey: 'bvw_admin_key_0001', status: 'active' });
    flag('WEB_CHAT', false); const before = rowsOf('msgMessage').length, got = await say('bvw_admin_key_0001', { visitorId: visitor(30), text: 'Hi there' }); flag('WEB_CHAT', true);
    assert.equal(got.status, 200); assert.deepEqual(adminCalls, ['in:Hi there', 'respond']); assert.equal(rowsOf('msgMessage').length, before); assert.deepEqual(Object.keys(got.body.config), ['title', 'greeting', 'online', 'color']);
    assert.equal((await say('bvw_admin_key_0001', { visitorId: visitor(30), contact: 'a@example.test' })).status, 400);
  });

  await part('Suggest a reply is locked', async () => {
    as(null); assert.equal((await suggest(threadOf('a', 7).id)).status, 401); as('a'); assert.equal((await suggest(threadOf('a', 7).id)).status, 403);
    flag('PATIENT_SUGGEST', true); assert.equal((await suggest(threadOf('b', 20).id)).status, 404); assert.equal((await suggest(threadOf('a', 2).id)).status, 422);
    const thread = threadOf('a', 8); for (const text of ['I have chest pain', 'I want to end it all']) { const row = add('msgMessage', { conversationId: thread.id, direction: 'inbound', body: text }); add('msgMessage', { conversationId: thread.id, direction: 'inbound', body: 'Never mind' }); assert.equal((await suggest(thread.id)).status, 422, text); tables.msgMessage = tables.msgMessage.filter(m => m.id !== row.id); }
    assert.equal(aiCalls, 0, 'no refused request reached the AI'); assert.equal((await suggest(thread.id)).status, 200); assert.equal(aiCalls, 1); flag('PATIENT_SUGGEST', false);
  });

  await part('waiting: the contact wrote last and no staff reply arrived', async () => {
    as('a'); const contact = add('msgContact', { userId: 'a', phone: '+15550104444' }), { id } = add('msgConversation', { userId: 'a', contactId: contact.id });
    let minute = Date.now() - 1000 * 60_000;
    const line = (data: Row) => add('msgMessage', { conversationId: id, body: 'x', createdAt: new Date(minute += 60_000), ...data });
    const inbound = () => line({ direction: 'inbound' }), staff = (deliveryStatus: string, more: Row = {}) => line({ direction: 'outbound', authorType: 'staff', deliveryStatus, ...more });
    const now = async (want: boolean, why: string) => {
      const listed = (await listThreads('a')).threads.find((t: Row) => t.id === id), opened = await getThread('a', id);
      assert.deepEqual([listed.waiting, opened.waiting], [want, want], why);
    };
    await now(false, 'no messages'); staff('sent'); await now(false, 'only staff wrote');
    line({ direction: 'outbound', kind: 'system', authorType: 'system' }); line({ direction: 'inbound', kind: 'system', authorType: 'system' }); await now(false, 'a system line is not a contact message');
    inbound(); await now(true, 'nobody answered');
    for (const status of ['failed', 'queued', 'not_connected']) { staff(status); await now(true, status); }
    staff('sent', { kind: 'system' }); line({ direction: 'outbound', kind: 'system', authorType: 'system', deliveryStatus: 'sent' }); await now(true, 'a system line');
    line({ direction: 'outbound', kind: 'crisis_notice', authorType: 'system', deliveryStatus: 'delivered' }); await now(true, 'the 911/988 notice');
    line({ direction: 'outbound', authorType: 'ai', deliveryStatus: 'delivered' }); await now(true, 'an AI reply'); staff('sent', { kind: 'text_back' }); await now(true, 'an automatic text-back');
    staff('sent'); await now(false, 'sent'); inbound(); await now(true, 'a later message'); staff('delivered'); await now(false, 'delivered');
    inbound(); staff('sent', { kind: 'template' }); await now(false, 'a WhatsApp template');
    const late = inbound(); staff('sent', { createdAt: late.createdAt }); await now(false, 'answered at the same moment');
    // Longer than any page of messages, in both directions.
    inbound(); staff('sent'); for (let i = 0; i < 520; i++) staff('failed'); await now(false, 'the answer is far back'); inbound(); await now(true, 'the question comes after message 500');
    // A failed reply that is tried again, through the real route.
    const web = threadOf('a', 8).id; await say(chatOf('a').widgetKey, { visitorId: visitor(8), text: 'Are you open on Monday?' });
    assert.equal((await getThread('a', web)).waiting, true); chatOf('a').status = 'disabled'; const once = { body: 'Yes.', clientRequestId: 'request-0100' };
    assert.equal((await reply(web, once)).body.thread.waiting, true, 'it did not arrive'); chatOf('a').status = 'active'; assert.equal((await reply(web, once)).body.thread.waiting, false);
    assert.equal((await getThread('a', threadOf('a', 2).id)).waiting, true, 'a real crisis message with only the automatic notice');
    // One query for the whole list, and a possible crisis is still first.
    calls.length = 0; const list = (await listThreads('a')).threads; assert(list.length > 3); assert.deepEqual(calls.filter(c => c.startsWith('msgMessage.')), ['msgMessage.groupBy']);
    assert(list.every((t: Row) => typeof t.waiting === 'boolean')); const crisis = list.map((t: Row) => t.tags.includes('crisis')); assert.equal(crisis[0], true); assert.deepEqual(crisis, [...crisis].sort((x, y) => Number(y) - Number(x)));
  });

  await part('mark as unread', async () => {
    const mine = tables.msgConversation.find(c => c.id === threadOf('a', 8).id)!, theirs = threadOf('b', 20), count = async () => (await listThreads('a')).threads.find((t: Row) => t.id === mine.id).unreadCount;
    as('a'); await said(await threadRoute.GET(ask('/x'), at(mine.id))); assert.equal(mine.unreadCount, 0);
    for (const not of [false, 'true', 1, null, {}]) { assert.equal((await patch(mine.id, { unread: not })).status, 200); assert.equal(mine.unreadCount, 0, `only true counts: ${JSON.stringify(not)}`); }
    const all = () => JSON.stringify(tables), before = all();
    as(null); assert.equal((await patch(mine.id, { unread: true })).status, 401);
    as('a', { previewActor: 'free_new_user' }); for (const body of [{ unread: true }, { status: 'closed' }, { handling: 'ai' }, { tags: ['x'] }, { contactName: 'x' }]) assert.equal((await patch(mine.id, body)).status, 403, JSON.stringify(body));
    as('a'); theirs.unreadCount = 0; const untouched = all(); for (const body of [{ unread: true }, { unread: true, handling: 'ai' }]) for (const id of [theirs.id, 'nothing']) assert.equal((await patch(id, body)).status, 404, JSON.stringify(body));
    assert.equal(all(), untouched, 'another practice is not changed'); assert.equal(JSON.stringify(tables.msgConversation.find(c => c.id === mine.id)), JSON.stringify(JSON.parse(before).msgConversation.find((c: Row) => c.id === mine.id)), 'a refused request changes nothing');
    assert.equal((await patch(mine.id, { unread: true, assignedToId: 'nobody' })).status, 400); assert.equal(all(), untouched);
    const got = await patch(mine.id, { unread: true }); assert.equal(got.status, 200); assert.deepEqual([got.body.thread.id, got.body.thread.unreadCount, mine.unreadCount, await count()], [mine.id, 1, 1, 1]);
    assert.equal((await bellRoute.GET().then(said)).body.recent.some((r: Row) => r.id === mine.id), true, 'the bell counts it');
    mine.unreadCount = 4; assert.equal((await patch(mine.id, { unread: true })).body.thread.unreadCount, 4, 'not lowered'); assert.equal(mine.unreadCount, 4);
    await said(await threadRoute.GET(ask('/x'), at(mine.id))); assert.equal(mine.unreadCount, 0, 'opening it marks it read as before');
  });

  await part('opening a conversation: read for the member, untouched in preview', async () => {
    const mine = tables.msgConversation.find(c => c.id === threadOf('a', 8).id)!, open = async () => said(await threadRoute.GET(ask('/x'), at(mine.id)));
    mine.unreadCount = 3; const before = JSON.stringify(tables);
    as('a', { previewActor: 'free_new_user' }); const preview = await open(); assert.deepEqual([preview.status, preview.body.thread.id, preview.body.thread.unreadCount], [200, mine.id, 3], 'the real count is shown'); assert.equal(JSON.stringify(tables), before, 'a preview writes nothing');
    as('a'); const member = await open(); assert.deepEqual([member.status, member.body.thread.unreadCount, mine.unreadCount], [200, 0, 0]);
  });

  await part('the bell holds no form text', async () => {
    let read = 0; const lead = (name: string | null) => Object.defineProperty(add('lead', { userId: 'new', source: 'website', stage: 'new', name, email: null }), 'message', { enumerable: true, get: () => { read += 1; return 'My private question about panic attacks'; } });
    lead('Taylor Sample'); lead(null); as('new'); const { status, body } = await said(await bellRoute.GET()); tables.lead = [];
    assert.equal(status, 200); assert.equal(body.inquiries, 2); assert.deepEqual(body.recent.map((r: Row) => [r.kind, r.subtitle]), [['inquiry', 'New website message'], ['inquiry', 'New website message']]);
    assert(!/private|panic/.test(JSON.stringify(body))); assert.equal(read, 0, 'the form text is not even read');
  });

  await part('nothing private in the logs', async () => {
    const all = logged.join('\n'); assert(logged.length > 0, 'the failures above were logged');
    assert(!/Morgan|Jordan|Riley|example\.test|555.?010|v_visitor|kill myself|chest pain|pills|private/i.test(all), all.slice(0, 2000));
  });
  real.log(`inbox part 1: ${done} parts ok`);
})().catch(e => { real.log(e?.stack || e); process.exit(1); });
