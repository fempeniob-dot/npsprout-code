import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
const testRequire = createRequire(__filename);

// The real PUT handler, the real hourly job and the real screen. Sign-in, sending and the database are made up.
type Row = Record<string, any>;
type Action = 'pause' | 'resume' | 'cancel';
const DAY = 86_400_000;
const PAST = new Date(Date.now() - 3 * DAY), FUTURE = new Date(Date.now() + 3 * DAY);

let session: Row | null;
let T: Record<string, Row[]> = {};
let down: string[] = [];
/** Runs once, right before the next write to the runs: another tab or the hourly job is faster. */
let meanwhile: (() => void) | null = null;
let delivered: string[] = [];
let outcome: Row = { kind: 'sent', emailId: 'e1', status: 'sent', format: 'plain' };

const plain = (v: unknown) => (v instanceof Date ? v.getTime() : v ?? null);
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, v]) => {
    if (v === undefined) return true;
    const r = row[key] ?? null;
    if (v === null || typeof v !== 'object' || v instanceof Date) return plain(r) === plain(v);
    return Object.entries(v as Row).every(([op, x]) => {
      if (op === 'in') return x.includes(r);
      if (op === 'notIn') return r !== null && !x.includes(r);
      if (op === 'lte') return r !== null && Number(plain(r)) <= Number(plain(x));
      throw new Error(`The made-up database does not know "${op}"`);
    });
  });
}
function table(name: string) {
  const rows = () => { if (down.includes(name)) throw Object.assign(new Error(`${name} is down, sent for lena@example.com`), { code: 'P1001' }); return (T[name] ??= []); };
  const find = (where?: Row) => rows().filter((r) => matches(r, where));
  const interrupt = () => { if (name === 'followUpSequenceRun' && meanwhile) { const f = meanwhile; meanwhile = null; f(); } };
  return {
    findMany: async (a: Row = {}) => structuredClone(find(a.where)),
    findFirst: async (a: Row = {}) => structuredClone(find(a.where)[0] ?? null),
    findUnique: async (a: Row) => structuredClone(find(a.where)[0] ?? null),
    create: async ({ data }: Row) => { rows().push({ ...data }); return { ...data }; },
    update: async ({ where, data }: Row) => { interrupt(); const r = find(where)[0]; if (!r) throw new Error('Record not found'); return structuredClone(Object.assign(r, data)); },
    updateMany: async ({ where, data }: Row) => { interrupt(); const f = find(where); f.forEach((r) => Object.assign(r, data)); return { count: f.length }; },
  };
}
const db = Object.fromEntries(['user', 'followUpSequenceRun', 'referralContact', 'contactActivity', 'outreachSequence', 'outreachEmail'].map((n) => [n, table(n)]));

const toasts: Array<[string, string]> = [];
const stubs: Row = {
  'next-auth': { getServerSession: async () => session },
  '@/lib/auth': { authOptions: {} },
  '@/lib/preview-actor': { freeUserPreviewActive: () => false },
  '@/lib/db': { prisma: db },
  '@/lib/jobs/auth': { isJobAuthorized: () => true },
  '@/lib/listings/auto-assign': { autoAssignOpenRequests: async () => 0 },
  '@/lib/outreach/send': {
    deliverToContact: async (a: Row) => { delivered.push(a.sequenceRunId); return outcome; },
    identityFor: () => ({}), isSequenceSandbox: async () => false, isEmailSandbox: async () => false, publicBaseUrl: () => 'https://test.example',
    loadSender: async ({ id }: Row) => ({ id, email: `${id}@example.com`, outreachPreference: null }), remainingFor: async () => 50, stopActiveRuns: async () => 0,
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
function reset(over: Row = {}) {
  session = { user: { email: 'u1@example.com' } }; down = []; meanwhile = null; delivered = [];
  outcome = { kind: 'sent', emailId: 'e1', status: 'sent', format: 'plain' };
  const base = { contactId: 'lena', sequenceId: 'intro', sequenceName: 'Introduction', currentStep: 0, totalSteps: 2, status: 'active', nextSendAt: FUTURE, completedAt: null, pausedAt: null, pausedReason: null, stoppedReason: null, stepHistory: [], createdAt: new Date(Date.now() - 5 * DAY) };
  T = {
    user: [{ id: 'u1', email: 'u1@example.com' }, { id: 'u2', email: 'u2@example.com' }],
    referralContact: [
      { id: 'lena', userId: 'u1', name: 'Lena Example', email: 'lena@example.com', zipCode: '97201', stage: 'to_contact', repliedAt: null, enrolledSequenceId: 'run', nextFollowUpAt: FUTURE },
      { id: 'other', userId: 'u2', name: 'Other Example', email: 'other@example.com', zipCode: '97201', stage: 'to_contact', repliedAt: null, enrolledSequenceId: 'theirs', nextFollowUpAt: PAST },
    ],
    outreachSequence: [{ id: 'intro', steps: [0, 7].map((d, i) => ({ id: `s${i}`, name: `Step ${i + 1}`, channel: 'email', dayOffset: d, subject: 'Hello', body: 'Hello there', enabled: true })) }],
    followUpSequenceRun: [
      { ...base, id: 'run', userId: 'u1', ...(over.status === 'paused' ? { pausedAt: PAST, pausedReason: 'member' } : {}), ...over },
      { ...base, id: 'theirs', userId: 'u2', contactId: 'other', status: 'paused', pausedReason: 'member' },
    ],
    contactActivity: [], outreachEmail: [],
  };
}
const send = async (body: string) => {
  const res = await route.PUT(new Request('https://test.example/api/follow-up-sequences', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body }));
  return { status: res.status as number, body: (await res.json()) as Row };
};
const put = (action: unknown, runId: unknown = 'run') => send(JSON.stringify({ runId, action }));
const runJob = async () => { const res = await job.POST(new Request('https://test.example/api/jobs/outreach-sequence-run', { method: 'POST' })); return (await res.json()) as Row; };
/** The call is refused with this sentence, and no table changed. */
async function refused(call: () => Promise<{ status: number; body: Row }>, status: number, sentence?: string) {
  const before = structuredClone(T);
  const r = await call();
  assert.equal(r.status, status, JSON.stringify(r.body));
  assert.equal(r.body.success, undefined);
  if (sentence) assert.equal(r.body.error, sentence);
  if (sentence !== ADDRESS_CHANGED) assert.match(r.body.error, /^[A-Z][^.]*\.$/, 'one plain sentence');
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
  test(`${action} on ${status} is refused`, async () => { reset({ status, nextSendAt: PAST }); await refused(() => put(action), 409, sentence); });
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
  await refused(() => put('resume'), 409, ADDRESS_CHANGED);
  assert.equal((await put('cancel')).status, 200);
});
test('a daily limit moves the date, and resume keeps that date', async () => {
  reset({ nextSendAt: PAST }); outcome = { kind: 'skipped', reason: 'daily_cap' };
  await runJob(); const later = run().nextSendAt; assert.ok(later.getTime() > Date.now());
  await put('pause'); await put('resume');
  assert.deepEqual(run().nextSendAt, later);
});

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
test('account not found', async () => { reset(); T.user = []; await refused(() => put('cancel'), 404); });
test('database down', async () => { reset(); down = ['followUpSequenceRun']; await refused(() => put('cancel'), 500); });

// ── A side effect fails after the status changed: the change counts, and the member is told it worked ──
for (const broken of ['referralContact', 'contactActivity']) for (const [action, from, to] of [['resume', 'paused', 'active'], ['cancel', 'active', 'cancelled']]) {
  test(`${action} counts when ${broken} cannot be saved`, async () => {
    reset({ status: from }); down = [broken]; log = [];
    assert.equal((await put(action)).status, 200); assert.equal(run().status, to);
    if (broken === 'referralContact') assert.equal(T.contactActivity.length, 1); else assert.deepEqual(lena().nextFollowUpAt, run().nextSendAt);
    // The full error can repeat names and email addresses, so the log holds only the part, the id and the code.
    assert.deepEqual(log.map((l) => l[1]), [{ part: broken === 'referralContact' ? 'contact' : 'history', runId: 'run', error: 'P1001' }]);
  });
}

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
    if (init?.method === 'PUT') return answer ? answer() : route.PUT(new Request(`https://test.example${url}`, init));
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
