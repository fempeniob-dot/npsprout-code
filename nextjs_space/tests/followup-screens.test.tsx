import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import type { FollowupPreview, FollowupStatus } from '../lib/outreach/followups';
import { fakeInbox } from './support/fake-inbox';
import { loadScreen, page, screen as realScreen } from './support/press';

// The follow-up screen parts on made-up data. Nothing leaves this file.
const loader = Module as any, g = globalThis as any;
/** Every open dialog, newest last. `close` is what Escape, the X and Back do in the real one. */
const dialogs: { close: () => void; outside: () => boolean }[] = [], focused: string[] = [], toasts: string[] = [];
const Close = React.createContext<(open: boolean) => void>(() => {});
const Dialog = ({ open, onOpenChange, children }: any) => (open === false ? null : <Close.Provider value={onOpenChange ?? (() => {})}>{children}</Close.Provider>);
const DialogContent = ({ children, onCloseAutoFocus, onInteractOutside }: any) => {
  const change = React.useContext(Close), now = React.useRef<any>(null); now.current = { change, onCloseAutoFocus, onInteractOutside };
  React.useEffect(() => {
    const mine = { close: () => now.current.change(false), outside: () => { let kept = false; now.current.onInteractOutside?.({ preventDefault() { kept = true; } }); return kept; } };
    dialogs.push(mine);
    return () => { dialogs.splice(dialogs.indexOf(mine), 1); now.current.onCloseAutoFocus?.({ preventDefault() {} }); };
  }, []);
  return <div role="dialog">{children}</div>;
};
const part = ({ children }: any) => <div>{children}</div>, nothing = () => null;
const say = (text: string) => { toasts.push(text); };
const stubs: Record<string, any> = {
  '@/components/ui/dialog': { Dialog, DialogContent, DialogHeader: part, DialogTitle: part, DialogDescription: part, DialogFooter: part },
  '@/components/ui/sheet': { Sheet: ({ open, children }: any) => (open ? <>{children}</> : null), SheetContent: part, SheetHeader: part, SheetTitle: part },
  '@/components/ui/select': { Select: part, SelectContent: part, SelectItem: part, SelectTrigger: part, SelectValue: nothing },
  '@/components/enrichment/find-contact-details': { FindContactDetails: nothing }, '@/components/outreach/contact-email-panel': { ContactEmailPanel: nothing },
  'framer-motion': { AnimatePresence: ({ children }: any) => <>{children}</>, motion: { div: ({ children, initial: _i, animate: _a, exit: _e, transition: _t, ...props }: any) => <div {...props}>{children}</div> } },
  sonner: { toast: Object.assign(say, { success: say, error: say, warning: say, message: say }) },
};
const load = <T,>(from: () => T): T => loadScreen(() => {
  const before = loader._load;
  loader._load = function (id: string, ...rest: any[]) { return id in stubs ? stubs[id] : id === 'next-auth/react' ? { useSession: () => ({ data: null }) } : before.call(this, id, ...rest); };
  return from();
});
const { FirstEmailResult, FirstEmailRoute, ReviewAfterBox, AddressField, aboutFirst, canSendFirst } = load(() => require('../components/ai-team/followups/followup-review'));
const { FollowupApproval } = load(() => require('../components/ai-team/followups/followup-approval'));
const { FollowupRun } = load(() => require('../components/ai-team/followups/followup-run'));
const { FollowupStrip } = load(() => require('../components/ai-team/followups/followup-strip'));
const { useFollowups, useFirstEmail } = load(() => require('../components/ai-team/followups/use-followups'));
const { firstNameOf } = load(() => require('../components/ai-team/followups/words'));
const { FollowUpSequencesClient } = load(() => require('../components/follow-up-sequences-client'));
const { ReferralContactDetail } = load(() => require('../components/referral-contact-detail'));
const { UnifiedInbox } = load(() => require('../components/unified-inbox/unified-inbox'));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const footer = 'Willow Street Psychiatry\n14 Willow Street, Springfield, OR 00000\nPrefer not to receive introductions from this practice? Opt out';
const subjects = ['Introducing Willow Street Psychiatry', 'A quick follow-up', 'Checking in once more'];
const preview = (extra: Partial<FollowupPreview> = {}): FollowupPreview => ({
  contactId: 'c1', to: 'lena@example.com', contactName: 'Lena Park', practiceName: 'Example Family Clinic',
  deliveryTo: '', sender: '', timeZone: '',
  test: false, blocked: null, footer,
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

// ── The three older screens: Enroll Contacts, the contact sheet and the coach email ──
// A made-up server that follows the contract. It counts every start and every email, so a test can check that nothing else happened.
const ui = realScreen(), INBOX = 'maya@npsprout.example';
type Person = { id: string; name: string; practiceName: string | null; email: string | null };
const PEOPLE: Person[] = [
  { id: 'c1', name: 'Lena Park', practiceName: 'Example Family Clinic', email: 'lena@example.com' },
  { id: 'c2', name: 'Omar Reyes', practiceName: 'Cedar Sample Care', email: 'omar@example.com' },
  { id: 'c3', name: 'Ivy Stone', practiceName: null, email: null },
];
type Answer = { status?: number; body: any } | 'offline';
function fakeServer(options: { test?: boolean; people?: any; reviews?: boolean } = {}) {
  const s = {
    calls: [] as { method: string; path: string; body?: any }[], people: (options.people ?? PEOPLE) as any, runs: [] as any[], sequence: { sequenceId: 'seq1', name: 'New referral partner' } as any,
    reviews: [] as any[], messages: new Map<string, any>(), byRequest: new Map<string, string>(), mail: new Map<string, any>(), sent: [] as any[], started: [] as string[], test: !!options.test,
    /** The next answers for a request that contains this text. */
    next: {} as Record<string, Array<Answer | Promise<Answer>>>,
  };
  const ok = (body: any): Answer => ({ body }), no = (status: number, code: string, error = 'Made-up reason.'): Answer => ({ status, body: { code, error } });
  const previewOf = (who: Person, later: boolean) => ({ ...preview({ contactId: who.id, contactName: who.name, practiceName: who.practiceName, to: who.email!, test: s.test }), deliveryTo: s.test ? INBOX : who.email, sender: 'Maya Lin <maya@npsprout.example>', timeZone: 'America/New_York',
    ...(later ? { emails: preview().emails.slice(1) } : {}) });
  const answer = (method: string, path: string, body: any): Answer => {
    const url = new URL(path, 'http://x'), p = url.pathname, q = url.searchParams;
    if (p === '/api/referral-contacts') return ok(s.people);
    if (p === '/api/follow-up-sequences') return method === 'POST' ? no(410, 'review_required') : method === 'PUT' ? ok({ success: true }) : ok({ runs: s.runs, defaultSequence: s.sequence, defaultSteps: [], ...(options.reviews === false ? {} : { reviews: s.reviews }) });
    if (p === '/api/outreach/followups/review') {
      const known = s.byRequest.get(body.requestId); if (known) return ok({ messageId: known, status: s.messages.get(known).status, preview: s.messages.get(known).preview });
      const run = s.runs.find(one => one.id === body.fromRunId), who = (s.people as Person[]).find(one => one.id === (run?.contactId ?? body.contactId))!, messageId = `m${s.messages.size + 1}`;
      s.byRequest.set(body.requestId, messageId); s.messages.set(messageId, { status: 'pending', who, preview: previewOf(who, body.source !== 'picker') });
      return ok({ messageId, status: 'pending', preview: s.messages.get(messageId).preview });
    }
    if (p === '/api/outreach/followups') { const one = s.messages.get(q.get('messageId') || ''); return q.get('runId') ? ok({ runs: [] }) : one ? ok({ status: one.status, preview: one.preview, ...(one.runId ? { runId: one.runId } : {}) }) : no(404, 'not_found'); }
    if (p === '/api/ai-team/actions/confirm') {
      const one = s.messages.get(body.messageId); if (!one) return no(404, 'not_found');
      if (body.decision === 'CANCEL') { one.status = 'cancelled'; return ok({ ok: true, status: 'cancelled', summary: '' }); }
      if (body.decision === 'REOPEN') { one.status = 'pending'; return ok({ ok: true, status: 'pending', summary: '' }); }
      if (one.status !== 'executed') { one.status = 'executed'; one.runId = `run-${one.who.id}`; s.started.push(one.who.id); s.runs.push(runRow(one.runId, one.who)); }
      const all = one.preview.emails.length, now = one.preview.emails[0].rightAway ? 1 : 0;
      return ok({ ok: true, status: 'executed', summary: 'Started', runId: one.runId, nextSendAt: inDays(7), counts: { sent: s.test ? 0 : now, test: s.test ? now : 0, remaining: all - now } });
    }
    if (p === '/api/referral-contacts/send-outreach') {
      if (method === 'GET') { const id = q.get('requestId'); return !id ? ok({ sandbox: s.test, deliveryTo: s.test ? INBOX : null }) : s.mail.has(id) ? ok(s.mail.get(id)) : no(404, 'not_found'); }
      if (!s.mail.has(body.requestId)) { s.sent.push(body); s.mail.set(body.requestId, { success: true, emailId: `e${s.sent.length}`, status: 'sent', sandbox: s.test, intendedTo: body.recipientEmail, deliveryTo: s.test ? INBOX : body.recipientEmail, sentAt: new Date().toISOString(), replyReady: true }); }
      return ok(s.mail.get(body.requestId));
    }
    if (p.startsWith('/api/outreach/sequences/runs/')) { const run = s.runs.find(one => p.endsWith(one.id)); if (body.action === 'stop') Object.assign(run, { status: 'stopped', holdReason: null, canResume: false, nextSendAt: null, canReviewRemaining: true }); return ok({ run }); }
    if (p.endsWith('/activity')) return ok({ activities: [] });
    if (p === '/api/templates') return ok({ templates: [{ id: 'tpl_intro_email', name: 'Introduction', subject: 'Hello {{contactName}}', content: 'Dear {{contactName}}, may I introduce myself?' }] });
    throw new Error(`Unexpected request: ${method} ${path}`);
  };
  g.fetch = async (path: string, init?: any) => {
    const method = init?.method || 'GET', body = init?.body ? JSON.parse(init.body) : undefined, key = Object.keys(s.next).find(one => `${method} ${path}`.includes(one) && s.next[one].length);
    s.calls.push({ method, path, body });
    const reply = key ? await s.next[key].shift()! : answer(method, path, body);
    if (reply === 'offline') throw new Error('offline');
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 });
  };
  return Object.assign(s, { no, ok, previewOf, count: (text: string) => s.calls.filter(one => `${one.method} ${one.path}`.includes(text)).length, decisions: () => s.calls.filter(one => one.path.endsWith('/confirm')).map(one => `${one.body.decision} ${s.messages.get(one.body.messageId)?.who.id}`) });
}
type Server = ReturnType<typeof fakeServer>;
const runRow = (id: string, who: Person, extra: object = {}) => ({ id, contactId: who.id, sequenceName: 'New referral partner', currentStep: 1, totalSteps: 3, status: 'active', nextSendAt: inDays(7), lastSentAt: null, completedAt: null, createdAt: inDays(-1), contact: { ...who, stage: 'contacted' }, stepHistory: [], canResume: true, holdReason: null, reviewMessageId: null, canReviewRemaining: false, ...extra });
/** An answer that waits until the test lets it go. */
const held = () => { let give!: (answer: Answer) => void; const wait = new Promise<Answer>(done => { give = done; }); return { wait, give: async (answer: Answer) => { give(answer); await ui.settle(); } }; };
const input = (label: string) => { const found = ui.every('label').find((one: any) => ui.inner(one).startsWith(label)); assert.ok(found, `There is no "${label}" box in: ${ui.text()}`); return found.findAll((one: any) => one.type === 'input')[0]; };
const tick = async (label: string, checked = true) => { await act(async () => input(label).props.onChange({ target: { checked } })); await ui.settle(); };
const isOff = (name: string) => { const all = ui.every('button').filter((one: any) => ui.inner(one) === name); assert.ok(all.length, `There is no "${name}" in: ${ui.text()}`); return !!all[all.length - 1].props.disabled; };
const alerts = () => ui.every('div').concat(ui.every('p')).filter((one: any) => one.props.role === 'alert').map((one: any) => ui.inner(one)).join(' | ');
const escape = async () => { assert.ok(dialogs.length, 'no dialog is open'); await act(async () => dialogs[dialogs.length - 1].close()); await ui.settle(); };
const comeBack = async () => { await act(async () => { g.window.dispatchEvent({ type: 'focus' }); }); await ui.settle(); };
const nothingStarted = (s: Server, why: string) => { assert.deepEqual(s.started, [], why); assert.equal(s.decisions().filter(one => one.startsWith('APPROVE')).length, 0, why); assert.equal(s.count('POST /api/follow-up-sequences'), 0, 'the old start is never used'); };
/** Opens Enroll Contacts and starts the review of these partners. */
const openList = async (s: Server) => { await ui.show(<FollowUpSequencesClient />); g.document.activeElement = { focus: () => focused.push('opener') }; await ui.press(' Enroll Contacts'); return s; };
const review = async (s: Server, ...names: string[]) => { await openList(s); for (const name of names) await tick(name); await ui.press('Review'); return s; };

const tests: [string, () => Promise<void>][] = [
  ['the list reads the array the server returns, and Select All only fills it', async () => {
    const s = await openList(fakeServer());
    for (const who of PEOPLE) ui.has(who.name);
    ui.has('Needs an email address'); assert.ok(isOff('Review')); assert.equal(input('Lena Park').props.checked, false);
    await tick('Select All'); ui.has('3 partners selected'); assert.ok(PEOPLE.every(who => input(who.name).props.checked)); assert.ok(!isOff('Review'));
    await tick('Lena Park', false); ui.has('2 partners selected'); await tick('Select All'); await tick('Select All', false); ui.has('0 partners selected');
    assert.equal(s.calls.filter(one => one.method !== 'GET').length, 0, 'choosing partners asks the server for nothing'); nothingStarted(s, 'Select All');
    assert.equal(dialogs[0].outside(), true, 'a tap beside it keeps the list open'); focused.length = 0; await escape(); assert.equal(dialogs.length, 0); assert.deepEqual(focused, ['opener'], 'the focus goes back to the button');
  }],
  ['the list while it loads, when it fails and when it is empty', async () => {
    const s = fakeServer(), slow = held(); s.next['GET /api/referral-contacts'] = [slow.wait]; await openList(s); ui.has('Loading partners…'); await slow.give({ status: 500, body: {} });
    ui.has('Couldn’t load partners'); assert.match(alerts(), /Couldn’t load partners/); await ui.press('Try again'); ui.has('Lena Park');
    // An old kind of answer is a failed load, never "no partners".
    const wrong = fakeServer({ people: { contacts: PEOPLE } }); await openList(wrong); ui.has('Couldn’t load partners');
    await openList(fakeServer({ people: [] })); ui.has('No referral partners yet'); await ui.press('Add a partner'); assert.ok(ui.heard.includes('go /referrals?tab=list')); assert.equal(dialogs.length, 0);
    await openList(fakeServer({ people: [PEOPLE[2]] })); ui.has('No partners can be reviewed yet'); ui.has('Ivy Stone');
    const none = fakeServer(); none.sequence = null; await openList(none); ui.has('No follow-up sequence is ready');
    const page_ = fakeServer(); page_.next['GET /api/follow-up-sequences'] = ['offline']; await ui.show(<FollowUpSequencesClient />); ui.has('Your follow-ups could not be loaded.'); assert.match(alerts(), /could not be loaded/); ui.lacks('No sequences yet'); await ui.press('Try again'); ui.has('No sequences yet');
  }],
  ['one partner at a time: Approve, Next, Skip and the results', async () => {
    const s = await review(fakeServer(), 'Select All');
    ui.has('Partner 1 of 3'); ui.has('Approve 3 emails to Lena Park?'); ui.has('Maya Lin'); ui.has('Eastern time'); ui.lacks('Omar Reyes'); nothingStarted(s, 'opening a review');
    assert.deepEqual(s.calls.find(one => one.path.endsWith('/review'))!.body, { source: 'picker', contactId: 'c1', sequenceId: 'seq1', requestId: s.calls.find(one => one.path.endsWith('/review'))!.body.requestId });
    assert.equal(s.count('POST /api/outreach/followups/review'), 1, 'the next partner is prepared only when it is their turn');
    await ui.press('Approve all 3'); assert.deepEqual(s.started, ['c1']);
    // The page behind it now knows that Lena has follow-ups. Her result stays.
    ui.has('Approved for Lena Park'); ui.has('1 email was sent. 2 follow-ups are planned.'); ui.lacks('already has follow-ups');
    await ui.press('Next'); ui.has('Partner 2 of 3'); ui.has('Approve 3 emails to Omar Reyes?'); assert.deepEqual(s.started, ['c1'], 'Next approves nobody');
    await ui.press('Skip'); ui.has('Omar Reyes skipped'); assert.deepEqual(s.decisions(), ['APPROVE c1', 'CANCEL c2']);
    await ui.press('Next'); ui.has('Partner 3 of 3'); ui.has('Add Ivy’s email address'); assert.match(alerts(), /Ivy/); assert.equal(s.count('POST /api/outreach/followups/review'), 2, 'nothing is prepared without an address');
    await ui.press('Next'); ui.has('Partner review results'); ui.has('Approved'); ui.has('Skipped'); ui.has('Blocked'); assert.deepEqual(s.started, ['c1']);
    await ui.press('Back to Follow-Ups'); assert.equal(dialogs.length, 0);
  }],
  ['Exit keeps what was approved, and leaves the rest out', async () => {
    const s = await review(fakeServer(), 'Lena Park', 'Omar Reyes'); await ui.press('Approve all 3'); await ui.press('Next'); await ui.press('Exit');
    ui.has('Review ended'); ui.has('Earlier approvals stay in place.'); assert.deepEqual(s.started, ['c1']); assert.equal(s.runs[0].status, 'active'); await ui.press('View results'); ui.has('Lena Park'); ui.lacks('Omar Reyes');
  }],
  ['Not now, Escape and Exit start nothing, and the kept emails can be opened again', async () => {
    let s = await review(fakeServer({ reviews: false }), 'Lena Park'); await ui.press('Not now'); ui.has('Kept for review'); nothingStarted(s, 'Not now'); assert.deepEqual(s.decisions(), ['CANCEL c1']);
    await escape(); ui.has('Waiting for your review'); await ui.press('Review Lena Park'); ui.has('Approve 3 emails to Lena Park?'); assert.deepEqual(s.decisions(), ['CANCEL c1', 'REOPEN c1']); nothingStarted(s, 'opening it again');
    await ui.press('Approve all 3'); assert.deepEqual(s.started, ['c1']); await ui.press('Back to Follow-Ups'); ui.lacks('Waiting for your review');
    s = await review(fakeServer(), 'Lena Park'); await escape(); nothingStarted(s, 'Escape'); s = await review(fakeServer(), 'Lena Park'); await ui.press('Exit'); nothingStarted(s, 'Exit');
    s = fakeServer(); s.messages.set('m9', { status: 'pending', who: PEOPLE[1], preview: s.previewOf(PEOPLE[1], false) }); s.reviews = [{ messageId: 'm9', contactId: 'c2', contactName: 'Omar Reyes', practiceName: 'Cedar Sample Care', status: 'pending' }];
    await ui.show(<FollowUpSequencesClient />); ui.has('Not answered yet.'); await ui.press('Review Omar Reyes'); ui.has('Approve 3 emails to Omar Reyes?'); nothingStarted(s, 'a waiting review');
  }],
  ['Approve is off while it checks, after a failed check, when something changed, and while it saves', async () => {
    const s = await review(fakeServer(), 'Lena Park'), READ = 'GET /api/outreach/followups?messageId=', one = s.messages.get('m1');
    s.next[READ] = ['offline']; await comeBack(); assert.ok(isOff('Approve all 3')); assert.match(alerts(), /couldn’t check these emails again/);
    const slow = held(); s.next[READ] = [slow.wait]; await ui.press('Load fresh review'); assert.ok(isOff('Approve all 3')); await slow.give(s.ok({ status: 'pending', preview: one.preview })); assert.ok(!isOff('Approve all 3'));
    s.people = [{ ...PEOPLE[0], email: 'new@example.com' }]; one.preview = { ...one.preview, to: 'new@example.com', deliveryTo: 'new@example.com' }; await comeBack(); assert.ok(isOff('Approve all 3')); ui.has('This review changed'); assert.match(alerts(), /changed/); ui.has('lena@example.com');
    await ui.press('Load fresh review'); ui.has('new@example.com'); assert.equal(s.count('POST /api/outreach/followups/review'), 2, 'a changed review is made again'); nothingStarted(s, 'a fresh review');
    const saving = held(); s.next['/confirm'] = [saving.wait]; await ui.press('Approve all 3'); ui.has('Saving Lena’s approval…'); assert.ok(!ui.canPress('Approve all 3')); await saving.give(s.no(409, 'review_changed')); ui.has('This review changed'); assert.deepEqual(s.started, []); assert.equal(s.count('/confirm'), 1);
  }],
  ['an approval without a clear answer is only read back', async () => {
    let s = await review(fakeServer(), 'Lena Park'); s.next['/confirm'] = ['offline']; await ui.press('Approve all 3'); ui.has('Checking the approval result'); assert.ok(!ui.canPress('Approve all 3'));
    await ui.press('Check result'); ui.has('Approve 3 emails to Lena Park?'); ui.has('This approval was not received.'); assert.equal(s.count('/confirm'), 1, 'checking approves nothing');
    // A result without a planned date is not a confirmed schedule.
    s = await review(fakeServer(), 'Lena Park'); s.next['/confirm'] = [s.ok({ ok: true, status: 'executed', runId: 'r7', summary: '', counts: { sent: 1, test: 0, remaining: 2 }, nextSendAt: null })]; await ui.press('Approve all 3'); ui.lacks('Approved for'); ui.has('Checking the approval result');
    s = await review(fakeServer(), 'Lena Park'); s.next['/confirm'] = [s.no(409, 'busy')]; await ui.press('Approve all 3'); ui.has('Checking the approval result');
  }],
  ['refusals and setup problems are named, one partner at a time', async () => {
    for (const [status, code, title] of [[422, 'opted_out', 'Lena Park opted out'], [409, 'request_changed', 'This review changed'], [429, 'plan_limit', 'Your plan’s limit is reached'], [429, 'daily_cap', 'Today’s email limit is reached'], [422, 'no_sender_name', 'These follow-ups can’t be reviewed now'], [403, '', 'You can’t open this review'], [500, '', 'Couldn’t prepare']] as [number, string, string][]) {
      const s = fakeServer(); s.next['/followups/review'] = [s.no(status, code)]; await review(s, 'Lena Park'); ui.has(title); assert.ok(alerts().includes(title), code); assert.ok(!ui.canPress('Approve all 3')); nothingStarted(s, code);
      if (code === 'no_sender_name') { await ui.press('Add your name'); assert.ok(ui.heard.includes('go /practice-info?view=form')); }
      if (status === 500) { await ui.press('Try again'); ui.has('Approve 3 emails to Lena Park?'); const made = s.calls.filter(one => one.path.endsWith('/review')); assert.equal(made[0].body.requestId, made[1].body.requestId, 'trying again cannot make a second review'); }
    }
    const s = fakeServer(), blocked = { ...s.previewOf(PEOPLE[0], false), blocked: { code: 'no_address', message: 'Add your practice address before you send emails.' } }; s.next['/followups/review'] = [s.ok({ messageId: 'm5', status: 'pending', preview: blocked })];
    await review(s, 'Lena Park'); ui.has('Add your practice address'); ui.has('Introducing Willow Street Psychiatry'); assert.ok(!ui.canPress('Approve all 3')); await ui.press('Add address'); assert.ok(ui.heard.includes('go /practice-info?view=form'));
  }],
  ['an answer for a partner who is gone from the screen is ignored', async () => {
    const s = fakeServer(), slow = held(); s.next['/followups/review'] = [slow.wait]; await review(s, 'Lena Park', 'Omar Reyes'); ui.has('Preparing Lena’s review…'); await ui.press('Skip'); await ui.press('Next'); ui.has('Approve 3 emails to Omar Reyes?');
    await slow.give(s.ok({ messageId: 'late', status: 'pending', preview: s.previewOf(PEOPLE[0], false) })); ui.has('Approve 3 emails to Omar Reyes?'); ui.lacks('Lena'); await ui.press('Approve all 3'); assert.deepEqual(s.started, ['c2']);
    // An answer about somebody else is never shown.
    const other = fakeServer(); other.next['/followups/review'] = [other.ok({ messageId: 'x', status: 'pending', preview: other.previewOf(PEOPLE[1], false) })]; await review(other, 'Lena Park'); ui.lacks('Omar'); assert.ok(!ui.canPress('Approve all 3'));
  }],
  ['test mode names the member’s own inbox and never says that the partner got it', async () => {
    const s = await review(fakeServer({ test: true }), 'Lena Park'); ui.has(`Delivers to your inbox, ${INBOX}.`); ui.has('Approve 3 test emails?'); await ui.press('Approve all 3'); assert.deepEqual(s.started, ['c1']);
    ui.has(`1 test email sent to your inbox, ${INBOX}.`); ui.has('2 test emails planned'); ui.lacks('Approved for Lena'); ui.lacks('was sent.'); ui.lacks('to Lena');
  }],
  ['held emails: no next date, no Resume, Stop works, and what is left is reviewed again', async () => {
    for (const reason of ['approval_missing', 'email_changed', 'review_changed', 'send_uncertain', 'send_failed']) {
      const s = fakeServer(); s.runs = [runRow('r1', PEOPLE[0], { status: 'paused', holdReason: reason, canResume: false })]; await ui.show(<FollowUpSequencesClient />);
      ui.has('Held'); await act(async () => { ui.every('button').find((one: any) => one.props.id === 'follow-up-r1').props.onClick(); }); ui.has('Resume is unavailable.'); ui.has('N/A'); assert.ok(!ui.canPress(' Resume') && !ui.canPress('Resume'), reason);
      await ui.press(' Stop follow-ups'); assert.deepEqual(s.calls.find(one => one.method === 'PATCH'), { method: 'PATCH', path: '/api/outreach/sequences/runs/r1', body: { action: 'stop' } }); ui.has('The remaining emails won’t go out. Any email already being sent can’t be recalled.');
      await ui.press('Review remaining emails'); ui.has('Approve 2 emails to Lena Park?'); assert.equal(ui.text().includes('One earlier email may have arrived.'), reason === 'send_uncertain', reason);
      const asked = s.calls.find(one => one.path.endsWith('/review'))!.body; assert.deepEqual({ ...asked, requestId: '' }, { source: 'remaining', fromRunId: 'r1', requestId: '' }); nothingStarted(s, reason);
      await ui.press('Approve all 2'); assert.deepEqual(s.started, ['c1']);
    }
    const s = fakeServer(); s.runs = [runRow('r1', PEOPLE[0], { status: 'paused', pausedReason: 'no_sender_name' })]; await ui.show(<FollowUpSequencesClient />); await act(async () => { ui.every('button').find((one: any) => one.props.id === 'follow-up-r1').props.onClick(); });
    ui.has('Your name is missing'); const resume = ui.every('button').find((one: any) => ui.inner(one) === ' Resume'); assert.equal(resume.props['data-agent-send'], true); assert.match(resume.props['data-agent-about'], /Lena Park \(lena@example\.com\)/); assert.ok(resume.props['data-agent-about-key']);
    s.next['PUT /api/follow-up-sequences'] = [s.no(409, 'review_changed', 'Something changed.')]; toasts.length = 0; await ui.press(' Resume'); assert.deepEqual(toasts, ['Something changed.']);
  }],
];

/** The same promises for both places that send a first email. */
const contact = { ...PEOPLE[0], stage: 'to_contact' };
const Sheet = ({ who = contact }: { who?: any }) => { const [open, setOpen] = React.useState(true); return open ? <ReferralContactDetail contact={who} open onClose={() => setOpen(false)} onUpdate={() => {}} initialTemplateId="tpl_intro_email" /> : null; };
/** The coach dialog has no button that opens it in the app today, so its own pieces are put together here in the same way. */
function Coach({ who = contact }: { who?: any }) {
  const [open, setOpen] = React.useState(true), [draft, setDraft] = React.useState({ recipientEmail: who.email, subject: 'Hello', message: 'May I introduce myself?', format: 'plain' }), email = useFirstEmail({ contactId: who.id, savedEmail: who.email, open, onSent: () => {} });
  const form = email.stage.at === 'form' || email.stage.at === 'sending';
  return <><button type="button" onClick={() => setOpen(true)}>Open it</button><Dialog open={open} onOpenChange={setOpen}><DialogContent onCloseAutoFocus={() => focused.push('opener')}>
    <FirstEmailResult email={email} source="coach" contact={who} onClose={() => setOpen(false)} />
    {form && <><AddressField id="contact-email-to" value={draft.recipientEmail} onChange={(recipientEmail: string) => setDraft(old => ({ ...old, recipientEmail }))} /><FirstEmailRoute email={email} to={draft.recipientEmail} name={who.name} savedEmail={who.email} /><ReviewAfterBox email={email} id="x" />
      <button type="button" data-agent-send onClick={() => void email.send(draft)} {...aboutFirst(email, who, draft)} disabled={!canSendFirst(email, draft)}> {email.route.state === 'ready' && email.route.sandbox ? 'Send test email' : 'Send email'}</button></>}
  </DialogContent></Dialog></>;
}
const BOX = 'Show me follow-ups to review after this email.', SEND = 'POST /api/referral-contacts/send-outreach', GO = ' Send email';
const openAgain = async (coach: boolean) => { if (coach) await ui.press('Open it'); else { await act(async () => ui.every('button').find((one: any) => ui.inner(one).includes('Pre-filled for Lena Park')).props.onClick()); await ui.settle(); } };
for (const [where, View, source] of [['the contact sheet', Sheet, 'contact'], ['the coach email', Coach, 'coach']] as [string, any, 'contact' | 'coach'][]) tests.push(
  [`${where}: the box starts empty, also after opening it again, and without it only one email goes out`, async () => {
    const s = fakeServer(); await ui.show(<View />); assert.equal(input(BOX).props.checked, false); await tick(BOX); assert.equal(input(BOX).props.checked, true); focused.length = 0; g.document.activeElement = { focus: () => focused.push('opener') };
    await escape(); nothingStarted(s, 'closing'); assert.equal(s.sent.length, 0); await openAgain(source === 'coach'); assert.equal(input(BOX).props.checked, false, 'opened again'); await escape(); assert.ok(focused.includes('opener'), 'the focus goes back'); await openAgain(source === 'coach');
    await ui.press(GO); ui.has('Email sent'); assert.equal(s.sent.length, 1); assert.equal(s.sent[0].reviewAfter, false); assert.deepEqual([s.sent[0].expectedSandbox, s.sent[0].expectedDeliveryTo, s.sent[0].expectedSavedEmail], [false, 'lena@example.com', 'lena@example.com']); assert.equal(s.count('/followups/review'), 0); nothingStarted(s, 'only an email'); await ui.press('Back to contact');
  }],
  [`${where}: the review opens after a confirmed email, and needs its own OK`, async () => {
    const s = fakeServer(), slow = held(); await ui.show(<View />); await tick(BOX); s.next[SEND] = [slow.wait]; await ui.press(GO); ui.has('Sending the first email…'); assert.equal(s.count('/followups/review'), 0, 'not before the email is confirmed'); assert.ok(isOff(source === 'coach' ? GO : ' Sending…'));
    await slow.give(s.ok({ success: true, emailId: 'e1', status: 'sent', sandbox: false, intendedTo: 'lena@example.com', deliveryTo: 'lena@example.com', sentAt: new Date().toISOString(), replyReady: true }));
    ui.has('First email sent'); ui.has('Follow-ups await approval'); const asked = s.calls.find(one => one.path.endsWith('/review'))!.body; assert.deepEqual({ ...asked, requestId: '' }, { source, contactId: 'c1', sequenceId: 'seq1', initialEmailId: 'e1', requestId: '' }); nothingStarted(s, 'a sent first email');
    await ui.press('Review follow-ups'); ui.has('Approve 2 emails to Lena Park?'); await ui.press('Approve all 2'); ui.has('Follow-ups approved'); ui.has('2 later emails are planned.'); assert.deepEqual(s.started, ['c1']); assert.equal(s.count(SEND), 1);
  }],
  [`${where}: Not now and closing start nothing`, async () => {
    let s = fakeServer(); await ui.show(<View />); await tick(BOX); await ui.press(GO); await ui.press('Not now'); ui.has('Follow-ups kept for review'); nothingStarted(s, 'Not now');
    s = fakeServer(); await ui.show(<View />); await tick(BOX); await ui.press(GO); await escape(); nothingStarted(s, 'closing the review'); assert.equal(s.sent.length, 1);
  }],
  [`${where}: when preparing fails, only the review is tried again`, async () => {
    const s = fakeServer(); await ui.show(<View />); await tick(BOX); s.next['/followups/review'] = [{ status: 500, body: {} }]; await ui.press(GO); ui.has('First email sent'); ui.has('Couldn’t prepare follow-ups'); assert.match(alerts(), /Couldn’t prepare follow-ups/); assert.ok(!ui.canPress(GO));
    await ui.press('Retry follow-up review'); ui.has('Follow-ups await approval'); assert.equal(s.count(SEND), 1, 'the first email is never sent again'); assert.equal(s.sent.length, 1); assert.equal(s.count('POST /api/outreach/followups/review'), 2);
  }],
  [`${where}: an unclear email is only read back`, async () => {
    const s = fakeServer(); await ui.show(<View />); await tick(BOX); s.next[SEND] = [s.no(409, 'send_uncertain')]; await ui.press(GO); ui.has('Checking the first email'); ui.has('Follow-up review is on hold.'); assert.ok(!ui.canPress(GO)); const { requestId } = s.calls.find(one => one.method === 'POST')!.body;
    s.mail.set(requestId, { success: true, emailId: 'e1', status: 'queued', sandbox: false, intendedTo: 'lena@example.com', deliveryTo: 'lena@example.com', sentAt: null, replyReady: true }); await ui.press('Check result'); ui.has('We still can’t confirm it.'); assert.equal(s.count('/followups/review'), 0, 'queued is not sent');
    // Closing it does not lose track of the email.
    await escape(); await openAgain(source === 'coach'); ui.has('Checking the first email'); assert.ok(!ui.canPress(GO));
    Object.assign(s.mail.get(requestId), { status: 'sent', sentAt: new Date().toISOString() }); await ui.press('Check result'); ui.has('First email sent'); ui.has('Follow-ups await approval'); assert.equal(s.count(SEND), 1);
    // No record: the same request id is used for the draft, so a second copy cannot be made.
    const lost = fakeServer(); await ui.show(<View />); lost.next[SEND] = ['offline']; await ui.press(GO); await ui.press('Check result'); ui.has('We found no record of this email yet.'); await ui.press('Back to draft'); await ui.press(GO); const ids = lost.calls.filter(one => one.method === 'POST').map(one => one.body.requestId); assert.equal(ids.length, 2); assert.equal(ids[0], ids[1]);
  }],
  [`${where}: a refused email, a wrong address and test mode`, async () => {
    let s = fakeServer(); await ui.show(<View />); s.next[SEND] = [s.no(422, 'opted_out', 'They opted out.')]; await ui.press(GO); ui.has('The first email wasn’t sent'); ui.has('They opted out.'); assert.match(alerts(), /wasn’t sent/); assert.equal(s.count('/followups/review'), 0); await ui.press('Back to draft');
    await ui.type('contact-email-to', 'lena@'); assert.ok(isOff(GO)); const field = () => ui.every('input').find((one: any) => one.props.id === 'contact-email-to'); await act(async () => field().props.onBlur()); assert.equal(field().props['aria-invalid'], true); assert.match(alerts(), /valid email address/);
    await ui.type('contact-email-to', 'new@example.com'); ui.has('Sending will update Lena’s saved email from lena@example.com to new@example.com.'); await ui.press(GO); assert.deepEqual([s.sent[0].expectedSavedEmail, s.sent[0].recipientEmail], ['lena@example.com', 'new@example.com']);
    s = fakeServer({ test: true }); await ui.show(<View />); ui.has(INBOX); await tick(BOX); await ui.press(' Send test email'); ui.has('Test email sent to your inbox'); ui.has(INBOX); ui.lacks('First email sent'); assert.equal(s.sent[0].expectedDeliveryTo, INBOX); ui.has('Test follow-ups await approval'); await ui.press('Review test follow-ups'); ui.has('Approve 2 test emails?'); nothingStarted(s, 'a test email');
    s = fakeServer(); s.next['GET /api/referral-contacts/send-outreach'] = ['offline']; await ui.show(<View />); ui.has('We couldn’t check where this email will go'); assert.ok(isOff(GO)); await ui.press('Try again'); assert.ok(!isOff(GO));
  }],
  [`${where}: another partner starts with an empty box, and late answers are ignored`, async () => {
    const s = fakeServer(), slow = held(), omar = { ...PEOPLE[1], stage: 'to_contact' }; let turn: (who: any) => void = () => {}; const Both = () => { const [who, setWho] = React.useState<any>(contact); turn = setWho; return <View who={who} />; };
    await ui.show(<Both />); await tick(BOX); s.next[SEND] = [slow.wait]; await ui.press(GO); await act(async () => turn(omar)); await ui.settle(); assert.equal(input(BOX).props.checked, false);
    await slow.give(s.ok({ success: true, emailId: 'e1', status: 'sent', sandbox: false, intendedTo: 'lena@example.com', deliveryTo: 'lena@example.com', sentAt: new Date().toISOString(), replyReady: true })); ui.lacks('First email sent'); assert.equal(s.count('/followups/review'), 0); nothingStarted(s, 'a late answer');
  }],
  [`${where}: an agent has to ask before Send`, async () => {
    fakeServer(); await ui.show(<View />); const send = () => ui.every('button').find((one: any) => ui.inner(one) === GO), before = send().props; assert.equal(before['data-agent-send'], true); assert.match(before['data-agent-about'], /1 email to Lena Park \(lena@example\.com\)/);
    const key = before['data-agent-about-key']; await tick(BOX); assert.notEqual(send().props['data-agent-about-key'], key, 'asking for the review afterwards is another question');
  }],
);
tests.push(['switching between Agents and Manual starts nothing', async () => {
  const server = fakeInbox(); g.fetch = server.fetch; page.pathname = '/inbox';
  for (const mode of ['manual', 'agents', 'manual']) { page.search = `view=${mode}`; await ui.show(<UnifiedInbox />); await ui.open('Lena Park'); ui.has('Approve all 2'); }
  assert.deepEqual(server.calls.filter(one => one.method !== 'GET'), []); assert.equal(server.db.runs.length, 0); page.pathname = '/'; page.search = '';
}]);

async function olderScreens() {
  const problems: string[] = [];
  for (const [name, test] of tests) { try { await test(); } catch (error) { problems.push(`${name}: ${error instanceof Error ? (error.stack ?? error.message).slice(0, 900) : error}`); } }
  await ui.end();
  assert.equal(problems.length, 0, `${problems.length} of ${tests.length} failed\n\n${problems.join('\n\n')}`);
  console.log(`older screens: ${tests.length} checks ok`);
}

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

  await olderScreens();
  console.log('follow-up screens: ok'); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
