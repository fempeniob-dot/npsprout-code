import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

// Follow-up emails an agent prepares in the chat: the card, the approval, "Not now", and a missing address. Made-up data only.
type Row = Record<string, any>;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let saved: Row, session: Row | null = { user: { id: 'u1' } }, started: Row[] = [], startAnswer: Row, prepareAnswer: Row, asked: Row[] = [];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const db: Row = {
  copilotMessage: {
    findFirst: async ({ where }: Row) => (where.id === saved.id && where.conversation.userId === 'u1' ? { ...structuredClone(saved), conversation: { id: 'c1', agentId: 'team-maildred' } } : null),
    updateMany: async ({ where, data }: Row) => { if (!same(where.meta.equals, saved.meta)) return { count: 0 }; saved.meta = structuredClone(data.meta); return { count: 1 }; },
    update: async ({ data }: Row) => { saved.meta = structuredClone(data.meta); return saved; },
  },
  user: { findUnique: async () => ({ id: 'u1', name: 'Alex Example' }) },
};
db.$transaction = async (work: any) => work(db);
const preview = (extra: Row = {}) => ({
  contactId: 'k1', to: 'lena@example.com', contactName: 'Lena Park', practiceName: 'Example Family Clinic', test: false, blocked: null, footer: 'Willow Street Psychiatry',
  emails: [0, 7].map((day, i) => ({ name: `Step ${i + 1}`, channel: 'email', subject: `Subject ${i + 1}`, body: `Body ${i + 1}`, plannedFor: new Date(Date.now() + day * 86_400_000).toISOString(), rightAway: i === 0 })), ...extra,
});
const plan = { v: 1, contactId: 'k1', contactName: 'Lena Park', email: 'lena@example.com', steps: [{}, {}] };
const loader = Module as any, original = loader._load, went: string[] = [];
const stubs: Row = {
  '@/lib/db': { prisma: db }, '@/auth': { auth: async () => session }, '@/lib/preview-actor': { freeUserPreviewActive: (s: Row) => !!s?.previewing },
  '@/lib/ai-team/execution-ledger': { appendExecutionEvent: async () => {} },
  '@/lib/outreach/followups': { FIXABLE: ['no_address', 'no_reply_address'], prepareFollowups: async (a: Row) => { asked.push(a); return prepareAnswer; }, startFollowups: async (a: Row) => { started.push(a); return startAnswer; } },
  'next/navigation': { useRouter: () => ({ push: (href: string) => went.push(href) }) },
  'next/image': { __esModule: true, default: () => null },
};
loader._load = function (id: string, ...rest: any[]) { return id in stubs ? stubs[id] : original.call(this, id, ...rest); };
const { runServerTool, APPROVAL_SERVER_TOOLS, SERVER_TOOLS } = require('../lib/copilot/tools');
const { POST } = require('../app/api/ai-team/actions/confirm/route');
const { getAgent } = require('../lib/copilot/agents');
const { OneTapCard } = require('../components/ai-team/change-card');
const { getAiAgent } = require('../lib/ai-team/agents');

const decide = async (decision: string) => { const res = await POST(new Request('https://app.example/api', { method: 'POST', body: JSON.stringify({ messageId: 'm1', decision }) })); return { ...(await res.json()), http: res.status }; };
let tree: ReactTestRenderer;
const inner = (node: any): string => (node === null || node === undefined ? '' : typeof node === 'string' ? node : Array.isArray(node) ? node.map(inner).join('') : inner(node.children));
const screen = () => inner(tree.toJSON()), buttons = () => tree.root.findAll(n => n.type === 'button' && n.props['aria-expanded'] === undefined);
const press = async (name: string) => { const found = buttons().find(b => inner(b) === name); assert(found, `no "${name}" in ${screen()}`); await act(async () => found!.props.onClick()); };

async function main() {
  // The agent prepares; nothing is sent.
  prepareAnswer = { ok: true, plan, preview: preview() };
  const steps = [{ dayOffset: 0, name: 'Hello', subject: 'Subject 1', body: 'Body 1' }];
  const made = await runServerTool('u1', 'np_start_followups', { contactId: 'k1', steps });
  assert.equal(made.pendingAction.title, '2 emails to Lena Park'); assert.deepEqual(made.pendingAction.payload.plan, plan); assert.deepEqual(asked[0].steps, steps); assert.equal(started.length, 0);
  assert(APPROVAL_SERVER_TOOLS.has('np_start_followups'));
  prepareAnswer = { ok: false, code: 'opted_out', error: 'Lena Park opted out of your emails.' };
  const refused = await runServerTool('u1', 'np_start_followups', { contactId: 'k1', steps });
  assert.equal(refused.ok, false); assert.equal(refused.pendingAction, undefined); assert.match(refused.note, /Never suggest emailing/);
  // Reviews are not ready, so no agent has a tool for them.
  assert(!SERVER_TOOLS.includes('np_draft_review_reply'));
  for (const id of ['team-sage', 'team-maildred']) assert(getAgent(id, 'user', false).tools.includes('np_start_followups'), id);
  assert(!getAgent('team-webster', 'user', false).tools.includes('np_start_followups')); assert(getAgent('team-webster', 'user', false).tools.includes('np_set_voice'));

  // "Not now" sends nothing and keeps the emails.
  const fresh = () => { saved = { id: 'm1', meta: { kind: 'say', pendingAction: structuredClone(made.pendingAction) } }; started = []; };
  fresh();
  const later = await decide('CANCEL'); assert.equal(later.status, 'cancelled'); assert.match(later.summary, /kept/); assert.deepEqual(saved.meta.pendingAction.payload.plan, plan);
  assert.equal((await decide('APPROVE')).http, 409); assert.equal(started.length, 0);
  assert.equal((await decide('REOPEN')).status, 'pending'); assert.equal(started.length, 0);
  // A missing address: the same emails wait, and can be approved after it is added.
  startAnswer = { ok: false, code: 'no_address', error: 'Add your practice address before you send emails.' };
  const blocked = await decide('APPROVE'); assert.deepEqual([blocked.ok, blocked.status, blocked.code], [false, 'pending', 'no_address']); assert.equal(saved.meta.pendingAction.status, 'pending'); assert.equal(saved.meta.pendingAction.summary, 'Nothing is sent until you approve.');
  startAnswer = { ok: true, runId: 'r1', summary: 'The first email went to Lena Park.' };
  const done = await decide('APPROVE'); assert.equal(done.status, 'executed'); assert.equal(done.runId, 'r1'); assert.equal(saved.meta.pendingAction.runId, 'r1'); assert.deepEqual(started.at(-1)!.plan, plan);
  // A second press gets the first answer again. Nothing is started, and no email goes out.
  const second = await decide('APPROVE'); assert.deepEqual([second.http, second.ok, second.status, second.runId, second.summary], [200, true, 'executed', 'r1', done.summary]);
  assert.equal((await decide('REOPEN')).http, 409); assert.equal(started.length, 2, 'a second press never sends again');
  // Two presses at once: one of them starts it, and both get its answer.
  fresh(); const both = await Promise.all([decide('APPROVE'), decide('APPROVE')]); assert.deepEqual(both.map(x => x.http).sort(), [200, 200]); assert.deepEqual(both.map(x => x.runId), ['r1', 'r1']); assert.equal(started.length, 1, 'one start, so one first email');
  // Nobody else, and not while previewing an account.
  fresh(); session = { user: { id: 'u2' } }; assert.equal((await decide('APPROVE')).http, 404);
  session = { user: { id: 'u1' }, previewing: true }; await decide('APPROVE'); assert.equal(started.length, 0); session = { user: { id: 'u1' } };
  // Reopening is only for these emails.
  saved = { id: 'm1', meta: { pendingAction: { id: 'x', tool: 'np_send_outreach', status: 'cancelled' } } }; assert.equal((await decide('REOPEN')).http, 409);

  // The card.
  const listeners: Row = {}, got: string[] = []; let answer: Row = { preview: preview() };
  (globalThis as any).window = { addEventListener: (n: string, f: any) => { (listeners[n] ||= []).push(f); }, removeEventListener: () => {}, dispatchEvent: () => {}, setInterval, clearInterval };
  (globalThis as any).document = { visibilityState: 'visible' }; (globalThis as any).fetch = async (url: string) => { got.push(url); return { ok: !answer.error, status: answer.error ? 500 : 200, json: async () => answer }; };
  const settled: string[] = [], card = (status: string, extra: Row = {}) => <OneTapCard agent={getAiAgent('maildred')} messageId="m1" action={{ ...made.pendingAction, ...extra }} status={status} onSettle={(d: string) => settled.push(d)} />;
  await act(async () => { tree = create(card('pending') as any); });
  assert(screen().includes('Approve 2 emails to Lena Park?')); assert(got[0].includes('messageId=m1')); await press('Approve all 2'); await press('Not now');
  answer = { preview: preview({ blocked: { code: 'no_address', message: 'Add your practice address before you send emails.' } }) };
  await act(async () => { for (const f of listeners.focus) f(); });
  assert(!buttons().some(b => inner(b).startsWith('Approve'))); await press('Add address'); assert.deepEqual(went, ['/practice-info?view=form']);
  // Something changed, or could not be read: approving waits for a fresh look.
  const back = () => act(async () => { for (const f of listeners.focus) f(); }), approve = () => buttons().find(b => inner(b).startsWith('Approve'))!;
  answer = { error: 'Not now' }; await back(); assert(!approve(), 'the address is still missing'); await press('Load fresh review');
  answer = { status: 'pending', preview: preview() }; await press('Load fresh review'); assert.equal(approve().props.disabled, false);
  answer = { status: 'pending', preview: preview({ to: 'leo@example.com' }) }; await back(); assert.equal(approve().props.disabled, true, 'another address'); assert(screen().includes('This review changed'));
  await press('Load fresh review'); assert.equal(approve().props.disabled, false); assert(screen().includes('leo@example.com')); assert.deepEqual(settled, ['APPROVE', 'CANCEL'], 'looking again approves nothing');
  await act(async () => { tree.update(card('cancelled') as any); }); assert(screen().includes('Nothing was sent. The emails are kept.')); await press('Look at them again');
  assert.deepEqual(settled, ['APPROVE', 'CANCEL', 'REOPEN']);
  await act(async () => { tree.update(card('failed', { summary: 'Lena Park opted out of your emails.' }) as any); }); assert(screen().includes('The first email was not sent')); assert(screen().includes('opted out'));
  await act(async () => tree.unmount());
  console.log('follow-ups from the chat: ok'); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
