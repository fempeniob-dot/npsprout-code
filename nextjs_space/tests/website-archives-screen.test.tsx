import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

// The admin Website Archives screen on made-up data. The server is a function in this file, so nothing leaves it.
const row = (id: string, more: object = {}) => ({ id, label: `Practice ${id}`, slug: `${id}-care`, wasPublished: true, archivedAt: '2026-12-30T10:00:00.000Z', restoredAt: null, restoredBy: null, ownerEmail: `${id}@example.com`, ownerName: `Made-up ${id}`, servicePageCount: 2, ...more });
type Reply = { status?: number; body?: unknown; raw?: string } | Error | Promise<{ status?: number; body?: unknown; raw?: string }>;
let list: any[] = [], reply: (method: string, body: any) => Reply = () => new Error('no answer set'), listFails = false;
let sent: { method: string; body: any }[] = [], loads: string[] = [], listWaits: Promise<void> | null = null;
const globals: any = globalThis;
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.window = { confirm: () => { throw new Error('The browser pop-up must not be used'); } };
globals.fetch = async (url: string, init: any = {}) => {
  const method = init.method || 'GET';
  if (method === 'GET') { loads.push(url); const items = [...list], fails = listFails; await listWaits; return new Response(JSON.stringify(fails ? { error: 'List failed' } : { items }), { status: fails ? 500 : 200 }); }
  assert.equal(url, '/api/admin/website-archives');
  const body = JSON.parse(init.body); sent.push({ method, body });
  const out = await reply(method, body); if (out instanceof Error) throw out;
  return new Response(out.raw ?? JSON.stringify(out.body), { status: out.status ?? 200 });
};

// The dialog without a browser. Like the real one, it starts on the safe button and reports when it closes.
let focused = '';
const Closing = React.createContext<() => void>(() => {});
const dialog = {
  AlertDialog: ({ open, onOpenChange, children }: any) => (open ? <Closing.Provider value={() => onOpenChange(false)}>{children}</Closing.Provider> : null),
  AlertDialogContent: ({ children, onCloseAutoFocus }: any) => {
    const closed = React.useRef(onCloseAutoFocus), escape = React.useContext(Closing); closed.current = onCloseAutoFocus;
    React.useEffect(() => () => { setTimeout(() => closed.current({ preventDefault() {} }), 0); }, []);
    return <div role="alertdialog" data-escape={escape}>{children}</div>;
  },
  AlertDialogHeader: ({ children }: any) => children, AlertDialogFooter: ({ children }: any) => children,
  AlertDialogTitle: ({ children }: any) => <h2>{children}</h2>, AlertDialogDescription: ({ children }: any) => children,
  AlertDialogCancel: ({ children, ...props }: any) => { const close = React.useContext(Closing); React.useEffect(() => { focused = String(children); }, []); return <button {...props} onClick={close}>{children}</button>; },
};
const loader = Module as any, original = loader._load;
loader._load = function (id: string, ...rest: any[]) { return id === '@/components/ui/alert-dialog' ? dialog : original.call(this, id, ...rest); };
const { WebsiteArchivesClient: Screen } = require('../components/admin/website-archives-client');
loader._load = original;

let tree: any;
const settle = () => act(async () => { for (let i = 0; i < 6; i += 1) await new Promise(done => setTimeout(done, 1)); });
const text = (node: any): string => (typeof node === 'string' ? node : node.children.map(text).join(''));
const nodes = (test: (node: ReactTestInstance) => boolean): ReactTestInstance[] => tree.root.findAll((node: any) => typeof node.type === 'string' && test(node));
const box = () => nodes(node => node.props.role === 'alertdialog')[0];
const boxText = () => { const found = box(); assert.ok(found, 'no dialog is open'); return found.findAll(node => ['h2', 'p', 'button'].includes(node.type as string)).map(text); };
const messages = () => nodes(node => ['status', 'alert'].includes(node.props.role)).flatMap(node => { const lines = node.findAllByType('p' as any); return lines.length ? lines.map(text) : [text(node)]; });
const rows = () => nodes(node => node.type === 'li').map(node => text(node.findAllByType('p' as any)[0]));
const button = (name: string, id?: string) => { const found = nodes(node => node.type === 'button' && text(node) === name && (!id || node.props['aria-describedby'] === `archive-${id}`))[0]; assert.ok(found, `no "${name}" button`); return found; };
const press = async (name: string, id?: string) => { const target = button(name, id); await act(async () => { target.props.onClick({ currentTarget: { focus: () => { focused = `row: ${name}`; } } }); }); await settle(); };
const escape = async () => { await act(async () => box().props['data-escape']()); await settle(); };
const open = async (items: any[]) => {
  if (tree) await act(async () => tree.unmount());
  list = items; sent = []; loads = []; listFails = false; listWaits = null; focused = ''; reply = () => new Error('no answer set');
  await act(async () => { tree = create(<Screen /> as any, { createNodeMock: element => ({ focus: () => { if ((element.props as any).tabIndex === -1) focused = 'message'; } }) }); });
  await settle();
};
const held = () => { let answer!: (value: any) => void; const promise = new Promise<any>(done => { answer = done; }); return { promise, answer }; };
const needsConfirm = { status: 409, body: { error: 'SERVER TEXT', needsConfirm: true } };
const gone = { status: 404, body: { error: 'SERVER TEXT' } };
const UNKNOWN = 'We could not tell if this worked. Refresh the list to check.';

const FIRST = (who: string) => `${who} Everything in this copy comes back: the website, its service pages and, if the copy has them, its earlier versions. Phone, email and booking link also go back to what they were in this copy.`;
const SECOND = ['Replace the website this member has now?', 'Nothing has been restored yet. This member has a website now. If you go on, this copy takes its place. A safety copy of the website they have now is kept in this list. Go on only if the member has said yes.', 'If the website they have now uses its own domain, that domain may be disconnected. Check this with the member first.'];

const cases: [string, () => Promise<void>][] = [
  ['the page says what the copies are for, and gives no date on which a copy is deleted', async () => {
    await open([row('ann'), row('ben')]);
    const page = text(tree.root);
    assert.ok(page.includes('When a member deletes their website, or our team replaces it, a safety copy is kept here. You can restore a copy, or delete it when the member asks.'));
    await press('Delete copy', 'ann'); assert.doesNotMatch(page + boxText().join(' '), /90|days/);
  }],
  ['the first restore question has the approved words, live and not live', async () => {
    await open([row('ann'), row('ben', { wasPublished: false }), row('cat', { ownerEmail: '' })]);
    await press('Restore', 'ann'); assert.deepEqual(boxText(), ['Restore this website?', FIRST('Practice ann, ann@example.com.'), 'It was live, so visitors can open it again right away.', 'Cancel', 'Restore']);
    assert.equal(focused, 'Cancel'); await press('Cancel');
    await press('Restore', 'ben'); assert.equal(boxText()[2], 'It was not live, so it comes back as a draft.'); await press('Cancel');
    await press('Restore', 'cat'); assert.equal(boxText()[1], FIRST('Practice cat.')); assert.deepEqual(sent, []);
  }],
  ['Cancel, "Keep their website", "Keep copy" and Escape change nothing, and the focus goes back to the row', async () => {
    await open([row('ann')]);
    for (const leave of [() => press('Cancel'), escape]) { await press('Restore', 'ann'); await leave(); assert.equal(box(), undefined); assert.equal(focused, 'row: Restore'); }
    for (const leave of [() => press('Keep copy'), escape]) { await press('Delete copy', 'ann'); await leave(); assert.equal(box(), undefined); assert.equal(focused, 'row: Delete copy'); }
    assert.deepEqual(sent, []);
    for (const leave of [() => press('Keep their website'), escape]) {
      sent = []; reply = () => needsConfirm; await press('Restore', 'ann'); await act(async () => { box().findAllByType('button' as any)[1].props.onClick(); }); await settle();
      await leave(); assert.equal(box(), undefined); assert.deepEqual(sent, [{ method: 'POST', body: { id: 'ann' } }]); assert.equal(focused, 'row: Restore');
    }
    assert.deepEqual(rows(), ['Practice ann']); assert.deepEqual(messages(), []);
  }],
  ['a website the member has now is replaced only after the second question', async () => {
    await open([row('ann')]);
    // The member started a website while the first question was open: only the server knows, and it answers 409.
    reply = (_method, body) => (body.confirm === true ? { body: { ok: true, slug: 'ann-care', addressChanged: false } } : needsConfirm);
    await press('Restore', 'ann'); await goOn();
    assert.deepEqual(sent, [{ method: 'POST', body: { id: 'ann' } }]);
    assert.deepEqual(boxText(), [...SECOND, 'This copy was live, so visitors will see it right away.', 'Keep their website', 'Replace it']);
    assert.equal(focused, 'Keep their website'); assert.deepEqual(messages(), []);
    list = [row('new'), row('ann')]; await goOn();
    assert.deepEqual(sent[1], { method: 'POST', body: { id: 'ann', confirm: true } }); assert.equal(sent.length, 2);
    assert.deepEqual(messages(), ['Website restored.']); assert.equal(focused, 'message'); assert.deepEqual(rows(), ['Practice new', 'Practice ann']);
    // The next restore starts with the first question again.
    await press('Restore', 'ann'); await goOn(); assert.deepEqual(sent[2].body, { id: 'ann' }); assert.equal(boxText()[0], SECOND[0]);
  }],
  ['the second question for a copy that was not live', async () => {
    await open([row('ben', { wasPublished: false })]); reply = () => needsConfirm;
    await press('Restore', 'ben'); await goOn(); assert.equal(boxText()[3], 'This copy was not live. If the website they have now is live, it goes offline.');
  }],
  ['a changed address and a domain that was left out are both told', async () => {
    const address = 'Website restored. Its web address is now /ann-new, not /ann-care.', domain = 'Website restored, but not its own domain. Another member uses that domain now.';
    for (const [more, expected] of [[{ slug: 'ann-new', addressChanged: true }, [address]], [{ slug: 'ann-care', addressChanged: false, domainLeftOut: true }, [domain]], [{ slug: 'ann-new', addressChanged: true, domainLeftOut: true }, [address, domain]]] as const) {
      await open([row('ann')]); reply = () => ({ body: { ok: true, ...more } }); await press('Restore', 'ann'); await goOn(); assert.deepEqual(messages(), expected);
    }
  }],
  ['pressing twice sends one request, and the dialog stays open while it runs', async () => {
    for (const [first, method] of [['Restore', 'POST'], ['Delete copy', 'DELETE']] as const) {
      await open([row('ann')]); const wait = held(); reply = () => wait.promise;
      await press(first, 'ann'); const go = box().findAllByType('button' as any)[1];
      await act(async () => { go.props.onClick(); go.props.onClick(); }); await settle(); await goOn();
      assert.deepEqual(sent, [{ method, body: { id: 'ann' } }]);
      await escape(); assert.ok(box(), 'Escape closed it'); const safe = box().findAllByType('button' as any)[0]; assert.equal(safe.props['aria-disabled'], true);
      await act(async () => safe.props.onClick()); assert.ok(box(), 'the safe button closed it'); assert.deepEqual(rows(), ['Practice ann']);
      wait.answer({ body: { ok: true, slug: 'ann-care', addressChanged: false, photosRemoved: 0, photosFailed: 0 } }); await settle(); assert.equal(box(), undefined); assert.equal(sent.length, 1);
    }
    await open([row('ann')]); const wait = held(); reply = (_method, body) => (body.confirm ? wait.promise : needsConfirm);
    await press('Restore', 'ann'); await goOn(); const go = box().findAllByType('button' as any)[1];
    await act(async () => { go.props.onClick(); go.props.onClick(); }); await settle(); assert.equal(sent.length, 2); await escape(); assert.ok(box());
    wait.answer({ body: { ok: true, slug: 'ann-care', addressChanged: false } }); await settle(); assert.equal(sent.length, 2);
  }],
  ['delete asks first with the approved words, and the row goes only after the server says so', async () => {
    await open([row('ann'), row('ben')]); const wait = held(); reply = () => wait.promise;
    await press('Delete copy', 'ann');
    assert.deepEqual(boxText(), ['Delete this safety copy for good?', 'Practice ann, ann@example.com. Only do this when the member asks. This copy cannot be restored afterwards. Photos that nothing else uses are deleted too. The website the member has now does not change.', 'Keep copy', 'Delete for good']);
    assert.equal(focused, 'Keep copy'); await goOn(); assert.deepEqual(rows(), ['Practice ann', 'Practice ben']);
    wait.answer({ body: { ok: true, photosRemoved: 1, photosFailed: 0 } }); await settle();
    assert.deepEqual(rows(), ['Practice ben']); assert.deepEqual(messages(), ['Safety copy deleted.']); assert.equal(focused, 'message');
  }],
  ['photos that may still be stored are told', async () => {
    await open([row('ann')]); reply = () => ({ body: { ok: true, photosRemoved: 0, photosFailed: 2 } }); await press('Delete copy', 'ann'); await goOn();
    assert.deepEqual(messages(), ['Safety copy deleted, but some photos may still be stored. Tell the developer, and do not tell the member that everything is deleted yet.']); assert.deepEqual(rows(), []);
  }],
  ['a slow, older list does not bring a deleted row back', async () => {
    await open([row('ann'), row('ben')]); const wait = held(); listWaits = wait.promise; await press('Reload');
    reply = () => ({ body: { ok: true, photosRemoved: 0, photosFailed: 0 } }); await press('Delete copy', 'ann'); await goOn();
    wait.answer(undefined); await settle(); assert.deepEqual(rows(), ['Practice ben']); assert.deepEqual(messages(), ['Safety copy deleted.']);
  }],
  ['when it goes wrong the dialog says so in our words, and can be tried again', async () => {
    for (const [first, words, statuses] of [['Restore', 'This website could not be restored. Try again.', [400, 403, 500]], ['Delete copy', 'This copy could not be deleted. Try again.', [400, 403, 500]]] as const) for (const status of statuses) {
      await open([row('ann')]); reply = () => ({ status, body: { error: 'SERVER TEXT' } }); await press(first, 'ann'); await goOn();
      assert.ok(box()); assert.deepEqual(messages(), [words]); assert.doesNotMatch(text(tree.root), /SERVER TEXT/); assert.deepEqual(rows(), ['Practice ann']);
      reply = () => ({ body: { ok: true, slug: 'ann-care', addressChanged: false, photosRemoved: 0, photosFailed: 0 } }); await goOn(); assert.equal(sent.length, 2); assert.equal(sent[1].body.confirm, undefined); assert.equal(box(), undefined);
    }
    // A failure on the second question stays on the second question.
    await open([row('ann')]); reply = (_method, body) => (body.confirm ? { status: 500, body: { error: 'SERVER TEXT' } } : needsConfirm);
    await press('Restore', 'ann'); await goOn(); await goOn(); assert.equal(boxText()[0], SECOND[0]); assert.deepEqual(messages(), ['This website could not be restored. Try again.']);
    // The problem is not shown on the next question.
    await press('Keep their website'); await press('Delete copy', 'ann'); assert.deepEqual(messages(), []);
  }],
  ['a copy that is gone refreshes the list', async () => {
    for (const first of ['Restore', 'Delete copy']) {
      await open([row('ann'), row('ben')]); reply = () => gone; await press(first, 'ann'); list = [row('ben')]; await goOn();
      assert.equal(box(), undefined); assert.equal(loads.length, 2); assert.deepEqual(rows(), ['Practice ben']); assert.deepEqual(messages(), ['This copy is no longer here. The list has been refreshed.']);
      // It does not say that the list was refreshed when that failed.
      await open([row('ann')]); reply = () => gone; await press(first, 'ann'); listFails = true; await goOn(); assert.deepEqual(messages(), ['This copy is no longer here.', 'List failed']);
    }
  }],
  ['no answer, or one that cannot be read, is not called a failure or a success', async () => {
    for (const first of ['Restore', 'Delete copy']) for (const answer of [new Error('connection lost'), { raw: '<html>', status: 200 }, { raw: '<html>', status: 502 }, { raw: 'null', status: 200 }, { body: {}, status: 200 }, { body: { error: 'Gateway' }, status: 504 }, { raw: '<html>', status: 404 }]) {
      await open([row('ann')]); reply = () => answer; await press(first, 'ann'); await goOn();
      assert.equal(box(), undefined); assert.deepEqual(messages(), [UNKNOWN]); assert.deepEqual(rows(), ['Practice ann']); assert.equal(sent.length, 1); assert.equal(focused, 'message');
      await press('Reload'); assert.deepEqual(messages(), []); assert.equal(loads.length, 2);
    }
  }],
  ['an empty list and a list that did not load are not the same', async () => {
    await open([]); assert.match(text(tree.root), /No archived websites yet\./);
    listFails = true; await press('Reload'); assert.deepEqual(messages(), ['List failed']); assert.doesNotMatch(text(tree.root), /No archived websites yet\./);
  }],
];
/** Presses the button in the dialog that goes on. */
async function goOn() { await act(async () => { box().findAllByType('button' as any)[1].props.onClick(); }); await settle(); }

(async () => {
  let failed = 0;
  for (const [name, run] of cases) try { await run(); console.log(`ok - ${name}`); } catch (error) { failed += 1; console.error(`FAILED - ${name}\n`, error); }
  console.log(`${cases.length - failed} of ${cases.length} passed`);
  process.exitCode = failed ? 1 : 0;
})();
