import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import { inspect } from 'node:util';
const testRequire = createRequire(__filename);

// The real routes, the real review code and the real functions that prepare and check follow-ups. Sign-in, the database
// and the sending of emails are made up. Any network call fails the test.
type Row = Record<string, any>;
const DAY = 86_400_000, MIN = 60_000;
const ago = (ms: number) => new Date(Date.now() - ms);
global.fetch = (async () => { throw new Error('Unexpected network request'); }) as any;

let session: Row | null, sandbox: boolean, sequenceSandbox: boolean, replies: boolean, inbound: boolean, provider: string, serial = 0;
let T: Record<string, Row[]> = {};
/** Tables that fail, with an error that repeats what was sent, like the real one. */
let down: string[] = [];
let writes: string[] = [];

// ── The made-up database. A member's row lock makes transactions wait for each other, as FOR UPDATE does. ──
const PARENT: Record<string, Record<string, [string, string]>> = { copilotMessage: { conversation: ['copilotConversation', 'conversationId'] } };
const at = (v: unknown) => (v instanceof Date ? v.getTime() : v ?? null);
function matches(name: string, row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, v]: [string, any]) => {
    if (v === undefined) return true;
    if (key === 'OR') return v.some((x: Row) => matches(name, row, x));
    const parent = PARENT[name]?.[key];
    if (parent) { const p = T[parent[0]].find((r) => r.id === row[parent[1]]); return !!p && matches(parent[0], p, v); }
    if (v?.path) return (at(v.path.reduce((o: any, k: string) => o?.[k], row[key])) ?? null) === v.equals;
    const r = at(row[key]);
    if (v === null || typeof v !== 'object' || v instanceof Date) return r === at(v);
    return Object.entries(v).every(([op, x]: [string, any]) => {
      if (op === 'in') return x.includes(r);
      if (op === 'notIn') return r !== null && !x.includes(r);
      if (op === 'not') return r !== null && r !== at(x);
      if (op === 'gt') return r !== null && Number(r) > Number(at(x));
      if (op === 'gte') return r !== null && Number(r) >= Number(at(x));
      throw new Error(`The made-up database does not know "${op}"`);
    });
  });
}
const tick = () => new Promise((done) => setImmediate(done));
const DEFAULTS: Record<string, () => Row> = {
  outreachEmail: () => ({ sequenceRunId: null, requestId: null, isTest: false, sentAt: null, repliedAt: null, firstClickAt: null, unsubscribedAt: null, stepIndex: null, format: 'plain', downgradeReason: null, provider }),
};
function table(name: string) {
  const rows = async (sent?: unknown) => { await tick(); if (down.includes(name)) throw Object.assign(new Error(`Invalid call for lena@example.com: ${JSON.stringify(sent)}`), { code: 'P1001', meta: { sent } }); return (T[name] ??= []); };
  const find = async ({ where, orderBy, take, select }: Row = {}) => {
    const out = (await rows(where)).filter((r) => matches(name, r, where));
    for (const [k, dir] of Object.entries(orderBy ?? {})) out.sort((a, b) => (dir === 'desc' ? -1 : 1) * (Number(at(a[k])) - Number(at(b[k]))));
    return structuredClone(out.slice(0, take ?? 1000).map((r) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, r[k]])) : r)));
  };
  const change = async (one: boolean, { where, data }: Row) => {
    const found = (await rows(data)).filter((r) => matches(name, r, where));
    if (one && !found.length) throw Object.assign(new Error('Record not found'), { code: 'P2025' });
    found.forEach((r) => Object.assign(r, structuredClone(data))); if (found.length) writes.push(name);
    return found;
  };
  return {
    findMany: find, findFirst: async (a: Row) => (await find(a))[0] ?? null, findUnique: async (a: Row) => (await find(a))[0] ?? null, count: async (a: Row) => (await find(a)).length,
    create: async ({ data }: Row) => {
      const all = await rows(data);
      if (data.id && all.some((r) => r.id === data.id)) throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
      const r = { id: `${name}-${++serial}`, createdAt: new Date(), ...DEFAULTS[name]?.(), ...structuredClone(data) }; all.push(r); writes.push(name); return structuredClone(r);
    },
    update: async (a: Row) => structuredClone((await change(true, a))[0]),
    updateMany: async (a: Row) => ({ count: (await change(false, a)).length }),
  };
}
const tables = Object.fromEntries(['user', 'referralContact', 'outreachEmail', 'contactActivity', 'copilotActionLog', 'copilotConversation', 'copilotMessage', 'followUpSequenceRun', 'outreachSequence', 'emailSuppression', 'outreachReply', 'profileConsent'].map((n) => [n, table(n)]));
let locked: Promise<void> = Promise.resolve();
const db: any = { ...tables, $transaction: async (work: any) => {
  let free: (() => void) | null = null, before: typeof T | null = null;
  const tx = { ...tables, $queryRaw: async (sql: TemplateStringsArray) => {
    if (!/FOR UPDATE/.test(sql.join('?'))) return [];
    const mine = locked; locked = new Promise((done) => { free = done; }); await mine; before = structuredClone(T); return [];
  } };
  try { return await work(tx); } catch (e) { if (before) T = before; throw e; } finally { (free as (() => void) | null)?.(); }
} };

// ── The made-up send engine: it saves the email first, then "sends" it, like lib/outreach/send.ts. ──
type Mode = 'ok' | 'failed' | 'uncertain' | 'duplicate' | 'throws before' | 'throws after' | 'throws when sent' | { skip: string; detail?: string };
let mode: Mode, engineMs: number, mails: Array<{ to: string; subject: string }> = [];
async function deliverToContact(a: Row): Promise<Row> {
  await new Promise((done) => setTimeout(done, engineMs));
  if (typeof mode === 'object') return { kind: 'skipped', reason: mode.skip, detail: mode.detail };
  if (mode === 'throws before') throw new Error('No connection for lena@example.com');
  if (mode === 'duplicate') return { kind: 'skipped', reason: 'duplicate', emailId: 'gone', emailStatus: 'queued' };
  const email = await db.outreachEmail.create({ data: { userId: a.user.id, contactId: a.contact.id, requestId: a.requestId, recipientEmail: a.contact.email, subject: a.subject, isTest: a.sandbox, status: 'queued', format: a.requestedFormat ?? 'plain' } });
  mails.push({ to: a.sandbox ? a.user.email : a.contact.email, subject: a.subject });
  if (mode === 'throws after') throw new Error('Lost answer for lena@example.com');
  if (mode === 'uncertain') return { kind: 'uncertain', emailId: email.id, error: 'We could not confirm it.' };
  if (mode === 'failed') { await db.outreachEmail.update({ where: { id: email.id }, data: { status: 'failed' } }); return { kind: 'failed', emailId: email.id, error: 'Provider says: lena@example.com refused' }; }
  await db.outreachEmail.update({ where: { id: email.id }, data: { status: a.sandbox ? 'test' : 'sent', sentAt: new Date() } });
  await db.contactActivity.create({ data: { contactId: a.contact.id, type: 'email', description: `Emailed “${a.subject}”` } });
  if (mode === 'throws when sent') throw new Error('History line for lena@example.com');
  return { kind: 'sent', emailId: email.id, status: a.sandbox ? 'test' : 'sent', format: 'plain', layout: 'letter', downgraded: false, ...(a.sandbox ? { sandboxTarget: a.contact.email } : {}) };
}

// ── The real shared functions. Each call is noted, and `prepared` can stand in for an answer. ──
const asked: Array<[string, Row]> = [];
let prepared: Row | null;
const STEPS = [0, 5, 10].map((dayOffset, i) => ({ dayOffset, channel: 'email', name: `Step ${i + 1}`, subject: `Subject ${i + 1}`, body: `Body ${i + 1}`, format: 'plain', enabled: true }));
const planFor = (contactId: string, steps = STEPS) => { const c = T.referralContact.find((x) => x.id === contactId)!; return { v: 1, contactId, contactName: c.name, practiceName: c.practiceName, email: c.email, sequenceId: 'main', sequenceName: 'Introduction', steps, stage: c.stage }; };
const realLoad = (Module as any)._load;
const stubs: Row = {
  '@/auth': { auth: async () => session }, 'next-auth': { getServerSession: async () => session }, '@/lib/auth': { authOptions: {} }, '@/lib/db': { prisma: db },
  '@/lib/outreach/session': { requireSender: async () => (session?.user?.id ? { user: structuredClone(T.user.find((u) => u.id === session!.user.id)) } : { response: Response.json({ error: 'Unauthorized' }, { status: 401 }) }) },
  '@/lib/ai-team/execution-ledger': { saveTeamMessage: async ({ data }: Row, tx: Row) => tx.copilotMessage.create({ data }) },
};
const fakeSend = {
  deliverToContact, isEmailSandbox: async () => sandbox, isSequenceSandbox: async () => sandbox || sequenceSandbox, appReplyReady: async () => replies, remainingFor: async () => 50, publicBaseUrl: () => 'https://test.example',
  senderFor: async () => ({ mailbox: null, sender: 'Maya Example <noreply@test.example>' }),
};
const noted = (real: Row) => Object.fromEntries(['prepareFollowups', 'prepareRemaining'].map((name) => [name, async (a: Row) => { asked.push([name, a]); return prepared ?? real[name](a); }]));
(Module as any)._load = function (id: string, ...rest: any[]) {
  if (id in stubs) return stubs[id];
  const real = realLoad.call(this, id, ...rest);
  if (id === '@/lib/outreach/reply-address') return { ...real, inboundMailLive: async () => inbound };
  if (id === '@/lib/outreach/send') return { ...real, ...fakeSend };
  return id === '@/lib/outreach/followups' ? { ...real, ...noted(real) } : real;
};
const mail = testRequire('../app/api/referral-contacts/send-outreach/route');
const review = testRequire('../app/api/outreach/followups/review/route');
const followups = testRequire('../app/api/outreach/followups/route');
const sequences = testRequire('../app/api/follow-up-sequences/route');
const lib = testRequire('../lib/outreach/followup-review');
const { withTeamTurn } = testRequire('../lib/ai-team/execution-context');
(Module as any)._load = realLoad;

const ORIGIN = 'https://test.example';
let log: string[] = [];
const PRIVATE = /lena|maya|example\.(com|org)|Hello|Body \d|Invalid call|refused|Lost answer|No connection|History line/i;
async function call(route: any, method: 'GET' | 'POST', path: string, body?: unknown, headers: Row = {}) {
  const res: Response = await route[method](new Request(`${ORIGIN}${path}`, { method, headers: { origin: ORIGIN, ...headers }, ...(method === 'POST' ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}) }));
  const json: Row = await res.json();
  if (res.status >= 400) {
    assert.ok([400, 401, 403, 404, 409, 410, 422, 429, 500].includes(res.status), `status ${res.status}`);
    assert.ok(typeof json.code === 'string' && json.code && typeof json.error === 'string' && json.error, `no {code, error}: ${JSON.stringify(json)}`);
    // The signed-in member may read the name of their own partner. Everything else stays out, and the log never holds a name.
    assert.doesNotMatch(JSON.stringify(json).replace(/(Lena|Noah) Example/g, ''), PRIVATE);
  }
  return { status: res.status, body: json };
}
const post = (over: Row = {}, headers?: Row) => call(mail, 'POST', '/api/referral-contacts/send-outreach', { ...EMAIL, ...over }, headers);
const receipt = (id = EMAIL.requestId, headers?: Row) => call(mail, 'GET', `/api/referral-contacts/send-outreach?requestId=${id}`, undefined, headers);
const ask = (over: Row = {}, headers?: Row) => call(review, 'POST', '/api/outreach/followups/review', { source: 'picker', contactId: 'lena', sequenceId: 'main', requestId: 'review-0001', ...over }, headers);
const after = (initialEmailId: string, over: Row = {}) => ask({ source: 'contact', initialEmailId, ...over });
const remaining = (over: Row = {}) => call(review, 'POST', '/api/outreach/followups/review', { source: 'remaining', fromRunId: 'old', requestId: 'review-0001', ...over });
const list = async (query = '') => (await call(sequences, 'GET', `/api/follow-up-sequences${query}`)).body;
const EMAIL = { contactId: 'lena', recipientEmail: 'lena@example.com', subject: 'Hello', message: 'Hello Lena', requestId: 'request-0001', expectedSavedEmail: 'lena@example.com', expectedDeliveryTo: 'lena@example.com', expectedSandbox: false, reviewAfter: true };
const TESTMAIL = { expectedSandbox: true, expectedDeliveryTo: 'maya@example.org' };
const person = (o: Row) => ({ userId: 'u1', practiceName: 'Example Clinic', stage: 'to_contact', isSample: false, repliedAt: null, nextFollowUpAt: null, enrolledSequenceId: null, ...o });
const oldRun = (o: Row = {}) => ({ id: 'old', userId: 'u1', contactId: 'lena', sequenceId: 'main', sequenceName: 'Introduction', status: 'stopped', stoppedReason: 'member', pausedReason: null, currentStep: 1, totalSteps: 3, nextSendAt: null, createdAt: ago(5 * DAY), stepHistory: [{ approved: { ...planFor('lena'), approvedAt: ago(5 * DAY).toISOString() } }], ...o });
function reset() {
  session = { user: { id: 'u1', email: 'maya@example.org' } }; sandbox = false; sequenceSandbox = false; replies = true; inbound = true; provider = 'platform';
  down = []; writes = []; mode = 'ok'; engineMs = 0; mails = []; asked.length = 0; prepared = null; log = []; locked = Promise.resolve();
  Object.assign(lib.SECOND_CLICK, { waitMs: 400, stepMs: 5 });
  T = {
    user: [{ id: 'u1', email: 'maya@example.org', name: 'Maya Example', plan: 'PRO', practiceProfile: { practiceName: 'Example Practice', streetAddress: '1 Example Street', serviceCities: ['Portland'], states: ['OR'], officeZip: '97201' } }, { id: 'u2', email: 'other@example.org', name: 'Other Member', plan: 'PRO' }],
    referralContact: [person({ id: 'lena', name: 'Lena Example', email: 'lena@example.com' }), person({ id: 'noah', name: 'Noah Example', email: 'noah@example.com' }), person({ id: 'theirs', userId: 'u2', name: 'Other Example', email: 'other@example.com' })],
    outreachSequence: [{ id: 'main', userId: null, name: 'Introduction', isSystem: true, isDefault: true, isActive: true, steps: STEPS, createdAt: ago(9 * DAY) }],
    outreachEmail: [], contactActivity: [], copilotActionLog: [], copilotConversation: [{ id: 'talk2', userId: 'u2', agentId: 'team-maildred', updatedAt: ago(1) }], copilotMessage: [], followUpSequenceRun: [], emailSuppression: [], outreachReply: [], profileConsent: [],
  };
}
async function refused(p: Promise<{ status: number; body: Row }>, status: number, code: string) { const r = await p; assert.deepEqual([r.status, r.body.code], [status, code], JSON.stringify(r)); return r; }
/** Refused, and nothing was saved or sent. */
async function untouched(work: () => Promise<{ status: number; body: Row }>, status: number, code: string) {
  const before = structuredClone(T); await refused(work(), status, code);
  assert.deepEqual(T, before, 'nothing saved'); assert.deepEqual(mails, [], 'nothing sent');
}
const lena = () => T.referralContact.find((c) => c.id === 'lena')!;
const tests: Array<[string, () => Promise<void>]> = [];
const test = (name: string, fn: () => Promise<void>) => { tests.push([name, async () => { reset(); await fn(); for (const line of log) assert.doesNotMatch(line, PRIVATE, 'the log holds nothing personal'); }]); };

// ── 1. Who may ask ──
const notTheMember: Array<[string, () => Row | void, number, string]> = [
  ['signed out', () => { session = null; }, 401, 'signed_out'],
  ['staff signed in as the member', () => { session!.user.impersonation = { adminId: 'a1' }; }, 403, 'member_only'],
  ['a preview account', () => { session!.user.previewActor = 'free_new_user'; }, 403, 'member_only'],
  ['a bearer token', () => ({ authorization: 'Bearer made-up' }), 403, 'member_only'],
  ['another website', () => ({ origin: 'https://elsewhere.example', 'sec-fetch-site': 'cross-site' }), 403, 'member_only'],
];
for (const [who, setUp, status, code] of notTheMember) test(`refused everywhere: ${who}`, async () => {
  const headers = setUp() || {};
  T.copilotConversation.push({ id: 'talk', userId: 'u1', agentId: 'team-maildred' });
  T.copilotMessage.push({ id: 'm1', conversationId: 'talk', role: 'assistant', createdAt: ago(1), meta: { pendingAction: { tool: 'np_start_followups', status: 'pending', payload: { plan: planFor('lena') } } } });
  await untouched(() => post({}, headers), status, code);
  await untouched(() => ask({}, headers), status, code);
  await untouched(() => receipt(undefined, headers), status, code);
  await untouched(() => call(mail, 'GET', '/api/referral-contacts/send-outreach', undefined, headers), status, code);
  await untouched(() => call(followups, 'GET', '/api/outreach/followups?messageId=m1', undefined, headers), status, code);
});
test("refused: a call from an agent's tool", async () => {
  await untouched(() => withTeamTurn('u1', () => post()), 403, 'member_only');
  await untouched(() => withTeamTurn('u1', () => ask()), 403, 'member_only');
});
test("another member's contact, receipt, message and run look like missing ones", async () => {
  await untouched(() => post({ contactId: 'theirs', recipientEmail: 'other@example.com', expectedSavedEmail: 'other@example.com', expectedDeliveryTo: 'other@example.com' }), 404, 'not_found');
  await untouched(() => ask({ contactId: 'theirs' }), 404, 'not_found');
  T.followUpSequenceRun.push(oldRun({ userId: 'u2' }));
  await untouched(() => remaining(), 404, 'not_found'); assert.deepEqual(asked, []);
  T.followUpSequenceRun = [];
  const sent = (await post()).body, made = (await ask()).body;
  session = { user: { id: 'u2', email: 'other@example.org' } };
  await refused(receipt(), 404, 'not_found');
  await refused(after(sent.emailId, { requestId: 'review-0002', contactId: 'theirs' }), 404, 'not_found');
  await refused(call(followups, 'GET', `/api/outreach/followups?messageId=${made.messageId}`), 404, 'not_found');
  assert.deepEqual((await list()).reviews, []);
});

// ── 2. The old way to start ──
for (const body of [{ contactIds: ['lena'], sequenceId: 'main' }, {}, 'not json']) test(`the old POST is closed: ${JSON.stringify(body)}`, async () => {
  await untouched(() => call(sequences, 'POST', '/api/follow-up-sequences', body), 410, 'review_required'); assert.deepEqual(writes, []);
  session = null; down = Object.keys(tables); await refused(call(sequences, 'POST', '/api/follow-up-sequences', body), 410, 'review_required');
});

// ── 3. One request, one email ──
test('a first email: the receipt, and the saved proof', async () => {
  const r = await post(); assert.equal(r.status, 200, JSON.stringify(r));
  const { emailId, sentAt } = r.body;
  assert.ok(emailId && Date.parse(sentAt));
  assert.deepEqual(r.body, { success: true, emailId, status: 'sent', sandbox: false, intendedTo: 'lena@example.com', deliveryTo: 'lena@example.com', sentAt, replyReady: true, format: 'plain', downgraded: false, downgradeReason: null, sandboxTarget: null });
  assert.deepEqual(mails, [{ to: 'lena@example.com', subject: 'Hello' }]);
  assert.deepEqual(await receipt(), r);
  assert.deepEqual([T.followUpSequenceRun, T.copilotMessage, lena().nextFollowUpAt], [[], [], null], 'the first email starts and prepares nothing');
});
test('the same request again returns the first result and sends nothing', async () => {
  const first = await post(); mode = 'failed';
  assert.deepEqual(await post(), first); assert.deepEqual(await post({ recipientEmail: ' LENA@example.com ' }), first, 'the same address');
  assert.equal(mails.length, 1);
});
test('five times at the same moment sends once, and everyone gets the first result', async () => {
  engineMs = 30;
  const all = await Promise.all(Array.from({ length: 5 }, () => post()));
  assert.equal(mails.length, 1); for (const r of all) { assert.equal(r.status, 200, JSON.stringify(r)); assert.deepEqual(r, all[0]); }
  assert.equal(T.copilotActionLog.length, 1);
});
for (const [what, over] of Object.entries<Row>({ subject: { subject: 'Other' }, message: { message: 'Other' }, format: { format: 'branded' }, partner: { contactId: 'noah' }, address: { recipientEmail: 'new@example.com', expectedDeliveryTo: 'new@example.com' }, 'the box': { reviewAfter: false } })) {
  test(`the same request with another ${what} is refused`, async () => { await post(); await refused(post(over), 409, 'request_changed'); assert.equal(mails.length, 1); });
}
test('changed input at the same moment: one is sent, the other refused', async () => {
  engineMs = 20; const all = await Promise.all([post(), post({ subject: 'Other' })]);
  assert.deepEqual(all.map((r) => r.status).sort(), [200, 409]); assert.equal(all.find((r) => r.status === 409)!.body.code, 'request_changed'); assert.equal(mails.length, 1);
});
test('a request id that another email already used is refused', async () => { T.outreachEmail.push({ id: 'e0', userId: 'u1', contactId: 'noah', requestId: EMAIL.requestId, status: 'sent' }); await untouched(() => post(), 409, 'request_changed'); });
for (const how of ['uncertain', 'throws after', 'duplicate'] as const) test(`an unclear send (${how}) is held and never tried again`, async () => {
  mode = how; await refused(post(), 409, 'send_uncertain');
  const tried = mails.length; assert.ok(tried <= 1);
  mode = 'ok'; await refused(post(), 409, 'send_uncertain'); await refused(post(), 409, 'send_uncertain');
  assert.equal(mails.length, tried, 'no second email');
  const r = await receipt(); assert.deepEqual([r.status, r.body.status, r.body.success, r.body.sentAt, r.body.replyReady], [200, 'queued', false, null, false]);
  const row = T.outreachEmail[0]; if (row) await refused(after(row.id), 409, 'send_uncertain'); assert.deepEqual(asked, [], 'no review opens');
});
test('clearly refused: "not sent", saved and given again', async () => {
  mode = 'failed'; await refused(post(), 422, 'send_failed'); mode = 'ok'; await refused(post(), 422, 'send_failed'); await refused(receipt(), 422, 'send_failed');
  assert.equal(mails.length, 1); await refused(after(T.outreachEmail[0].id), 422, 'send_failed');
  assert.equal((await post({ requestId: 'request-0002' })).status, 200, 'a new request may send');
});
test('the receipt is saved as agreed, and the partner history has only the normal line', async () => {
  const { body } = await post(), [row] = T.copilotActionLog; assert.equal(T.copilotActionLog.length, 1); assert.match(row.id, /^first-email-[0-9a-f]{64}$/);
  assert.deepEqual([row.userId, row.conversationId, row.agentId, row.tool, row.outcome, row.params.state, row.params.contactId, row.params.emailId], ['u1', null, 'member', 'first_email_receipt', 'sent', 'sent', 'lena', body.emailId]);
  assert.doesNotMatch(JSON.stringify(row), /Hello/, 'no text of the email'); assert.deepEqual(T.contactActivity.map((a) => [a.contactId, a.type]), [['lena', 'email']]);
});
for (const [how, outcome] of [['failed', 'refused'], [{ skip: 'suppressed' }, 'refused'], ['uncertain', 'uncertain'], ['throws before', 'refused']] as Array<[Mode, string]>) test(`an email that did not go out leaves no line in the partner history: ${JSON.stringify(how)}`, async () => { mode = how; assert.notEqual((await post()).status, 200); assert.deepEqual([T.contactActivity, T.copilotActionLog.map((r) => r.outcome)], [[], [outcome]]); });
/** What a member can write through /api/copilot/log: everything but the id. */
const written = (o: Row = {}, params: Row = {}) => ({ id: 'cmadeupgeneratedid', userId: 'u1', conversationId: null, agentId: 'member', tool: 'first_email_receipt', outcome: 'sent', createdAt: ago(MIN), ...o, params: { requestId: EMAIL.requestId, input: 'x', reviewAfter: true, deliveryTo: 'lena@example.com', intendedTo: 'lena@example.com', sandbox: false, state: 'sent', emailId: 'e0', replyReady: true, contactId: 'lena', ...params } });
test('a receipt that a member wrote counts nowhere and blocks nothing', async () => {
  const forged = written(); T.copilotActionLog.push(structuredClone(forged)); await refused(receipt(), 404, 'not_found');
  T.outreachEmail.push({ id: 'e0', userId: 'u1', contactId: 'lena', sequenceRunId: null, requestId: 'request-0009', recipientEmail: 'lena@example.com', isTest: false, status: 'sent', sentAt: ago(MIN), repliedAt: null, firstClickAt: null, unsubscribedAt: null });
  T.copilotActionLog[0].params.requestId = 'request-0009'; const kept = structuredClone(T.copilotActionLog[0]); await refused(receipt('request-0009'), 404, 'not_found');
  for (const source of ['contact', 'coach']) await untouched(() => after('e0', { source }), 404, 'not_found'); assert.deepEqual(asked, []);
  T.copilotActionLog[0].params.requestId = EMAIL.requestId; T.outreachEmail = []; const sent = await post(); assert.deepEqual([sent.status, mails.length], [200, 1], 'a real send still works');
  assert.deepEqual(await post(), sent); assert.equal(mails.length, 1); assert.deepEqual([T.copilotActionLog.length, T.copilotActionLog[0]], [2, { ...kept, params: { ...kept.params, requestId: EMAIL.requestId } }], 'the written row is not changed');
});
for (const [what, change] of Object.entries<Row>({ "another member's": { userId: 'u2' }, 'another agent': { agentId: 'team-ava' }, 'another tool': { tool: 'browser_click' } })) test(`a row with the right id but ${what} is no receipt`, async () => {
  const { body } = await post(); Object.assign(T.copilotActionLog[0], change); const rows = structuredClone(T.copilotActionLog);
  await refused(receipt(), 404, 'not_found'); await refused(after(body.emailId), 404, 'not_found'); const again = await post(); assert.notEqual(again.status, 200); assert.equal(mails.length, 1, 'nothing is sent'); assert.deepEqual([T.copilotActionLog, asked], [rows, []]);
});
test("another member's receipt for the same request id is a different one", async () => {
  await post(); session = { user: { id: 'u2', email: 'other@example.org' } }; await refused(receipt(), 404, 'not_found'); T.referralContact.push(person({ id: 'mine', userId: 'u2', name: 'Lena Example', email: 'lena@example.com' }));
  assert.equal((await post({ contactId: 'mine' })).status, 200); assert.deepEqual([mails.length, T.copilotActionLog.map((r) => r.userId)], [2, ['u1', 'u2']]);
});
for (const how of ['ok', 'uncertain', 'failed'] as const) test(`the partner was deleted after the email (${how}): never sent again, and no review opens`, async () => {
  mode = how; const first = await post(), emailId = T.outreachEmail[0].id; T.referralContact = T.referralContact.filter((c) => c.id !== 'lena'); T.outreachEmail[0].contactId = null; T.contactActivity = []; mode = 'ok';
  assert.deepEqual(await post(), first, 'the same first answer'); if (how === 'ok') assert.deepEqual(await receipt(), first); else if (how === 'uncertain') assert.equal((await receipt()).body.status, 'queued');
  await refused(post({ requestId: 'request-0002' }), 404, 'not_found'); for (const source of ['contact', 'coach']) await refused(after(emailId, { source }), 404, 'not_found');
  assert.deepEqual([mails.length, asked, T.copilotMessage], [1, [], []]);
});
test('the partner now belongs to someone else: no review opens', async () => { const { body } = await post(); lena().userId = 'u2'; await refused(after(body.emailId), 404, 'not_found'); assert.deepEqual(asked, []); });
test('sent, but a later note failed: still sent', async () => { mode = 'throws when sent'; const r = await post(); assert.deepEqual([r.status, r.body.status, mails.length], [200, 'sent', 1], JSON.stringify(r)); });
test('stopped before anything left: a clear "not sent"', async () => { mode = 'throws before'; await refused(post(), 500, 'failed'); mode = 'ok'; await refused(post(), 500, 'failed'); assert.equal(mails.length, 0); });
test('the app stops in the middle: held, and not sent again', async () => {
  await post(); T.copilotActionLog[0].params.state = 'sending'; T.copilotActionLog[0].createdAt = ago(20 * MIN); Object.assign(T.outreachEmail[0], { status: 'queued', sentAt: null });
  await refused(post(), 409, 'send_uncertain'); assert.equal(mails.length, 1);
});
test('a second click does not wait forever', async () => { engineMs = 600; const first = post(); await new Promise((d) => setTimeout(d, 50)); await refused(post(), 409, 'send_uncertain'); assert.equal((await first).status, 200); assert.equal((await post()).status, 200); assert.equal(mails.length, 1); });
test('the result cannot be saved after sending: unclear, and readable later', async () => {
  const create = tables.outreachEmail.update; (tables.outreachEmail as Row).update = async (a: Row) => { const r = await create(a); down = ['copilotActionLog']; return r; };
  try { await refused(post(), 409, 'send_uncertain'); } finally { (tables.outreachEmail as Row).update = create; }
  down = []; assert.equal((await post()).body.status, 'sent'); assert.equal((await receipt()).body.replyReady, false, 'nobody knows, so no'); assert.equal(mails.length, 1);
});
for (const [reason, status] of [['suppressed', 422], ['no_address', 422], ['no_sender_name', 422], ['recently_emailed', 422], ['daily_cap', 429], ['monthly_cap', 429]] as const) test(`not allowed: ${reason}`, async () => {
  mode = { skip: reason }; const r = await refused(post(), status, reason); assert.equal(r.body.reason, reason);
  mode = 'ok'; assert.deepEqual(await post(), r, 'the same request keeps its first answer'); assert.equal(mails.length, 0);
});

// ── 4. Only where the member was shown ──
test('GET shows the mode and the inbox', async () => {
  const get = async () => (await call(mail, 'GET', '/api/referral-contacts/send-outreach')).body;
  assert.deepEqual(await get(), { sandbox: false, deliveryTo: null }); sandbox = true; assert.deepEqual(await get(), { sandbox: true, deliveryTo: 'maya@example.org' });
});
test('the saved address changed', async () => { lena().email = 'moved@example.com'; await untouched(() => post(), 409, 'saved_email_changed'); });
test('the saved address changes at the last moment', async () => {
  // Another tab saves a new address after the first checks, right before the member's row is locked.
  const start = db.$transaction; db.$transaction = async (work: any) => { lena().email = 'moved@example.com'; return start(work); };
  try { await refused(post(), 409, 'saved_email_changed'); } finally { db.$transaction = start; }
  assert.deepEqual([lena().email, mails, T.copilotActionLog], ['moved@example.com', [], []]);
});
test('another destination than shown', () => untouched(() => post({ expectedDeliveryTo: 'elsewhere@example.com' }), 409, 'destination_changed'));
test('test mode was turned on', async () => { sandbox = true; await untouched(() => post(), 409, 'mode_changed'); });
test('test mode was turned off', async () => { await untouched(() => post(TESTMAIL), 409, 'mode_changed'); });
test("test mode, but the member's inbox changed", async () => { sandbox = true; await untouched(() => post({ ...TESTMAIL, expectedDeliveryTo: 'old@example.org' }), 409, 'destination_changed'); });
for (const bad of ['', 'lena', 'lena@example', 'a b@example.com', null, 7, ['lena@example.com']]) test(`invalid address ${JSON.stringify(bad)} is never replaced by the saved one`, () => untouched(() => post({ recipientEmail: bad }), 400, 'invalid_email'));
test('a new address is saved with the email', async () => {
  const r = await post({ recipientEmail: 'New@example.com', expectedDeliveryTo: 'new@example.com' });
  assert.deepEqual([r.status, r.body.intendedTo, lena().email, mails[0].to], [200, 'new@example.com', 'new@example.com', 'new@example.com']);
});
test('a partner without an address', async () => { lena().email = null; await untouched(() => post(), 409, 'saved_email_changed'); assert.equal((await post({ expectedSavedEmail: null })).status, 200); assert.equal(lena().email, 'lena@example.com'); });
test('a refused email leaves the saved address as it was', async () => { mode = { skip: 'no_address' }; await refused(post({ recipientEmail: 'new@example.com', expectedDeliveryTo: 'new@example.com' }), 422, 'no_address'); assert.equal(lena().email, 'lena@example.com'); });
test('test mode: only to the member, and said so', async () => {
  sandbox = true; const { body } = await post(TESTMAIL);
  assert.deepEqual([body.status, body.sandbox, body.intendedTo, body.deliveryTo], ['test', true, 'lena@example.com', 'maya@example.org']); assert.deepEqual(mails.map((m) => m.to), ['maya@example.org']);
});
test('a sample partner', async () => { lena().isSample = true; await untouched(() => post(), 422, 'sample'); });
for (const [what, body] of Object.entries<unknown>({
  'old form without a request': { contactId: 'lena', recipientEmail: 'lena@example.com', subject: 'Hello', message: 'Hello Lena' }, 'broken JSON': '{', list: [], 'follow-up id': { ...EMAIL, requestId: 'seq:run-1234:0' }, 'short id': { ...EMAIL, requestId: 'a' },
  'no subject': { ...EMAIL, subject: ' ' }, 'no message': { ...EMAIL, message: '' }, 'contact as a condition': { ...EMAIL, contactId: { in: ['lena'] } }, 'mode as text': { ...EMAIL, expectedSandbox: 'false' }, 'box missing': { ...EMAIL, reviewAfter: undefined }, 'saved address missing': { ...EMAIL, expectedSavedEmail: undefined }, 'unknown format': { ...EMAIL, format: 'fancy' },
})) test(`bad input: ${what}`, () => untouched(() => call(mail, 'POST', '/api/referral-contacts/send-outreach', body), 400, 'bad_input'));

// ── 5. Preparing a review ──
test('a review from the picker: a waiting message, and nothing else', async () => {
  const before = structuredClone(T.referralContact), r = await ask();
  assert.equal(r.status, 200, JSON.stringify(r)); assert.deepEqual([r.body.status, r.body.preview.emails.length, Object.keys(r.body).sort()], ['pending', 3, ['messageId', 'preview', 'status']]);
  assert.deepEqual([T.followUpSequenceRun, T.referralContact, T.contactActivity, mails], [[], before, [], []]);
  const [message] = T.copilotMessage, action = message.meta.pendingAction, talk = T.copilotConversation.find((c) => c.id === message.conversationId)!;
  assert.deepEqual([message.id, talk.userId, talk.agentId, message.role, message.content], [r.body.messageId, 'u1', 'team-maildred', 'assistant', '3 emails to Lena Example']);
  assert.deepEqual([action.tool, action.status, action.payload.plan.contactId, action.payload.source], ['np_start_followups', 'pending', 'lena', 'picker']);
  assert.deepEqual(asked, [['prepareFollowups', { userId: 'u1', contactId: 'lena', sequenceId: 'main', baseUrl: 'https://test.example' }]]);
});
test('the same review again, also at the same moment, is one message', async () => {
  const all = await Promise.all([ask(), ask(), ask()]); for (const r of all) assert.deepEqual([r.status, r.body.messageId], [200, all[0].body.messageId], JSON.stringify(r));
  assert.equal(T.copilotMessage.length, 1); T.copilotMessage[0].meta.pendingAction.status = 'cancelled';
  const again = await ask(); assert.deepEqual([again.body.messageId, again.body.status], [all[0].body.messageId, 'cancelled']); await refused(ask({ contactId: 'noah' }), 409, 'request_changed');
});
test("the member's newest conversation with Maildred is used", async () => { T.copilotConversation.push({ id: 'a', userId: 'u1', agentId: 'team-maildred', updatedAt: ago(9) }, { id: 'b', userId: 'u1', agentId: 'team-maildred', updatedAt: ago(1) }, { id: 'c', userId: 'u1', agentId: 'team-ava', updatedAt: ago(0) }); await ask(); assert.equal(T.copilotMessage[0].conversationId, 'b'); });
for (const source of ['contact', 'coach']) test(`a review after the first email (${source}) holds only the later ones`, async () => {
  const sent = (await post()).body, r = await after(sent.emailId, { source });
  assert.equal(r.status, 200, JSON.stringify(r)); assert.equal(r.body.preview.emails.length, 2); assert.equal(r.body.status, 'pending', 'the first email approves nothing');
  assert.deepEqual(asked[0][1].afterEmail, { id: sent.emailId, sentAt: new Date(sent.sentAt) }); assert.deepEqual([T.followUpSequenceRun, lena().nextFollowUpAt], [[], null]);
  assert.deepEqual(T.copilotMessage[0].meta.pendingAction.payload.receipt, { id: sent.emailId, sentAt: sent.sentAt, sandbox: false });
});
const afterBad: Array<[string, (emailId: string) => void, number, string, Row?]> = [
  ['the box was not ticked', () => {}, 422, 'review_not_requested', { reviewAfter: false }],
  ['the address changed', () => { lena().email = 'moved@example.com'; }, 409, 'email_changed'],
  ['replies do not arrive (platform)', () => {}, 422, 'no_reply_address'],
  ['the partner replied', () => { T.outreachEmail[0].repliedAt = new Date(); }, 422, 'ended'],
  ['the partner clicked', () => { T.outreachEmail[0].firstClickAt = new Date(); }, 422, 'ended'],
  ['the partner opted out', () => { T.outreachEmail[0].unsubscribedAt = new Date(); }, 422, 'ended'],
  ['marked as replied', () => { lena().repliedAt = new Date(Date.now() + 1000); }, 422, 'ended'],
  ['a newer email was sent', () => { T.outreachEmail.push({ ...T.outreachEmail[0], id: 'e9', sentAt: new Date(Date.now() + 1000) }); }, 409, 'newer_email'],
  ['an email of a sequence', () => { T.outreachEmail[0].sequenceRunId = 'run'; }, 404, 'not_found'],
  ['an email without a request from this form', () => { T.copilotActionLog = []; }, 404, 'not_found'],
  ['the default is gone', () => { T.outreachSequence = []; }, 422, 'no_sequence'],
  ['two defaults', () => { T.outreachSequence.push({ ...T.outreachSequence[0], id: 'second' }); }, 422, 'no_sequence'],
  ['the default is switched off', () => { T.outreachSequence[0].isActive = false; }, 422, 'no_sequence'],
];
for (const [what, change, status, code, over] of afterBad) test(`no review after the first email: ${what}`, async () => {
  if (code === 'no_reply_address') inbound = false;
  const { body } = await post(over); change(body.emailId); await refused(after(body.emailId), status, code); assert.deepEqual([asked, T.copilotMessage], [[], []]);
});
test('replies: the own mailbox does not need the platform address', async () => { inbound = false; const { body } = await post(); assert.equal(body.replyReady, false); T.outreachEmail = []; T.copilotActionLog = []; provider = 'mailgun'; assert.equal((await post()).body.replyReady, true); replies = false; assert.equal((await post({ requestId: 'request-0003' })).body.replyReady, false); });
test("another partner's email, a member's own sequence, and a missing email", async () => {
  const { body } = await post(); await refused(after(body.emailId, { contactId: 'noah' }), 404, 'not_found'); await refused(after('missing'), 404, 'not_found');
  T.outreachSequence.push({ id: 'own', userId: 'u1', name: 'Mine', isSystem: false, isDefault: false, isActive: true, steps: STEPS }); await refused(after(body.emailId, { sequenceId: 'own' }), 422, 'no_sequence');
});
test('a test email opens a review only while test mode is on', async () => {
  sandbox = true; const { body } = await post(TESTMAIL); T.outreachEmail[0].firstClickAt = new Date();
  assert.equal((await after(body.emailId)).status, 200, 'the member clicked, not the partner'); assert.equal(T.copilotMessage[0].meta.pendingAction.payload.receipt.sandbox, true);
  sandbox = false; await refused(after(body.emailId, { requestId: 'review-0002' }), 409, 'mode_changed');
});
for (const [code, status] of [['no_contact', 404], ['already_running', 409], ['opted_out', 422], ['recently_emailed', 422], ['no_sequence', 422], ['missing_email', 422], ['plan_limit', 429]] as const) test(`cannot be prepared: ${code}`, async () => { prepared = { ok: false, code, error: 'Lena Example is not ready.' }; await untouched(() => ask(), status, code); assert.equal((await ask()).body.error, 'Lena Example is not ready.', 'the sentence is not changed'); });
for (const [code, status] of [['no_sender', 404], ['no_run', 404], ['unsupported_sequence', 422], ['no_sender_name', 422], ['steps', 422], ['merge_fields', 422], ['compliance', 422], ['sample', 422], ['invalid_email', 422], ['bounced', 422], ['ended', 422]] as const) test(`cannot be prepared: ${code}`, async () => { prepared = { ok: false, code, error: 'A sentence.' }; await untouched(() => ask(), status, code); });
for (const code of ['added_later', 'toString', '']) for (const error of ['A sentence.', '']) test(`an unknown code is a clear refusal, never a success: ${JSON.stringify([code, error])}`, async () => {
  prepared = { ok: false, code, error }; const before = structuredClone(T), r = await ask(); assert.deepEqual([r.status, r.body], [422, { code: code || 'failed', error: error || 'These emails could not be prepared, and nothing was sent. Reload the page and try again.' }]); assert.deepEqual(T, before);
});
const realProblems: Array<[string, () => void, number, string]> = [
  ['no address', () => { lena().email = null; }, 422, 'missing_email'], ['a sample', () => { lena().isSample = true; }, 422, 'sample'], ['emailed yesterday', () => { T.outreachEmail.push({ id: 'e0', userId: 'u1', contactId: 'lena', recipientEmail: 'lena@example.com', isTest: false, status: 'sent', sentAt: ago(DAY) }); }, 422, 'recently_emailed'],
  ['already running', () => { T.followUpSequenceRun.push(oldRun({ status: 'active' })); }, 409, 'already_running'], ['no name', () => { T.user[0].name = ''; }, 422, 'no_sender_name'], ['opted out', () => { T.outreachEmail.push({ id: 'e0', userId: 'u1', contactId: 'lena', recipientEmail: 'lena@example.com', isTest: false, status: 'sent', unsubscribedAt: ago(DAY) }); }, 422, 'opted_out'],
  ['unknown sequence', () => { T.outreachSequence = []; }, 422, 'no_sequence'], ['a bounce', () => { T.outreachEmail.push({ id: 'e0', userId: 'u1', contactId: 'noah', recipientEmail: 'lena@example.com', status: 'bounced' }); }, 422, 'bounced'],
];
for (const [what, change, status, code] of realProblems) test(`cannot be prepared, asked for real: ${what}`, async () => {
  change(); await untouched(() => ask(), status, code); assert.deepEqual(log, []);
});
for (const [what, over] of Object.entries<Row>({ 'a list of partners': { contactId: ['lena'] }, contactIds: { contactIds: ['lena'] }, steps: { steps: STEPS }, 'an override': { overrideRecent: true }, 'unknown source': { source: 'bulk' }, 'no first email': { source: 'contact' }, 'a first email for the picker': { initialEmailId: 'e1' }, 'no request': { requestId: null }, 'a run for the picker': { fromRunId: 'old' } })) test(`bad review input: ${what}`, () => untouched(() => ask(over), 400, 'bad_input'));

// ── The emails that are left after a stop ──
test('the remaining emails', async () => {
  T.followUpSequenceRun.push(oldRun()); const before = structuredClone(T.followUpSequenceRun), r = await remaining();
  assert.equal(r.status, 200, JSON.stringify(r)); assert.deepEqual([r.body.status, r.body.preview.emails.length], ['pending', 2]); assert.deepEqual(asked, [['prepareRemaining', { userId: 'u1', runId: 'old', baseUrl: 'https://test.example' }]]);
  assert.deepEqual([T.followUpSequenceRun, T.copilotMessage[0].meta.pendingAction.payload.fromRunId], [before, 'old']); assert.equal((await remaining()).body.messageId, r.body.messageId); assert.equal(T.copilotMessage.length, 1);
});
const attempt = (o: Row = {}) => ({ id: 'e1', userId: 'u1', contactId: 'lena', sequenceRunId: 'old', stepIndex: 1, status: 'queued', isTest: false, sentAt: null, firstClickAt: null, createdAt: ago(DAY), ...o });
for (const [what, run, row, status, code] of [
  ['still running', { status: 'active' }, null, 409, 'not_stopped'], ['paused', { status: 'paused' }, null, 409, 'not_stopped'], ['canceled on the older screen', { status: 'cancelled' }, null, 409, 'not_stopped'], ['an attempt just under 15 minutes old', {}, { age: 15 * MIN - 5000 }, 409, 'send_uncertain'],
  ['all sent', { currentStep: 3 }, null, 422, 'nothing_left'], ['the last email is unclear', { currentStep: 2 }, { stepIndex: 2 }, 422, 'nothing_left'], ['a reply', { stoppedReason: 'replied' }, null, 422, 'ended'], ['an opt-out', { stoppedReason: 'unsubscribed' }, null, 422, 'ended'],
] as Array<[string, Row, Row | null, number, string]>) test(`the remaining emails: ${what}`, async () => { T.followUpSequenceRun.push(oldRun(run)); if (row) { const { age = DAY, ...rest } = row; T.outreachEmail.push(attempt({ createdAt: ago(age), ...rest })); } await untouched(() => remaining(), status, code); });
test('the remaining emails after an unclear one, just over 15 minutes: it is not offered again', async () => { T.followUpSequenceRun.push(oldRun({ pausedReason: 'send_uncertain' })); T.outreachEmail.push(attempt({ createdAt: ago(15 * MIN + 1000) })); const r = await remaining(); assert.deepEqual([r.status, r.body.preview.emails.map((e: Row) => e.subject)], [200, ['Subject 3']]); assert.ok(Date.parse(r.body.preview.emails[0].plannedFor) >= Date.now() + 13 * DAY, 'its quiet period counts'); });
for (const [what, approvedFor] of [['the quiet period decides', 5], ['never earlier than the date the member approved', 25]] as const) test(`the remaining emails when only the separate first email went out: the date moves, and nothing is blocked (${what})`, async () => {
  const first = ago(3 * DAY), began = ago(3 * DAY - MIN), planned = new Date(Date.now() + approvedFor * DAY);
  const approved = { ...planFor('lena', STEPS.slice(1)), approvedAt: began.toISOString(), review: { after: { emailId: 'first', sentAt: first.toISOString() }, plannedFor: [planned, new Date(planned.getTime() + 5 * DAY)].map((d) => d.toISOString()) } };
  T.followUpSequenceRun.push(oldRun({ currentStep: 0, createdAt: began, nextSendAt: null, stepHistory: [{ approved }] })); T.outreachEmail.push(attempt({ id: 'first', sequenceRunId: null, stepIndex: null, recipientEmail: 'lena@example.com', status: 'sent', sentAt: first, createdAt: first }));
  const r = await remaining(); assert.deepEqual([r.status, r.body.preview?.emails.map((e: Row) => e.subject)], [200, ['Subject 2', 'Subject 3']], JSON.stringify(r.body));
  const date = Date.parse(r.body.preview.emails[0].plannedFor); assert.ok(date >= first.getTime() + 14 * DAY, 'after the quiet period'); assert.ok(date >= planned.getTime(), 'not before the approved date');
});
test('the remaining emails after a refused one: it comes first', async () => { T.followUpSequenceRun.push(oldRun({ pausedReason: 'send_failed' })); T.outreachEmail.push(attempt({ status: 'failed' })); assert.deepEqual((await remaining()).body.preview.emails.map((e: Row) => e.subject), ['Subject 2', 'Subject 3']); });
test('the remaining emails were already taken over by newer follow-ups', async () => { T.followUpSequenceRun.push(oldRun(), oldRun({ id: 'new', status: 'completed', createdAt: ago(DAY) })); await untouched(() => remaining(), 422, 'nothing_left'); });
for (const extra of ['contactId', 'sequenceId', 'initialEmailId', 'steps']) test(`the remaining emails with ${extra} are refused`, async () => { T.followUpSequenceRun.push(oldRun()); await untouched(() => remaining({ [extra]: 'lena' }), 400, 'bad_input'); });

// ── Reading ──
test('GET one review: waiting, kept and started', async () => {
  const { messageId } = (await ask()).body, get = () => call(followups, 'GET', `/api/outreach/followups?messageId=${messageId}`), action = () => T.copilotMessage[0].meta.pendingAction;
  let r = await get(); assert.deepEqual([r.status, r.body.status, r.body.preview, 'runId' in r.body], [200, 'pending', action().preview, false]);
  replies = false; r = await get(); assert.equal(r.body.preview.blocked.code, 'no_reply_address', "today's problem"); assert.deepEqual(r.body.preview.emails, action().preview.emails, 'the same text and dates');
  action().status = 'cancelled'; r = await get(); assert.deepEqual([r.body.status, r.body.preview.blocked], ['cancelled', null]);
  Object.assign(action(), { status: 'executed', runId: 'r7' }); r = await get(); assert.deepEqual([r.body.status, r.body.runId], ['executed', 'r7']);
  action().tool = 'np_send_outreach'; await refused(get(), 404, 'not_found');
});
test('GET by run and POST seen stay as they were', async () => {
  T.followUpSequenceRun.push(oldRun(), oldRun({ id: 'more' }), oldRun({ id: 'r2', userId: 'u2' })); assert.deepEqual((await call(followups, 'GET', '/api/outreach/followups?runId=old')).body.runs.map((r: Row) => r.runId), ['old']); assert.deepEqual((await call(followups, 'POST', '/api/outreach/followups', { runId: 'old', action: 'seen' })).body, { ok: true });
  await refused(call(followups, 'POST', '/api/outreach/followups', { runId: 'r2', action: 'seen' }), 404, 'not_found'); await refused(call(followups, 'POST', '/api/outreach/followups', 'null'), 400, 'bad_input'); session = null; await refused(call(followups, 'GET', '/api/outreach/followups'), 401, 'signed_out');
});
test('the list keeps its fields and names the default', async () => {
  T.followUpSequenceRun.push(oldRun()); const body = await list(); assert.deepEqual(Object.keys(body).sort(), ['defaultSequence', 'defaultSteps', 'reviews', 'runs', 'sequences']);
  assert.deepEqual(body.defaultSequence, { sequenceId: 'main', name: 'Introduction' }); assert.deepEqual(body.runs[0].contact, { id: 'lena', name: 'Lena Example', email: 'lena@example.com', practiceName: 'Example Clinic', stage: 'to_contact' });
  assert.deepEqual([body.runs[0].sequenceName, body.sequences.length, body.defaultSteps.length], ['Introduction', 1, 4]); assert.equal((await list('?status=active')).runs.length, 0);
  T.outreachSequence.push({ ...T.outreachSequence[0], id: 'second' }); assert.equal((await list()).defaultSequence, null); T.outreachSequence = []; assert.equal((await list()).defaultSequence, null); assert.deepEqual(T.outreachSequence, [], 'none is created');
  session!.user.previewActor = 'free_new_user'; const preview = await list(); assert.deepEqual([preview.runs, preview.reviews, preview.defaultSequence], [[], [], null]);
});
const SOON = new Date(Date.now() + DAY);
for (const [what, over, hold, canResume] of [
  ['good', {}, null, true], ['running', { status: 'active', pausedReason: null }, null, false], ['no approval', { stepHistory: [] }, 'approval_missing', false], ['steps without approval', { stepHistory: [{ approved: { steps: STEPS } }] }, 'approval_missing', false],
  ['another address', { status: 'active', pausedReason: null, address: 'moved@example.com' }, 'email_changed', false], ['paused for the address', { pausedReason: 'email_changed' }, 'email_changed', false],
  ['the sender changed', { pausedReason: 'review_changed' }, 'review_changed', false], ['the engine found no approval', { pausedReason: 'approval_missing' }, 'approval_missing', false], ['no name', { pausedReason: 'no_sender_name' }, null, true], ['no practice address', { pausedReason: 'no_address' }, null, true],
  ['unclear', { pausedReason: 'send_uncertain' }, 'send_uncertain', false], ['failed', { pausedReason: 'send_failed', stepHistory: [] }, 'send_failed', false], ['stopped without approval', { status: 'stopped', pausedReason: null, stepHistory: [] }, null, false],
] as Array<[string, Row, string | null, boolean]>) test(`the list, hold: ${what}`, async () => {
  const { address, ...run } = over; T.followUpSequenceRun.push(oldRun({ status: 'paused', pausedReason: 'member', nextSendAt: SOON, ...run })); if (address) lena().email = address;
  const [r] = (await list()).runs; assert.deepEqual([r.holdReason, r.canResume, r.nextSendAt], [hold, canResume, hold ? null : SOON.toISOString()]);
});
for (const [what, over, want, row] of [
  ['stopped by the member', {}, true], ['after a refused email', { pausedReason: 'send_failed' }, true, { status: 'failed' }], ['after an unclear email, more left', { pausedReason: 'send_uncertain' }, true, {}], ['after an unclear last email', { pausedReason: 'send_uncertain', currentStep: 2 }, false, { stepIndex: 2 }],
  ['after a refused last email', { pausedReason: 'send_failed', currentStep: 2 }, true, { status: 'failed', stepIndex: 2 }], ['all sent', { currentStep: 3 }, false], ['running', { status: 'active' }, false], ['paused', { status: 'paused', pausedReason: 'member' }, false], ['finished', { status: 'completed' }, false], ['canceled', { status: 'cancelled' }, false],
  ['no approval', { stepHistory: [] }, true], ['no approval and no sequence', { stepHistory: [], sequenceId: 'gone' }, false], ['a reply', { stoppedReason: 'replied' }, false], ['an opt-out', { stoppedReason: 'unsubscribed' }, false], ['asked to stop', { stoppedReason: 'asked_to_stop' }, false], ['a stage change', { stoppedReason: 'stage_moved' }, false],
  ['a click', { stoppedReason: 'clicked' }, false], ['a click after the stop', {}, false, { status: 'sent', stepIndex: 0, sentAt: ago(2 * DAY), firstClickAt: ago(DAY) }], ['another stage since', { stage: 'partner' }, false],
] as Array<[string, Row, boolean, Row?]>) test(`the list, remaining emails: ${what}`, async () => {
  const { stage, ...run } = over; T.followUpSequenceRun.push(oldRun(run)); if (stage) lena().stage = stage; if (row) T.outreachEmail.push(attempt(row));
  assert.equal((await list()).runs[0].canReviewRemaining, want); if (over.status !== 'completed') assert.equal((await remaining()).status === 200, want, 'the button and the request agree');
});
test('the list, remaining emails: a later reply, or newer follow-ups', async () => {
  T.followUpSequenceRun.push(oldRun()); lena().repliedAt = ago(DAY); assert.equal((await list()).runs[0].canReviewRemaining, false); lena().repliedAt = ago(9 * DAY); assert.equal((await list()).runs[0].canReviewRemaining, true);
  T.followUpSequenceRun.push(oldRun({ id: 'new', status: 'completed', createdAt: ago(DAY) })); assert.deepEqual((await list()).runs.map((r: Row) => r.canReviewRemaining), [false, false]);
});
test('the list: reviews that never started', async () => {
  const first = (await ask()).body.messageId; T.copilotMessage[0].createdAt = ago(9 * MIN); const noah = (await ask({ contactId: 'noah', requestId: 'review-0002' })).body.messageId, one = (m: string, name: string, status: string) => ({ messageId: m, contactId: name.toLowerCase(), contactName: `${name} Example`, practiceName: 'Example Clinic', status });
  assert.deepEqual((await list()).reviews, [one(noah, 'Noah', 'pending'), one(first, 'Lena', 'pending')]);
  T.copilotMessage[0].meta.pendingAction.status = 'cancelled'; assert.deepEqual((await list()).reviews[1], one(first, 'Lena', 'kept'));
  const names = async () => (await list()).reviews.map((r: Row) => r.messageId);
  T.copilotMessage[0].meta.pendingAction.status = 'executing'; assert.deepEqual(await names(), [noah]); T.copilotMessage[0].meta.pendingAction.status = 'pending';
  const newer = (await ask({ requestId: 'review-0003' })).body.messageId; assert.deepEqual((await names()).sort(), [newer, noah].sort(), 'the older one was replaced');
  lena().email = 'moved@example.com'; assert.deepEqual(await names(), [noah]);
  T.followUpSequenceRun.push(oldRun({ contactId: 'noah', status: 'active' })); assert.deepEqual(await names(), []);
});
test('the list: which review started a run', async () => { const { messageId } = (await ask()).body; Object.assign(T.copilotMessage[0].meta.pendingAction, { status: 'executed', runId: 'old' }); T.followUpSequenceRun.push(oldRun(), oldRun({ id: 'chat' })); assert.deepEqual((await list()).runs.map((r: Row) => r.reviewMessageId).sort(), [null, messageId].sort()); assert.deepEqual((await list()).reviews, []); });
test("the list never shows another member's partner", async () => { T.followUpSequenceRun.push(oldRun({ contactId: 'theirs' })); const [r] = (await list()).runs; assert.deepEqual([r.contact, r.canReviewRemaining], [null, false]); });

// ── 8. Database down: one plain sentence, and a log with only a code ──
for (const [what, go] of Object.entries<() => Promise<{ status: number; body: Row }>>({ 'sending': () => post(), 'preparing': () => ask(), 'reading a receipt': () => receipt(), 'the list': () => call(sequences, 'GET', '/api/follow-up-sequences'), 'reading a review': () => call(followups, 'GET', '/api/outreach/followups?messageId=m1') })) test(`database down: ${what}`, async () => {
  down = Object.keys(tables).filter((n) => n !== 'user'); await refused(go(), 500, 'failed'); assert.equal(log.length, 1); assert.match(log[0], /P1001/); assert.deepEqual(mails, []);
});

(async () => {
  const realError = console.error; console.error = (...a: unknown[]) => { log.push(a.map((x) => (typeof x === 'string' ? x : inspect(x, { depth: 9 }))).join(' ')); };
  const failed: string[] = [];
  const only = process.env.ONLY; let ran = 0;
  for (const [name, fn] of tests) { if (only && !name.includes(only)) continue; ran++; try { await fn(); } catch (e) { failed.push(`${name}: ${String((e as Error).message).split('\n').slice(0, 12).join(' ')}`); } }
  console.error = realError;
  for (const f of failed) console.log(`FAIL ${f}`);
  console.log(`follow-up review: ${ran - failed.length} of ${ran} passed`);
  process.exit(failed.length ? 1 : 0);
})();
