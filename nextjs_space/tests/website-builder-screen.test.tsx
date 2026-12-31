import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';
import { sampleSite } from './fixtures/website-memory';
import { partsOf } from '../lib/visual-builder/parts';
import { BUILDER, JOBS, MOVE, PHOTO, SETTINGS } from '../lib/ai-team/builder-words';
import { DESIGN_STYLES } from '../lib/visual-builder/design-styles';
import { START } from '../lib/website-start/screen-words';

// The whole builder screen on made-up data. The server is a list of answers, so nothing leaves this file.
const site = sampleSite(), stored: Record<string, string> = {};
let wide = true, workspace: any, jobs: any[] = [], messages: any[] = [];
const posts: { url: string; body: any }[] = [], menus: Event[] = [], pushes: string[] = [], support: Event[] = [];
/** Stands in for the copying of the older website, which has its own test. */
let copier: (site: any, options: { signal: AbortSignal }) => Promise<any> = async () => ({});
const ready = (extra = {}) => ({ state: 'ready', websiteId: 'w', revision: 3, stamp: `${Math.random()}`, first: false, live: true, publicPath: '/practice/willow', address: { shown: 'npsprout.com/practice/willow', link: 'https://npsprout.com/practice/willow' }, places: [], missing: [], pageId: 'home', pages: [{ id: 'home', name: 'Home', slug: '' }, { id: 'about', name: 'About', slug: 'about' }], parts: partsOf(site.project.pages[0]), html: '<html><head></head><body></body></html>', changes: [], look: [], unfinished: 0, ...extra });
const change = { id: 'c1', kind: 'website', title: 'Added Saturday', lines: [], parts: [{ pages: ['Home'], pageId: 'home', ref: 'home:2', part: 'Hours', kind: 'changed', before: '9 to 5', after: '9 to 5, Saturday 9 to 1', notes: [] }], status: 'done', live: false, canUndo: true, href: '/my-website' };
let step: any = { conversationId: 'c', messageId: 'm9', agentId: 'webster', kind: 'say', text: 'Done.', tools: [] };
const answers: Record<string, (body: any) => any> = {
  '/api/website-workspace': () => workspace, '/api/ai-team/conversation': () => ({ conversationId: 'c', messages }), '/api/ai-team/jobs': body => (body ? { ok: true, jobs } : { jobs }),
  '/api/ai-team/me': () => ({ agents: [{ id: 'webster', status: 'ready' }, { id: 'desi', status: 'unavailable' }], plan: {}, approvals: 0 }), '/api/ai-team/step': () => step, '/api/ai-team/stop': () => ({ ok: true }),
};
const globals: any = globalThis;
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.fetch = async (url: string, init?: any) => {
  const path = String(url).split('?')[0], body = init?.body ? JSON.parse(init.body) : undefined;
  if (body) posts.push({ url: path, body });
  const answer = answers[path]; if (!answer) throw new Error(`Unexpected request to ${path}`);
  const data = await answer(body);
  if (data instanceof Error) throw data;
  return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });
};
const storage = { getItem: (key: string) => stored[key] ?? null, setItem: (key: string, value: string) => { stored[key] = value; }, removeItem: () => {} };
globals.localStorage = storage; globals.sessionStorage = storage;
globals.document = Object.assign(new EventTarget(), { visibilityState: 'visible', title: 'Your website', hasFocus: () => true, querySelectorAll: () => [], documentElement: { dataset: {} } });
globals.window = Object.assign(new EventTarget(), { localStorage: storage, sessionStorage: storage, location: { href: 'https://np.test/my-website', search: '', pathname: '/my-website', origin: 'https://np.test' }, history: { replaceState() {} }, matchMedia: () => ({ matches: wide, addEventListener() {}, removeEventListener() {} }), setInterval: () => 0, clearInterval() {}, setTimeout, clearTimeout });
globals.location = globals.window.location;
globals.window.addEventListener('np:open-menu', (event: Event) => menus.push(event));
globals.window.addEventListener('np:open-support', (event: Event) => support.push(event));

const loader = Module as any, original = loader._load, nothing = () => null;
let bare = false;
loader._load = function (id: string, ...rest: any[]) {
  if (id === 'next/navigation') return { useRouter: () => ({ push: (path: string) => pushes.push(path) }), usePathname: () => '/my-website' };
  if (id.endsWith('.module.css')) return { __esModule: true, default: {} };
  if (id === 'next/image') return { __esModule: true, default: nothing };
  if (id === '@/components/dashboard-shell') return { useBuilderFocus: () => ({ setBare }) };
  if (id === './interface-control') return { useInterfaceControl: () => () => { throw new Error('No on-screen work here'); }, useAgentJobs: () => ({ jobs: [], pause() {}, resume() {} }) };
  if (id === './embedded-live-feed') return { useVisualSessions: () => [] };
  if (id === './chat-work-view') return { __esModule: true, default: nothing };
  if (id === './copy-website') return { copyWebsite: (...args: Parameters<typeof copier>) => copier(...args) };
  return original.call(this, id, ...rest);
};
function setBare(value: boolean) { bare = value; }
const { default: WebsiteBuilder } = require('../components/website-builder/website-builder'), { refreshJobs } = require('../components/ai-team/use-jobs');
loader._load = original;

let tree: any;
const settle = () => act(async () => { for (let i = 0; i < 8; i += 1) await new Promise(done => setTimeout(done, 1)); });
const open = async () => { if (tree) await act(async () => tree.unmount()); await act(async () => { tree = create(<WebsiteBuilder userId="me" firstName="Sam" /> as any); }); await settle(); };
const words = (node: any): string => (node === null || node === undefined ? '' : typeof node === 'string' ? node : Array.isArray(node) ? node.map(words).join(' ') : words(node.children));
const screen = () => words(tree.toJSON()).replace(/\s+/g, ' ');
const has = (text: string) => screen().includes(text.replace(/\s+/g, ' '));
const buttons = (): ReactTestInstance[] => tree.root.findAll((node: any) => node.type === 'button');
const inner = (node: any): string => (typeof node === 'string' ? node : node.children.map(inner).join(''));
const button = (name: string) => { const found = buttons().find(item => item.props['aria-label'] === name || inner(item).trim() === name); assert.ok(found, `There is no "${name}" button in: ${screen()}`); return found!; };
const missing = (name: string) => assert.ok(!buttons().some(item => item.props['aria-label'] === name || inner(item).trim() === name), name);
const press = async (name: string) => { await act(async () => { button(name).props.onClick(); }); await settle(); };
const box = (agent = 'Webster') => tree.root.find((node: any) => node.type === 'textarea' && node.props['aria-label'] === `Message ${agent}`);
const type = (text: string, agent?: string) => act(async () => box(agent).props.onChange({ target: { value: text } }));
const submit = async (agent = 'Webster') => { let node = box(agent); while (node.type !== 'form') node = node.parent; await act(async () => { node.props.onSubmit({ preventDefault() {} }); }); await settle(); };
const job = (extra = {}) => ({ id: 'j1', agentId: 'webster', at: 1, state: 'running', words: 'Add Saturday', steps: ['Changing your website'], part: 'Hours', ahead: 0, seen: false, ...extra });
const tell = async (next: any[]) => { jobs = next; await act(async () => { await refreshJobs(); }); await settle(); };

async function main() {
  // ── Computer, start ──
  workspace = ready(); await open();
  assert.equal(bare, true, 'the app steps aside for the builder');
  assert.ok(has(BUILDER.greeting)); for (const name of BUILDER.starters) button(name);
  missing('Put it live'); missing('Agents'); missing('Manual'); assert.ok(!has('not live'));
  await press('Open menu'); assert.equal(menus.length, 1);
  await press('Change my hours'); assert.equal(box().props.value, 'Change my hours'); assert.ok(!posts.some(post => post.url.endsWith('/step')), 'a starter only fills the box');
  await type('');

  // ── Pick from a list, then send: the part goes along ──
  await press('Circle a part'); assert.ok(has(BUILDER.draw)); await press('Pick from a list'); await press('Hours');
  await type('Add Saturday'); await submit();
  const sent = posts.find(post => post.url.endsWith('/step'))!.body;
  assert.deepEqual([sent.message, sent.agentId, sent.focus], ['Add Saturday', 'webster', { websiteId: 'w', ref: 'home:2', revision: 3 }]);

  // ── Working, with another agent open, and a second request ──
  await tell([job()]);
  assert.ok(has('Changing your Hours') && has(BUILDER.liveStays)); assert.equal(button('Stop').props.disabled, false);
  assert.match(inner(buttons().find(item => inner(item).startsWith('Webster'))!), /Working/);
  await type('Then the phone number'); step = { ...step, waiting: true, text: BUILDER.next }; await submit();
  assert.ok(has(BUILDER.next));
  await tell([job(), job({ id: 'j2', state: 'waiting', words: 'Then the phone number', ahead: 1, part: undefined, steps: [] })]);
  assert.ok(has(JOBS.waiting)); button('Cancel request');
  await act(async () => { buttons().find(item => inner(item).startsWith('Maildred'))!.props.onClick(); }); await settle();
  assert.ok(has('Changing your Hours'), "Webster's card stays"); await type('Write a note', 'Maildred'); assert.equal(box('Maildred').props.value, 'Write a note');
  await press('Circle a part'); assert.ok(has(BUILDER.draw)); await press('Cancel');
  await act(async () => { buttons().find(item => inner(item).startsWith('Maildred'))!.props.onClick(); }); assert.equal(box('Maildred').props.value, 'Write a note', 'unsent words are kept');
  assert.equal(buttons().find(item => inner(item).startsWith('Desi'))!.props.disabled, true);

  // ── Done: the screen does not move, the change waits for a yes ──
  workspace = ready({ revision: 4, changes: change.parts });
  await tell([job({ state: 'done', reply: { id: 'm1', kind: 'say', text: 'Done.', change } })]);
  assert.ok(has(BUILDER.done) && has('9 to 5, Saturday 9 to 1') && has(BUILDER.onlyThis) && has('1 change not live')); button('Undo');
  await tell([]); assert.ok(has(BUILDER.done), 'the result stays after it was marked as seen');
  await press('Put it live'); assert.ok(has('Put 1 change live?') && has('Home, Hours') && has('To go back later, open Earlier versions.'));
  assert.ok(!posts.some(post => post.url === '/api/website-workspace'), 'opening the list publishes nothing');
  await press('Yes, put it live'); assert.deepEqual(posts.find(post => post.url === '/api/website-workspace')!.body, { action: 'publish', websiteId: 'w', revision: 4, confirm: true });
  workspace = ready({ revision: 4 }); await act(async () => { window.dispatchEvent(new CustomEvent('np:team-changed', { detail: {} })); }); await settle();
  button('Earlier versions'); missing('Put it live');

  // ── Failed and cut off ──
  await act(async () => { buttons().find(item => inner(item).startsWith('Webster'))!.props.onClick(); });
  await type(''); await tell([job({ id: 'j3', state: 'failed', check: true })]);
  assert.ok(has(BUILDER.failed) && has(BUILDER.failedCheck)); assert.equal(box().props.value, 'Add Saturday', 'the words are back in the box');
  await tell([job({ id: 'j3', state: 'failed', noAnswer: true })]); assert.ok(has(BUILDER.failedAi) && !has(BUILDER.failedOther), 'an AI that does not answer is named');
  await press('Try again'); assert.deepEqual(posts.filter(post => post.url === '/api/ai-team/jobs').at(-1)!.body, { action: 'again', id: 'j3' }); assert.equal(box().props.value, '');
  await tell([job({ id: 'j3' })]); await tell([job({ id: 'j3', state: 'interrupted' })]);
  assert.ok(has('Webster may not have finished') && !has('Changing your Hours'), 'cut-off work never looks like work'); missing('Try again'); assert.ok(has(JOBS.website.unknown.link));

  // ── The connection breaks while sending ──
  jobs = []; messages = []; await open();
  answers['/api/ai-team/step'] = () => new TypeError('Failed to fetch');
  await type('Hello'); await submit(); assert.equal(box().props.value, 'Hello'); assert.ok(has(BUILDER.notSent));
  await type('Second try'); answers['/api/ai-team/step'] = () => { messages = [{ id: 'm20', role: 'user', content: 'Second try', createdAt: new Date().toISOString(), jobState: 'running' }]; jobs = [job({ id: 'm20', words: 'Second try', part: undefined, steps: [] })]; return new TypeError('Failed to fetch'); };
  await submit(); assert.equal(box().props.value, '', 'it did arrive, so it is not sent twice'); assert.ok(has('Working'));

  // ── Older website: the offer ──
  const older = (extra = {}, offer = {}) => ({ state: 'older', websiteId: 'w', live: true, publicPath: '/practice/willow', ...extra, move: { can: true, changes: ['The Loom video on About is not copied.', 'Some parts may look different. You can compare before you put it live.'], stamp: 's1', name: 'Willow', color: '#23864f', pages: [{ id: 'home', name: 'Home', slug: '', visible: true, seoTitle: '', description: '', path: '/practice/willow?copy=1' }, { id: 'about', name: 'About', slug: 'about', visible: true, seoTitle: '', description: '', path: '/practice/willow/about?copy=1' }], ...offer } });
  const frameOf = () => tree.root.findAll((node: any) => node.type === 'iframe')[0].props.src;
  const changes = () => posts.filter(post => post.url === '/api/website-workspace').map(post => post.body);
  jobs = []; messages = []; workspace = older(); await open();
  assert.ok(has(MOVE.offerTitle) && has(MOVE.offerLive) && has('The Loom video on About is not copied.') && has(MOVE.say.offer) && has(MOVE.liveCaption) && !has(BUILDER.greeting));
  missing('Put it live'); missing('Circle a part'); assert.equal(box().props.disabled, true);
  assert.equal(frameOf(), '/practice/willow', 'the website visitors see');
  await press('Page: Home'); missing(SETTINGS.menu); await press('About'); assert.equal(frameOf(), '/practice/willow/about');

  // ── Stop sends nothing ──
  posts.length = 0;
  let signal: AbortSignal | undefined;
  copier = (_, options) => { signal = options.signal; return new Promise(() => {}); };
  await press(MOVE.move);
  assert.ok(has(MOVE.moving) && has(MOVE.liveStays) && has(MOVE.say.moving)); assert.match(inner(buttons().find(item => inner(item).startsWith('Webster'))!), /Working/);
  await press(MOVE.stop); assert.equal(signal!.aborted, true); assert.ok(has(MOVE.offerTitle)); assert.equal(changes().length, 0);

  // ── A page fails, then the server refuses, then it works ──
  const complain = console.error; console.error = () => {};
  copier = async () => { throw new Error('The page did not load.'); };
  await press(MOVE.move); console.error = complain;
  assert.ok(has(MOVE.failedTitle) && has(`${MOVE.failed} ${MOVE.liveSame}`)); assert.equal(changes().length, 0);
  await press(MOVE.help); assert.equal(support.length, 1);
  copier = async () => ({ version: 1 });
  let moveAnswer: any = { ok: false, code: 'changed', error: 'Your website changed while it was copied.' };
  answers['/api/website-workspace'] = body => (body?.action === 'move' ? moveAnswer : body ? { ok: true } : workspace);
  await press(MOVE.retry);
  assert.ok(has('Your website changed while it was copied.') && has(MOVE.liveSame));
  assert.deepEqual(changes()[0], { action: 'move', stamp: 's1', document: { version: 1 } });
  moveAnswer = { ok: true };
  const movedSite = (checks: any[], closed = false, olderLive = true) => ready({ live: false, first: true, moved: { olderLive, checks, closed } });
  const checks = [{ page: 'Home', text: 'the top looks different.' }, { page: 'About', text: 'the Loom video was not copied.' }];
  copier = async () => { workspace = movedSite(checks); return { version: 1 }; };
  // Reading again after the failure still found the older website.
  await press(MOVE.retry);

  // ── The moved copy ──
  assert.ok(has(MOVE.check(2)) && has('Home : the top looks different.') && has(MOVE.say.moved) && has(MOVE.status));
  await press(MOVE.now);
  assert.equal(frameOf(), '/practice/willow'); assert.equal(button('Circle a part').props.disabled, true); assert.equal(button(MOVE.now).props['aria-pressed'], true);
  await press(MOVE.copy); assert.equal(button('Circle a part').props.disabled, false);
  posts.length = 0;
  await press(MOVE.fix);
  assert.equal(box().props.value, MOVE.fixWords('Home: the top looks different. About: the Loom video was not copied.'));
  assert.ok(!posts.some(post => post.url.endsWith('/step')), 'the words are in the box, not sent');
  await type('');
  await press('Page: Home'); await press(SETTINGS.menu); assert.equal(pushes.at(-1), '/my-website/settings');
  workspace = movedSite(checks, true);
  await press(MOVE.leave); assert.deepEqual(changes()[0], { action: 'checked' }); assert.ok(!has(MOVE.check(2))); button(MOVE.now);
  await press('Put it live');
  assert.ok(has(MOVE.confirmTitle) && has(MOVE.confirm) && has(MOVE.noWayBack)); missing('Put it live');
  answers['/api/website-workspace'] = body => (body?.action === 'publish' ? { ok: false, error: 'Add your phone number first.' } : body ? { ok: true } : workspace);
  const refuse = globals.fetch;
  globals.fetch = async (url: string, init?: any) => { const response = await refuse(url, init); return init?.body && JSON.parse(init.body).action === 'publish' ? new Response(await response.text(), { status: 409 }) : response; };
  await press('Yes, put it live'); assert.ok(has('Add your phone number first.'), 'the reason is shown as it is'); globals.fetch = refuse;
  await press('Yes, put it live'); assert.ok(has(MOVE.confirmTitle) && has('Add your phone number first.') && !has(BUILDER.published), 'a refusal counts whatever its status');
  answers['/api/website-workspace'] = body => (body ? { ok: true } : workspace);
  await press('Not yet');

  // ── Nothing to check, offline, never live, cannot ──
  workspace = movedSite([]); await open(); assert.ok(has(MOVE.ready)); missing(MOVE.fix); missing(MOVE.leave); button('Put it live');
  workspace = ready({ live: false, first: false }); await open(); assert.ok(has(BUILDER.offline));
  await press('Put it live'); assert.ok(has(BUILDER.publishAgainMore) && !has(BUILDER.publishFirstMore));
  workspace = older({ live: false }); await open();
  assert.ok(has(MOVE.offer) && !has(MOVE.offerLive) && !has(MOVE.liveCaption)); assert.equal(frameOf(), '/practice/willow?copy=1');
  workspace = older({}, { can: false }); await open();
  assert.ok(has(MOVE.cannotTitle) && has(MOVE.liveSame) && has(MOVE.say.cannot)); missing(MOVE.move);
  await press(MOVE.askHelp); assert.equal(support.length, 2);

  // ── No website yet: the start, not the old builder ──
  workspace = { state: 'none', start: { enough: true, looks: DESIGN_STYLES.map((style: any) => style.id), fits: false, questions: [] } }; await open();
  assert.ok(has(START.title)); button(START.next); missing('Put it live'); missing(SETTINGS.back);
  assert.ok(!tree.root.findAll((item: any) => item.props?.href === '/website-builder').length, 'nothing leads to the old builder');
  await act(async () => { buttons().find(item => inner(item).startsWith('Maildred'))!.props.onClick(); }); await settle();
  box('Maildred'); assert.ok(has(START.title), 'the start stays beside another agent');

  // ── "Put it live" asked from the settings page: the list comes first ──
  posts.length = 0; globals.window.location.search = '?live=1';
  workspace = ready({ live: false, first: false }); await open();
  assert.ok(has(BUILDER.publishAgainMore)); assert.equal(changes().length, 0); globals.window.location.search = '';

  // ── Phone ──
  wide = false; workspace = ready({ live: false }); await open();
  button('Choose agent, Webster selected'); button('Circle a part'); assert.equal(box().props.placeholder, PHOTO.ask, 'the photo button takes room'); assert.ok(!has(BUILDER.greeting)); missing('Change my hours');
  messages = [{ id: 'u1', role: 'user', content: 'Which hours?', createdAt: new Date().toISOString() }, { id: 'a1', role: 'assistant', kind: 'say', content: 'You are open from 9 to 5.', createdAt: new Date().toISOString() }];
  await tell([job({ id: 'u1', state: 'done', part: undefined, reply: { id: 'a1', kind: 'say', text: 'You are open from 9 to 5.' } })]);
  assert.ok(has('You are open from 9 to 5.') && !has('Which hours?'), 'an answer shows above the box');
  await tell([job({ id: 'u2' })]);
  await press('Choose agent, Webster selected'); await act(async () => { buttons().find(item => inner(item).startsWith('Maildred'))!.props.onClick(); }); await settle();
  assert.ok(has('Webster is changing your Hours')); await press('See website'); button('Choose agent, Webster selected');
  console.log('website builder screen: ok'); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
