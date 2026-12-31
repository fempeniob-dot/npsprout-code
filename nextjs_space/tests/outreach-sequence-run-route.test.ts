import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import { inspect } from 'node:util';
import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
const testRequire = createRequire(__filename);

// The real PATCH handler, the real approval checks and the real "Templates & sequences" screen. Sign-in and the database are made up.
type Row = Record<string, any>;
type Action = 'pause' | 'resume' | 'stop';
type Answer = { status: number; body: Row };
const DAY = 86_400_000;
const PAST = new Date(Date.now() - 3 * DAY), FUTURE = new Date(Date.now() + 3 * DAY);
const CHANGED = 'This sequence just changed, so please try again.', MISSING = 'Sequence run not found.';
const UNSURE = 'We could not tell if this worked. Emails may still go out. Reload the page to check.';

let session: Row | null;
let T: Record<string, Row[]> = {};
let down: string[] = [];
/** Tables that can be read but not changed. */
let readOnly: string[] = [];
/** Runs once, right before the next write to the runs: a reply, another tab or the hourly job is faster. */
let meanwhile: (() => void) | null = null;
/** Called after each write to the runs. */
let written: (() => void) | null = null;
/** Two tabs: the first read waits here until the second one has read too. */
let bothRead: { left: number; go: () => void; all: Promise<void> } | null = null;

const plain = (v: unknown) => (v instanceof Date ? v.getTime() : v ?? null);
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, v]) => {
    if (v === undefined) return true;
    const r = row[key] ?? null;
    if (v === null || typeof v !== 'object' || v instanceof Date) return plain(r) === plain(v);
    return Object.entries(v as Row).every(([op, x]) => {
      if (op === 'in') return x.includes(r);
      throw new Error(`The made-up database does not know "${op}"`);
    });
  });
}
function table(name: string) {
  // Like the real one, the error repeats what was sent. None of that may reach the log.
  const rows = (sent?: unknown) => { if (down.includes(name)) throw Object.assign(new Error(`Invalid call for lena@example.com: ${JSON.stringify(sent)}`), { code: 'P1001', meta: { sent } }); return (T[name] ??= []); };
  const saving = (sent: unknown) => { if (readOnly.includes(name)) throw Object.assign(new Error(`Invalid call for lena@example.com: ${JSON.stringify(sent)}`), { code: 'P1001', meta: { sent } }); return rows(sent); };
  const isRuns = name === 'followUpSequenceRun';
  const before = () => { if (isRuns && meanwhile) { const f = meanwhile; meanwhile = null; f(); } };
  const pick = (r: Row | undefined, select?: Row) => (r ? structuredClone(select ? Object.fromEntries(Object.keys(select).map((k) => [k, r[k]])) : r) : null);
  return {
    findFirst: async ({ where, select }: Row) => {
      const found = pick(rows(where).filter((r) => matches(r, where))[0], select);
      if (isRuns && bothRead) { const gate = bothRead; if (!--gate.left) { bothRead = null; gate.go(); } await gate.all; }
      return found;
    },
    create: async ({ data }: Row) => { saving(data).push({ ...data }); return { ...data }; },
    update: async ({ where, data }: Row) => { before(); const r = rows(data).filter((x) => matches(x, where))[0]; if (!r) throw new Error('Record not found'); Object.assign(r, data); const kept = structuredClone(r); if (isRuns) written?.(); return kept; },
    updateMany: async ({ where, data }: Row) => { before(); const f = saving(data).filter((x) => matches(x, where)); f.forEach((r) => Object.assign(r, data)); if (isRuns) written?.(); return { count: f.length }; },
  };
}
const db = Object.fromEntries(['followUpSequenceRun', 'referralContact', 'contactActivity'].map((n) => [n, table(n)]));

const toasts: Array<[string, string]> = [];
const h = React.createElement;
const Shown = React.createContext('');
const box = ({ children }: Row) => h('div', null, children);
const hidden = () => null;
const stubs: Row = {
  '@/auth': { auth: async () => session },
  '@/lib/outreach/send': { loadSender: async ({ email }: Row) => (email === 'u1@example.com' ? { id: 'u1', email } : null) },
  '@/lib/db': { prisma: db },
  'next/navigation': { useSearchParams: () => new URLSearchParams('section=sequences') },
  sonner: { toast: { success: (m: string) => toasts.push(['success', m]), error: (m: string) => toasts.push(['error', m]) } },
  '@/components/coach-tour': { CoachTour: hidden, GuideMeButton: hidden },
  '@/components/ui/tabs': {
    Tabs: ({ value, children }: Row) => h(Shown.Provider, { value }, children), TabsList: box, TabsTrigger: hidden,
    TabsContent: ({ value, children }: Row) => (React.useContext(Shown) === value ? h('div', null, children) : null),
  },
  '@/components/ui/dialog': Object.fromEntries(['Dialog', 'DialogContent', 'DialogDescription', 'DialogFooter', 'DialogHeader', 'DialogTitle'].map((n) => [n, hidden])),
  './inbox-panel': { InboxPanel: hidden }, './mailbox-panel': { MailboxPanel: hidden }, './merge-field-editor': { MergeFieldEditor: hidden },
};
const loader = Module as unknown as { _load: (id: string, ...rest: any[]) => any };
const original = loader._load;
loader._load = function (id, ...rest) { return id in stubs ? stubs[id] : original.call(this, id, ...rest); };
const route = testRequire('../app/api/outreach/sequences/runs/[id]/route');
const { OutreachTab } = testRequire('../components/outreach/outreach-tab');
loader._load = original;

const realError = console.error;
let log: string[] = [];
const run = () => T.followUpSequenceRun.find((r) => r.id === 'run')!;
const lena = () => T.referralContact.find((c) => c.id === 'lena')!;
const approval = (contactId: string, email = `${contactId}@example.com`) => [{ approved: { v: 1, contactId, email, steps: [0, 7].map((dayOffset, i) => ({ name: `Step ${i + 1}`, channel: 'email', dayOffset, subject: 'Hello', body: 'Hello there', enabled: true })), approvedAt: PAST.toISOString() } }];
function reset(over: Row = {}) {
  session = { user: { id: 'u1', email: 'u1@example.com' } }; down = []; readOnly = []; meanwhile = null; written = null; bothRead = null; log = [];
  const base = {
    contactId: 'lena', sequenceId: 'intro', sequenceName: 'Introduction', currentStep: 0, totalSteps: 2, status: 'active', nextSendAt: FUTURE, lastSentAt: PAST, completedAt: null,
    pausedAt: null, pausedReason: null, stoppedReason: null, stepHistory: approval('lena'), lastEmailId: 'e1', createdAt: PAST, updatedAt: PAST,
  };
  T = {
    referralContact: [
      { id: 'lena', userId: 'u1', name: 'Lena Example', email: 'lena@example.com', enrolledSequenceId: 'run', nextFollowUpAt: FUTURE },
      { id: 'other', userId: 'u2', name: 'Other Example', email: 'other@example.com', enrolledSequenceId: 'theirs', nextFollowUpAt: PAST },
    ],
    followUpSequenceRun: [
      { ...base, id: 'run', userId: 'u1', ...(over.status === 'paused' ? { pausedAt: PAST, pausedReason: 'member' } : {}), ...over },
      { ...base, id: 'theirs', userId: 'u2', contactId: 'other', status: 'paused', pausedReason: 'member', stepHistory: approval('other') },
    ],
    contactActivity: [],
  };
}
const ORIGIN = { origin: 'https://test.example' };
const send = async (body: string, id = 'run', headers: Row = {}): Promise<Answer> => {
  const res: Response = await route.PATCH(new Request(`https://test.example/api/outreach/sequences/runs/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', ...ORIGIN, ...headers }, body }), { params: Promise.resolve({ id }) });
  return { status: res.status, body: await res.json() };
};
const patch = (action: unknown, id?: string) => send(JSON.stringify({ action }), id);
/** Refused with exactly this sentence, and no table changed. */
async function refused(call: () => Promise<Answer>, status: number, error: string, code: string) {
  const before = structuredClone(T);
  assert.deepEqual(await call(), { status, body: { code, error } });
  assert.deepEqual(T, before, 'nothing changed');
}
/** It worked, and the answer is exactly the saved run. */
function worked(r: Answer) {
  assert.deepEqual(r, { status: 200, body: { run: JSON.parse(JSON.stringify(run())) } });
}
const near = (d: Date) => assert.ok(d && Math.abs(d.getTime() - Date.now()) < 5000, `Unexpected date ${d}`);

const tests: Array<[string, () => Promise<void>]> = [];
const test = (name: string, fn: () => Promise<void>) => { tests.push([name, fn]); };

// ── Each action on each status ──
const FROM: Record<Action, string[]> = { pause: ['active'], resume: ['paused'], stop: ['active', 'paused'] };
const TOO_LATE: Record<Action, string> = { pause: 'Only active sequences can be paused.', resume: 'Only paused sequences can be resumed.', stop: 'This sequence has already finished.' };
const ACTIONS = Object.keys(FROM) as Action[];
for (const action of ACTIONS) for (const status of ['active', 'paused', 'stopped', 'completed', 'cancelled']) {
  if (!FROM[action].includes(status)) test(`${action} on ${status} is refused`, async () => { reset({ status, nextSendAt: PAST }); await refused(() => patch(action), 409, TOO_LATE[action], 'not_allowed'); });
}
test('pause on active', async () => {
  reset(); const contact = structuredClone(lena()), was = structuredClone(run());
  worked(await patch('pause')); near(run().pausedAt);
  assert.deepEqual(run(), { ...was, status: 'paused', pausedReason: 'member', pausedAt: run().pausedAt });
  assert.deepEqual(lena(), contact);
  assert.deepEqual(T.contactActivity, [{ contactId: 'lena', type: 'sequence_paused', description: '"Introduction" paused' }]);
});
for (const [name, date] of [['an old', PAST], ['an empty', null], ['a future', FUTURE]] as const) test(`resume with ${name} send date`, async () => {
  reset({ status: 'paused', nextSendAt: date });
  worked(await patch('resume'));
  assert.deepEqual([run().status, run().pausedReason, run().pausedAt], ['active', null, null]);
  if (date === FUTURE) assert.deepEqual(run().nextSendAt, FUTURE); else near(run().nextSendAt);
  assert.deepEqual([lena().nextFollowUpAt, lena().enrolledSequenceId], [run().nextSendAt, 'run']);
  assert.deepEqual(T.contactActivity, [{ contactId: 'lena', type: 'sequence_resumed', description: '"Introduction" resumed' }]);
});
for (const status of FROM.stop) test(`stop on ${status}`, async () => {
  reset({ status });
  worked(await patch('stop'));
  assert.deepEqual([run().status, run().stoppedReason, run().nextSendAt], ['stopped', 'member', null]);
  assert.deepEqual([lena().enrolledSequenceId, lena().nextFollowUpAt], [null, null]);
  assert.deepEqual(T.contactActivity, [{ contactId: 'lena', type: 'sequence_stopped', description: '"Introduction" stopped by you', metadata: { reason: 'member' } }]);
});
// ── Held follow-ups: Resume is refused, Stop works and keeps what is known about the last email ──
const VERIFY = 'We could not verify the approval for these emails. Stop this sequence, then review the emails that were not sent.', ADDRESS = 'The email address changed after you approved these emails. Stop this sequence under Templates & sequences, then approve new emails.';
const UNCLEAR = 'We could not confirm whether the last email was sent. Stop this sequence, then review the emails that were not sent.', FAILED = 'The last email was not sent. Stop this sequence, then review the emails that were not sent.';
for (const [i, [code, error, over]] of ([
  ['approval_missing', VERIFY, { pausedReason: 'member', stepHistory: [] }], ['approval_missing', VERIFY, { pausedReason: 'member', stepHistory: [{ stepIndex: 0 }] }],
  ['email_changed', ADDRESS, { pausedReason: 'member', stepHistory: approval('lena', 'old@example.com') }], ['email_changed', ADDRESS, { pausedReason: 'email_changed' }],
  ['review_changed', 'The sender, your practice details or test mode changed after you approved these emails. Stop this sequence, then review the emails that were not sent.', { pausedReason: 'review_changed' }], ['approval_missing', VERIFY, { pausedReason: 'approval_missing' }],
  ['send_uncertain', UNCLEAR, { pausedReason: 'send_uncertain' }], ['send_failed', FAILED, { pausedReason: 'send_failed' }], ['send_uncertain', UNCLEAR, { pausedReason: 'send_uncertain', stepHistory: [] }],
] as Array<[string, string, Row]>).entries()) test(`held ${i + 1}, ${code}: resume is refused, stop works`, async () => {
  reset({ status: 'paused', ...over }); const { pausedReason, stepHistory } = run();
  await refused(() => patch('resume'), 409, error, code);
  worked(await patch('stop')); assert.deepEqual([run().status, run().nextSendAt, run().pausedReason, run().stepHistory], ['stopped', null, pausedReason, stepHistory]);
});
for (const reason of ['no_address', 'no_sender_name', 'no_reply_address']) test(`resume after the member added what was missing: ${reason}`, async () => { reset({ status: 'paused', pausedReason: reason, nextSendAt: null }); worked(await patch('resume')); assert.equal(run().status, 'active'); near(run().nextSendAt); });
test('resume when the partner is gone is refused', async () => { reset({ status: 'paused' }); T.referralContact = []; await refused(() => patch('resume'), 409, ADDRESS, 'email_changed'); });

// ── Something changes between reading and writing. Only that change may be left. ──
async function overtaken(action: Action, from: string, change: Row) {
  reset({ status: from, nextSendAt: PAST });
  const others = structuredClone([T.referralContact, T.contactActivity]);
  meanwhile = () => { Object.assign(run(), change); };
  const want = { ...structuredClone(run()), ...change };
  assert.deepEqual(await patch(action), { status: 409, body: { code: 'changed', error: CHANGED } });
  assert.deepEqual(run(), want);
  assert.deepEqual([T.referralContact, T.contactActivity], others);
}
const REPLY = { status: 'stopped', stoppedReason: 'replied', nextSendAt: null };
for (const action of ACTIONS) for (const from of FROM[action]) {
  test(`${action} on ${from}, a reply stops it in between`, () => overtaken(action, from, REPLY));
  // Only the status differs, so the date and the reason can't be what catches it.
  test(`${action} on ${from}, only the status changed in between`, () => overtaken(action, from, { status: 'completed' }));
}
test('resume, new send date in between', () => overtaken('resume', 'paused', { nextSendAt: FUTURE }));
test('resume, no send date any more', () => overtaken('resume', 'paused', { nextSendAt: null }));
test('resume, new pause reason in between', () => overtaken('resume', 'paused', { pausedReason: 'email_changed' }));
for (const action of ['pause', 'stop'] as const) test(`${action} works when the hourly job just moved the date and the step`, async () => {
  reset({ nextSendAt: PAST }); meanwhile = () => { Object.assign(run(), { nextSendAt: FUTURE, currentStep: 1 }); };
  worked(await patch(action));
  assert.deepEqual([run().status, run().currentStep, run().nextSendAt], action === 'stop' ? ['stopped', 1, null] : ['paused', 1, FUTURE]);
});
for (const [from, to] of [['active', 'paused'], ['paused', 'active']]) test(`stop works when it became ${to} in between`, async () => {
  reset({ status: from }); meanwhile = () => { Object.assign(run(), { status: to, pausedReason: to === 'paused' ? 'no_address' : null }); };
  worked(await patch('stop')); assert.equal(run().status, 'stopped');
});
test('removed in between', async () => {
  reset(); meanwhile = () => { T.followUpSequenceRun = []; };
  assert.deepEqual(await patch('pause'), { status: 404, body: { code: 'not_found', error: MISSING } }); assert.equal(T.contactActivity.length, 0);
});
test('moved to another member in between', async () => {
  reset(); meanwhile = () => { run().userId = 'u2'; };
  assert.equal((await patch('stop')).status, 404); assert.equal(run().status, 'active'); assert.equal(T.contactActivity.length, 0);
});

// ── Two tabs at once: both read before either writes ──
async function twoTabs(from: string, first: Action, second: Action) {
  reset({ status: from });
  let go!: () => void; const all = new Promise<void>((done) => { go = done; }); bothRead = { left: 2, go, all };
  return Promise.all([patch(first), patch(second)]);
}
for (const action of ACTIONS) for (const from of FROM[action]) test(`${action} twice at once on ${from} counts once`, async () => {
  const answers = await twoTabs(from, action, action);
  assert.deepEqual(answers.map((r) => r.status).sort(), [200, 409]);
  assert.equal(answers.find((r) => r.status === 409)!.body.error, CHANGED);
  assert.equal(T.contactActivity.length, 1);
});
for (const [from, other] of [['paused', 'resume'], ['active', 'pause']] as const) for (const order of [['stop', other], [other, 'stop']] as const) {
  test(`${order.join(' and ')} at once on ${from}: stopped in the end`, async () => {
    const answers = await twoTabs(from, order[0], order[1]);
    assert.equal(answers[order.indexOf('stop' as never)].status, 200);
    assert.deepEqual([run().status, run().nextSendAt], ['stopped', null]);
    assert.deepEqual([lena().enrolledSequenceId, lena().nextFollowUpAt], [null, null]);
    assert.equal(T.contactActivity.filter((a) => a.type === 'sequence_stopped').length, 1);
    assert.equal(T.contactActivity.length, answers.filter((r) => r.status === 200).length);
  });
}

// ── Who and what is asked ──
for (const action of ACTIONS) test(`${action}: another member's sequence looks like a missing one`, async () => {
  reset(); await refused(() => patch(action, 'theirs'), 404, MISSING, 'not_found'); await refused(() => patch(action, 'missing'), 404, MISSING, 'not_found');
});
for (const action of ['cancel', 'Stop', 'constructor', '', null, 1, ['stop'], { stop: true }]) test(`unknown action ${JSON.stringify(action)}`, async () => { reset(); await refused(() => patch(action), 400, 'Unknown action.', 'bad_input'); });
for (const [name, body] of Object.entries({ 'broken JSON': '{"action":', empty: '', null: 'null', list: '[]', text: '"stop"', 'no action': '{}' })) {
  test(`broken input: ${name}`, async () => { reset(); await refused(() => send(body), 400, 'Unknown action.', 'bad_input'); });
}
test('not signed in', async () => { reset(); session = null; await refused(() => patch('stop'), 401, 'Please sign in.', 'signed_out'); });
for (const [who, user, headers] of [
  ['staff signed in as the member', { impersonation: { adminId: 'a1' } }, {}], ['a preview account', { previewActor: 'free_new_user' }, {}], ['a token', {}, { authorization: 'Bearer made-up' }], ['another website', {}, { origin: 'https://elsewhere.example' }],
] as Array<[string, Row, Row]>) test(`refused: ${who}`, async () => { reset({ status: 'paused' }); Object.assign(session!.user, user); await refused(() => send('{"action":"resume"}', 'run', headers), 403, 'Only the member can do this.', 'member_only'); });
test('database down', async () => { reset(); down = ['followUpSequenceRun']; assert.deepEqual(await patch('stop'), { status: 500, body: { code: 'failed', error: 'The sequence could not be changed, so please try again.' } }); assert.equal(log.length, 1); assert.doesNotMatch(log[0], /example/); });

// ── A side effect fails after the status changed: the change counts, and the log holds nothing personal ──
for (const action of ACTIONS) for (const broken of [['referralContact'], ['contactActivity'], ['referralContact', 'contactActivity']]) {
  if (action === 'pause' && broken.includes('referralContact')) continue; // Pause does not touch the contact.
  test(`${action} counts when ${broken.join(' and ')} cannot be saved`, async () => {
    reset({ status: FROM[action][0] }); readOnly = broken;
    worked(await patch(action));
    assert.equal(T.contactActivity.length, broken.includes('contactActivity') ? 0 : 1);
    if (action !== 'pause' && !broken.includes('referralContact')) assert.deepEqual(lena().nextFollowUpAt, run().nextSendAt);
    assert.equal(log.length, broken.length, 'each failure is logged');
    for (const line of log) { assert.match(line, /P1001/); assert.match(line, /'run'/); assert.doesNotMatch(line, /lena|example|Introduction|@/i); }
  });
}
test('resume when the address cannot be read: nothing changes', async () => { reset({ status: 'paused' }); down = ['referralContact']; await refused(() => patch('resume'), 500, 'The sequence could not be changed, so please try again.', 'failed'); assert.equal(log.length, 1); assert.doesNotMatch(log[0], /example/); });
test('a contact of another member is left alone', async () => { reset(); lena().userId = 'u2'; const was = structuredClone(lena()); worked(await patch('stop')); assert.deepEqual(lena(), was); });
test('the saved run cannot be read back: still the state after the change', async () => {
  reset({ status: 'paused' }); written = () => { down = ['followUpSequenceRun']; };
  const r = await patch('resume'); down = [];
  assert.equal(r.status, 200); assert.deepEqual(Object.keys(r.body), ['run']);
  assert.deepEqual([r.body.run.id, r.body.run.status, r.body.run.pausedReason, r.body.run.nextSendAt], ['run', 'active', null, FUTURE.toISOString()]);
});

// ── The "Templates & sequences" screen ──
const textOf = (n: ReactTestInstance): string => n.children.map((c) => (typeof c === 'string' ? c : textOf(c))).join('');
type Screen = { text: () => string; button: (name: string) => ReactTestInstance; press: (name: string) => Promise<void>; lists: () => number; finished: () => string[] };
/** `answer` stands in for the server's answer. Without it, the real handler answers. */
async function onScreen(check: (s: Screen) => Promise<void>, answer?: () => Promise<Response>) {
  toasts.length = 0;
  let lists = 0, tree!: ReactTestRenderer;
  const realFetch = global.fetch;
  global.fetch = (async (url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') {
      assert.equal(url, '/api/outreach/sequences/runs/run');
      return answer ? answer() : route.PATCH(new Request(`https://test.example${url}`, { ...init, headers: { ...(init.headers as Row), ...ORIGIN } }), { params: Promise.resolve({ id: 'run' }) });
    }
    assert.equal(url, '/api/outreach/sequences'); lists++;
    return Response.json({ sequences: [], limits: null, runs: T.followUpSequenceRun.filter((r) => r.userId === 'u1').map((r) => ({ ...r, contact: lena() })) });
  }) as any;
  try {
    await act(async () => { tree = create(h(OutreachTab, { contacts: [], onCompose: () => undefined, onReply: () => undefined }) as any); });
    const button = (name: string) => { const b = tree.root.findAll((n) => n.type === 'button').find((x) => textOf(x).trim() === name); assert.ok(b, `No button ${name}`); return b; };
    await check({
      button, text: () => textOf(tree.root), lists: () => lists,
      press: async (name) => { await act(async () => { await button(name).props.onClick(); }); },
      finished: () => tree.root.findAll((n) => n.type === 'li').map((li) => textOf(li)),
    });
  } finally { global.fetch = realFetch; await act(async () => { tree?.unmount(); }); }
}
for (const [button, sentence, after] of [['Pause', 'Paused.', 'Resume'], ['Stop', 'Sequence stopped.', '']] as const) test(`screen: ${button} works`, async () => {
  reset(); await onScreen(async (s) => { await s.press(button); assert.deepEqual(toasts, [['success', sentence]]); if (after) s.button(after); else assert.match(s.text(), /Finished \(1\)/); });
});
test('screen: a refusal shows the sentence and loads the list again', async () => {
  reset({ status: 'paused' });
  await onScreen(async (s) => {
    meanwhile = () => { Object.assign(run(), REPLY); };
    await s.press('Resume');
    assert.deepEqual(toasts, [['error', CHANGED]]); assert.equal(s.lists(), 2);
    assert.deepEqual(s.finished(), ['Lena Example · Introductionstopped (replied)']);
  });
});
for (const [name, answer] of Object.entries<() => Promise<Response>>({
  'no network': async () => { throw new TypeError('Failed to fetch'); },
  'a 502 page': async () => new Response('<html>', { status: 502 }),
  'an empty 500': async () => new Response(null, { status: 500 }),
  'an error that is not a sentence': async () => Response.json({ error: { code: 504 } }, { status: 504 }),
  'a page instead of the answer': async () => new Response('<html>', { status: 200 }),
})) test(`screen: ${name} leaves it open`, async () => {
  reset();
  await onScreen(async (s) => {
    await s.press('Pause');
    assert.deepEqual(toasts, [['error', UNSURE]]);
    assert.ok(!s.button('Pause').props.disabled && !s.button('Stop').props.disabled, 'the buttons work again');
  }, answer);
});
test('screen: "Finished" names every saved status', async () => {
  reset({ status: 'cancelled', stoppedReason: 'member' });
  for (const [status, stoppedReason] of [['stopped', 'asked_to_stop'], ['completed', null], ['cancelled', null]]) T.followUpSequenceRun.push({ ...run(), id: `${status}2`, status, stoppedReason });
  await onScreen(async (s) => {
    assert.deepEqual(s.finished().map((t) => t.replace('Lena Example · Introduction', '')), ['canceled (member)', 'stopped (asked to stop)', 'completed', 'canceled']);
    assert.doesNotMatch(s.text(), /cancelled/i);
  });
});

(async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  console.error = (...a: unknown[]) => { log.push(a.map((x) => (typeof x === 'string' ? x : inspect(x, { depth: 9 }))).join(' ')); };
  const failed: string[] = [];
  for (const [name, fn] of tests) { try { await fn(); } catch (e) { failed.push(`${name}: ${String((e as Error).message).split('\n').slice(0, 3).join(' ')}`); } }
  console.error = realError;
  for (const f of failed) console.log(`FAIL ${f}`);
  console.log(`outreach sequence run route: ${tests.length - failed.length} of ${tests.length} passed`);
  process.exit(failed.length ? 1 : 0);
})();
