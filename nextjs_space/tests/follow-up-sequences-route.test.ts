import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
const testRequire = createRequire(__filename);

// The real PUT handler, the real hourly job, the real approval checks and the real screen. Sign-in, sending and the database are made up.
type Row = Record<string, any>;
type Action = 'pause' | 'resume' | 'cancel';
const DAY = 86_400_000;
const PAST = new Date(Date.now() - 3 * DAY), FUTURE = new Date(Date.now() + 3 * DAY);

let session: Row | null;
let T: Record<string, Row[]> = {};
let down: string[] = [];
/** Tables that can be read but not changed. */
let readOnly: string[] = [];
/** Runs once, right before the next write to the runs: another tab or the hourly job is faster. */
let meanwhile: (() => void) | null = null;
let delivered: string[] = [];
/** Runs while an email goes out. */
let whileSending: ((a: Row) => void) | null = null;
let lastSent: Row = {};
let outcome: Row = { kind: 'sent', emailId: 'e1', status: 'sent', format: 'plain' };

const plain = (v: unknown) => (v instanceof Date ? v.getTime() : v ?? null);
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, v]) => {
    if (v === undefined) return true;
    if (key === 'OR') return v.some((x: Row) => matches(row, x));
    const r = row[key] ?? null;
    if (v === null || typeof v !== 'object' || v instanceof Date) return plain(r) === plain(v);
    return Object.entries(v as Row).every(([op, x]) => {
      if (op === 'in') return x.includes(r);
      if (op === 'notIn') return r !== null && !x.includes(r);
      if (op === 'not') return r !== null && r !== x;
      if (op === 'gt') return r !== null && (typeof r === 'string' ? r > x : Number(plain(r)) > Number(plain(x)));
      if (op === 'lte') return r !== null && Number(plain(r)) <= Number(plain(x));
      throw new Error(`The made-up database does not know "${op}"`);
    });
  });
}
function table(name: string) {
  const rows = () => { if (down.includes(name)) throw Object.assign(new Error(`${name} is down, sent for lena@example.com`), { code: 'P1001' }); return (T[name] ??= []); };
  const find = (where?: Row) => rows().filter((r) => matches(r, where));
  const saving = () => { if (readOnly.includes(name)) throw Object.assign(new Error(`${name} cannot be saved, sent for lena@example.com`), { code: 'P1001' }); return rows(); };
  const interrupt = () => { if (name === 'followUpSequenceRun' && meanwhile) { const f = meanwhile; meanwhile = null; f(); } };
  return {
    findMany: async (a: Row = {}) => {
      const order = [a.orderBy ?? []].flat().flatMap((o: Row) => Object.entries(o));
      const compare = (x: any, y: any) => (x < y ? -1 : x > y ? 1 : 0);
      const found = [...find(a.where)].sort((x, y) => order.reduce((n, [k, dir]) => n || (dir === 'desc' ? -1 : 1) * compare(plain(x[k]), plain(y[k])), 0));
      return structuredClone(found.slice(0, a.take ?? found.length));
    },
    findFirst: async (a: Row = {}) => structuredClone(find(a.where)[0] ?? null),
    findUnique: async (a: Row) => structuredClone(find(a.where)[0] ?? null),
    create: async ({ data }: Row) => { saving().push({ ...data }); return { ...data }; },
    update: async ({ where, data }: Row) => { saving(); interrupt(); const r = find(where)[0]; if (!r) throw new Error('Record not found'); return structuredClone(Object.assign(r, data)); },
    updateMany: async ({ where, data }: Row) => { saving(); interrupt(); const f = find(where); f.forEach((r) => Object.assign(r, data)); return { count: f.length }; },
  };
}
const db = Object.fromEntries(['user', 'followUpSequenceRun', 'referralContact', 'contactActivity', 'outreachSequence', 'outreachEmail'].map((n) => [n, table(n)]));

const toasts: Array<[string, string]> = [];
const stubs: Row = {
  '@/auth': { auth: async () => session },
  'next-auth': { getServerSession: async () => session },
  '@/lib/auth': { authOptions: {} },
  '@/lib/preview-actor': { freeUserPreviewActive: () => false },
  '@/lib/db': { prisma: db },
  '@/lib/jobs/auth': { isJobAuthorized: () => true },
  '@/lib/listings/auto-assign': { autoAssignOpenRequests: async () => 0 },
  '@/lib/outreach/send': {
    deliverToContact: async (a: Row) => {
      delivered.push(a.sequenceRunId ?? a.reuseEmailId); lastSent = a; whileSending?.(a);
      if (outcome instanceof Error) throw outcome;
      return typeof outcome === 'function' ? (outcome as any)(a) : outcome;
    },
    identityFor: () => ({}), isSequenceSandbox: async () => false, isEmailSandbox: async () => false, publicBaseUrl: () => 'https://test.example',
    loadSender: async ({ id }: Row) => ({ id, email: `${id}@example.com`, outreachPreference: null }), remainingFor: async () => 50, stopActiveRuns: async (id: string, reason: string) => { T.followUpSequenceRun.filter((r) => r.contactId === id && ['active', 'paused'].includes(r.status)).forEach((r) => Object.assign(r, { status: 'stopped', stoppedReason: reason, nextSendAt: null })); return 1; },
  },
  '@/components/coach-tour': { CoachTour: () => null, GuideMeButton: () => null },
  sonner: { toast: { success: (m: string) => toasts.push(['success', m]), error: (m: string) => toasts.push(['error', m]) } },
};
const loader = Module as unknown as { _load: (id: string, ...rest: any[]) => any };
const original = loader._load;
loader._load = function (id, ...rest) { return id in stubs ? stubs[id] : original.call(this, id, ...rest); };
const route = testRequire('../app/api/follow-up-sequences/route');
const job = testRequire('../app/api/jobs/outreach-sequence-run/route');
const { FollowUpSequencesClient } = testRequire('../components/follow-up-sequences-client');
loader._load = original;
const realError = console.error;
let log: unknown[][] = [];

const run = () => T.followUpSequenceRun.find((r) => r.id === 'run')!;
const lena = () => T.referralContact.find((c) => c.id === 'lena')!;
const STEPS = [0, 7].map((dayOffset, i) => ({ name: `Step ${i + 1}`, channel: 'email', dayOffset, subject: `Approved ${i + 1}`, body: `Approved text ${i + 1}`, format: 'plain', enabled: true }));
const approval = (contactId: string, over: Row = {}) => [{ approved: { v: 1, contactId, contactName: 'Lena Example', practiceName: null, email: `${contactId}@example.com`, sequenceId: 'intro', sequenceName: 'Introduction', steps: STEPS, stage: 'to_contact', approvedAt: PAST.toISOString(), ...over } }];
function reset(over: Row = {}) {
  session = { user: { id: 'u1', email: 'u1@example.com' } }; down = []; readOnly = []; meanwhile = null; delivered = []; whileSending = null; log = [];
  outcome = { kind: 'sent', emailId: 'e1', status: 'sent', format: 'plain' };
  const base = { contactId: 'lena', sequenceId: 'intro', sequenceName: 'Introduction', currentStep: 0, totalSteps: 2, status: 'active', nextSendAt: FUTURE, completedAt: null, pausedAt: null, pausedReason: null, stoppedReason: null, stepHistory: approval('lena'), createdAt: new Date(Date.now() - 5 * DAY) };
  T = {
    user: [{ id: 'u1', email: 'u1@example.com' }, { id: 'u2', email: 'u2@example.com' }],
    referralContact: [
      { id: 'lena', userId: 'u1', name: 'Lena Example', email: 'lena@example.com', zipCode: '97201', stage: 'to_contact', repliedAt: null, enrolledSequenceId: 'run', nextFollowUpAt: FUTURE },
      { id: 'other', userId: 'u2', name: 'Other Example', email: 'other@example.com', zipCode: '97201', stage: 'to_contact', repliedAt: null, enrolledSequenceId: 'theirs', nextFollowUpAt: PAST },
    ],
    outreachSequence: [{ id: 'intro', steps: [0, 7].map((d, i) => ({ id: `s${i}`, name: `Step ${i + 1}`, channel: 'email', dayOffset: d, subject: 'Hello', body: 'Hello there', enabled: true })) }],
    followUpSequenceRun: [
      { ...base, id: 'run', userId: 'u1', ...(over.status === 'paused' ? { pausedAt: PAST, pausedReason: 'member' } : {}), ...over },
      { ...base, id: 'theirs', userId: 'u2', contactId: 'other', status: 'paused', pausedReason: 'member', stepHistory: approval('other') },
    ],
    contactActivity: [], outreachEmail: [],
  };
}
const send = async (body: string, headers: Row = {}) => {
  const res = await route.PUT(new Request('https://test.example/api/follow-up-sequences', { method: 'PUT', headers: { 'Content-Type': 'application/json', origin: 'https://test.example', ...headers }, body }));
  return { status: res.status as number, body: (await res.json()) as Row };
};
const put = (action: unknown, runId: unknown = 'run') => send(JSON.stringify({ runId, action }));
const runJob = async () => { const res = await job.POST(new Request('https://test.example/api/jobs/outreach-sequence-run', { method: 'POST' })); return (await res.json()) as Row; };
/** The call is refused with this sentence, and no table changed. */
async function refused(call: () => Promise<{ status: number; body: Row }>, status: number, sentence?: string, code?: string) {
  const before = structuredClone(T);
  const r = await call();
  assert.equal(r.status, status, JSON.stringify(r.body));
  assert.deepEqual(Object.keys(r.body).sort(), ['code', 'error']);
  if (code) assert.equal(r.body.code, code); else assert.match(r.body.code, /^[a-z_]+$/);
  if (sentence) assert.equal(r.body.error, sentence);
  if (!code) assert.match(r.body.error, /^[A-Z][^.]*\.$/, 'one plain sentence');
  assert.doesNotMatch(r.body.error, /cancelled/i);
  assert.doesNotMatch(r.body.error, /\brun\b|\bID\b|status/i);
  assert.deepEqual(T, before, 'nothing changed');
}
const ADDRESS_CHANGED = 'The email address changed after you approved these emails. Stop this sequence under Templates & sequences, then approve new emails.';
const UNSURE = 'We could not tell if this worked. Emails may still go out. Reload the page to check.';
const near = (d: Date, ms = Date.now()) => assert.ok(d && Math.abs(d.getTime() - ms) < 5000, `Unexpected date ${d}`);

const tests: Array<[string, () => Promise<void>]> = [];
const test = (name: string, fn: () => Promise<void>) => { tests.push([name, fn]); };

// ── Each action on each status ──
const NOT_ALLOWED: Record<Action, Record<string, string>> = {
  pause: {
    paused: 'This sequence is already paused.', stopped: "This sequence is stopped, so it can't be paused.",
    completed: "This sequence is completed, so it can't be paused.", cancelled: "This sequence is canceled, so it can't be paused.",
  },
  resume: {
    active: 'This sequence is already active.', stopped: "This sequence is stopped, so it can't be resumed.",
    completed: "This sequence is completed, so it can't be resumed.", cancelled: "This sequence is canceled, so it can't be resumed.",
  },
  cancel: { stopped: 'This sequence is already stopped.', completed: 'This sequence is already completed.', cancelled: 'This sequence is already canceled.' },
};
for (const [action, byStatus] of Object.entries(NOT_ALLOWED)) for (const [status, sentence] of Object.entries(byStatus)) {
  test(`${action} on ${status} is refused`, async () => { reset({ status, nextSendAt: PAST }); await refused(() => put(action), 409, sentence, 'not_allowed'); });
}
test('pause on active', async () => {
  reset();
  const contact = structuredClone(lena());
  assert.deepEqual(await put('pause'), { status: 200, body: { success: true } });
  assert.deepEqual([run().status, run().pausedReason, run().nextSendAt], ['paused', 'member', FUTURE]); near(run().pausedAt);
  assert.deepEqual(lena(), contact);
  assert.deepEqual(T.contactActivity, [{ contactId: 'lena', type: 'sequence_paused', description: '"Introduction" paused' }]);
});
for (const [name, date] of [['an old', PAST], ['an empty', null], ['a future', FUTURE]] as const) test(`resume with ${name} send date`, async () => {
  reset({ status: 'paused', nextSendAt: date });
  assert.equal((await put('resume')).status, 200);
  assert.deepEqual([run().status, run().pausedReason, run().pausedAt], ['active', null, null]);
  if (date === FUTURE) assert.deepEqual(run().nextSendAt, FUTURE); else near(run().nextSendAt);
  assert.deepEqual(lena().nextFollowUpAt, run().nextSendAt);
  assert.equal(lena().enrolledSequenceId, 'run');
  assert.deepEqual(T.contactActivity.map((a) => [a.type, a.description]), [['sequence_resumed', '"Introduction" resumed']]);
  await runJob();
  assert.deepEqual(delivered, date === FUTURE ? [] : ['run'], 'the hourly job sends what is due');
});
for (const status of ['active', 'paused']) test(`cancel on ${status}`, async () => {
  reset({ status, nextSendAt: PAST });
  assert.equal((await put('cancel')).status, 200);
  assert.deepEqual([run().status, run().stoppedReason, run().nextSendAt], ['cancelled', 'member', null]); near(run().completedAt);
  assert.deepEqual([lena().enrolledSequenceId, lena().nextFollowUpAt], [null, null]);
  assert.deepEqual(T.contactActivity, [{ contactId: 'lena', type: 'sequence_stopped', description: '"Introduction" canceled by you', metadata: { reason: 'member' } }]);
});

// ── The hourly job ──
test('the hourly job sends an active sequence that is due', async () => { reset({ nextSendAt: PAST }); assert.equal((await runJob()).dueRuns, 1); assert.deepEqual(delivered, ['run']); });
test('the hourly job leaves a cancelled sequence alone, also after Resume', async () => {
  reset({ nextSendAt: PAST });
  await put('cancel'); assert.equal((await runJob()).dueRuns, 0);
  await put('resume'); assert.equal((await runJob()).dueRuns, 0);
  assert.deepEqual(delivered, []);
  // Even with the status turned back by something else, there is no date to send on.
  run().status = 'active'; assert.equal((await runJob()).dueRuns, 0);
});
for (const reason of ['no_address', 'no_reply_address']) test(`resume while ${reason} is not solved: the hourly job pauses again`, async () => {
  reset({ status: 'paused', pausedReason: reason, nextSendAt: PAST }); outcome = { kind: 'skipped', reason };
  assert.equal((await put('resume')).status, 200);
  await runJob();
  assert.deepEqual([run().status, run().pausedReason, run().currentStep], ['paused', reason, 0]);
});
test('resume after the email address changed is refused', async () => {
  reset({ status: 'paused', pausedReason: 'email_changed', nextSendAt: PAST });
  await refused(() => put('resume'), 409, ADDRESS_CHANGED, 'email_changed');
  assert.equal((await put('cancel')).status, 200);
});
test('a daily limit moves the date, and resume keeps that date', async () => {
  reset({ nextSendAt: PAST }); outcome = { kind: 'skipped', reason: 'daily_cap' };
  await runJob(); const later = run().nextSendAt; assert.ok(later.getTime() > Date.now());
  await put('pause'); await put('resume');
  assert.deepEqual(run().nextSendAt, later);
});

// ── Held follow-ups: Resume is refused, Stop works ──
const HELD: Array<[string, Row]> = [
  ['approval_missing', { pausedReason: 'member', stepHistory: [] }], ['approval_missing', { pausedReason: 'member', stepHistory: [{ approved: { v: 1, steps: STEPS } }] }],
  ['email_changed', { pausedReason: 'member', stepHistory: approval('lena', { email: 'old@example.com' }) }], ['send_uncertain', { pausedReason: 'send_uncertain' }], ['send_failed', { pausedReason: 'send_failed' }], ['send_failed', { pausedReason: 'send_failed', stepHistory: [] }],
  ['review_changed', { pausedReason: 'review_changed' }], ['approval_missing', { pausedReason: 'approval_missing' }], ['email_changed', { pausedReason: 'email_changed' }],
];
for (const [i, [code, over]] of HELD.entries()) test(`held ${i + 1}, ${code}: resume is refused, cancel works`, async () => {
  reset({ status: 'paused', nextSendAt: PAST, ...over });
  await refused(() => put('resume'), 409, undefined, code);
  assert.equal((await put('cancel')).status, 200); assert.deepEqual([run().status, run().nextSendAt], ['cancelled', null]);
});

// ── The hourly job: only approved text, and one try for each email ──
const due = (over: Row = {}) => reset({ nextSendAt: PAST, ...over });
/** `n` more due runs, each for its own partner. */
function more(n: number, over: (i: number) => Row) {
  for (let i = 0; i < n; i++) {
    const id = `more${String(i).padStart(4, '0')}`;
    T.referralContact.push({ ...lena(), id, email: `${id}@example.com` });
    T.followUpSequenceRun.push({ ...structuredClone(run()), id, contactId: id, stepHistory: approval(id), ...over(i) });
  }
}
test('the job sends the approved text and never looks up the sequence', async () => {
  due(); down = ['outreachSequence']; await runJob();
  assert.deepEqual([lastSent.subject, lastSent.body, lastSent.requireAppReply, lastSent.requestId], ['Approved 1', 'Approved text 1', true, 'seq:run:0']);
  assert.deepEqual([run().currentStep, run().status, run().lastEmailId], [1, 'active', 'e1']); assert.ok(run().nextSendAt > new Date());
});
for (const [what, over] of Object.entries<Row>({
  'no history': { stepHistory: [] }, 'steps without an approval': { stepHistory: [{ approved: { v: 1, contactId: 'lena', email: 'lena@example.com', steps: STEPS } }] }, 'text from the composer': { stepHistory: [{ composerSubject: 'Hello', composerBody: 'Hello' }] },
  "another partner's approval": { stepHistory: approval('other', { email: 'lena@example.com' }) }, 'past the last step': { stepHistory: [], currentStep: 9 }, "another member's partner": { contactId: 'other', stepHistory: approval('other') },
})) test(`the job leaves a run alone: ${what}`, async () => { due(over); const before = structuredClone(T); const r = await runJob(); assert.deepEqual([r.dueRuns, r.heldRuns, delivered], [0, 1, []]); assert.deepEqual(T, before, 'not completed, not changed'); });
test('held runs do not crowd out good ones, over several pages', async () => {
  due({ stepHistory: [] }); const same = new Date(PAST.getTime() - 5 * DAY);
  more(450, (i) => ({ nextSendAt: i < 445 ? same : PAST, ...(i < 445 ? { stepHistory: [] } : {}) }));
  const res = await job.POST(new Request('https://test.example/api/jobs/outreach-sequence-run?limit=3', { method: 'POST' })), r = await res.json();
  assert.deepEqual(delivered, ['more0445', 'more0446', 'more0447']); assert.equal(r.dueRuns, 3); assert.equal(T.followUpSequenceRun.filter((x) => x.status === 'completed').length, 0);
});
test('runs with a new address do not take the places either, and are paused', async () => {
  due(); more(3, () => ({ nextSendAt: new Date(PAST.getTime() - DAY), stepHistory: approval('x', { email: 'old@example.com' }) })); T.followUpSequenceRun.slice(2).forEach((r) => { r.stepHistory[0].approved.contactId = r.contactId; });
  await job.POST(new Request('https://test.example/api/jobs/outreach-sequence-run?limit=1', { method: 'POST' }));
  assert.deepEqual(delivered, ['run']); assert.deepEqual(T.followUpSequenceRun.slice(2).map((r) => [r.status, r.pausedReason]), [['paused', 'email_changed'], ['active', null], ['active', null]]);
});
test('the approval disappears just before sending', async () => { due(); const read = db.followUpSequenceRun.findUnique; (db.followUpSequenceRun as Row).findUnique = async (a: Row) => ({ ...(await read(a)), stepHistory: [] }); try { await runJob(); } finally { (db.followUpSequenceRun as Row).findUnique = read; } assert.deepEqual([delivered, run().status], [[], 'active']); });
test('the job: the last step completes the run', async () => { due({ currentStep: 1 }); await runJob(); assert.deepEqual([run().status, run().nextSendAt, lena().enrolledSequenceId], ['completed', null, null]); });
for (const [what, change, reason] of [['a reply', () => { lena().repliedAt = new Date(); }, 'replied'], ['a stage change', () => { lena().stage = 'partner'; }, 'stage_moved']] as Array<[string, () => void, string]>) test(`the job stops after ${what}`, async () => { due(); change(); await runJob(); assert.deepEqual([delivered, run().status, run().stoppedReason], [[], 'stopped', reason]); });
test('an old reply, from before the approval, stops nothing', async () => { due(); lena().repliedAt = new Date(Date.now() - 30 * DAY); await runJob(); assert.deepEqual(delivered, ['run']); });
test('the job: a handwritten step becomes a task', async () => { due({ currentStep: 1, stepHistory: approval('lena', { steps: [STEPS[0], { ...STEPS[1], channel: 'handwritten', name: 'Card' }, { ...STEPS[1], dayOffset: 14 }] }) }); await runJob(); assert.deepEqual([delivered, run().currentStep, run().status, T.contactActivity.map((a) => a.type)], [[], 2, 'active', ['sequence_handwritten_due']]); });
test('the job: scheduled single emails still go out', async () => {
  due({ status: 'stopped' }); T.outreachEmail.push({ id: 'single', userId: 'u1', contactId: 'lena', status: 'scheduled', scheduledFor: PAST, subject: 'Hi', bodyText: 'Hi', requestId: 'x' }); const r = await runJob(); assert.deepEqual([delivered, r.dueScheduled, r.summary], [['single'], 1, { sent: 1 }]);
  outcome = { kind: 'skipped', reason: 'daily_cap' }; await runJob(); assert.ok(T.outreachEmail[0].scheduledFor > new Date());
  T.outreachEmail[0].scheduledFor = PAST; outcome = { kind: 'failed', emailId: 'single', error: 'lena@example.com refused' }; assert.doesNotMatch(JSON.stringify(await runJob()), /example\.com/);
});
test('the job: opted out ends the follow-ups', async () => { due(); outcome = { kind: 'skipped', reason: 'suppressed' }; await runJob(); assert.deepEqual([run().status, run().stoppedReason, run().nextSendAt], ['stopped', 'suppressed', null]); });

/** Held, with everything a review of the remaining emails needs, and never tried again. */
async function heldStep(reason: string, result: string, emailId: string | null, near_ = Date.now()) {
  assert.deepEqual([run().status, run().pausedReason, run().currentStep, run().nextSendAt, lena().nextFollowUpAt], ['paused', reason, 0, null, null]);
  const { at, ...attempt } = run().stepHistory[1]; near(new Date(at), near_);
  assert.deepEqual(attempt, { stepIndex: 0, channel: 'email', result, attemptEmailId: emailId }); assert.ok(run().stepHistory[0].approved);
  const tries = delivered.length; await refused(() => put('resume'), 409, undefined, reason); await runJob(); assert.equal(delivered.length, tries, 'not tried again');
}
test('the job: an unclear send is held', async () => { due(); outcome = { kind: 'uncertain', emailId: 'e7', error: 'x' }; const r = await runJob(); assert.deepEqual(r.summary, { paused: 1 }); await heldStep('send_uncertain', 'uncertain', 'e7'); });
test('the job: an email that was clearly refused is held', async () => { due(); outcome = { kind: 'failed', emailId: 'e7', error: 'lena@example.com refused' }; const r = await runJob(); assert.doesNotMatch(JSON.stringify([r, run().stepHistory[1], T.contactActivity]), /example\.com|refused/); await heldStep('send_failed', 'failed', 'e7'); });
test('the job: a result it does not know is unclear', async () => { due(); outcome = { kind: 'something new', emailId: 'e7' }; await runJob(); await heldStep('send_uncertain', 'uncertain', 'e7'); });
for (const reason of ['no_address', 'no_sender_name', 'no_reply_address']) test(`the job pauses for something the member can add, and Resume works: ${reason}`, async () => {
  due(); outcome = { kind: 'skipped', reason }; await runJob(); assert.deepEqual([run().status, run().pausedReason, run().currentStep, run().stepHistory.length], ['paused', reason, 0, 1]);
  assert.equal((await put('resume')).status, 200); outcome = { kind: 'sent', emailId: 'e1', status: 'sent', format: 'plain' }; await runJob(); assert.equal(run().currentStep, 1);
});
for (const reason of ['review_changed', 'email_changed', 'approval_missing', 'no_sender_name']) test(`the job writes nothing after the engine paused the run itself: ${reason}`, async () => {
  due(); let left: Row = {}; outcome = { kind: 'skipped', reason: 'stopped', detail: 'x' }; whileSending = () => { Object.assign(run(), { status: 'paused', pausedReason: reason, nextSendAt: null }); lena().nextFollowUpAt = null; left = structuredClone(T); };
  const r = await runJob(); assert.deepEqual(T, left); assert.deepEqual(r.summary, { not_sent: 1 });
  if (reason === 'no_sender_name') assert.equal((await put('resume')).status, 200); else await refused(() => put('resume'), 409, undefined, reason);
});
const MIN = 60_000, email = (over: Row) => ({ id: 'e5', userId: 'u1', contactId: 'lena', sequenceRunId: 'run', requestId: 'seq:run:0', status: 'queued', sentAt: null, createdAt: new Date(), ...over });
/** An earlier attempt of the same step: found before sending, or reported by the engine as a duplicate. */
for (const found of ['before', 'by the engine'] as const) {
  const set = (over: Row) => { due(); const row = email(over); if (found === 'before') T.outreachEmail.push(row); else { outcome = { kind: 'skipped', reason: 'duplicate', emailId: 'e5', emailStatus: row.status }; whileSending = () => { T.outreachEmail.push(row); }; } };
  for (const status of ['sent', 'test', 'delivered', 'opened', 'clicked', 'replied']) test(`an earlier attempt (${found}) that is ${status}: move on`, async () => { set({ status, sentAt: PAST }); await runJob(); assert.deepEqual([run().status, run().currentStep, run().lastEmailId], ['active', 1, 'e5']); assert.equal(delivered.length, found === 'before' ? 0 : 1); });
  test(`an earlier attempt (${found}), queued just under 15 minutes: nothing changes`, async () => { set({ createdAt: new Date(Date.now() - 15 * MIN + 5000) }); const before = structuredClone([run(), lena(), T.contactActivity]); const r = await runJob(); assert.deepEqual([run(), lena(), T.contactActivity], before); assert.deepEqual(r.summary, { not_sent: 1 }); });
  test(`an earlier attempt (${found}), queued just over 15 minutes: held, with the time of that attempt`, async () => { const at = new Date(Date.now() - 15 * MIN - 1000); set({ createdAt: at }); await runJob(); await heldStep('send_uncertain', 'uncertain', 'e5', at.getTime()); });
}
test('an earlier attempt that failed is never sent again', async () => { due(); T.outreachEmail.push(email({ status: 'failed' })); await runJob(); assert.deepEqual(delivered, []); await heldStep('send_failed', 'failed', 'e5'); });
test('a failed attempt from before this release, waiting for its hourly retry: held, not tried again', async () => {
  const old = { stepIndex: 0, at: PAST.toISOString(), result: 'failed', error: 'x' }; due({ stepHistory: [...approval('lena'), old] }); T.outreachEmail.push(email({ status: 'failed', createdAt: PAST })); await runJob();
  assert.deepEqual([delivered, run().status, run().pausedReason, run().nextSendAt, run().currentStep], [[], 'paused', 'send_failed', null, 0]); assert.deepEqual(run().stepHistory.slice(1), [old, { stepIndex: 0, at: PAST.toISOString(), channel: 'email', result: 'failed', attemptEmailId: 'e5' }]);
  await refused(() => put('resume'), 409, undefined, 'send_failed');
});
test("another run's email is not this step", async () => { due(); T.outreachEmail.push(email({ sequenceRunId: 'theirs', userId: 'u2', status: 'sent', sentAt: PAST })); await runJob(); assert.deepEqual(delivered, ['run']); });
test('duplicate, but no earlier email is found: held', async () => { due(); outcome = { kind: 'skipped', reason: 'duplicate', emailId: 'e8', emailStatus: 'queued' }; await runJob(); await heldStep('send_uncertain', 'uncertain', null); });
test('the engine breaks before anything left: the next run may try', async () => { due(); outcome = new Error('lena@example.com'); const before = structuredClone(run()); await runJob(); assert.deepEqual(run(), before); assert.doesNotMatch(JSON.stringify(log), /example/); });
test('the engine breaks after the email was saved: held', async () => { due(); outcome = new Error('lost'); whileSending = () => { T.outreachEmail.push(email({})); }; await runJob(); await heldStep('send_uncertain', 'uncertain', 'e5'); });
test('the engine breaks after the email was sent: move on', async () => { due(); outcome = new Error('lost'); whileSending = () => { T.outreachEmail.push(email({ status: 'sent', sentAt: new Date() })); }; await runJob(); assert.deepEqual([run().status, run().currentStep], ['active', 1]); });
for (const [press, status] of [['pause', 'paused'], ['cancel', 'cancelled'], ['stop', 'stopped']] as const) for (const result of ['uncertain', 'sent'] as const) test(`${press} while an email goes out (${result})`, async () => {
  due(); outcome = { kind: result, emailId: 'e7', status: 'sent', error: 'x' }; whileSending = () => { Object.assign(run(), { status, nextSendAt: null, ...(press === 'pause' ? { pausedReason: 'member' } : { stoppedReason: 'member' }) }); };
  await runJob(); assert.equal(run().status, status);
  if (result === 'sent') { assert.deepEqual([run().currentStep, run().stepHistory[1].emailId], [1, 'e7']); return; }
  assert.deepEqual([run().currentStep, run().pausedReason, run().stepHistory[1].attemptEmailId, run().stoppedReason], [0, 'send_uncertain', 'e7', press === 'pause' ? null : 'member']);
});
for (const reason of ['send_uncertain', 'send_failed']) test(`cancel keeps what is known about the last email: ${reason}`, async () => { const kept = [...approval('lena'), { stepIndex: 0, result: 'x', attemptEmailId: 'e7' }]; reset({ status: 'paused', pausedReason: reason, stepHistory: kept }); await put('cancel'); assert.deepEqual([run().pausedReason, run().stepHistory], [reason, kept]); });
test('the job cannot reach the database: no personal data in the answer or the log', async () => { due(); down = ['followUpSequenceRun']; const r = await runJob(); assert.deepEqual(Object.keys(r).sort(), ['code', 'error']); assert.doesNotMatch(JSON.stringify([r, log]), /example/); });

// ── Pressed twice, and changes in between ──
for (const [action, status] of [['pause', 'active'], ['resume', 'paused'], ['cancel', 'active']] as const) {
  test(`${action} twice does it once`, async () => { reset({ status }); assert.equal((await put(action)).status, 200); await refused(() => put(action), 409); });
  test(`${action} twice at the same moment does it once`, async () => {
    reset({ status });
    assert.deepEqual((await Promise.all([put(action), put(action)])).map((r) => r.status).sort(), [200, 409]);
    assert.equal(T.contactActivity.length, 1);
  });
}
/** Another change lands between the read and the write. Only that change may be left. */
async function overtaken(action: Action, from: string, change: Row, sentence: string) {
  reset({ status: from, nextSendAt: PAST });
  const others = structuredClone([T.referralContact, T.contactActivity]);
  meanwhile = () => { Object.assign(run(), change); };
  const want = { ...structuredClone(run()), ...change };
  const r = await put(action);
  assert.deepEqual([r.status, r.body.error], [409, sentence]);
  assert.deepEqual(run(), want);
  assert.deepEqual([T.referralContact, T.contactActivity], others);
}
const STOP = { status: 'stopped', stoppedReason: 'replied', nextSendAt: null };
test('resume, stopped in between', () => overtaken('resume', 'paused', STOP, "This sequence is stopped, so it can't be resumed."));
test('pause, stopped in between', () => overtaken('pause', 'active', STOP, "This sequence is stopped, so it can't be paused."));
test('cancel, completed in between', () => overtaken('cancel', 'active', { status: 'completed', nextSendAt: null }, 'This sequence is already completed.'));
test('resume, new send date in between', () => overtaken('resume', 'paused', { nextSendAt: FUTURE, currentStep: 1 }, 'This sequence just changed, so please try again.'));
test('resume, address changed in between', () => overtaken('resume', 'paused', { pausedReason: 'email_changed' }, 'This sequence just changed, so please try again.'));
test('removed in between', async () => {
  reset(); meanwhile = () => { T.followUpSequenceRun = []; };
  const r = await put('pause'); assert.deepEqual([r.status, r.body.error], [404, 'This sequence was not found.']); assert.equal(T.contactActivity.length, 0);
});
test('moved to another member in between', async () => {
  reset(); meanwhile = () => { run().userId = 'u2'; };
  assert.equal((await put('pause')).status, 404); assert.equal(run().status, 'active');
});

// ── Who and what is asked ──
for (const action of ['pause', 'resume', 'cancel']) test(`${action}: another member's sequence looks like a missing one`, async () => {
  reset(); await refused(() => put(action, 'theirs'), 404, 'This sequence was not found.'); await refused(() => put(action, 'missing'), 404, 'This sequence was not found.');
});
const BAD = 'This request could not be read, so nothing was changed.';
for (const action of ['stop', 'Resume', 'constructor', '']) test(`unknown action "${action}"`, async () => { reset(); await refused(() => put(action), 400, BAD); });
for (const [name, body] of Object.entries({
  'broken JSON': '{"runId":', empty: '', null: 'null', list: '[]', text: '"run"', 'no id': '{"action":"cancel"}', 'no action': '{"runId":"run"}', 'empty id': '{"runId":"","action":"cancel"}',
  'id as a condition': '{"runId":{"in":["run"]},"action":"cancel"}', 'id as a list': '{"runId":["run"],"action":"cancel"}', 'id as a number': '{"runId":1,"action":"cancel"}', 'action as a list': '{"runId":"run","action":["cancel"]}',
})) test(`broken input: ${name}`, async () => { reset(); await refused(() => send(body), 400, BAD); });
test('not signed in', async () => { reset(); session = null; await refused(() => put('cancel'), 401); });
for (const [who, user, headers] of [
  ['staff signed in as the member', { impersonation: { adminId: 'a1' } }, {}], ['a preview account', { previewActor: 'free_new_user' }, {}], ['a token', {}, { authorization: 'Bearer made-up' }], ['another website', {}, { origin: 'https://elsewhere.example' }],
] as Array<[string, Row, Row]>) test(`refused: ${who}`, async () => { reset({ status: 'paused' }); Object.assign(session!.user, user); await refused(() => send('{"runId":"run","action":"resume"}', headers), 403, undefined, 'member_only'); });
test('database down', async () => { reset(); down = ['followUpSequenceRun']; await refused(() => put('cancel'), 500); });

// ── A side effect fails after the status changed: the change counts, and the member is told it worked ──
for (const broken of ['referralContact', 'contactActivity']) for (const [action, from, to] of [['resume', 'paused', 'active'], ['cancel', 'active', 'cancelled']]) {
  test(`${action} counts when ${broken} cannot be saved`, async () => {
    reset({ status: from }); readOnly = [broken]; log = [];
    assert.equal((await put(action)).status, 200); assert.equal(run().status, to);
    if (broken === 'referralContact') assert.equal(T.contactActivity.length, 1); else assert.deepEqual(lena().nextFollowUpAt, run().nextSendAt);
    // The full error can repeat names and email addresses, so the log holds only the part, the id and the code.
    assert.deepEqual(log.map((l) => l[1]), [{ part: broken === 'referralContact' ? 'contact' : 'history', runId: 'run', error: 'P1001' }]);
  });
}

test('resume when the address cannot be read: nothing changes', async () => { reset({ status: 'paused' }); down = ['referralContact']; await refused(() => put('resume'), 500, undefined, 'failed'); assert.doesNotMatch(JSON.stringify(log), /example/); });

// ── The screen ──
const textOf = (n: ReactTestInstance): string => n.children.map((c) => (typeof c === 'string' ? c : textOf(c))).join('');
type Screen = { text: () => string; has: (name: RegExp) => boolean; button: (name: RegExp) => ReactTestInstance; press: (name: RegExp) => Promise<void>; lists: () => number; cards: () => string[] };
/** `answer` stands in for the server's answer. Without it, the real handler answers. */
async function onScreen(check: (s: Screen) => Promise<void>, answer?: () => Promise<Response>) {
  toasts.length = 0;
  let lists = 0, tree!: ReactTestRenderer;
  const realFetch = global.fetch;
  global.fetch = (async (url: string, init?: RequestInit) => {
    assert.equal(url, '/api/follow-up-sequences');
    if (init?.method === 'PUT') return answer ? answer() : route.PUT(new Request(`https://test.example${url}`, { ...init, headers: { ...(init.headers as Row), origin: 'https://test.example' } }));
    lists++; return Response.json({ runs: T.followUpSequenceRun.filter((r) => r.userId === 'u1').map((r) => ({ ...r, contact: { ...lena(), name: r.name ?? lena().name } })), defaultSteps: [] });
  }) as any;
  try {
    await act(async () => { tree = create(React.createElement(FollowUpSequencesClient) as any); });
    const buttons = () => tree.root.findAll((n: ReactTestInstance) => n.type === 'button');
    const button = (name: RegExp) => { const b = buttons().find((x) => name.test(textOf(x).trim())); assert.ok(b, `No button ${name}`); return b; };
    await check({
      button, text: () => textOf(tree.root), lists: () => lists,
      has: (name) => buttons().some((x) => name.test(textOf(x).trim())),
      press: async (name) => { await act(async () => { await button(name).props.onClick(); }); },
      cards: () => buttons().map((x) => textOf(x)).filter((t) => t.includes(' · Step ')).map((t) => t.replace(/No practice · Step \d+\/\d+/, ': ')),
    });
  } finally { global.fetch = realFetch; await act(async () => { tree?.unmount(); }); }
}
for (const [action, status, sentence, label] of [['Pause', 'active', 'Sequence paused', 'Paused'], ['Resume', 'paused', 'Sequence resumed', 'Active'], ['Cancel', 'active', 'Sequence canceled', 'Canceled']] as const) {
  test(`screen: ${action} works`, async () => {
    reset({ status });
    await onScreen(async (s) => {
      await s.press(/^Lena Example/); await s.press(new RegExp(`^${action}$`));
      assert.deepEqual(toasts, [['success', sentence]]); assert.equal(s.lists(), 2);
      assert.deepEqual(s.cards(), [`Lena Example: ${label}`]);
    });
  });
}
test('screen: a refusal shows the sentence and loads the list again', async () => {
  reset();
  await onScreen(async (s) => {
    await s.press(/^Lena Example/); Object.assign(run(), { status: 'cancelled', nextSendAt: null }); await s.press(/^Cancel$/);
    assert.deepEqual(toasts, [['error', 'This sequence is already canceled.']]); assert.equal(s.lists(), 2);
    assert.deepEqual(s.cards(), ['Lena Example: Canceled']); assert.ok(!s.has(/^(Pause|Resume|Cancel)$/));
  });
});
for (const [name, answer] of Object.entries<() => Promise<Response>>({
  'no network': async () => { throw new TypeError('Failed to fetch'); },
  'a 502 page': async () => new Response('<html>', { status: 502 }),
  'an error that is not a sentence': async () => Response.json({ error: { code: 504 } }, { status: 504 }),
  'a page instead of the answer': async () => new Response('<html>', { status: 200 }),
})) for (const action of ['Pause', 'Cancel']) test(`screen: ${action}, ${name} leaves it open`, async () => {
  reset();
  await onScreen(async (s) => {
    await s.press(/^Lena Example/); await s.press(new RegExp(`^${action}$`));
    assert.deepEqual(toasts, [['error', UNSURE]]);
    assert.deepEqual(s.cards(), ['Lena Example: Active']);
    assert.ok(!s.button(/^Pause$/).props.disabled && !s.button(/^Cancel$/).props.disabled, 'the buttons work again');
  }, answer);
});
const LABELS: Record<string, string> = { active: 'Active', paused: 'Paused', completed: 'Completed', stopped: 'Stopped', cancelled: 'Canceled' };
/** One sequence per status, two stopped ones, and one with a status this screen does not know. */
const oneOfEach = () => { reset({ name: 'active' }); for (const status of ['paused', 'completed', 'stopped', 'stopped', 'cancelled', 'archived']) T.followUpSequenceRun.push({ ...run(), id: `${status}${T.followUpSequenceRun.length}`, status, name: status }); };
test('screen: every status has its own label, and an unknown one is not "Active"', async () => {
  oneOfEach();
  await onScreen(async (s) => {
    assert.deepEqual(s.cards(), ['active: Active', 'paused: Paused', 'completed: Completed', 'stopped: Stopped', 'stopped: Stopped', 'cancelled: Canceled', 'archived: Unknown']);
    assert.doesNotMatch(s.text().replace('cancelled', ''), /cancelled/i, 'only the made-up contact name has the old spelling');
  });
});
for (const [status, label] of Object.entries(LABELS)) test(`screen: the filter ${label} shows only those`, async () => {
  oneOfEach();
  await onScreen(async (s) => {
    const n = status === 'stopped' ? 2 : 1;
    await s.press(new RegExp(`^${label} \\(${n}\\)$`));
    assert.deepEqual(s.cards(), Array(n).fill(`${status}: ${label}`));
  });
});

(async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  console.error = (...a: unknown[]) => { log.push(a); }; // Expected failures are logged by the route.
  const failed: string[] = [];
  for (const [name, fn] of tests) { try { await fn(); } catch (e) { failed.push(`${name}: ${String((e as Error).message).split('\n').slice(0, 3).join(' ')}`); } }
  console.error = realError;
  for (const f of failed) console.log(`FAIL ${f}`);
  console.log(`follow-up sequences route: ${tests.length - failed.length} of ${tests.length} passed`);
  process.exit(failed.length ? 1 : 0);
})();
