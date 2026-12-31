import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
const testRequire = createRequire(__filename);

// The real confirm route, shared follow-up code and send engine. The database, sign-in and both email senders are made up.
type Row = Record<string, any>;
process.env.NEXTAUTH_URL = 'https://app.example';
process.env.NOTIF_ID_REFERRAL_OUTREACH_EMAIL = 'made-up';
process.env.ABACUSAI_API_KEY = 'made-up';
process.env.MAILGUN_API_KEY = 'made-up';
const DAY = 86_400_000, MIN = 60_000;
const ago = (ms: number) => new Date(Date.now() - ms);

// ---------- made-up database ----------
let T: Record<string, Row[]> = {}, serial = 0;
/** Called before each write, as "table.method". It can throw, or change something at that moment. */
let beforeWrite: (name: string, data: Row) => void = () => {};
const plain = (v: unknown) => (v instanceof Date ? v.getTime() : v ?? null);
const low = (v: unknown) => String(v ?? '').toLowerCase();
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, v]) => {
    if (v === undefined) return true;
    if (key === 'OR') return v.some((x: Row) => matches(row, x));
    if (key === 'conversation') return v.userId === row.userId;
    const r = row[key] ?? null;
    if (v === null || typeof v !== 'object' || v instanceof Date) return plain(r) === plain(v);
    return Object.entries(v as Row).every(([op, x]) => {
      if (op === 'mode') return true;
      if (op === 'in') return x.includes(r);
      if (op === 'notIn') return !x.includes(r);
      if (op === 'not') return plain(r) !== plain(x);
      if (op === 'gte') return r !== null && plain(r)! >= plain(x)!;
      if (op === 'startsWith') return String(r).startsWith(x);
      if (op === 'equals') return v.mode ? low(r) === low(x) : JSON.stringify(r) === JSON.stringify(x);
      throw new Error(`The made-up database does not know "${op}"`);
    });
  });
}
function table(name: string) {
  const rows = () => (T[name] ??= []);
  const find = ({ where, orderBy }: Row) => {
    const out = rows().filter((r) => matches(r, where));
    if (orderBy) { const [k, dir] = Object.entries(orderBy)[0]; out.sort((x, y) => (dir === 'desc' ? -1 : 1) * (Number(plain(x[k])) - Number(plain(y[k])))); }
    return out;
  };
  const write = (method: string, data: Row) => beforeWrite(`${name}.${method}`, data);
  return {
    findFirst: async (a: Row) => structuredClone(find(a)[0] ?? null),
    findUnique: async (a: Row) => structuredClone(find(a)[0] ?? null),
    findMany: async (a: Row = {}) => structuredClone(find(a)),
    count: async (a: Row) => find(a).length,
    create: async ({ data }: Row) => { write('create', data); const r = { id: `${name}-${++serial}`, createdAt: new Date(), ...structuredClone(data) }; rows().push(r); return structuredClone(r); },
    update: async ({ where, data }: Row) => { write('update', data); const r = find({ where })[0]; if (!r) throw new Error('Record not found'); return structuredClone(Object.assign(r, structuredClone(data))); },
    updateMany: async ({ where, data }: Row) => { write('updateMany', data); const f = find({ where }); f.forEach((r) => Object.assign(r, structuredClone(data))); return { count: f.length }; },
  };
}
const NAMES = ['user', 'referralContact', 'followUpSequenceRun', 'outreachEmail', 'outreachReply', 'outreachSequence', 'contactActivity', 'copilotMessage', 'emailSuppression', 'adminConfig', 'contactEnrichmentField'];
const db: Row = Object.fromEntries(NAMES.map((n) => [n, table(n)]));
db.$queryRaw = async () => [];
// Like the row lock on the member: one transaction at a time, and a failed one leaves nothing behind.
let queue: Promise<unknown> = Promise.resolve();
db.$transaction = (work: any) => {
  const turn = queue.then(async () => { const before = structuredClone(T); try { return await work(db); } catch (e) { T = before; throw e; } });
  queue = turn.catch(() => {});
  return turn;
};

// ---------- made-up senders ----------
type Sent = { via: 'mailgun' | 'platform'; to: string; subject: string; text: string };
let sent: Sent[] = [], calls: string[] = [], signals: unknown[] = [];
type Answer = () => Response | Promise<Response>;
const json = (status: number, body: unknown): Answer => () => new Response(JSON.stringify(body), { status });
const OK = { mailgun: json(200, { id: '<made-up@example>' }), platform: json(200, { success: true }) };
let answers: { mailgun: Answer; platform: Answer };
/** Something that happens while an email is on its way. */
let during: () => void | Promise<void> = () => {};
global.fetch = (async (url: string, init: Row) => {
  const via = String(url).includes('mailgun') ? 'mailgun' as const : 'platform' as const;
  calls.push(via); signals.push(init.signal);
  await during();
  const response = await answers[via]();
  const body = via === 'mailgun' ? Object.fromEntries(new URLSearchParams(init.body)) : JSON.parse(init.body);
  if (response.ok) sent.push({ via, to: body.to ?? body.recipient_email, subject: body.subject, text: body.html ?? body.body });
  return response;
}) as any;

let session: Row | null, mailbox: string | null, inboundLive: boolean, allowedAgain: boolean;
const loader = Module as unknown as { _load: (id: string, ...rest: any[]) => any };
const original = loader._load;
const stubs: Row = {
  '@/lib/db': { prisma: db }, '@/auth': { auth: async () => session },
  '@/lib/ai-team/execution-ledger': { appendExecutionEvent: async () => {} },
  '@/lib/ai-team/website-actions': { ownAuthor: async () => ({}) },
  '@/lib/outreach-mailbox/provision': { resolveSendingDomainForUser: async () => (mailbox ? { ok: true, fromAddress: mailbox, mailgunDomain: 'mg.example', apiBaseUrl: 'https://mailgun.example' } : { ok: false, reason: 'no_mailbox' }) },
  '@/lib/np-inbox/mailbox': { getNpMailbox: async () => ({ live: true, address: mailbox }), getNpMessage: async () => null },
  '@/lib/np-inbox/reply': { sendNpReply: async () => ({ ok: false }) },
  '@/lib/outreach/reply-address': { inboundMailLive: async () => inboundLive, replyToFor: async (_u: string, id: string, own: string) => (inboundLive ? `replies+${id}@app.example` : own), taggedAddress: () => '' },
  '@/lib/outreach/allow-again': { isAllowedAgain: async () => allowedAgain },
  '@/lib/coref/verify': { verifyEmailForSend: async () => ({ ok: true }) },
  '@/lib/enrichment/queue': {}, '@/lib/enrichment/config': {},
};
loader._load = function (id, ...rest) { return id in stubs ? stubs[id] : original.call(this, id, ...rest); };
const F = testRequire('../lib/outreach/followups');
const S = testRequire('../lib/outreach/send');
const Q = testRequire('../lib/outreach/sequences');
const R = testRequire('../lib/outreach/rules');
const B = testRequire('../lib/outreach/brand');
const { sendMailgunMessage } = testRequire('../lib/outreach-mailbox/send-mailgun');
const { sendPreparedEmail } = testRequire('../lib/support/ava-actions/email');
const { POST } = testRequire('../app/api/ai-team/actions/confirm/route');

// ---------- setup ----------
const realError = console.error;
let log: unknown[][] = [];
const steps = [0, 5, 10].map((dayOffset, i) => ({ dayOffset, channel: 'email', name: `Email ${i + 1}`, subject: `Subject ${i + 1}`, body: `Hello {{first_name}}, this is made-up email ${i + 1}.`, enabled: true }));
const baseUrl = 'https://app.example';
const lena = () => T.referralContact[0], me = () => T.user[0], message = (id = 'm1') => T.copilotMessage.find((m) => m.id === id)!;
const run = (i = 0) => T.followUpSequenceRun[i], pendingOf = (id = 'm1') => message(id).meta.pendingAction;
const testMode = (on: boolean, key = S.SANDBOX_KEY) => { const row = T.adminConfig.find((c) => c.key === key)!; row.value = on; };
function reset() {
  serial = 0; sent = []; calls = []; signals = []; log = []; answers = { ...OK }; during = () => {}; beforeWrite = () => {};
  session = { user: { id: 'u1' } }; mailbox = 'alex@practice.example'; inboundLive = true; allowedAgain = false;
  T = Object.fromEntries(NAMES.map((n) => [n, []]));
  T.user.push({ id: 'u1', name: 'Alex Example', email: 'alex@example.com', plan: 'pro', outreachPreference: null, websiteSettings: null,
    practiceProfile: { practiceName: 'Willow Street Psychiatry', certifications: ['PMHNP-BC'], specialties: ['Adult psychiatry'], streetAddress: '1 Example Street', serviceCities: ['Portland'], states: ['OR'], officeZip: '97201' } });
  T.referralContact.push({ id: 'k1', userId: 'u1', name: 'Lena Park', email: 'lena@example.com', practiceName: 'Example Clinic', zipCode: '97201', stage: 'to_contact', isSample: false, repliedAt: null });
  T.outreachSequence.push({ id: 'default', userId: null, isSystem: true, isDefault: true, isActive: true, name: 'Introduction sequence', steps: Q.DEFAULT_INTRO_STEPS }, { id: 'mine', userId: 'u1', isSystem: false, isDefault: false, isActive: true, name: 'Mine', steps });
  T.adminConfig.push({ key: S.SANDBOX_KEY, value: false }, { key: S.SEQUENCE_SANDBOX_KEY, value: false });
}
const prepare = (over: Row = {}) => F.prepareFollowups({ userId: 'u1', contactId: 'k1', sequenceId: 'mine', baseUrl, ...over });
/** Prepares a review and puts it in front of the member, as the review route and Maildred do. */
async function review(over: Row = {}, id = 'm1') {
  const ready = await prepare(over);
  assert(ready.ok, JSON.stringify(ready));
  return show(ready, id);
}
function show(ready: Row, id = 'm1') {
  T.copilotMessage.push({ id, userId: 'u1', conversation: { id: 'c1', agentId: 'team-maildred' }, meta: { kind: 'say', pendingAction: { id: `a-${id}`, tool: 'np_start_followups', status: 'pending', title: 'Emails to Lena Park', summary: 'Nothing is sent until you approve.', payload: { plan: ready.plan } } } });
  return ready;
}
async function decide(decision = 'APPROVE', messageId = 'm1', headers: Row = {}) {
  const res = await POST(new Request(`${baseUrl}/api/ai-team/actions/confirm`, { method: 'POST', headers, body: JSON.stringify({ messageId, decision }) }));
  return { http: res.status, ...(await res.json()) };
}
const nothingLeft = (why = '') => { assert.deepEqual(calls, [], `no email ${why}`); assert.equal(T.followUpSequenceRun.length, 0, `no run ${why}`); };
/** What the hourly job asks for on the next step of a run. */
const job = (r: Row, over: Row = {}) => {
  const plan = r.stepHistory[0].approved, step = plan?.steps[r.currentStep];
  return S.deliverToContact({ user: structuredClone(me()), identity: S.identityFor(me(), baseUrl), contact: structuredClone(lena()), subject: step?.subject, body: step?.body, requestedFormat: 'plain', baseUrl, sandbox: false,
    requestId: `seq:${r.id}:${r.currentStep}`, sequenceRunId: r.id, stepIndex: r.currentStep, remaining: 50, overrideRecent: true, requireAppReply: true, ...over });
};
/** A run whose first email is out, with the second one due. */
async function started() { await review(); assert.equal((await decide()).ok, true); sent = []; calls = []; return run(); }
const single = (over: Row = {}) => S.deliverToContact({ user: me(), identity: S.identityFor(me(), baseUrl), contact: structuredClone(lena()), subject: 'Hello', body: 'A made-up single email.', baseUrl, sandbox: false, requestId: 'single', remaining: 50, ...over });

const tests: Array<[string, () => Promise<void>]> = [];
const test = (name: string, fn: () => Promise<void>) => { tests.push([name, fn]); };

// ── Preparing ──
test('the preview names the real inbox, sender, zone and full closing, and saves nothing', async () => {
  const before = structuredClone(T), { preview, plan } = await prepare();
  assert.deepEqual(T, before); assert.deepEqual(calls, []);
  assert.deepEqual([preview.to, preview.deliveryTo, preview.sender, preview.timeZone, preview.test, preview.blocked], ['lena@example.com', 'lena@example.com', 'Alex Example <alex@practice.example>', 'America/Los_Angeles', false, null]);
  assert.match(preview.emails[0].body, /^Hello Lena, this is made-up email 1\.\n\nAlex Example, PMHNP-BC\nWillow Street Psychiatry/);
  assert.equal(preview.footer, 'Willow Street Psychiatry\n1 Example Street, Portland, OR 97201\nPrefer not to receive introductions from this practice? Opt out');
  assert.equal(plan.approvedAt, undefined); assert.equal(preview.emails[0].rightAway, true);
});
test('either test switch sends the preview to the member', async () => {
  for (const key of [S.SANDBOX_KEY, S.SEQUENCE_SANDBOX_KEY]) { reset(); testMode(true, key); const { preview } = await prepare(); assert.deepEqual([preview.test, preview.to, preview.deliveryTo], [true, 'lena@example.com', 'alex@example.com']); }
});
test('without a mailbox the platform address is shown', async () => { mailbox = null; assert.equal((await prepare()).preview.sender, 'Alex Example <noreply@app.example>'); });
const first = (sentAt: Date, over: Row = {}) => { T.outreachEmail.push({ id: 'e0', userId: 'u1', contactId: 'k1', status: 'sent', sentAt, createdAt: sentAt, isTest: false, recipientEmail: 'lena@example.com', ...over }); return { id: 'e0', sentAt }; };
test('after a separate first email: only later emails, and the quiet period moves the date', async () => {
  const sentAt = ago(DAY), ready = await prepare({ sequenceId: 'default', afterEmail: first(sentAt) });
  assert(ready.ok, JSON.stringify(ready));
  assert.deepEqual(ready.preview.emails.map((e: Row) => [e.name, e.rightAway]), [['Gentle follow-up', false], ['Final note', false]]);
  const [a, b] = ready.preview.emails.map((e: Row) => Date.parse(e.plannedFor));
  assert(a >= sentAt.getTime() + 14 * DAY && a < sentAt.getTime() + 18 * DAY); assert(b - a >= 5 * DAY);
});
test('the first offset counts when the quiet period is shorter', async () => {
  me().outreachPreference = { skipRecentDays: 2 }; const sentAt = ago(DAY), ready = await prepare({ sequenceId: 'default', afterEmail: first(sentAt) });
  const a = Date.parse(ready.preview.emails[0].plannedFor); assert(a >= sentAt.getTime() + 5 * DAY && a < sentAt.getTime() + 9 * DAY);
});
test('a separate email blocks without its receipt, and so does a newer one', async () => {
  const receipt = first(ago(2 * DAY)); assert.equal((await prepare()).code, 'recently_emailed');
  T.outreachEmail.push({ ...T.outreachEmail[0], id: 'e1', sentAt: ago(DAY) }); assert.equal((await prepare({ sequenceId: 'default', afterEmail: receipt })).code, 'recently_emailed');
});
test('the first step of any other sequence is never dropped', async () => assert.equal((await prepare({ afterEmail: first(ago(DAY)) })).code, 'unsupported_sequence'));
test('after a test email the follow-ups stay a test', async () => { const { plan, preview } = await prepare({ sequenceId: 'default', afterEmail: first(ago(DAY), { isTest: true, status: 'test' }) }); assert.equal(plan.test, true); assert.equal(preview.deliveryTo, 'alex@example.com'); });
for (const [name, change] of [['a reply', () => { lena().repliedAt = new Date(); }], ['a click', () => { T.outreachEmail[0].firstClickAt = new Date(); }]] as const) test(`${name} after the first email ends it`, async () => {
  const receipt = first(ago(DAY)); change(); assert.equal((await prepare({ sequenceId: 'default', afterEmail: receipt })).code, 'ended');
});
test('no name, no contact, no sequence, opted out', async () => {
  me().name = ''; assert.equal((await prepare()).code, 'no_sender_name'); reset();
  assert.equal((await prepare({ contactId: 'theirs' })).code, 'no_contact'); assert.equal((await prepare({ sequenceId: 'gone' })).code, 'no_sequence');
  T.emailSuppression.push({ emailHash: R.emailHash('lena@example.com'), userId: 'u1' }); assert.equal((await prepare()).code, 'opted_out');
});

// ── Holds ──
test('runHold wants a full approval and the same address', async () => {
  const r = await started(); assert.equal(F.runHold(r, 'LENA@example.com '), null);
  assert.equal(F.runHold(r, 'new@example.com'), 'email_changed'); assert.equal(F.runHold(r, null), 'email_changed');
  const plan = r.stepHistory[0].approved;
  for (const bad of [null, [], [{}], [{ approved: { ...plan, approvedAt: undefined } }], [{ approved: { ...plan, steps: [] } }], [{ approved: { ...plan, email: '' } }], [{ approved: { ...plan, steps: [{ channel: 'email', dayOffset: 0, subject: '', body: 'x' }] } }], [{ approved: { v: 1, steps: plan.steps } }]]) assert.equal(F.runHold({ stepHistory: bad }, 'lena@example.com'), 'approval_missing');
});

// ── Approving ──
test('one approval: one run, one email, and the saved proof', async () => {
  await review(); const r = await decide();
  assert.deepEqual([r.http, r.ok, r.status, r.runId, r.counts], [200, true, 'executed', run().id, { sent: 1, test: 0, remaining: 2 }]);
  assert.equal(r.nextSendAt, run().nextSendAt.toISOString()); assert.deepEqual(sent.map((s) => [s.via, s.to, s.subject]), [['mailgun', 'lena@example.com', 'Subject 1']]);
  const { approved } = run().stepHistory[0]; assert.deepEqual([approved.approvedBy, approved.messageId, approved.review.deliveryTo], ['u1', 'm1', 'lena@example.com']); assert(approved.approvedAt);
  assert.equal(pendingOf().runId, run().id);
});
test('the run is tied to the message before the email leaves', async () => {
  await review(); let seen: unknown[] = []; during = () => { seen = [pendingOf().status, pendingOf().runId, run().id]; };
  await decide(); assert.deepEqual(seen, ['executing', run().id, run().id]);
});
test('a double click gets the first result, also later', async () => {
  await review(); const [a, b] = await Promise.all([decide(), decide()]); assert.deepEqual(a, b); assert.equal(a.ok, true);
  assert.deepEqual(await decide(), a); assert.equal(sent.length, 1); assert.equal(T.followUpSequenceRun.length, 1);
});
test('a double click on a refusal gets the same refusal', async () => { await review(); lena().email = 'new@example.com'; const a = await decide(); assert.deepEqual([a.http, a.code, a.error], [409, 'email_changed', a.summary]); assert.deepEqual(await decide(), a); nothingLeft(); });
test('two reviews for one partner at the same moment: one run', async () => {
  await review(); await review({}, 'm2'); const both = await Promise.all([decide('APPROVE', 'm1'), decide('APPROVE', 'm2')]);
  assert.deepEqual(both.map((r) => r.ok).sort(), [false, true]); assert.equal(both.find((r) => !r.ok)!.code, 'already_running'); assert.equal(T.followUpSequenceRun.length, 1); assert.equal(sent.length, 1);
});
test('a review that changes while it is approved starts nothing', async () => {
  await review(); beforeWrite = (name) => { if (name === 'followUpSequenceRun.create') message().meta.pendingAction.title = 'Edited'; };
  const r = await decide(); assert.deepEqual([r.http, r.code], [409, 'review_changed']); nothingLeft();
});
test('"Not now" keeps it, and a kept review must be opened again first', async () => {
  await review(); assert.equal((await decide('CANCEL')).status, 'cancelled'); assert.deepEqual([(await decide()).http, (await decide()).code], [409, 'already_handled']); nothingLeft();
  assert.equal((await decide('REOPEN')).status, 'pending'); assert.equal((await decide()).ok, true);
});
const STALE: Array<[string, () => void]> = [
  ['test mode turned on', () => testMode(true)], ['the sender changed', () => { mailbox = 'other@practice.example'; }], ['the signature changed', () => { me().practiceProfile.phone = '555-0100'; }],
  ['the practice address changed', () => { me().practiceProfile.streetAddress = '2 Example Street'; }], ['it was prepared yesterday', () => { const p = pendingOf().payload.plan.review; p.plannedFor[0] = ago(DAY).toISOString(); }],
  ['it was saved before reviews were frozen', () => { delete pendingOf().payload.plan.review; }],
];
for (const [name, change] of STALE) test(`stale tab: ${name}`, async () => { await review(); change(); const r = await decide(); assert.deepEqual([r.http, r.code], [409, 'review_changed']); nothingLeft(); });
test('stale tab: a test review never becomes a real send', async () => { testMode(true); await review(); testMode(false); assert.equal((await decide()).code, 'review_changed'); nothingLeft(); });
test('stale tab: the planned first date has passed', async () => {
  await review({ sequenceId: 'default', afterEmail: first(ago(DAY)) }); pendingOf().payload.plan.review.plannedFor[0] = ago(MIN).toISOString(); assert.equal((await decide()).code, 'review_changed'); nothingLeft();
});
test('a planned review starts on the date that was shown, and later steps keep their distance', async () => {
  const { preview } = await review({ sequenceId: 'default', afterEmail: first(ago(DAY)) }), r = await decide();
  assert.deepEqual([r.ok, r.nextSendAt, r.counts], [true, preview.emails[0].plannedFor, { sent: 0, test: 0, remaining: 2 }]); assert.deepEqual(calls, []);
  const [status] = await F.listFollowups(me(), { baseUrl }); assert.deepEqual(status.steps.map((s: Row) => s.at), preview.emails.map((e: Row) => e.plannedFor));
});
for (const [name, change, code, http] of [
  ['opted out', () => T.emailSuppression.push({ emailHash: R.emailHash('lena@example.com'), userId: 'u1' }), 'opted_out', 422], ['replied', () => { lena().repliedAt = new Date(); }, 'ended', 422],
  ['moved to another stage', () => { lena().stage = 'referring'; }, 'ended', 422], ['bounced', () => T.outreachEmail.push({ contactId: 'k1', recipientEmail: 'lena@example.com', status: 'bounced', isTest: false, sentAt: ago(40 * DAY) }), 'bounced', 422],
  ['got another email', () => first(new Date()), 'recently_emailed', 422], ['was removed', () => { T.referralContact = []; }, 'no_contact', 404], ['has other follow-ups', () => T.followUpSequenceRun.push({ id: 'x', userId: 'u1', contactId: 'k1', status: 'paused' }), 'already_running', 409],
] as Array<[string, () => void, string, number]>) test(`the partner ${name} before the approval`, async () => { await review(); change(); const runs = T.followUpSequenceRun.length, r = await decide(); assert.deepEqual([r.http, r.code, r.ok], [http, code, false]); assert.equal(T.followUpSequenceRun.length, runs); assert.deepEqual(calls, []); });
test('the plan limit answers 429', async () => { me().plan = 'free'; const ready = await prepare(); if (ready.ok) { show(ready); for (let i = 0; i < 500; i++) T.followUpSequenceRun.push({ id: `r${i}`, userId: 'u1', contactId: `o${i}`, status: 'active' }); const r = await decide(); assert.deepEqual([r.http, r.code], [429, 'plan_limit']); } else assert.equal(ready.code, 'plan_limit'); });
test('missing setup keeps the review, and fixing it needs no new one', async () => {
  me().practiceProfile.streetAddress = ''; const { preview } = await review(); assert.equal(preview.blocked.code, 'no_address');
  const r = await decide(); assert.deepEqual([r.http, r.code, r.status], [422, 'no_address', 'pending']); nothingLeft();
  me().practiceProfile.streetAddress = '1 Example Street'; const again = await F.refreshPreview('u1', pendingOf().payload.plan, baseUrl); assert.equal(again.blocked, null); assert.match(again.footer, /1 Example Street/);
  assert.equal((await decide()).ok, true); assert.equal(sent.length, 1);
});
test('the refreshed preview keeps the dates and destination the member read', async () => {
  const { plan, preview } = await prepare(); testMode(true); me().practiceProfile.phone = '555-0100'; assert.deepEqual(await F.refreshPreview('u1', plan, baseUrl), preview);
});
test('only the member may decide', async () => {
  await review(); const before = structuredClone(T);
  for (const headers of [{ authorization: 'Bearer made-up' }, { origin: 'https://elsewhere.example' }, { 'sec-fetch-site': 'cross-site' }]) assert.equal((await decide('APPROVE', 'm1', headers)).http, 403);
  for (const extra of [{ impersonation: { by: 'staff' } }, { previewActor: 'free_new_user' }]) { session = { user: { id: 'u1', ...extra } }; assert.equal((await decide()).http, 403); }
  session = { user: { id: 'u2' } }; assert.equal((await decide()).http, 404); session = null; assert.equal((await decide()).http, 401);
  assert.deepEqual(T, before); session = { user: { id: 'u1' } }; assert.equal((await decide('APPROVE', 'm1', { origin: baseUrl, host: 'app.example', 'sec-fetch-site': 'same-origin' })).ok, true);
});
test('test mode: the member gets it, and nothing says it reached the partner', async () => {
  testMode(true); await review(); const r = await decide();
  assert.deepEqual(r.counts, { sent: 0, test: 1, remaining: 2 }); assert.match(r.summary, /your own inbox, not to Lena Park/); assert.deepEqual(sent.map((s) => s.to), ['alex@example.com']); assert.equal(run().stepHistory[0].approved.test, true);
});

// ── While the first email is on its way ──
for (const [status, extra] of [['stopped', { stoppedReason: 'member', nextSendAt: null }], ['paused', { pausedReason: 'member' }], ['stopped', { stoppedReason: 'replied', nextSendAt: null }]] as const) test(`${status} (${Object.values(extra)[0]}) during the send stays`, async () => {
  await review(); during = () => { Object.assign(run(), { status, ...extra }); }; const r = await decide();
  assert.equal(r.ok, true); assert.deepEqual([run().status, run().currentStep, r.nextSendAt], [status, 1, undefined]); assert.equal(r.counts.sent, 1);
});
test('stopped before the first email leaves: nothing is sent', async () => {
  await review(); beforeWrite = (name) => { if (name === 'contactActivity.create' && run()?.status === 'active') Object.assign(run(), { status: 'stopped', stoppedReason: 'member' }); };
  const r = await decide(); assert.deepEqual([r.http, r.code, calls.length, run().stoppedReason], [409, 'stopped', 0, 'member']);
});
test('setup lost after the approval: the run waits', async () => {
  await review(); beforeWrite = (name) => { if (name === 'contactActivity.create') me().practiceProfile.streetAddress = ''; };
  const r = await decide(); assert.deepEqual([r.ok, r.code, r.status, r.runId], [false, 'no_address', 'failed', run().id]); assert.deepEqual([run().status, run().pausedReason, calls.length], ['paused', 'no_address', 0]);
});
test('a problem saving the contact or history does not hide a started run', async () => {
  await review(); beforeWrite = (name) => { if (/^(contactActivity|referralContact)\./.test(name)) throw new Error('Down: lena@example.com'); };
  const r = await decide(); assert.deepEqual([r.ok, r.counts.sent, run().currentStep], [true, 1, 1]); assert(log.length); assert(!JSON.stringify(log).includes('lena@'));
});
test('a result that cannot be saved is still told', async () => {
  await review(); beforeWrite = (name, data) => { if (name === 'copilotMessage.update') throw new Error('Down'); void data; };
  const r = await decide(); assert.deepEqual([r.http, r.ok, r.runId], [200, true, run().id]); assert.equal(pendingOf().runId, run().id);
});

// ── Unclear and refused sends ──
const timeout: Answer = () => { throw new DOMException('Timed out for lena@example.com', 'TimeoutError'); };
const UNCLEAR: Array<[string, Answer]> = [['a timeout', timeout], ['a lost connection', () => { throw new TypeError('fetch failed: lena@example.com'); }], ['a 500', json(500, { message: 'secret provider text' })], ['a 503 without text', () => new Response('', { status: 503 })], ['a 408', json(408, {})], ['an unreadable answer', () => new Response('<html>', { status: 200 })], ['an incomplete answer', json(200, {})]];
for (const via of ['mailgun', 'platform'] as const) {
  const use = () => { if (via === 'platform') mailbox = null; };
  for (const [name, answer] of UNCLEAR) test(`${via}, ${name}: unclear, kept as queued, no second sender`, async () => {
    use(); answers[via] = answer; const out = await single();
    assert.deepEqual(out, { kind: 'uncertain', emailId: T.outreachEmail[0].id, error: S.UNCLEAR_SEND }); assert.equal(T.outreachEmail[0].status, 'queued'); assert.deepEqual(calls, [via]);
    answers = { ...OK }; assert.deepEqual(await single(), { kind: 'skipped', reason: 'duplicate', emailId: out.emailId, emailStatus: 'queued' }); assert.deepEqual(calls, [via]);
    assert(signals[0] instanceof AbortSignal, 'the request has a time limit'); assert(!JSON.stringify(log).match(/lena@|secret/));
  });
  test(`${via}: the status cannot be saved after acceptance`, async () => {
    use(); beforeWrite = (name, data) => { if (name === 'outreachEmail.update' && data.status === 'sent') throw new Error('Down'); };
    assert.equal((await single()).kind, 'uncertain'); assert.deepEqual([T.outreachEmail[0].status, calls], ['queued', [via]]);
  });
  test(`${via}: only a later note fails after acceptance`, async () => { use(); beforeWrite = (name) => { if (/^(contactActivity|referralContact)\./.test(name)) throw new Error('Down'); }; assert.equal((await single()).kind, 'sent'); assert.equal(T.outreachEmail[0].status, 'sent'); });
  test(`${via}: an unclear first follow-up pauses the run`, async () => {
    use(); answers[via] = timeout; await review(); const r = await decide();
    assert.deepEqual([r.http, r.ok, r.code, r.runId, r.nextSendAt], [409, false, 'send_uncertain', run().id, undefined]); assert.deepEqual([run().status, run().pausedReason, run().currentStep, calls], ['paused', 'send_uncertain', 0, [via]]);
    answers = { ...OK }; assert.deepEqual(await decide(), r); run().status = 'active'; const again = await job(run()); assert.deepEqual([again.reason, again.emailStatus, calls.length], ['duplicate', 'queued', 1]);
  });
}
test('a clear refusal lets the platform send a single email', async () => {
  answers.mailgun = json(401, { message: 'secret provider text' }); assert.equal((await single()).kind, 'sent'); assert.deepEqual(calls, ['mailgun', 'platform']); assert.equal(T.outreachEmail[0].provider, 'platform'); assert.match(JSON.stringify(log), /401/); assert(!JSON.stringify(log).includes('secret'));
});
test('refused by Mailgun, then unclear on the platform', async () => { answers = { mailgun: json(400, {}), platform: timeout }; assert.equal((await single()).kind, 'uncertain'); assert.deepEqual(calls, ['mailgun', 'platform']); });
test('refused by the platform is a failure', async () => { mailbox = null; for (const no of [json(400, { message: 'No' }), json(200, { success: false, message: 'No' })]) { answers.platform = no; assert.equal((await single()).kind, 'failed'); } assert.deepEqual(T.outreachEmail.map((e) => e.status), ['failed', 'failed']); });
test('without a key nothing was handed over, so it is not unclear', async () => { const key = process.env.MAILGUN_API_KEY; process.env.MAILGUN_API_KEY = ''; try { const r = await sendMailgunMessage({ apiBaseUrl: 'https://mailgun.example', mailgunDomain: 'x', from: 'a', to: 'b', subject: 'c', html: 'd' }); assert.deepEqual([r.ok, r.uncertain, calls], [false, false, []]); } finally { process.env.MAILGUN_API_KEY = key; } });
test('a refused first follow-up ends the run and never changes the sender', async () => { answers.mailgun = json(400, {}); await review(); const r = await decide(); assert.deepEqual([r.ok, r.code, run().status, run().stoppedReason, calls], [false, 'send_failed', 'stopped', 'send_failed', ['mailgun']]); });
test('a test to the member does not try a second sender on an unclear answer', async () => { answers.mailgun = timeout; const r = await S.sendTestToMe({ user: me(), identity: S.identityFor(me(), baseUrl), contact: null, subject: 'Hello', body: 'Made-up.', baseUrl }); assert.equal(r.ok, false); assert.deepEqual(calls, ['mailgun']); });
test('a single email approved in the chat: unclear is not called failed or sent', async () => {
  T.copilotMessage.push({ id: 'm1', userId: 'u1', conversation: { id: 'c1', agentId: 'x' }, meta: { pendingAction: { id: 'a', tool: 'np_send_outreach', status: 'pending', payload: { contactId: 'k1', subject: 'Hello', message: 'Made-up.' } } } });
  answers.mailgun = timeout; const r = await decide(); assert.deepEqual([r.http, r.ok, r.code, r.summary], [409, false, 'send_uncertain', S.UNCLEAR_SEND]);
});
test('Ava never calls an unclear email accepted', async () => {
  const identity = S.identityFor(me(), baseUrl), { renderOutreachEmail } = testRequire('../lib/outreach/render'), draft = { subject: 'Hello', body: 'Made-up.' };
  const params = { contactId: 'k1', recipientEmail: 'lena@example.com', ...draft, previewText: renderOutreachEmail({ identity, contact: lena(), ...draft, baseUrl, format: 'plain', includeTracking: false }).text, identitySnapshot: JSON.stringify(identity), senderAddress: mailbox, sandbox: false, baseUrl };
  answers.mailgun = timeout; const r = await sendPreparedEmail({ userId: 'u1' }, params, 'p1'); assert.equal(r.status, 'failed'); assert.match(r.summary, /could not confirm/); assert.doesNotMatch(r.summary, /accepted/);
});

// ── Later emails ──
test('two jobs at once send one email', async () => {
  const r = await started(), out = await Promise.all([job(r), job(r)]); assert.deepEqual(out.map((o) => o.kind).sort(), ['sent', 'skipped']); assert.equal(sent.length, 1);
  const again = out.find((o) => o.kind === 'skipped'); assert.equal(again.reason, 'duplicate'); assert(again.emailId && again.emailStatus);
});
test('a job that is behind sends nothing', async () => { const r = structuredClone(await started()); run().currentStep = 2; assert.equal((await job(r)).reason, 'stopped'); assert.deepEqual(calls, []); });
const LATER: Array<[string, () => void, string, Row?]> = [
  ['the address changed', () => { lena().email = 'new@example.com'; }, 'email_changed'], ['the address was removed', () => { lena().email = null; }, 'email_changed'], ['test mode is on', () => testMode(true, S.SEQUENCE_SANDBOX_KEY), 'review_changed'],
  ['the sender changed', () => { mailbox = null; }, 'review_changed'], ['the footer changed', () => { me().practiceProfile.practiceName = 'New Name'; }, 'review_changed'], ['the member name is gone', () => { me().name = ''; }, 'no_sender_name'],
  ['the text is not the approved text', () => {}, 'approval_missing', { body: 'Edited later' }], ['the approval is gone', () => { run().stepHistory = []; }, 'approval_missing'],
];
for (const [name, change, reason, over] of LATER) test(`before a later email, ${name}: hold`, async () => {
  const r = structuredClone(await started()); change(); const out = await job(r, over); assert.deepEqual([out.kind, out.reason], ['skipped', 'stopped']); assert.deepEqual([run().status, run().pausedReason, run().nextSendAt, run().currentStep], ['paused', reason, null, 1]); assert.deepEqual(calls, []);
  const [status] = run().stepHistory.length ? await F.listFollowups(me(), { baseUrl }) : [null]; if (status) assert(status.steps.every((s: Row, i: number) => i === 0 || s.at === null), 'no next date');
});
test('the address changes at the last moment', async () => {
  const r = await started(), look = db.contactEnrichmentField.findFirst; db.contactEnrichmentField.findFirst = async () => { lena().email = 'new@example.com'; return null; };
  try { await job(r); } finally { db.contactEnrichmentField.findFirst = look; } assert.deepEqual([run().pausedReason, calls], ['email_changed', []]);
});
test('a stop at the last moment wins over a hold', async () => {
  const r = await started(), look = db.contactEnrichmentField.findFirst; db.contactEnrichmentField.findFirst = async () => { Object.assign(run(), { status: 'stopped', stoppedReason: 'member' }); testMode(true); return null; };
  try { assert.equal((await job(r)).reason, 'stopped'); } finally { db.contactEnrichmentField.findFirst = look; } assert.deepEqual([run().status, run().stoppedReason, calls], ['stopped', 'member', []]);
});
for (const [name, change, reason] of [
  ['the practice address is gone', () => { me().practiceProfile.streetAddress = ''; }, 'no_address'], ['replies no longer arrive', () => { mailbox = null; inboundLive = false; }, 'no_reply_address'],
  ['they opted out by link', () => { T.outreachEmail[0].unsubscribedAt = new Date(); }, 'suppressed'], ['they opted out by reply', () => { T.outreachReply.push({ contactId: 'k1', intent: 'opt_out', source: 'mail', outreachEmail: { isTest: false } }); }, 'suppressed'], ['the address is on the list', () => { T.emailSuppression.push({ emailHash: R.emailHash('lena@example.com'), userId: null }); }, 'suppressed'],
] as Array<[string, () => void, string]>) test(`before a later email, ${name}: not sent`, async () => { const r = await started(); change(); assert.equal((await job(r)).reason, reason); assert.deepEqual(calls, []); });
test('a run approved in test mode stays a test', async () => { testMode(true); const r = await started(); testMode(false); assert.equal((await job(r)).status, 'test'); assert.deepEqual(sent.map((s) => s.to), ['alex@example.com']); });
test('a scheduled single email is not its own duplicate', async () => {
  T.outreachEmail.push({ id: 's1', userId: 'u1', contactId: 'k1', status: 'scheduled', requestId: 'single', isTest: false }); assert.equal((await single({ reuseEmailId: 's1' })).kind, 'sent'); assert.equal(T.outreachEmail.length, 1);
});

// ── Remaining emails of a stopped run ──
const remaining = (over: Row = {}) => F.prepareRemaining({ userId: 'u1', runId: run().id, baseUrl, ...over });
const names = (ready: Row) => { assert(ready.ok, JSON.stringify(ready)); return ready.preview.emails.map((e: Row) => e.name); };
const stop = (over: Row = {}) => Object.assign(run(), { status: 'stopped', stoppedReason: 'member', nextSendAt: null, ...over });
test('remaining: approved text of the unsent emails, after the quiet period of the last one', async () => {
  await started(); stop(); T.outreachSequence = []; const at = T.outreachEmail[0].sentAt.getTime(), before = structuredClone(T), ready = await remaining();
  assert.deepEqual(names(ready), ['Email 2', 'Email 3']); assert.match(ready.preview.emails[0].body, /^Hello Lena, this is made-up email 2/); assert.deepEqual(T, before);
  const a = Date.parse(ready.preview.emails[0].plannedFor); assert(a >= at + 14 * DAY && a < at + 18 * DAY); assert.equal(ready.plan.fromRunId, run().id);
  show(ready, 'm2'); const r = await decide('APPROVE', 'm2'); assert.equal(r.ok, true, r.summary); assert.deepEqual([T.followUpSequenceRun.length, run(0).status, run(1).status], [2, 'stopped', 'active']); assert.deepEqual(calls, []);
});
test('remaining: an email that was sent but not counted is left out', async () => { await started(); stop({ currentStep: 0, stepHistory: [run().stepHistory[0]] }); assert.deepEqual(names(await remaining()), ['Email 2', 'Email 3']); });
test('remaining: a failed email comes first', async () => {
  answers.mailgun = json(400, {}); await review(); await decide(); const ready = await remaining(); assert.deepEqual(names(ready), ['Email 1', 'Email 2', 'Email 3']); assert.equal(ready.preview.emails[0].rightAway, true);
  reset(); const r = await started(); answers.mailgun = json(400, {}); assert.equal((await job(r)).kind, 'failed'); stop(); assert.deepEqual(names(await remaining()), ['Email 2', 'Email 3']);
});
test('remaining: an unclear email is never offered again', async () => {
  answers.mailgun = timeout; await review(); await decide(); stop(); assert.equal((await remaining()).code, 'send_uncertain'); T.outreachEmail[0].createdAt = ago(16 * MIN);
  const ready = await remaining(); assert.deepEqual(names(ready), ['Email 2', 'Email 3']); assert(Date.parse(ready.preview.emails[0].plannedFor) >= T.outreachEmail[0].createdAt.getTime() + 14 * DAY);
  T.outreachEmail.push({ ...T.outreachEmail[0], id: 'q1', stepIndex: 1 }, { ...T.outreachEmail[0], id: 'q2', stepIndex: 2 }); assert.equal((await remaining()).code, 'nothing_left');
});
test('remaining without proof: the sequence the run names, from the first unsent step', async () => {
  T.followUpSequenceRun.push({ id: 'old', userId: 'u1', contactId: 'k1', sequenceId: 'mine', sequenceName: 'Mine', currentStep: 1, stepHistory: [], status: 'stopped', stoppedReason: 'member', createdAt: ago(30 * DAY) });
  assert.deepEqual(names(await remaining()), ['Email 2', 'Email 3']); run().sequenceId = 'default-gone'; assert.equal((await remaining()).code, 'no_sequence'); run().sequenceId = 'mine'; T.outreachSequence[1].userId = 'u2'; assert.equal((await remaining()).code, 'no_sequence');
});
test('remaining: every refusal', async () => {
  await started(); for (const status of ['active', 'paused', 'completed']) { run().status = status; assert.equal((await remaining()).code, 'not_stopped'); }
  assert.equal((await remaining({ runId: 'gone' })).code, 'no_run'); assert.equal((await remaining({ userId: 'u2' })).code, 'no_sender');
  for (const stoppedReason of ['replied', 'clicked', 'stage_moved', 'asked_to_stop', 'unsubscribed', 'suppressed', 'not_interested']) { stop({ stoppedReason }); assert.equal((await remaining()).code, 'ended', stoppedReason); }
  stop(); lena().stage = 'warm'; assert.equal((await remaining()).code, 'ended'); lena().stage = 'contacted'; lena().repliedAt = new Date(); assert.equal((await remaining()).code, 'ended'); lena().repliedAt = null;
  stop({ currentStep: 3 }); assert.equal((await remaining()).code, 'nothing_left'); stop({ currentStep: 1 });
  T.outreachEmail.push({ ...T.outreachEmail[0], id: 'later', sequenceRunId: null, sentAt: new Date(Date.now() + MIN) }); assert.equal((await remaining()).code, 'recently_emailed'); T.outreachEmail.pop();
  T.outreachEmail[0].unsubscribedAt = new Date(); assert.equal((await remaining()).code, 'opted_out'); T.outreachEmail[0].unsubscribedAt = null; T.referralContact = []; assert.equal((await remaining()).code, 'no_contact');
});
/** A stopped run that followed a separate first email, before any of its own emails went out. */
async function stoppedAfterFirst(quiet?: number) {
  if (quiet) me().outreachPreference = { skipRecentDays: quiet };
  const { preview } = await review({ sequenceId: 'default', afterEmail: first(ago(DAY)) }); const r = await decide(); assert.equal(r.ok, true, r.summary); stop();
  return Date.parse(preview.emails[0].plannedFor);
}
const LATER_TWO = ['Gentle follow-up', 'Final note'];
for (const quiet of [undefined, 1]) test(`remaining, stopped before any email, quiet period ${quiet ?? 'as usual'}: the separate email moves the date`, async () => {
  const approvedAt = await stoppedAfterFirst(quiet), ready = await remaining(); assert.deepEqual(names(ready), LATER_TWO);
  assert.equal(Date.parse(ready.preview.emails[0].plannedFor), approvedAt); assert.equal(ready.plan.review.after.emailId, 'e0'); assert.equal(ready.preview.emails[0].rightAway, false);
});
test('remaining, first email of the run clearly failed: it comes first and the separate email does not block', async () => {
  await stoppedAfterFirst(); Object.assign(run(), { status: 'active', stoppedReason: null }); answers.mailgun = json(400, {}); assert.equal((await job(run())).kind, 'failed'); stop();
  const ready = await remaining(); assert.deepEqual(names(ready), LATER_TWO); assert(Date.parse(ready.preview.emails[0].plannedFor) >= T.outreachEmail[0].sentAt.getTime() + 14 * DAY);
});
test('remaining, a newer separate email still blocks', async () => { await stoppedAfterFirst(); T.outreachEmail.push({ ...T.outreachEmail[0], id: 'e1', sentAt: new Date() }); assert.equal((await remaining()).code, 'recently_emailed'); });
for (const quiet of [undefined, 1]) test(`remaining a second time, quiet period ${quiet ?? 'as usual'}: the same emails and date`, async () => {
  const approvedAt = await stoppedAfterFirst(quiet); show(await remaining(), 'm2'); const r = await decide('APPROVE', 'm2'); assert.equal(r.ok, true, r.summary); Object.assign(run(1), { status: 'stopped', stoppedReason: 'member', nextSendAt: null });
  const again = await remaining({ runId: run(1).id }); assert.deepEqual(names(again), LATER_TWO); assert.equal(Date.parse(again.preview.emails[0].plannedFor), approvedAt); show(again, 'm3'); assert.equal((await decide('APPROVE', 'm3')).ok, true); assert.deepEqual(calls, []);
});
test('remaining, a sequence that starts later without an earlier email does not start at once', async () => {
  T.outreachSequence[1].steps = steps.slice(1); const { preview } = await review(); assert.equal((await decide()).ok, true); stop(); const ready = await remaining();
  assert.equal(ready.preview.emails[0].rightAway, false); assert(ready.preview.emails[0].plannedFor >= preview.emails[0].plannedFor);
});
test('remaining emails of a test run stay a test', async () => { testMode(true); await started(); testMode(false); stop(); assert.equal((await remaining()).preview.deliveryTo, 'alex@example.com'); });

// ── Wording ──
test('nothing is invented about the member or partner', async () => {
  const who = B.loadOutreachIdentity({ id: 'x', name: ' ', email: 'x@example.com' }); assert.deepEqual([who.senderName, who.credentials], ['', '']);
  const text = JSON.stringify(Q.DEFAULT_INTRO_STEPS); assert.doesNotMatch(text, /PMHNP|Doctor|adolescent|adults|week|new patients|accepting|clinician|medication|promptly|Re:/i);
  me().practiceProfile.certifications = []; const { preview } = await prepare({ sequenceId: 'default' }); assert(preview.emails.every((e: Row) => !/\{\{|PMHNP/.test(e.subject + e.body)));
});
test('a default saved with the old wording is shown with the new one, and the row is not changed', async () => {
  T.outreachSequence[0].steps = [{ ...Q.DEFAULT_INTRO_STEPS[0], body: 'New patients are usually seen within one to two weeks.' }]; const before = structuredClone(T.outreachSequence);
  assert.doesNotMatch(JSON.stringify((await prepare({ sequenceId: 'default' })).preview), /usually seen/); assert.equal((await Q.ensureDefaultSequence()).steps, Q.DEFAULT_INTRO_STEPS); assert.deepEqual(T.outreachSequence, before);
});
test('the labels match the approved sentences', async () => {
  assert.equal(R.SKIP_LABELS.invalid_email, 'This email address does not look right. Check it and try again.'); assert.equal(R.SKIP_LABELS.bounced, 'An earlier email to this address could not be delivered.');
  assert.doesNotMatch(R.SKIP_LABELS.recently_emailed, /week/); assert.match(R.SKIP_LABELS.stopped, /canceled/); me().outreachPreference = { skipRecentDays: 3 }; first(ago(DAY)); assert.equal((await prepare()).error, 'You emailed Lena Park within the last 3 days.');
});

async function main() {
  let failed = 0; const only = process.argv[2];
  for (const [name, fn] of tests.filter(([n]) => !only || n.includes(only))) {
    reset(); console.error = (...args) => { log.push(args); };
    try { await fn(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${(e instanceof Error ? e.message : String(e)).split('\n').slice(0, 14).join('\n     ')}`); } finally { console.error = realError; }
  }
  console.log(`${tests.length - failed} of ${tests.length} passed`); process.exit(failed ? 1 : 0);
}
void main();
