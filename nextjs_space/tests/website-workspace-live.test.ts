import assert from 'node:assert/strict';
import { newDocument } from '../lib/visual-builder/catalog';
import { validateDocument } from '../lib/visual-builder/render';
import type { Node, WebsiteDocument } from '../lib/visual-builder/types';
import { loadReal, request, store, type Session } from './website-workspace-store.test';

/** Moving, going live and going offline, through the real route. Made-up practices only. */
const words = (content: string, tag = 'p'): Node => ({ type: 'text', tagName: tag, content });
const picture = (id: string): Node => ({ type: 'image', attributes: { src: `/api/visual-media/${id}`, alt: 'The office' } });
const part = (vbCategory: string, components: Node[], tagName = 'section'): Node => ({ tagName, vbSection: true, vbCategory, components });
const base = newDocument('Willow Street Psychiatry');
const site = (pages: [string, string, Node[], boolean?][]): WebsiteDocument => validateDocument(JSON.parse(JSON.stringify({ ...base, homePage: pages[0][0], project: { ...base.project, pages: pages.map(([id, slug, components, visible = true]) => ({ id, slug, name: id === 'home' ? 'Home' : id, visible, frames: [{ component: { type: 'wrapper', components } }] })) } })));
const full = (more: Node[] = []) => site([['home', '', [part('Hero', [words('Calm care for busy adults', 'h1'), words('Sam Rivera, PMHNP-BC, sees adults in Austin.'), { type: 'link', tagName: 'a', content: 'Call (555) 010-2000', attributes: { href: 'tel:+15550102000' } }]), part('Services', [words('Services', 'h2'), words('Medication visits.')]), part('About', [words('About Sam', 'h2'), words('Sam grew up in Austin.'), ...more])]], ['old', 'old', [part('Text', [picture('hiddenpage')])], false]]);
const bare = site([['home', '', [part('Hero', [words('Hello', 'h1')])]]]);

const ids = ['go', 'mover', 'twice', 'other', 'lacking', 'never'];
const older = (id: string, more = {}) => ({ id: `w-${id}`, userId: id, slug: `slug-${id}`, published: false, publishedAt: null, publishedContent: null, siteVersion: 1, siteDocument: null, publishedSiteDocument: null, siteArchitecture: null, builderHtml: null, heroTitle: null, aboutContent: null, servicesContent: null, enabledSections: [], primaryColor: '#6B46C1', ...more });
const oldText = { published: true, publishedAt: new Date('2026-01-05'), heroTitle: 'Care that listens', heroSubtitle: 'For adults.', aboutContent: 'Sam grew up in Austin.', servicesContent: 'Medication visits', heroImageUrl: 'https://pictures.example.com/door.jpg', videoBlocks: [{ id: 'v', host: 'loom', embedUrl: 'https://www.loom.com/embed/abc', after: 'about' }] };
const row = (id: string, draft: WebsiteDocument, more = {}) => ({ id: `w-${id}`, userId: id, draft, revision: 3, published: null, publishedRevision: null, publishedAt: null, publishedVersionId: null, snapshotMinutes: 5, snapshotStructure: true, snapshotAI: true, ...more });
const photo = (id: string, isPublic: boolean, owner = 'go') => ({ id, websiteId: `w-${owner}`, userId: owner, isPublic, complete: true });
const { db, tables, sql, failOn } = store({
  user: ids.map(id => ({ id, email: `${id}@example.com`, name: 'Sam Rivera', firstName: 'Sam', lastName: 'Rivera', plan: 'PRO' })),
  practiceProfile: ids.map(id => ({ userId: id, practiceName: 'Willow Street Psychiatry', specialties: ['Anxiety'], credentials: ['PMHNP-BC'], phone: '(555) 010-2000', contactEmail: null, bookingLink: null })),
  websiteSettings: [older('go'), older('mover', oldText), older('twice', oldText), older('other', oldText), older('lacking'), older('never', { published: true, publishedAt: new Date() })],
  visualWebsite: [row('go', full([picture('shown')])), row('lacking', bare), row('never', full())],
  visualBuilderAsset: [photo('shown', false), photo('unused', true), photo('hiddenpage', true), photo('foreign', true, 'other')],
});
let who: Session = null;
loadReal(db, () => who);
const { POST, GET } = require('../app/api/website-workspace/route'), { wentLive } = require('../lib/website-workspace/live'), { readSettings } = require('../lib/website-workspace/settings');
const visual = require('../app/site/visual/[slug]/[[...path]]/route'), { mutateWebsite } = require('../lib/visual-builder/revisions');
const as = (id: string | null) => { who = id ? { user: { id, email: `${id}@example.com` } } : null; };
const post = async (id: string | null, body: unknown, headers?: Record<string, string>) => { as(id); const response = await POST(request('/api/website-workspace', 'POST', body, headers)); return { status: response.status, body: await response.json() }; };
const get = async (id: string) => { as(id); return (await GET(request('/api/website-workspace'))).json(); };
const visit = async (id: string) => { const response = await visual.GET(request(`/site/visual/slug-${id}`), { params: Promise.resolve({ slug: `slug-${id}` }) }); return { status: response.status, text: await response.text() }; };
const find = (table: string, id: string) => tables[table].find(item => item.id === id), open = () => tables.visualBuilderAsset.filter(item => item.isPublic).map(item => item.id).sort();
const publish = (id: string, revision: number, more = {}) => post(id, { action: 'publish', websiteId: `w-${id}`, revision, confirm: true, ...more });
const offline = (id: string) => post(id, { action: 'offline', websiteId: `w-${id}`, confirm: true });
const quiet = async <T,>(work: () => Promise<T>) => { const { error } = console; console.error = () => {}; try { return await work(); } finally { console.error = error; } };

(async () => {
  // Who may ask, and the shape of what is asked.
  assert.equal((await publish(null as any, 3)).status, 401);
  for (const body of ['[]', '{}', 'nonsense', { action: 'toString' }, { action: 'publish', websiteId: 'w-other', revision: 3, confirm: true }, { action: 'publish', websiteId: 'w-go', revision: 3 }, { action: 'publish', websiteId: 'w-go', revision: '3', confirm: true }, { action: 'start', choice: { look: 'none', answers: [] } }, { action: 'move', stamp: 5, document: {} }]) { const { status, body: said } = await post('go', body); assert.equal(said.code, 'invalid', JSON.stringify(body)); assert.equal(status, 400); }
  assert.notEqual((await post('go', { action: 'publish', websiteId: 'w-go', revision: 3, confirm: true }, { origin: 'https://evil.example' })).status, 200, 'another website cannot press the button');
  assert.equal(find('visualWebsite', 'w-go').published, null);

  // The first time waits for the five parts, also when Webster's own path is used.
  let said = (await publish('lacking', 3)).body;
  assert.equal(said.code, 'missing'); assert(said.missing.includes('about') && said.missing.includes('services') && said.missing.includes('contact'), String(said.missing));
  await assert.rejects(db.$transaction((tx: any) => mutateWebsite(tx, 'w-lacking', { id: 'lacking' }, { action: 'publish', confirm: true, revision: 3 })), /Add this before/);
  assert.equal(find('websiteSettings', 'w-lacking').published, false);

  // A failure in the last step leaves nothing half done.
  failOn((table, action) => table === 'visualBuilderAsset' && action === 'updateMany');
  said = (await quiet(() => publish('go', 3))).body; assert.equal(said.code, 'failed'); failOn(null);
  assert.equal(find('visualWebsite', 'w-go').published, null); assert.equal(find('websiteSettings', 'w-go').published, false); assert.deepEqual(open(), ['foreign', 'hiddenpage', 'unused']); assert.equal(tables.visualWebsiteRevision.length, 0);

  // Live: the settings row, and exactly the photos a visitor gets.
  assert.equal((await publish('go', 2)).body.code, 'changed');
  assert.deepEqual((await publish('go', 3)).body, { ok: true });
  assert.equal(find('websiteSettings', 'w-go').published, true); assert.equal(+find('websiteSettings', 'w-go').publishedAt, +find('visualWebsite', 'w-go').publishedAt);
  assert.deepEqual(open(), ['foreign', 'shown'], 'a photo on a hidden page is not public, and another website is left alone');
  assert.match((await visit('go')).text, /Calm care for busy adults/);
  const versions = tables.visualWebsiteRevision.length; assert.deepEqual((await publish('go', 3)).body, { ok: true }, 'the same yes twice'); assert.equal(tables.visualWebsiteRevision.length, versions);
  let state = await get('go'); assert.equal(state.live, true); assert.equal(state.first, false); assert.deepEqual(state.missing, []);

  // The milestone, once, also when it is asked twice at the same moment.
  await Promise.all([wentLive('go', 'slug-go'), wentLive('go', 'slug-go')]); assert.equal(tables.userMilestone.length, 1); assert.equal(tables.userEvent.length, 1); assert.equal(tables.userEvent[0].eventName, 'website_published');
  failOn(table => table === 'userMilestone'); await quiet(() => wentLive('other', 'slug-other')); failOn(null); assert.equal(tables.userMilestone.length, 1, 'it never throws');

  // Offline, and live again. Nothing the member made is lost.
  const kept = JSON.stringify([find('visualWebsite', 'w-go').draft, find('visualWebsite', 'w-go').revision, tables.visualWebsiteRevision]);
  failOn((table, action) => table === 'websiteSettings' && action === 'update'); assert.equal((await quiet(() => offline('go'))).body.ok, false); failOn(null); assert.equal((await visit('go')).status, 200, 'still live after a failure');
  assert.deepEqual((await offline('go')).body, { ok: true }); assert.deepEqual((await offline('go')).body, { ok: true });
  assert.deepEqual(await visit('go'), { status: 404, text: 'This website is not published.' }); assert.equal(find('websiteSettings', 'w-go').published, false); assert.deepEqual(open(), ['foreign']);
  assert.equal(JSON.stringify([find('visualWebsite', 'w-go').draft, find('visualWebsite', 'w-go').revision, tables.visualWebsiteRevision]), kept);
  state = await get('go'); assert.equal(state.live, false); assert.equal(state.first, false);
  assert.deepEqual((await publish('go', 3)).body, { ok: true }); assert.equal((await visit('go')).status, 200); assert.deepEqual(open(), ['foreign', 'shown']);
  // Direct visual-builder unpublish on a never-live draft still leaves the older website beside it untouched.
  await db.$transaction((tx: any) => mutateWebsite(tx, 'w-never', { id: 'never' }, { action: 'unpublish', confirm: true, revision: 3 })); assert.equal(find('websiteSettings', 'w-never').published, true);
  // Taking offline from new settings when there is no VisualWebsite yet is refused and leaves the older website live.
  assert.equal((await offline('other')).body.code, 'invalid'); assert.equal(find('websiteSettings', 'w-other').published, true);
  // Repeated / already-offline call on a never-live website is safe, writes nothing, and stays offline.
  assert.deepEqual((await offline('lacking')).body, { ok: true }); assert.equal(find('websiteSettings', 'w-lacking').published, false); assert.equal(find('visualWebsite', 'w-lacking').published, null);

  // Moving. The older website stays exactly as it is.
  const before = structuredClone(find('websiteSettings', 'w-mover')), offer = (await get('mover')).move;
  assert.deepEqual(offer.pages.map((page: any) => page.id), ['home']);
  const copy = site([['home', '', [part('Hero', [words('Care that listens', 'h1'), words('For adults.')]), part('About', [words('Sam grew up in Austin.')])]]]), move = (id: string, more = {}) => post(id, { action: 'move', stamp: offer.stamp, document: copy, ...more });
  assert.equal((await move('mover', { stamp: 'old' })).body.code, 'changed');
  assert.equal((await move('mover', { document: { hello: 1 } })).body.code, 'invalid');
  assert.equal((await move('mover', { document: site([['another', '', [part('Hero', [words('x')])]]]) })).body.code, 'invalid', 'a page is missing');
  assert.equal((await move('go')).body.code, 'exists'); assert.equal(find('visualWebsite', 'w-mover'), undefined);
  failOn(table => table === 'adminConfig'); assert.equal((await quiet(() => move('mover'))).body.code, 'failed'); failOn(null); assert.equal(find('visualWebsite', 'w-mover'), undefined, 'nothing half done');
  assert.deepEqual((await move('mover')).body, { ok: true });
  assert.deepEqual(find('websiteSettings', 'w-mover'), before);
  const first = tables.visualWebsiteRevision.filter(item => item.websiteId === 'w-mover'); assert.equal(first.length, 1); assert.equal(first[0].name, 'Moved from your older website'); assert.equal(first[0].protected, true);
  state = await get('mover'); assert.equal(state.first, true); assert.deepEqual(state.missing, []); assert.equal(state.moved.olderLive, true); assert.equal(state.moved.closed, false);
  const checks = state.moved.checks.map((item: any) => `${item.page}: ${item.text}`); for (const line of ['Home: the Loom video was not copied.', 'Home: some text was not copied.', 'Home: a picture was not copied.']) assert(checks.includes(line), `${line} not in ${checks}`);
  assert.deepEqual((await post('mover', { action: 'checked' })).body, { ok: true }); assert.equal((await get('mover')).moved.closed, true); assert.equal((await post('go', { action: 'checked' })).body.code, 'invalid');

  // Older website live + moved copy never put live: settings sees it as live, and "Take offline" takes the older website offline.
  let moverSettings = await readSettings('mover'); assert.deepEqual([moverSettings?.live, moverSettings?.first], [true, true]);
  const keptMoverVisual = JSON.stringify([find('visualWebsite', 'w-mover'), tables.visualWebsiteRevision.filter(item => item.websiteId === 'w-mover')]);
  const keptMoverSlug = find('websiteSettings', 'w-mover').slug, keptMoverHero = find('websiteSettings', 'w-mover').heroTitle;
  // Transaction failure leaves the older website live.
  failOn((table, action) => table === 'websiteSettings' && action === 'update'); assert.equal((await quiet(() => offline('mover'))).body.ok, false); failOn(null);
  assert.equal(find('websiteSettings', 'w-mover').published, true, 'still live after a write failure');
  // Read-back mismatch fails cleanly and never reports offline.
  const neverRow = find('websiteSettings', 'w-never');
  Object.defineProperty(neverRow, 'published', { configurable: true, enumerable: true, get: () => true, set: () => {} });
  const mismatch = await offline('never');
  assert.deepEqual([mismatch.status, mismatch.body.ok, mismatch.body.code], [500, false, 'failed']);
  assert.match(mismatch.body.error, /couldn't confirm that your website is offline/i);
  Object.defineProperty(neverRow, 'published', { configurable: true, enumerable: true, writable: true, value: true });
  // Taking the older website offline succeeds, keeps slug & older content, deletes nothing, and preserves the moved copy.
  assert.deepEqual((await offline('mover')).body, { ok: true });
  assert.equal(find('websiteSettings', 'w-mover').published, false);
  assert.equal(find('websiteSettings', 'w-mover').slug, keptMoverSlug);
  assert.equal(find('websiteSettings', 'w-mover').heroTitle, keptMoverHero);
  assert.equal(JSON.stringify([find('visualWebsite', 'w-mover'), tables.visualWebsiteRevision.filter(item => item.websiteId === 'w-mover')]), keptMoverVisual, 'moved copy and its revision stay untouched');
  moverSettings = await readSettings('mover'); assert.deepEqual([moverSettings?.live, moverSettings?.first], [false, true]);
  state = await get('mover'); assert.equal(state.live, false); assert.equal(state.first, true); assert.equal(state.moved.olderLive, false);
  // Repeated take-offline call after the older website is already offline is safe and changes nothing.
  assert.deepEqual((await offline('mover')).body, { ok: true });
  assert.equal(find('websiteSettings', 'w-mover').published, false);
  assert.equal(JSON.stringify([find('visualWebsite', 'w-mover'), tables.visualWebsiteRevision.filter(item => item.websiteId === 'w-mover')]), keptMoverVisual);
  // Can be put back online afterwards via publish (no missing-parts block for a moved copy).
  assert.deepEqual((await publish('mover', state.revision)).body, { ok: true }, 'a moved copy is not held up by missing parts and goes back online cleanly');
  assert.equal(find('websiteSettings', 'w-mover').published, true); assert.equal(find('websiteSettings', 'w-mover').slug, keptMoverSlug);
  assert.equal((await get('mover')).moved, undefined);
  moverSettings = await readSettings('mover'); assert.deepEqual([moverSettings?.live, moverSettings?.first], [true, false]);
  assert.equal((await visit('mover')).status, 200);
  // Taking the newly live website offline afterwards still works.
  assert.deepEqual((await offline('mover')).body, { ok: true }); assert.equal((await visit('mover')).status, 404);

  // Two requests at the same moment: one copy.
  const stamp = (await get('twice')).move.stamp; as('twice');
  const both = await Promise.all([1, 2].map(async () => (await POST(request('/api/website-workspace', 'POST', { action: 'move', stamp, document: copy }))).json()));
  assert.deepEqual(both.map(item => item.code ?? 'ok').sort(), ['exists', 'ok']); assert.equal(tables.visualWebsiteRevision.filter(item => item.websiteId === 'w-twice').length, 1);

  // Starting: refused when there is something already.
  assert.equal((await post('go', { action: 'start', choice: { look: require('../lib/visual-builder/design-styles').DESIGN_STYLES[0].id, answers: [] } })).body.code, 'exists');
  assert.equal((await post('other', { action: 'start', choice: { look: require('../lib/visual-builder/design-styles').DESIGN_STYLES[0].id, answers: [] } })).body.code, 'exists');
  assert(sql.some(line => /"VisualWebsite".*FOR UPDATE/.test(line)));
  console.log('website workspace, moving, live and offline: ok');
})().catch(e => { console.error(e); process.exit(1); });
