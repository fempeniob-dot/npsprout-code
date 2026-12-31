import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import type { FollowupPreview, FollowupStatus } from '../lib/outreach/followups';

// The follow-up screen parts on made-up data. Nothing leaves this file.
const loader = Module as any, original = loader._load;
loader._load = function (id: string, ...rest: any[]) {
  if (id === 'next/image') return { __esModule: true, default: () => null };
  return original.call(this, id, ...rest);
};
const { FollowupApproval } = require('../components/ai-team/followups/followup-approval');
const { FollowupRun } = require('../components/ai-team/followups/followup-run');
const { FollowupStrip } = require('../components/ai-team/followups/followup-strip');
const { useFollowups } = require('../components/ai-team/followups/use-followups');
const { firstNameOf } = require('../components/ai-team/followups/words');
loader._load = original;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const footer = 'Willow Street Psychiatry\n14 Willow Street, Springfield, OR 00000\nPrefer not to receive introductions from this practice? Opt out';
const subjects = ['Introducing Willow Street Psychiatry', 'A quick follow-up', 'Checking in once more'];
const preview = (extra: Partial<FollowupPreview> = {}): FollowupPreview => ({
  contactId: 'c1', to: 'lena@example.com', contactName: 'Lena Park', practiceName: 'Example Family Clinic', test: false, blocked: null, footer,
  emails: subjects.map((subject, i) => ({ name: `Step ${i + 1}`, channel: 'email' as const, subject, body: `Body ${i + 1}`, plannedFor: inDays(i * 7), rightAway: i === 0 })),
  ...extra,
});
type StepState = FollowupStatus['steps'][number]['state'];
const run = (states: StepState[], extra: Partial<FollowupStatus> = {}): FollowupStatus => ({
  runId: 'r1', contactId: 'c1', contactName: 'Lena Park', practiceName: 'Example Family Clinic', to: 'lena@example.com', test: false,
  status: 'on', reason: null, sent: states.filter(s => s === 'sent').length, left: states.filter(s => s !== 'sent' && s !== 'test').length,
  firstEmailSent: states[0] === 'sent' || states[0] === 'test', seen: false, replyId: null, footer,
  steps: states.map((state, i) => ({ name: `Step ${i + 1}`, channel: 'email' as const, subject: subjects[i], body: `Body ${i + 1}`, state, at: state === 'not_sent' ? null : inDays(state === 'planned' ? i * 7 : 0) })),
  ...extra,
});

let tree: ReactTestRenderer;
const show = async (element: React.ReactElement) => { await act(async () => { tree = create(element as any); }); };
const inner = (node: any): string => (node === null || node === undefined ? '' : typeof node === 'string' ? node : Array.isArray(node) ? node.map(inner).join('') : inner(node.children));
const screen = () => inner(tree.toJSON());
const has = (text: string) => assert.ok(screen().includes(text), `Missing "${text}" in: ${screen()}`);
const lacks = (text: string | RegExp) => assert.ok(typeof text === 'string' ? !screen().includes(text) : !text.test(screen()), `Should not say ${text}: ${screen()}`);
const buttons = () => tree.root.findAll((node: ReactTestInstance) => node.type === 'button');
const names = () => buttons().filter(b => b.props['aria-expanded'] === undefined).map(b => inner(b));
const rows = () => buttons().filter(b => b.props['aria-expanded'] !== undefined);
const press = async (name: string) => { const found = buttons().find(b => inner(b) === name); assert.ok(found, `There is no "${name}" button in: ${screen()}`); await act(async () => { found!.props.onClick(); }); };

const pressed: string[] = [];
const note = (name: string) => () => { pressed.push(name); };
const approval = (p: FollowupPreview, extra: object = {}) => <FollowupApproval preview={p} busy={false} onApprove={note('approve')} onChange={note('change')} onNotNow={note('notNow')} onAddAddress={note('address')} onSetUpReplies={note('replies')} {...extra} />;
const running = (r: FollowupStatus, extra: object = {}) => <FollowupRun run={r} busy={false} onAddAddress={note('address')} onSetUpReplies={note('replies')} onStop={note('stop')} onPause={note('pause')} onResume={note('resume')} onReply={note('reply')} onPlanStep={note('plan')} onSeen={note('seen')} {...extra} />;

async function main() {
  // ── Ready ──
  await show(approval(preview()));
  has('Approve 3 emails to Lena Park?'); has('Example Family Clinic · lena@example.com'); has('Right after you approve'); has('Planned for ');
  has('The follow-ups go out on their own, with no further tap. Dates can move. You can stop them any time before they are sent. They also stop if Lena replies to the email or opts out.');
  assert.deepEqual(names(), ['Approve all 3', 'Not now']);
  assert.equal(rows().length, 3);
  lacks('Body 1'); lacks('14 Willow Street');
  await act(async () => { rows()[0].props.onClick(); });
  assert.equal(rows()[0].props['aria-expanded'], true); has('Body 1'); has('14 Willow Street'); has('Close');
  await act(async () => { rows()[0].props.onClick(); }); lacks('Body 1');
  await press('Approve all 3'); await press('Not now'); assert.deepEqual(pressed.splice(0), ['approve', 'notNow']);

  // ── Waiting for the server, and a refusal ──
  await show(approval(preview(), { busy: true, error: 'Lena Park is already getting follow-ups.' }));
  assert.ok(buttons().filter(b => b.props['aria-expanded'] === undefined).every(b => b.props.disabled));
  assert.equal(inner(tree.root.find((n: ReactTestInstance) => n.type === 'p' && n.props.role === 'alert')), 'Lena Park is already getting follow-ups.');

  // ── Blocked: the emails stay, approving waits ──
  await show(approval(preview({ blocked: { code: 'no_address', message: 'Add your practice address before you send emails.' } })));
  has('Add your practice address before you send emails.'); assert.deepEqual(names(), ['Add address', 'Not now']); assert.equal(rows().length, 3);
  await press('Add address');
  await show(approval(preview({ blocked: { code: 'no_reply_address', message: 'Set up your reply address before you send follow-ups.' } })));
  assert.deepEqual(names(), ['Set up reply address', 'Not now']); await press('Set up reply address');
  assert.deepEqual(pressed.splice(0), ['address', 'replies']);

  // ── A handwritten step is a task, not an email ──
  const card = preview(); card.emails[2] = { ...card.emails[2], channel: 'handwritten', subject: '', name: 'Thank-you card' };
  await show(approval(card));
  has('Approve 2 emails to Lena Park?'); has('Task for you, not sent by email'); has('Thank-you card'); assert.ok(names().includes('Approve all 2')); has('They also stop if Lena replies');
  const oneAndCard = preview(); oneAndCard.emails = [oneAndCard.emails[0], card.emails[2]];
  await show(approval(oneAndCard));
  has('Approve 1 email to Lena Park?'); has('Only this email is sent when you approve. The other step is a task for you.'); lacks('The follow-ups go out');
  await show(approval({ ...oneAndCard, emails: [{ ...oneAndCard.emails[0], rightAway: false }, card.emails[2]] }));
  has('This email goes out on its own, with no further tap. The date can move. You can stop it any time before it is sent. The other step is a task for you.');
  await show(approval({ ...oneAndCard, test: true })); has('Test mode is on. This email goes only to your own inbox, not to Lena.');
  const withCard = (states: StepState[], extra: Partial<FollowupStatus> = {}) => {
    const r = run(states, extra); r.steps[r.steps.length - 1] = { ...r.steps[r.steps.length - 1], channel: 'handwritten', subject: '', name: 'Thank-you card' };
    r.left = r.steps.filter(s => s.channel === 'email' && s.state !== 'sent' && s.state !== 'test').length; return r;
  };
  await show(running(withCard(['planned', 'planned']))); has('This email goes out on its own'); has('The other step is a task for you.');
  await show(running(withCard(['sent', 'planned']))); has('No more emails will go out. The other step is a task for you.'); lacks('no further tap');
  await show(running(withCard(['sent', 'task'], { status: 'done' }))); has('No more emails will go out'); lacks('Follow-ups are done'); has('Thank-you card');
  await show(running(withCard(['test', 'planned'], { test: true }))); lacks('Test mode is on.');

  // ── On ──
  await show(running(run(['sent', 'planned', 'planned'])));
  has('Follow-ups are on'); has('Sent today'); has('Planned for '); has('They also stop if Lena replies'); assert.deepEqual(names(), ['Stop follow-ups']);
  await act(async () => { rows()[0].props.onClick(); }); has('Body 1'); has('14 Willow Street');
  await press('Stop follow-ups'); assert.deepEqual(pressed.splice(0), ['stop'], 'stopping asks no second question');

  // ── Stopped, with the real counts ──
  await show(running(run(['sent', 'not_sent', 'not_sent'], { status: 'stopped', reason: 'member' })));
  has('Follow-ups stopped'); has('1 email was sent. The other 2 will not go out.'); has('Will not go out'); lacks('no further tap'); assert.deepEqual(names(), []);
  await show(running(run(['sent', 'sent', 'not_sent'], { status: 'stopped', reason: 'member' })));
  has('2 emails were sent. The other one will not go out.');

  // ── The first email never left ──
  await show(running(run(['not_sent', 'not_sent', 'not_sent'], { status: 'stopped', reason: 'send_failed' })));
  has('The first email was not sent'); has('No follow-ups will go out.'); assert.equal(rows().length, 0);
  assert.deepEqual(names(), ['Not now'], 'no "Try again" unless the chat passes it');
  await press('Not now'); assert.deepEqual(pressed.splice(0), ['seen']);
  await show(running(run(['not_sent', 'not_sent', 'not_sent'], { status: 'stopped', reason: 'send_failed' }), { onRetry: note('retry') }));
  assert.deepEqual(names(), ['Try again', 'Not now']); await press('Try again'); assert.deepEqual(pressed.splice(0), ['retry']);
  await show(running(run(['sent', 'not_sent', 'not_sent'], { status: 'stopped', reason: 'member' }), { onRetry: note('retry') }));
  lacks('Try again');

  // ── Replied ──
  await show(running(run(['sent', 'not_sent', 'not_sent'], { status: 'stopped', reason: 'replied', replyId: 'x' })));
  has('Lena Park replied'); has('The follow-ups stopped. Next step: write back to Lena. Nothing is sent until you approve it.');
  assert.deepEqual(names(), ['Reply to Lena', 'Not now']);
  await press('Reply to Lena'); await press('Not now'); assert.deepEqual(pressed.splice(0), ['reply', 'seen']);

  // ── Opted out: nothing allows emails again ──
  await show(running(run(['sent', 'not_sent', 'not_sent'], { status: 'stopped', reason: 'opted_out' })));
  has('Lena Park opted out'); has('Lena asked not to get emails from you, so no more emails will go to Lena from your account.');
  assert.deepEqual(names(), ['OK', 'Plan a step without email']); lacks(/allow|asked for emails/i);
  await press('OK'); await press('Plan a step without email'); assert.deepEqual(pressed.splice(0), ['seen', 'plan']);
  await show(running(run(['sent', 'not_sent', 'not_sent'], { status: 'stopped', reason: 'opted_out', seen: true })));
  assert.deepEqual(names(), ['Plan a step without email']);

  // ── Paused ──
  await show(running(run(['sent', 'planned', 'planned'], { status: 'paused', reason: 'member' })));
  has('Follow-ups are paused'); lacks('Planned for'); lacks('no further tap'); assert.deepEqual(names(), ['Resume follow-ups', 'Stop follow-ups']);
  await press('Resume follow-ups'); assert.deepEqual(pressed.splice(0), ['resume']);
  await show(running(run(['sent', 'planned', 'planned'], { status: 'paused', reason: 'email_changed' })));
  assert.deepEqual(names(), ['Stop follow-ups']);

  await show(running(run(['sent', 'planned', 'planned'], { status: 'paused', reason: 'no_address' })));
  has('Your practice address is missing, so the follow-ups are paused. Add it, then resume.'); assert.deepEqual(names(), ['Add address', 'Resume follow-ups', 'Stop follow-ups']); await press('Add address');
  await show(running(run(['sent', 'planned', 'planned'], { status: 'paused', reason: 'no_reply_address' })));
  has('Your reply address is not working, so the follow-ups are paused. Set it up, then resume.'); await press('Set up reply address');
  assert.deepEqual(pressed.splice(0), ['address', 'replies']);

  // ── Done ──
  await show(running(run(['sent', 'sent', 'sent'], { status: 'done' })));
  has('Follow-ups are done'); lacks('Test copies'); assert.deepEqual(names(), []);
  await show(running(run(['sent', 'test', 'test'], { status: 'done' }))); lacks('Test copies went only to you.');
  await show(running(run(['test', 'test', 'test'], { status: 'done', test: true }))); has('Test copies went only to you.');

  // ── Test mode never says "Sent" ──
  for (const r of [
    run(['test', 'planned', 'planned'], { test: true }),
    run(['test', 'not_sent', 'not_sent'], { test: true, status: 'stopped', reason: 'member' }),
    run(['test', 'test', 'test'], { test: true, status: 'done' }),
    run(['test', 'planned', 'planned'], { test: true, status: 'paused', reason: 'member' }),
  ]) {
    await show(running(r));
    lacks(/Sent\b|(was|were) sent\./); has('Test cop');
  }
  await show(approval(preview({ test: true })));
  has('Test mode is on. These emails go only to your own inbox, not to Lena.');

  // ── The strip: person and clinic only ──
  const reply = run(['sent', 'not_sent', 'not_sent'], { status: 'stopped', reason: 'replied' });
  await show(<FollowupStrip run={reply} onOpen={note('open')} />);
  has('Lena Park at Example Family Clinic replied.'); lacks(subjects[0]); lacks('Body');
  await press('See it'); assert.deepEqual(pressed.splice(0), ['open']);
  await show(<FollowupStrip run={{ ...reply, reason: 'opted_out' }} onOpen={note('open')} />);
  has('Lena Park at Example Family Clinic opted out.');
  for (const quiet of [{ ...reply, seen: true }, { ...reply, reason: 'member' }]) {
    await show(<FollowupStrip run={quiet} onOpen={note('open')} />); assert.equal(tree.toJSON(), null);
  }

  assert.equal(firstNameOf('Dr. Lena Park'), 'Lena'); assert.equal(firstNameOf('Lena Park'), 'Lena');

  // ── The hook: what it reads and sends ──
  const calls: { url: string; method: string; body?: any }[] = [];
  let refuse = false;
  (globalThis as any).fetch = async (url: string, init?: any) => {
    calls.push({ url, method: init?.method || 'GET', body: init?.body ? JSON.parse(init.body) : undefined });
    if (init?.method && refuse) return new Response(JSON.stringify({ error: 'This sequence has already finished.' }), { status: 400 });
    return new Response(JSON.stringify(init?.method ? { ok: true } : { runs: [run(['sent', 'planned', 'planned'])] }));
  };
  let hook: any;
  const Probe = ({ contactId }: { contactId?: string }) => { hook = useFollowups(contactId); return null; };
  const settle = () => act(async () => { await new Promise(done => setTimeout(done, 5)); });
  await show(<Probe contactId="c1" />); await settle();
  assert.equal(hook.runs.length, 1); assert.equal(calls[0].url, '/api/outreach/followups?contactId=c1');
  for (const action of ['stop', 'pause', 'resume'] as const) {
    calls.length = 0;
    await act(async () => { assert.equal(await hook[action]('r1'), null); });
    assert.deepEqual(calls[0], { url: '/api/outreach/sequences/runs/r1', method: 'PATCH', body: { action } });
    assert.equal(calls[1].method, 'GET', 'the list is read again');
  }
  calls.length = 0;
  await act(async () => { await hook.seen('r1'); });
  assert.deepEqual(calls[0], { url: '/api/outreach/followups', method: 'POST', body: { runId: 'r1', action: 'seen' } });
  refuse = true;
  await act(async () => { assert.equal(await hook.stop('r1'), 'This sequence has already finished.'); });
  assert.equal(hook.error, null);
  const working = (globalThis as any).fetch;
  (globalThis as any).fetch = async (url: string, init?: any) => { if (init?.method) throw new Error('offline'); return working(url, init); };
  await act(async () => { assert.equal(await hook.stop('r1'), 'We could not confirm the stop. Emails may still go out. Try again.'); });
  for (const action of ['pause', 'resume'] as const) await act(async () => { assert.equal(await hook[action]('r1'), 'We could not tell if this worked. Emails may still go out. Reload the page to check.'); });
  (globalThis as any).fetch = async () => new Response('{}', { status: 500 });
  await act(async () => { await hook.reload(); });
  assert.equal(hook.error, 'Your follow-ups could not be loaded. Try again in a moment.');
  assert.equal(hook.runs.length, 1, 'the last list stays on screen');
  await act(async () => tree.unmount());

  console.log('follow-up screens: ok'); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
