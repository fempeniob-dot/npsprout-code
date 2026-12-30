import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

// The "allow emails again" dialog on made-up data. The server is a list of answers, so nothing leaves this file.
const root: { onOpenChange?: (open: boolean) => void; outside?: (event: any) => void } = {};
const dialog = {
  Root: ({ children, onOpenChange }: any) => { root.onOpenChange = onOpenChange; return <>{children}</>; },
  Portal: ({ children }: any) => <>{children}</>,
  Overlay: (props: any) => <div data-overlay {...props} />,
  Content: ({ children, onOpenAutoFocus, onInteractOutside, ...props }: any) => {
    root.outside = onInteractOutside;
    React.useEffect(() => { onOpenAutoFocus?.({ preventDefault() {} }); }, []);
    return <div data-content {...props}>{children}</div>;
  },
  Title: React.forwardRef((props: any, ref: any) => <h2 {...props} ref={ref} />),
  Description: (props: any) => <p {...props} />,
};
const loader = Module as any, original = loader._load;
loader._load = function (id: string, ...rest: any[]) {
  if (id === '@radix-ui/react-dialog') return dialog;
  if (id === 'next/image') return { __esModule: true, default: () => null };
  return original.call(this, id, ...rest);
};
const { AllowAgainDialog } = require('../components/outreach/allow-again/allow-again-dialog');
loader._load = original;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const partner = { id: 'c1', name: 'Lena Park' };
const inbox = { id: 'r1', from: 'Lena Park', receivedAt: '2026-01-06T12:00:00Z' };
const list = (extra: object = {}) => ({ partner, optedOutAt: '2026-01-02T12:00:00Z', allowed: false, blockedForEveryone: false, emails: [inbox], ...extra });
const opened = { email: { ...inbox, fromEmail: 'lena@example.com', subject: 'Emails', text: 'Yes, please <b>email</b> me again.' }, ticket: 'made-up-ticket' };

type Reply = [number, object] | Error | Promise<[number, object]>;
let answers: Record<string, Reply> = {};
const calls: { key: string; body?: any }[] = [];
(globalThis as any).fetch = async (url: string, init?: any) => {
  const key = `${init?.method || 'GET'} ${String(url).split('?')[0].replace('/api/outreach/allow-again', '') || '/'}`;
  calls.push({ key, body: init?.body ? JSON.parse(init.body) : undefined });
  const answer = await answers[key];
  if (!answer) throw new Error(`Unexpected request: ${key}`);
  if (answer instanceof Error) throw answer;
  return new Response(JSON.stringify(answer[1]), { status: answer[0] });
};
const posts = () => calls.filter(call => call.key.startsWith('POST'));

let tree: any, focused = '', closed = 0, allowed = 0;
const settle = () => act(async () => { for (let i = 0; i < 6; i += 1) await new Promise(done => setTimeout(done, 1)); });
const element = (open = true) => <AllowAgainDialog contactId="c1" open={open} onClose={() => { closed += 1; }} onAllowed={() => { allowed += 1; }} />;
const show = async (next: Record<string, Reply>) => {
  if (tree) await act(async () => tree.unmount());
  answers = next; calls.length = 0; closed = 0; allowed = 0; focused = '';
  await act(async () => { tree = create(element() as any, { createNodeMock: (node: any) => ({ focus: () => { focused = node.props['data-focus']; } }) }); });
  await settle();
};
const inner = (node: any): string => (node === null || node === undefined ? '' : typeof node === 'string' ? node : Array.isArray(node) ? node.map(inner).join('') : inner(node.children));
const screen = () => inner(tree.toJSON());
const has = (text: string) => assert.ok(screen().includes(text), `Missing "${text}" in: ${screen()}`);
const lacks = (text: string) => assert.ok(!screen().includes(text), `Should not say "${text}": ${screen()}`);
const all = (type: string): ReactTestInstance[] => tree.root.findAll((node: any) => node.type === type);
const button = (name: string) => { const found = all('button').find(item => inner(item) === name); assert.ok(found, `There is no "${name}" button in: ${screen()}`); return found!; };
const names = () => all('button').map(item => inner(item));
const press = async (name: string) => { await act(async () => { button(name).props.onClick(); }); await settle(); };
const content = () => tree.root.find((node: any) => node.type === 'div' && node.props['data-content'] !== undefined);
const type = (kind: 'textarea' | 'input', value: string) => act(async () => all(kind)[0].props.onChange({ target: { value } }));

async function main() {
  // ── Closed: nothing is asked for ──
  await act(async () => { tree = create(element(false) as any); });
  assert.equal(tree.toJSON(), null); assert.equal(calls.length, 0);

  // ── The question ──
  await show({ 'GET /': [200, list()] });
  has('Allow emails again?'); has('Lena opted out on January 2. Allow emails again only if Lena has asked you in writing since then.');
  assert.deepEqual(names(), ['Keep blocked', 'Lena asked for emails']); assert.equal(focused, 'keep');
  assert.equal(content().props.role, 'alertdialog');
  assert.equal(content().props['data-agent-private'], true);
  assert.equal(tree.root.find((node: any) => node.type === 'div' && node.props['data-overlay'] !== undefined).props['data-agent-private'], true);
  let prevented = false; root.outside!({ preventDefault: () => { prevented = true; } }); assert.ok(prevented, 'a click outside does not close it');
  await press('Keep blocked'); assert.equal(closed, 1);
  await act(async () => root.onOpenChange!(false)); assert.equal(closed, 2, 'Escape does the same as Keep blocked');
  assert.equal(posts().length, 0);

  // ── An email in the inbox: it has to be read first ──
  answers['POST /read'] = [200, opened];
  await press('Lena asked for emails');
  has('Did Lena ask for emails again?'); has('Lena opted out on January 2. This email came after that. Read it before you answer.'); has('Email from Lena Park'); has('January 6');
  lacks('please'); assert.equal(focused, 'keep'); assert.equal(content().props.role, 'dialog');
  const yes = () => button('Yes, allow emails');
  assert.equal(yes().props['aria-disabled'], true); assert.equal(yes().props.disabled, undefined, 'still reachable by keyboard');
  assert.match(inner(tree.root.find((node: any) => node.type === 'span' && node.props.id === yes().props['aria-describedby'])), /Read it before you answer/);
  await press('Yes, allow emails'); assert.equal(posts().length, 0);

  await press('Read');
  assert.deepEqual(posts().at(-1), { key: 'POST /read', body: { contactId: 'c1', replyId: 'r1' } });
  has('Yes, please <b>email</b> me again.'); has('lena@example.com'); assert.equal(all('b').length, 0, 'the email is plain text'); assert.equal(focused, 'title');
  await press('Close');
  lacks('please'); button('Read again'); assert.equal(yes().props['aria-disabled'], undefined);

  // ── The proof is too old: read it again ──
  answers['POST /'] = [409, { code: 'not_opened', error: 'Read it before you answer.' }];
  await press('Yes, allow emails');
  assert.equal(yes().props['aria-disabled'], true); button('Read'); assert.equal(allowed, 0);
  await press('Read'); await press('Close');

  // ── While saving, nothing closes it ──
  let finish: (answer: [number, object]) => void = () => {};
  answers['POST /'] = new Promise<[number, object]>(done => { finish = done; });
  closed = 0;
  await press('Yes, allow emails');
  await press('Keep blocked'); await act(async () => root.onOpenChange!(false)); assert.equal(closed, 0);
  await press('Yes, allow emails'); assert.equal(posts().filter(call => call.key === 'POST /').length, 2, 'sent once more, not twice');
  await act(async () => { finish([200, { allowed: true }]); }); await settle();
  assert.deepEqual(posts().at(-1)!.body, { contactId: 'c1', replyId: 'r1', ticket: 'made-up-ticket' });
  has('You can email Lena again'); has('Nothing was sent. The old follow-ups stay stopped.'); assert.deepEqual(names(), ['OK']); assert.equal(focused, 'ok');
  assert.equal(allowed, 1); await press('OK'); assert.equal(closed, 1);

  // ── Nothing in the inbox: the form opens straight away ──
  await show({ 'GET /': [200, list({ emails: [] })] });
  await press('Lena asked for emails');
  has('Add Lena’s request'); has('What Lena wrote'); has('Add only the request. Leave out anything about a patient.'); has('Date Lena wrote it');
  assert.equal(all('textarea')[0].props.value, ''); assert.equal(all('input')[0].props.value, '');
  await press('Allow emails'); has('Add what Lena wrote.'); has('Add the date Lena wrote it.'); assert.equal(posts().length, 0);
  await type('textarea', ' Yes, please email me again. '); await type('input', '2999-01-01');
  await press('Allow emails'); has('This date is in the future. Check the date.'); assert.equal(posts().length, 0);

  await type('input', '2026-01-01');
  answers['POST /'] = [400, { code: 'date_too_early', error: 'Lena opted out on January 2. The request must be from after that.' }];
  await press('Allow emails');
  has('Lena opted out on January 2. The request must be from after that.'); assert.equal(all('input')[0].props['aria-invalid'], true);
  assert.equal(all('textarea')[0].props.value, ' Yes, please email me again. ', 'the words stay'); assert.equal(allowed, 0);
  const sent = posts().at(-1)!.body;
  assert.deepEqual([sent.contactId, sent.text, sent.date, typeof sent.timeZone], ['c1', 'Yes, please email me again.', '2026-01-01', 'string']);

  await type('input', '2026-01-03');
  answers['POST /'] = new TypeError('Failed to fetch');
  await press('Allow emails'); has('This was not saved. Lena is still blocked. Try again.'); assert.equal(allowed, 0);
  answers['POST /'] = [200, { allowed: false }];
  await press('Allow emails'); has('This was not saved.'); assert.equal(allowed, 0, 'only allowed: true counts');
  answers['POST /'] = [200, { allowed: true }];
  await press('Allow emails'); has('You can email Lena again'); assert.equal(allowed, 1);

  // ── Older emails sit behind "Add a different request" ──
  await show({ 'GET /': [200, list({ emails: [inbox, { id: 'r0', from: 'Lena Park', receivedAt: '2026-01-04T12:00:00Z' }] })], 'POST /read': [200, opened] });
  await press('Lena asked for emails'); has('January 6'); lacks('January 4');
  await press('Add a different request'); has('January 4'); lacks('January 6');
  await press('Read'); assert.equal(posts().at(-1)!.body.replyId, 'r0');

  // ── Closing drops what was read ──
  has('please');
  await act(async () => { tree.update(element(false) as any); }); assert.equal(tree.toJSON(), null);
  await act(async () => { tree.update(element() as any); }); await settle();
  has('Allow emails again?'); lacks('please');
  await press('Lena asked for emails'); button('Read'); assert.equal(button('Yes, allow emails').props['aria-disabled'], true);

  // ── It did not load, or cannot be allowed ──
  await show({ 'GET /': new TypeError('Failed to fetch') });
  has('This did not load. Try again.'); assert.deepEqual(names(), ['Keep blocked', 'Try again']);
  answers['GET /'] = [200, list({ blockedForEveryone: true, emails: [] })];
  await press('Try again'); has('This address is on the do-not-email list for all members.'); assert.deepEqual(names(), ['Keep blocked']);
  await show({ 'GET /': [403, { code: 'member_only', error: 'Only the member can do this.' }] });
  has('Only the member can do this.');

  // ── Already allowed ──
  await show({ 'GET /': [200, list({ allowed: true, emails: [] })] });
  has('You can email Lena again'); assert.equal(allowed, 1);
  await act(async () => tree.unmount());

  console.log('allow again dialog: ok'); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
