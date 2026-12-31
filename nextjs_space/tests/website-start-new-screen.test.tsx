import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';
import { MOVE, SETTINGS } from '../lib/ai-team/builder-words';
import { DESIGN_STYLES } from '../lib/visual-builder/design-styles';
import { START } from '../lib/website-start/screen-words';
import { START_NEW } from '../components/website-builder/move/start-new-words';
import { CHECK_EVERY_MS, WAIT_LIMIT_MS } from '../components/website-builder/move/use-start-new';

// Fake clock so the 75-second polling tests run instantly.
let nowMs = 1_000_000;
let nextTimerId = 1;
const timers = new Map<number, { at: number; fn: () => void }>();
const intervals = new Map<number, { every: number; at: number; fn: () => void }>();
const fakeDateNow = () => nowMs;
const fakeSetTimeout = (fn: () => void, ms = 0) => {
  const id = nextTimerId++;
  timers.set(id, { at: nowMs + Math.max(0, ms), fn });
  return id;
};
const fakeClearTimeout = (id: number) => { timers.delete(id); };
const fakeSetInterval = (fn: () => void, ms = 0) => {
  const id = nextTimerId++;
  intervals.set(id, { every: Math.max(1, ms), at: nowMs + Math.max(1, ms), fn });
  return id;
};
const fakeClearInterval = (id: number) => { intervals.delete(id); };

const realDateNow = Date.now;
const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
const realSetInterval = globalThis.setInterval;
const realClearInterval = globalThis.clearInterval;

const flush = async (rounds = 12) => {
  for (let i = 0; i < rounds; i += 1) {
    await act(async () => { await Promise.resolve(); });
  }
};
const advanceBy = async (ms: number) => {
  const target = nowMs + ms;
  while (true) {
    let earliestAt = Infinity;
    let pick: { kind: 'timeout' | 'interval'; id: number } | null = null;
    for (const [id, t] of timers) if (t.at <= target && t.at < earliestAt) { earliestAt = t.at; pick = { kind: 'timeout', id }; }
    for (const [id, it] of intervals) if (it.at <= target && it.at < earliestAt) { earliestAt = it.at; pick = { kind: 'interval', id }; }
    if (!pick) break;
    nowMs = earliestAt;
    if (pick.kind === 'timeout') {
      const t = timers.get(pick.id)!; timers.delete(pick.id);
      await act(async () => { t.fn(); });
    } else {
      const it = intervals.get(pick.id)!; it.at = nowMs + it.every;
      await act(async () => { it.fn(); });
    }
    await flush();
  }
  nowMs = target;
  await flush();
};

const globals: any = globalThis;
globals.IS_REACT_ACT_ENVIRONMENT = true;
Date.now = fakeDateNow;

const stored: Record<string, string> = {};
const supportEvents: Event[] = [];
const requests: { method: string; url: string; body: any }[] = [];
const focused: string[] = [];
let wide = true;
let copier: (site: any, options: { signal: AbortSignal }) => Promise<any> = async () => ({});
let workspaceHandler: () => Promise<Response> | Response;
let deleteHandler: (body: any) => Promise<Response> | Response;

const jsonResponse = (body: any, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

globals.fetch = async (url: string, init?: any) => {
  const raw = String(url), route = raw.split('?')[0], method = init?.method || 'GET';
  const body = init?.body ? JSON.parse(init.body) : undefined;
  requests.push({ method, url: route, body });
  if (route === '/api/website-workspace') return await workspaceHandler();
  if (route === '/api/website-settings/delete') return await deleteHandler(body);
  if (route === '/api/ai-team/conversation') return jsonResponse({ conversationId: 'c', messages: [] });
  if (route === '/api/ai-team/jobs') return jsonResponse({ jobs: [] });
  if (route === '/api/ai-team/me') return jsonResponse({ agents: [{ id: 'webster', status: 'ready' }], plan: {}, approvals: 0 });
  if (route === '/api/ai-team/stop') return jsonResponse({ ok: true });
  throw new Error(`Unexpected request: ${method} ${route}`);
};

const storage = { getItem: (k: string) => stored[k] ?? null, setItem: (k: string, v: string) => { stored[k] = v; }, removeItem: () => {} };
globals.localStorage = storage; globals.sessionStorage = storage;
globals.document = Object.assign(new EventTarget(), { visibilityState: 'visible', title: 'Your website', hasFocus: () => true, querySelectorAll: () => [], documentElement: { dataset: {} } });
globals.window = Object.assign(new EventTarget(), {
  localStorage: storage, sessionStorage: storage,
  location: { href: 'https://np.test/my-website', search: '', pathname: '/my-website', origin: 'https://np.test' },
  history: { replaceState() {} },
  matchMedia: () => ({ matches: wide, addEventListener() {}, removeEventListener() {} }),
  setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout, setInterval: fakeSetInterval, clearInterval: fakeClearInterval,
});
globals.location = globals.window.location;
globals.window.addEventListener('np:open-support', (e: Event) => supportEvents.push(e));

// Capture dialog hooks so we can test Escape blocking, data-agent-private, and focus return.
let dialogHooks: {
  onOpenChange?: (open: boolean) => void;
  onEscapeKeyDown?: (e: { preventDefault: () => void }) => void;
  onOpenAutoFocus?: (e: { preventDefault: () => void }) => void;
  onCloseAutoFocus?: (e: { preventDefault: () => void }) => void;
  agentPrivate?: string;
} = {};

const Closing = React.createContext<() => void>(() => {});
const alertDialogMock = {
  AlertDialog: ({ open, onOpenChange, children }: any) => {
    dialogHooks.onOpenChange = onOpenChange;
    return open ? <Closing.Provider value={() => onOpenChange?.(false)}>{children}</Closing.Provider> : null;
  },
  AlertDialogContent: ({ children, onEscapeKeyDown, onOpenAutoFocus, onCloseAutoFocus, ...rest }: any) => {
    dialogHooks.onEscapeKeyDown = onEscapeKeyDown;
    dialogHooks.onOpenAutoFocus = onOpenAutoFocus;
    dialogHooks.onCloseAutoFocus = onCloseAutoFocus;
    dialogHooks.agentPrivate = rest['data-agent-private'];
    React.useEffect(() => {
      onOpenAutoFocus?.({ preventDefault() {} });
      return () => { onCloseAutoFocus?.({ preventDefault() {} }); };
    }, []);
    return <div role="alertdialog" data-agent-private={rest['data-agent-private']}>{children}</div>;
  },
  AlertDialogTitle: ({ children }: any) => <h2>{children}</h2>,
  AlertDialogDescription: ({ children }: any) => children,
  AlertDialogCancel: React.forwardRef<HTMLButtonElement, any>(({ children, className, type = 'button' }, ref) => (
    <Closing.Consumer>{close => <button ref={ref} type={type} className={className} onClick={close}>{children}</button>}</Closing.Consumer>
  )),
};

const loader = Module as any, originalLoad = loader._load, nothing = () => null;
loader._load = function (id: string, ...rest: any[]) {
  if (id === 'next/navigation') return { useRouter: () => ({ push: () => {} }), usePathname: () => '/my-website' };
  if (id.endsWith('.module.css')) return { __esModule: true, default: {} };
  if (id === 'next/image') return { __esModule: true, default: nothing };
  if (id === '@/components/dashboard-shell') return { useBuilderFocus: () => ({ setBare: () => {} }) };
  if (id === '@/components/ui/alert-dialog') return alertDialogMock;
  if (id === './interface-control') return { useInterfaceControl: () => () => { throw new Error('No on-screen work here'); }, useAgentJobs: () => ({ jobs: [], pause() {}, resume() {} }) };
  if (id === './embedded-live-feed') return { useVisualSessions: () => [] };
  if (id === './chat-work-view') return { __esModule: true, default: nothing };
  if (id === './copy-website') return { copyWebsite: (...args: Parameters<typeof copier>) => copier(...args) };
  return originalLoad.call(this, id, ...rest);
};
const { default: WebsiteBuilder } = require('../components/website-builder/website-builder');
loader._load = originalLoad;

const olderSite = (extra: Record<string, any> = {}, moveExtra: Record<string, any> = {}) => ({
  state: 'older',
  websiteId: 'w-old',
  live: true,
  publicPath: '/practice/willow',
  ...extra,
  move: {
    can: true,
    changes: ['Some parts may look different.'],
    stamp: 's1',
    name: 'Willow',
    color: '#23864f',
    pages: [{ id: 'home', name: 'Home', slug: '', visible: true, seoTitle: '', description: '', path: '/practice/willow?copy=1' }],
    ...moveExtra,
  },
});

const readySite = () => ({
  state: 'ready', websiteId: 'w-new', revision: 1, stamp: 'r1', first: true, live: false,
  publicPath: '/practice/willow',
  address: { shown: 'npsprout.com/practice/willow', link: 'https://npsprout.com/practice/willow' },
  places: [], missing: [], pageId: 'home', pages: [{ id: 'home', name: 'Home', slug: '' }],
  parts: [], html: '<html><head></head><body></body></html>', changes: [], look: [], unfinished: 0,
});

const noSite = () => ({
  state: 'none',
  start: { enough: true, looks: DESIGN_STYLES.map(s => s.id), fits: false, questions: [] },
});

const textOf = (node: any): string => (node === null || node === undefined || node === false ? '' : typeof node !== 'object' ? String(node) : Array.isArray(node) ? node.map(textOf).join('') : textOf(node.props ? node.props.children : node.children));
const flat = (value: string) => value.replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim();
const screen = () => flat(treeText(tree.toJSON()));
const treeText = (node: any): string => (node === null ? '' : typeof node === 'string' ? node : Array.isArray(node) ? node.map(treeText).join(' ') : treeText(node.children || []));
const has = (value: string) => screen().includes(flat(value));
const buttons = (): ReactTestInstance[] => tree.root.findAll((n: any) => n.type === 'button');
const findBtn = (name: string) => buttons().find(b => b.props['aria-label'] === name || flat(textOf(b)) === name);
const btn = (name: string) => { const found = findBtn(name); assert.ok(found, `Missing button "${name}" in: ${screen()}`); return found!; };
const missingBtn = (name: string) => assert.ok(!findBtn(name), `Unexpected button "${name}" in: ${screen()}`);
const press = async (name: string) => {
  await act(async () => { btn(name).props.onClick?.(); });
  await flush();
};
const dialogs = () => tree.root.findAll((n: any) => n.type === 'div' && n.props.role === 'alertdialog');
const deletePosts = () => requests.filter(r => r.method === 'POST' && r.url === '/api/website-settings/delete');
const inputByLabel = (label: string) => {
  const tag = tree.root.find((n: any) => n.type === 'label' && flat(textOf(n)) === label);
  return tree.root.find((n: any) => n.type === 'input' && n.props.id === tag.props.htmlFor);
};
const typeDelete = async (value: string) => {
  await act(async () => { inputByLabel(START_NEW.typeDelete).props.onChange({ target: { value } }); });
  await flush();
};
const submitDelete = async () => {
  let node = inputByLabel(START_NEW.typeDelete);
  while (node.type !== 'form') node = node.parent;
  await act(async () => { node.props.onSubmit({ preventDefault() {} }); });
  await flush();
};
const fireEscape = async () => {
  let prevented = false;
  await act(async () => {
    dialogHooks.onEscapeKeyDown?.({ preventDefault() { prevented = true; } });
    if (!prevented) dialogHooks.onOpenChange?.(false);
  });
  await flush();
  return prevented;
};

let tree: any;
const labelForFocus = (el: any) => `${el.type}:${flat(textOf(el))}`;
const open = async () => {
  timers.clear(); intervals.clear();
  dialogHooks = {};
  if (tree) await act(async () => tree.unmount());
  await act(async () => {
    tree = create(<WebsiteBuilder userId="me" firstName="Sam" /> as any, {
      createNodeMock: (el: any) => (['button', 'h1', 'h3', 'p'].includes(el.type) ? { focus: () => { focused.push(labelForFocus(el)); } } : null),
    });
  });
  await flush();
};
const reset = () => {
  requests.length = 0; supportEvents.length = 0; focused.length = 0;
  wide = true;
  copier = async () => ({});
  deleteHandler = async () => jsonResponse({ ok: true, archivedLabel: 'copy-1' });
};

async function main() {
  // 1. Exact unknown sentence matches SETTINGS.deleteUnknown and delete/route.ts
  assert.equal(START_NEW.deleteUnknown, SETTINGS.deleteUnknown);
  const routeSource = readFileSync(path.join(__dirname, '../app/api/website-settings/delete/route.ts'), 'utf8');
  assert.ok(routeSource.includes(START_NEW.deleteUnknown), 'delete/route.ts must contain START_NEW.deleteUnknown');
  assert.ok(routeSource.includes(START_NEW.notDeleted), 'delete/route.ts must contain START_NEW.notDeleted');

  // 2. Hidden when startNew is absent; desktop shows MOVE.say.offer, phone hides caption too
  reset(); wide = true;
  workspaceHandler = () => jsonResponse(olderSite());
  await open();
  missingBtn(START_NEW.button);
  assert.ok(has(MOVE.say.offer) && !has(START_NEW.say.offer));
  reset(); wide = false;
  workspaceHandler = () => jsonResponse(olderSite());
  await open();
  missingBtn(START_NEW.button);
  assert.ok(!has(MOVE.liveCaption), 'phone without startNew keeps existing layout');

  // 3. Shown on offer (desktop shows START_NEW.say.offer, phone shows live caption when startNew is present & live)
  reset(); wide = true;
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  btn(START_NEW.button);
  assert.ok(has(START_NEW.say.offer));
  reset(); wide = false;
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  btn(START_NEW.button);
  assert.ok(has(MOVE.liveCaption));
  reset(); wide = false;
  workspaceHandler = () => jsonResponse(olderSite({ live: false, startNew: { reviews: false } }));
  await open();
  btn(START_NEW.button);
  assert.ok(!has(MOVE.liveCaption), 'phone non-live hides live caption');

  // 4. Shown on cannot, NOT on moving, NOT on NotMovedCard
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }, { can: false }));
  await open();
  btn(START_NEW.button);
  assert.ok(has(START_NEW.say.cannot));

  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  copier = () => new Promise(() => {});
  await press(MOVE.move);
  missingBtn(START_NEW.button);
  await press(MOVE.stop);
  const realError = console.error; console.error = () => {};
  copier = async () => { throw new Error('boom'); };
  await press(MOVE.move);
  console.error = realError;
  assert.ok(has(MOVE.failedTitle));
  missingBtn(START_NEW.button);

  // 5. Box: live vs non-live, reviews true vs false, data-agent-private, focus, only one filled button, Escape cancels
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ live: false, startNew: { reviews: true } }));
  await open();
  assert.ok(!has(MOVE.liveCaption));
  await press(START_NEW.button);
  assert.equal(dialogs().length, 1);
  assert.equal(dialogs()[0].props['data-agent-private'], '');
  assert.ok(has(START_NEW.title));
  assert.ok(!has(START_NEW.offlineBold) && !has(START_NEW.offlineRest), 'non-live omits offline sentences');
  assert.ok(has(START_NEW.removedWithReviews), 'reviews=true names patient reviews');
  assert.ok(has(START_NEW.domain));
  assert.ok(has('NP Sprout keeps a safety copy for 90 days. Ask support if you want your website back, or if you want the copy deleted too.'));
  assert.equal(focused.at(-1), `button:${START_NEW.keep}`, 'focus starts on Keep my website');
  const filledButtons = dialogs()[0].findAll((n: any) => n.type === 'button' && String(n.props.className).includes('bg-[#23864f]'));
  assert.equal(filledButtons.length, 1, 'Keep my website is the only filled button');
  assert.equal(flat(textOf(filledButtons[0])), START_NEW.keep);
  // Live region exists from the start
  assert.equal(dialogs()[0].findAll((n: any) => n.props.role === 'status' && n.props['aria-live'] === 'polite').length, 1);

  // Typed DELETE gating & Enter
  assert.equal(btn(START_NEW.confirm).props.disabled, true);
  await typeDelete('delete'); assert.equal(btn(START_NEW.confirm).props.disabled, true); await submitDelete();
  await typeDelete('DELET'); assert.equal(btn(START_NEW.confirm).props.disabled, true); await submitDelete();
  assert.equal(deletePosts().length, 0);
  // Escape closes and restores focus to trigger without sending
  focused.length = 0;
  const escaped = await fireEscape();
  assert.equal(escaped, false);
  assert.equal(dialogs().length, 0);
  assert.equal(deletePosts().length, 0);
  assert.equal(focused.at(-1), `button:${START_NEW.button}`, 'focus returns to trigger on Escape');

  // Reopen: live=true, reviews=false, Keep my website cancels cleanly
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ live: true, startNew: { reviews: false } }));
  await open();
  await press(START_NEW.button);
  assert.ok(has(START_NEW.offlineBold) && has(START_NEW.offlineRest));
  assert.ok(has(START_NEW.removed) && !has('patient reviews'));
  await typeDelete('DELETE');
  await press(START_NEW.keep);
  assert.equal(dialogs().length, 0);
  assert.equal(deletePosts().length, 0);
  assert.equal(focused.at(-1), `button:${START_NEW.button}`);

  // 6. Ask support from box closes box first, deletes nothing, does not yank focus back; works from gone card
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  await press(START_NEW.button);
  focused.length = 0;
  await press(START_NEW.askSupport);
  assert.equal(dialogs().length, 0);
  assert.equal(supportEvents.length, 1);
  assert.equal(deletePosts().length, 0);
  assert.ok(!focused.includes(`button:${START_NEW.button}`), 'Ask support does not pull focus back to trigger');

  // 7. Offline/error before press (pre-check fails) -> no POST
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  await press(START_NEW.button);
  await typeDelete('DELETE');
  workspaceHandler = () => { throw new TypeError('offline'); };
  await submitDelete();
  assert.equal(deletePosts().length, 0);
  assert.ok(has(START_NEW.failedTitle) && has(START_NEW.notDeleted));
  btn(START_NEW.keep); btn(START_NEW.retry);

  // 8. Sign-in ended (401 on pre-check) -> shows server sentence, no POST
  workspaceHandler = () => jsonResponse({ error: 'Please sign in' }, 401);
  await press(START_NEW.retry);
  assert.equal(deletePosts().length, 0);
  assert.ok(has(START_NEW.failedTitle) && has('Please sign in'));

  // 9. Copy failure (500 server sentence) -> re-checks once, shows sentence, retry succeeds
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  const noCopyMsg = 'Your website was not deleted, because we could not make a safety copy. Nothing has changed. Try again.';
  deleteHandler = () => jsonResponse({ error: noCopyMsg }, 500);
  requests.length = 0;
  await press(START_NEW.retry);
  assert.equal(requests.filter(r => r.method === 'GET' && r.url === '/api/website-workspace').length, 2, 'pre-check + one re-check');
  assert.ok(has(START_NEW.failedTitle) && has(noCopyMsg));
  assert.equal(focused.at(-1), `button:${START_NEW.keep}`);

  // 10. Staff impersonation 403 -> shows server sentence
  deleteHandler = () => jsonResponse({ error: 'Only the member can do this.' }, 403);
  await press(START_NEW.retry);
  assert.ok(has(START_NEW.failedTitle) && has('Only the member can do this.'));

  // 11. Failure whose re-check sees none -> transitions straight to gone
  let getCount = 0;
  workspaceHandler = () => (++getCount === 1 ? jsonResponse(olderSite({ startNew: { reviews: false } })) : jsonResponse(noSite()));
  deleteHandler = () => jsonResponse({ error: 'Server busy' }, 500);
  await press(START_NEW.retry);
  assert.ok(has(START_NEW.goneTitle));
  assert.equal(dialogs().length, 0);

  // 12. Escape blocked while copying, double press = 1 POST, then gone -> Start my new website
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  await press(START_NEW.button);
  await typeDelete('DELETE');
  let resolveDelete!: (res: Response) => void;
  deleteHandler = () => new Promise<Response>(resolve => { resolveDelete = resolve; });
  await act(async () => {
    btn(START_NEW.confirm).props.onClick?.();
    let form = inputByLabel(START_NEW.typeDelete);
    while (form.type !== 'form') form = form.parent;
    form.props.onSubmit({ preventDefault() {} });
    form.props.onSubmit({ preventDefault() {} });
  });
  await flush();
  assert.equal(deletePosts().length, 1, 'double press sends only 1 delete');
  assert.ok(has(START_NEW.copyingTitle) && has(START_NEW.copyingBody));
  assert.equal(dialogs()[0].findAll((n: any) => n.type === 'button').length, 0, 'no buttons while copying');
  const blocked = await fireEscape();
  assert.equal(blocked, true, 'Escape blocked while copying');
  assert.equal(dialogs().length, 1);

  // 6s workspace poll returns none while copying: held older site prevents skipping gone!
  workspaceHandler = () => jsonResponse(noSite());
  await advanceBy(6_000);
  assert.ok(has(START_NEW.copyingTitle), '6s poll does not drop copying box');

  // Now server answers deleted
  focused.length = 0;
  await act(async () => { resolveDelete(jsonResponse({ ok: true, archivedLabel: 'copy-1' })); });
  await flush();
  assert.equal(dialogs().length, 0);
  assert.ok(has(START_NEW.goneTitle));
  assert.ok(has(START_NEW.say.gone));
  assert.ok(has(START_NEW.noSiteTitle) && has(START_NEW.noSiteBody));
  missingBtn('Page: Home');
  missingBtn('Computer'); missingBtn('Phone');
  assert.equal(focused.at(-1), `h3:${START_NEW.goneTitle}`, 'focus lands on gone heading');
  // Ask support on gone card works
  await press(START_NEW.askSupport);
  assert.equal(supportEvents.length, 1);

  // Start my new website refreshes first (holding gone until resolved), then focuses start heading
  let resolveStartRead!: (res: Response) => void;
  workspaceHandler = () => new Promise<Response>(resolve => { resolveStartRead = resolve; });
  focused.length = 0;
  await act(async () => { btn(START_NEW.start).props.onClick(); });
  await flush();
  assert.ok(has(START_NEW.goneTitle), 'holds gone card while refreshing');
  assert.ok(!has(MOVE.offerTitle), 'never flashes old offer card');
  await act(async () => { resolveStartRead(jsonResponse(noSite())); });
  await flush();
  assert.ok(has(START.title));
  assert.equal(focused.at(-1), `h1:${START.title}`, 'focus lands on start screen heading');

  // 13. Leaving after gone (opening fresh) lands on start screen
  reset();
  workspaceHandler = () => jsonResponse(noSite());
  await open();
  assert.ok(has(START.title));

  // 14. Switch turned off while box is open -> can still finish
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: true } }));
  await open();
  await press(START_NEW.button);
  workspaceHandler = () => jsonResponse(olderSite()); // startNew omitted now!
  await advanceBy(6_000);
  assert.equal(dialogs().length, 1, 'box stays open when switch turns off');
  assert.ok(has(START_NEW.removedWithReviews));
  await typeDelete('DELETE');
  await submitDelete();
  assert.equal(deletePosts().length, 1);
  assert.ok(has(START_NEW.goneTitle));

  // 15. Dropped connection after POST: Case A (deleted at 10s)
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  await press(START_NEW.button);
  await typeDelete('DELETE');
  deleteHandler = () => { throw new TypeError('connection dropped'); };
  await submitDelete();
  assert.ok(has(START_NEW.copyingTitle));
  await advanceBy(CHECK_EVERY_MS);
  assert.ok(has(START_NEW.copyingTitle), 'still older at 5s -> keep polling');
  workspaceHandler = () => jsonResponse(noSite());
  await advanceBy(CHECK_EVERY_MS);
  assert.ok(has(START_NEW.goneTitle), 'deleted at 10s -> gone');

  // 16. Explicit deleteUnknown sentence after POST also polls -> gone
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  await press(START_NEW.button);
  await typeDelete('DELETE');
  deleteHandler = () => jsonResponse({ error: START_NEW.deleteUnknown }, 500);
  await submitDelete();
  assert.ok(has(START_NEW.copyingTitle));
  workspaceHandler = () => jsonResponse(noSite());
  await advanceBy(CHECK_EVERY_MS);
  assert.ok(has(START_NEW.goneTitle));

  // 17. Dropped connection after POST: Case B (still older at 75s -> not deleted)
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  await press(START_NEW.button);
  await typeDelete('DELETE');
  deleteHandler = () => { throw new TypeError('connection dropped'); };
  await submitDelete();
  await advanceBy(WAIT_LIMIT_MS - CHECK_EVERY_MS);
  assert.ok(has(START_NEW.copyingTitle), 'still copying at 70s');
  await advanceBy(CHECK_EVERY_MS);
  assert.ok(has(START_NEW.failedTitle) && has(START_NEW.notDeleted));
  btn(START_NEW.keep); btn(START_NEW.retry);

  // 18. Dropped connection after POST: Case C (unreachable at 75s -> unknown + Close)
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  await press(START_NEW.button);
  await typeDelete('DELETE');
  deleteHandler = () => { throw new TypeError('connection dropped'); };
  await submitDelete();
  workspaceHandler = () => { throw new TypeError('still down'); };
  await advanceBy(WAIT_LIMIT_MS - CHECK_EVERY_MS);
  assert.ok(has(START_NEW.copyingTitle), 'still copying while unreachable at 70s');
  await advanceBy(CHECK_EVERY_MS);
  assert.ok(has(START_NEW.deleteUnknown));
  missingBtn(START_NEW.retry);
  workspaceHandler = () => jsonResponse(noSite());
  await press(START_NEW.close);
  assert.equal(dialogs().length, 0);
  assert.ok(has(START.title), 'Close refreshes workspace');

  // 19. Two tabs: other tab deleted while box NOT open -> 6s poll switches to start screen
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  btn(START_NEW.button);
  workspaceHandler = () => jsonResponse(noSite());
  await advanceBy(6_000);
  assert.ok(has(START.title));

  // 20. Two tabs: other tab deleted while box IS open -> pre-check shows gone without POST
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  await press(START_NEW.button);
  workspaceHandler = () => jsonResponse(noSite());
  await advanceBy(6_000);
  assert.equal(dialogs().length, 1, '6s poll does not drop open box');
  await typeDelete('DELETE');
  await submitDelete();
  assert.equal(deletePosts().length, 0);
  assert.ok(has(START_NEW.goneTitle));

  // 21. Two tabs: other tab moved to ready builder while box IS open -> closes box without POST
  reset();
  workspaceHandler = () => jsonResponse(olderSite({ startNew: { reviews: false } }));
  await open();
  await press(START_NEW.button);
  workspaceHandler = () => jsonResponse(readySite());
  await advanceBy(6_000);
  assert.equal(dialogs().length, 1, '6s poll does not drop open box');
  await typeDelete('DELETE');
  await submitDelete();
  assert.equal(deletePosts().length, 0);
  assert.equal(dialogs().length, 0);
  assert.ok(has('Put it live') || has('Earlier versions') || !has(MOVE.offerTitle));

  console.log('website start new screen: ok');
}

main()
  .catch(err => { console.error(err); process.exitCode = 1; })
  .finally(() => {
    Date.now = realDateNow;
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
    globalThis.setInterval = realSetInterval;
    globalThis.clearInterval = realClearInterval;
    process.exit(process.exitCode || 0);
  });
