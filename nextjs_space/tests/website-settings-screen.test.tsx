import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';
import { SETTINGS } from '../lib/ai-team/builder-words';

// The whole settings page on made-up data. The server is a list of answers, so nothing leaves this file.
const base = () => ({
  websiteId: 'w', live: true, first: false,
  address: { slug: 'willow', prefix: 'npsprout.com/practice/', shown: 'npsprout.com/practice/willow', link: 'https://npsprout.example/practice/willow' },
  domain: { state: 'none' } as any,
  booking: { link: 'https://booking.example/willow' as string | null },
  search: [{ pageId: 'home', name: 'Home', title: 'Willow Street Psychiatry', description: 'Care for adults by video.' }, { pageId: 'about', name: 'About', title: 'About Willow', description: '' }],
  visits: { views: 214, booking: 18, phone: 9, contact: 4 },
  health: { running: false, failed: false, checkedAt: '2026-12-28T12:00:00.000Z', scores: { speed: 72, search: 95, accessibility: 91, technical: 96 } } as any,
});
let settings = base();
const posts: { method: string; url: string; body: any }[] = [], pushes: string[] = [], copied: string[] = [];
let focused = '';
type Answer = (body: any) => any;
const answers: Record<string, Answer> = {
  'GET /api/website-workspace/settings': () => ({ settings }),
  'GET /api/ai-team/me': () => ({ agents: [{ id: 'webster', status: 'ready' }], plan: {}, approvals: 0 }),
};
const globals: any = globalThis;
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.fetch = async (url: string, init?: any) => {
  const path = String(url).split('?')[0], method = init?.method || 'GET', body = init?.body ? JSON.parse(init.body) : undefined;
  if (method !== 'GET') posts.push({ method, url: path, body });
  const answer = answers[`${method} ${path}`]; if (!answer) throw new Error(`Unexpected request: ${method} ${path}`);
  const data = await answer(body);
  if (data instanceof Error) throw data;
  return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });
};
globals.document = Object.assign(new EventTarget(), { visibilityState: 'visible', documentElement: { dataset: {} } });
globals.window = Object.assign(new EventTarget(), { location: { pathname: '/my-website/settings', search: '' }, matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }), setInterval: () => 0, clearInterval() {}, setTimeout, clearTimeout });
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (text: string) => { copied.push(text); } } } });

const loader = Module as any, original = loader._load, Closing = React.createContext<() => void>(() => {});
const box = {
  AlertDialog: ({ open, onOpenChange, children }: any) => (open ? <Closing.Provider value={() => onOpenChange(false)}>{children}</Closing.Provider> : null),
  AlertDialogContent: ({ children }: any) => <div role="alertdialog">{children}</div>,
  AlertDialogTitle: ({ children }: any) => <h2>{children}</h2>,
  AlertDialogDescription: ({ children }: any) => children,
  AlertDialogCancel: ({ children, className }: any) => <Closing.Consumer>{close => <button type="button" className={className} onClick={close}>{children}</button>}</Closing.Consumer>,
};
loader._load = function (id: string, ...rest: any[]) {
  if (id === 'next/navigation') return { useRouter: () => ({ push: (path: string) => pushes.push(path) }), usePathname: () => '/my-website/settings' };
  if (id.endsWith('.module.css')) return { __esModule: true, default: {} };
  if (id === 'next/image') return { __esModule: true, default: () => null };
  if (id === '@/components/dashboard-shell') return { useBuilderFocus: () => ({ setBare: () => {} }) };
  if (id === '@/components/ui/alert-dialog') return box;
  return original.call(this, id, ...rest);
};
const { default: Screen } = require('../components/website-builder/settings/settings-screen');
loader._load = original;

let tree: any;
const settle = () => act(async () => { for (let i = 0; i < 10; i += 1) await new Promise(done => setTimeout(done, 2)); });
const inner = (node: any): string => (typeof node === 'string' ? node : node.children.map(inner).join(''));
const open = async () => {
  if (tree) await act(async () => tree.unmount());
  await act(async () => { tree = create(<Screen /> as any, { createNodeMock: element => (element.type === 'button' ? { focus: () => { focused = words(element); } } : null) }); });
  await settle();
};
const words = (node: any): string => (node === null || node === undefined || node === false ? '' : typeof node !== 'object' ? String(node) : Array.isArray(node) ? node.map(words).join('') : words(node.props ? node.props.children : node.children));
const text = (node: any): string => (node === null ? '' : typeof node === 'string' ? node : Array.isArray(node) ? node.map(text).join(' ') : text(node.children || []));
const flat = (value: string) => value.replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim();
const screen = () => flat(text(tree.toJSON()));
const has = (value: string) => screen().includes(flat(value));
const buttons = (): ReactTestInstance[] => tree.root.findAll((node: any) => node.type === 'button');
const find = (name: string) => buttons().find(item => item.props['aria-label'] === name || inner(item).trim() === name);
const button = (name: string) => { const found = find(name); assert.ok(found, `There is no "${name}" button in: ${screen()}`); return found!; };
/** A settings row, found by its name. Its action word is part of what a screen reader says. */
const row = (title: string) => { const found = buttons().find(item => inner(item).startsWith(title)); assert.ok(found, `There is no "${title}" row in: ${screen()}`); return found!; };
const press = async (target: string | ReactTestInstance) => { await act(async () => { (typeof target === 'string' ? button(target) : target).props.onClick(); }); await settle(); };
const field = (label: string) => { const tag = tree.root.find((node: any) => node.type === 'label' && inner(node) === label); return tree.root.find((node: any) => ['input', 'textarea'].includes(node.type) && node.props.id === tag.props.htmlFor); };
const type = (label: string, value: string) => act(async () => field(label).props.onChange({ target: { value } }));
const submit = async (label: string) => { let node = field(label); while (node.type !== 'form') node = node.parent; await act(async () => { node.props.onSubmit({ preventDefault() {} }); }); await settle(); };
const openBoxes = () => tree.root.findAll((node: any) => node.type === 'div' && node.props.role === 'alertdialog');
const last = () => posts.at(-1)!;

async function main() {
  await open();
  assert.equal(tree.root.findAll((node: any) => node.type === 'h1').length, 1);
  for (const value of [SETTINGS.title, 'npsprout.com/practice/willow', SETTINGS.shareValue, SETTINGS.noDomain, 'booking.example/willow', SETTINGS.views(214), 'Checked December 28', SETTINGS.isLive, SETTINGS.canOpen]) assert.ok(has(value), value);
  assert.ok(inner(row(SETTINGS.address)).includes(SETTINGS.change));
  await press(SETTINGS.back); assert.equal(pushes.at(-1), '/my-website');
  await press(buttons().find(item => inner(item).startsWith('Maildred'))!); assert.equal(pushes.at(-1), '/my-website?agent=maildred');

  // ── Web address ──
  await press(row(SETTINGS.address));
  assert.equal(row(SETTINGS.address).props['aria-expanded'], true);
  assert.ok(has(SETTINGS.addressHint) && has(SETTINGS.oldStops) && has(SETTINGS.oldStopsMore));
  assert.equal(button(SETTINGS.changeAddress).props.disabled, true);
  await type(SETTINGS.newAddress, 'willow-care');
  answers['PATCH /api/website-workspace/settings'] = () => ({ ok: false, field: 'address', code: 'taken', error: 'This address is already in use. Try another one.' });
  await submit(SETTINGS.newAddress);
  assert.ok(has('This address is already in use. Try another one.') && !has(SETTINGS.addressHint)); assert.equal(field(SETTINGS.newAddress).props['aria-invalid'], true);
  answers['PATCH /api/website-workspace/settings'] = () => new TypeError('Failed to fetch');
  await submit(SETTINGS.newAddress); assert.ok(has(SETTINGS.addressNotSaved) && !has('Failed to fetch')); button(SETTINGS.retry);
  answers['PATCH /api/website-workspace/settings'] = body => { settings.address = { ...settings.address, slug: body.address, shown: `npsprout.com/practice/${body.address}` }; return { ok: true, settings }; };
  await submit(SETTINGS.newAddress);
  assert.deepEqual(last().body, { address: 'willow-care' });
  assert.ok(has(SETTINGS.addressSaved) && has('npsprout.com/practice/willow-care'), 'read again after the save');
  await press(button(SETTINGS.close)); assert.ok(!has(SETTINGS.addressSaved)); assert.match(focused, /Web address/, 'focus goes back to the row');

  // ── Share: one row open at a time ──
  await press(row(SETTINGS.address)); await press(row(SETTINGS.share));
  assert.equal(row(SETTINGS.address).props['aria-expanded'], false); assert.ok(!has(SETTINGS.oldStops));
  const link = tree.root.find((node: any) => node.type === 'a' && node.props.download);
  assert.match(link.props.href, /^data:image\/png;base64,/); assert.equal(inner(link), SETTINGS.download);
  await press(SETTINGS.copyLink); assert.equal(copied.at(-1), settings.address.link); assert.ok(has(SETTINGS.linkCopied) && has(SETTINGS.qr));

  // ── Own domain ──
  const records = [{ type: 'TXT', host: '_npsprout', value: 'check-example', found: true }, { type: 'CNAME', host: 'www', value: 'sites.example', found: false }];
  await press(row(SETTINGS.domain));
  assert.ok(has(SETTINGS.connect) && has(SETTINGS.connectHint));
  await type(SETTINGS.yourDomain, 'taken.example');
  answers['POST /api/website-settings/custom-domain'] = () => ({ error: 'This domain cannot be used. Check the spelling or try another one.' });
  await submit(SETTINGS.yourDomain); assert.ok(has('This domain cannot be used.'));
  answers['POST /api/website-settings/custom-domain'] = body => { settings.domain = { state: 'records', name: body.domain, records, hourly: true }; return { view: settings.domain }; };
  await type(SETTINGS.yourDomain, 'willow.example'); await submit(SETTINGS.yourDomain);
  assert.deepEqual(last().body, { domain: 'willow.example' });
  assert.ok(has(SETTINGS.waitingRecords('willow.example', 1)) && has(SETTINGS.hourly) && has(SETTINGS.keepsWorking) && has(SETTINGS.found) && has(SETTINGS.notFound));
  await press(SETTINGS.copyOfRecord(SETTINGS.copyValue, 2)); assert.equal(copied.at(-1), 'sites.example');
  answers['PATCH /api/website-settings/custom-domain'] = () => { settings.domain = { state: 'team', name: 'willow.example' }; return { view: settings.domain }; };
  await press(SETTINGS.checkNow);
  assert.ok(has(SETTINGS.bothFound) && has(SETTINGS.untilThen) && has(SETTINGS.waitingTeam('willow.example')));
  await press(SETTINGS.another); assert.ok(has(SETTINGS.connect)); await press(SETTINGS.cancel); assert.ok(has(SETTINGS.bothFound));
  posts.length = 0;
  await press(SETTINGS.remove); assert.equal(openBoxes().length, 1); assert.ok(has(SETTINGS.removeTitle));
  await press(SETTINGS.keepDomain); assert.equal(openBoxes().length, 0); assert.equal(posts.length, 0);
  settings.domain = { state: 'live', name: 'willow.example' }; await open(); await press(row(SETTINGS.domain));
  assert.ok(has(SETTINGS.worksToo) && has(SETTINGS.domainLive('willow.example')));
  answers['DELETE /api/website-settings/custom-domain'] = () => { settings.domain = { state: 'none' }; return { view: settings.domain }; };
  await press(SETTINGS.removeDomain);
  await press(buttons().filter(item => inner(item) === SETTINGS.removeDomain).at(-1)!);
  assert.equal(last().method, 'DELETE'); assert.ok(has(SETTINGS.noDomain)); assert.equal(openBoxes().length, 0);

  // ── Booking link ──
  await press(row(SETTINGS.domain)); await press(row(SETTINGS.booking));
  assert.ok(has(SETTINGS.bookingHint)); assert.equal(button(SETTINGS.saveDraft).props.disabled, true);
  posts.length = 0;
  await type(SETTINGS.booking, 'booking.example/new'); await submit(SETTINGS.booking);
  assert.ok(has(SETTINGS.https)); assert.equal(posts.length, 0);
  await type(SETTINGS.booking, 'https://booking.example/new');
  answers['PATCH /api/website-workspace/settings'] = () => new TypeError('Failed to fetch');
  await submit(SETTINGS.booking); assert.ok(has(SETTINGS.notSaved)); button(SETTINGS.retry);
  answers['PATCH /api/website-workspace/settings'] = body => { settings.booking = { link: body.booking }; return { ok: true, settings }; };
  await submit(SETTINGS.booking);
  assert.deepEqual(last().body, { booking: 'https://booking.example/new' });
  assert.ok(has(SETTINGS.savedTitle) && has(SETTINGS.savedMore));
  await press(SETTINGS.seeIt); assert.equal(pushes.at(-1), '/my-website');

  // ── Search details ──
  await press(row(SETTINGS.booking)); await press(row(SETTINGS.search));
  assert.equal(button('Home').props['aria-pressed'], true); assert.ok(has(SETTINGS.looks) && has(SETTINGS.otherWords));
  assert.equal(field(SETTINGS.pageTitle).props.maxLength, 100); assert.equal(field(SETTINGS.description).props.maxLength, 300);
  await type(SETTINGS.pageTitle, 'x'.repeat(95)); assert.ok(has(SETTINGS.left(5)));
  await press('About'); await type(SETTINGS.description, 'Who we are.');
  answers['PATCH /api/website-workspace/settings'] = () => ({ ok: true, settings });
  await submit(SETTINGS.description);
  assert.deepEqual(last().body, { search: { pageId: 'about', title: 'About Willow', description: 'Who we are.' } });
  assert.ok(has(SETTINGS.savedTitle));

  // ── Visits and health ──
  await press(row(SETTINGS.visits)); for (const value of [...Object.values(SETTINGS.numbers), SETTINGS.visitsNote, '214', '18']) assert.ok(has(value), value);
  await press(row(SETTINGS.health)); for (const value of [...Object.values(SETTINGS.scores), SETTINGS.scoresNote, '72']) assert.ok(has(value), value);
  await press(SETTINGS.askSpeed); assert.equal(pushes.at(-1), `/my-website?ask=${encodeURIComponent(SETTINGS.speedWords(72))}`);
  answers['POST /api/website-health'] = () => new TypeError('Failed to fetch');
  await press(SETTINGS.checkAgain);
  assert.ok(has(SETTINGS.checkFailed) && !has('Failed to fetch'), 'says what did not happen'); assert.ok(find(SETTINGS.retry) && !find(SETTINGS.checkAgain), 'then offers Try again');
  answers['POST /api/website-health'] = () => ({ health: { ...settings.health, running: true } });
  await press(SETTINGS.retry);
  assert.ok(has(SETTINGS.checkingTitle) && has(SETTINGS.checkingMore) && has(SETTINGS.checking));

  // ── Take offline ──
  settings = base(); await open(); posts.length = 0;
  await press(row(SETTINGS.isLive)); assert.ok(has(SETTINGS.offlineTitle) && has(SETTINGS.offlineMore));
  await press(SETTINGS.keepOnline); assert.equal(openBoxes().length, 0); assert.equal(posts.length, 0);
  await press(row(SETTINGS.isLive));
  answers['POST /api/website-workspace'] = () => ({ ok: false, code: 'failed', error: 'Your website could not be taken offline.' });
  await press(SETTINGS.takeItOffline); assert.ok(has('Your website could not be taken offline.'));
  answers['POST /api/website-workspace'] = () => { settings.live = false; settings.domain = { state: 'team', name: 'willow.example' }; return { ok: true }; };
  await press(SETTINGS.takeItOffline);
  assert.deepEqual(last().body, { action: 'offline', websiteId: 'w', confirm: true });
  assert.ok(has(SETTINGS.isOffline) && has(SETTINGS.cannotOpen) && !has(SETTINGS.shareValue)); assert.equal(openBoxes().length, 0);
  await press(row(SETTINGS.domain)); assert.ok(has(SETTINGS.bothFound) && !has(SETTINGS.untilThen), 'no address line while offline');
  await press(row(SETTINGS.health)); assert.ok(has(SETTINGS.needsLive)); button(SETTINGS.goToSite);
  await press(row(SETTINGS.isOffline)); assert.equal(pushes.at(-1), '/my-website?live=1', 'the yes is given where the list is');

  // ── No visits yet ──
  settings = { ...base(), visits: { views: 0, booking: 0, phone: 0, contact: 0 } }; await open();
  assert.ok(has(SETTINGS.noVisits)); await press(row(SETTINGS.visits)); assert.ok(has(SETTINGS.noVisitsMore)); button(SETTINGS.copyLink);

  // ── Delete ──
  posts.length = 0; pushes.length = 0;
  await press(row(SETTINGS.delete));
  assert.ok(has(SETTINGS.deleteTitle) && has(SETTINGS.deleteMore) && has(SETTINGS.safetyCopy));
  const gone = () => buttons().filter(item => inner(item) === SETTINGS.delete).at(-1)!;
  assert.equal(gone().props.disabled, true);
  await type(SETTINGS.typeDelete, 'delete'); assert.equal(gone().props.disabled, true); await submit(SETTINGS.typeDelete); assert.equal(posts.length, 0);
  await type(SETTINGS.typeDelete, 'DELETE'); assert.equal(gone().props.disabled, false);
  answers['POST /api/website-settings/delete'] = () => ({ ok: false, code: 'no_copy', error: 'Your website was not deleted, because we could not make a safety copy. Nothing has changed. Try again.' });
  await submit(SETTINGS.typeDelete);
  assert.ok(has(SETTINGS.deleteFailedTitle) && has('we could not make a safety copy')); button(SETTINGS.keep);
  answers['POST /api/website-settings/delete'] = () => ({ ok: true });
  await press(SETTINGS.retry);
  assert.deepEqual(last().body, { confirm: 'DELETE' }); assert.equal(pushes.at(-1), '/my-website');

  // ── Not loaded ──
  answers['GET /api/website-workspace/settings'] = () => new TypeError('Failed to fetch'); await open();
  assert.ok(has(SETTINGS.notLoaded) && !has('Failed to fetch'));
  answers['GET /api/website-workspace/settings'] = () => ({ settings: base() }); await press(SETTINGS.retry); assert.ok(has(SETTINGS.title) && has(SETTINGS.isLive));
  console.log('website settings screen: ok'); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
