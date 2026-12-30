import assert from 'node:assert/strict';
import { newDocument } from '../lib/visual-builder/catalog';
import { validateDocument } from '../lib/visual-builder/render';
import type { Node } from '../lib/visual-builder/types';
import { loadReal, request, store, type Session } from './website-workspace-store.test';

/** The website settings, the address, the own domain and the health check. Made-up practices only. */
process.env.NEXTAUTH_URL = 'https://npsprout.com'; process.env.CUSTOM_DOMAIN_CNAME_TARGET = 'sites.npsprout.com';
const link = (content: string, href: string): Node => ({ type: 'link', tagName: 'a', content, attributes: { href } });
const base = newDocument('Willow Street Psychiatry'), OLD = 'https://visits.example.com/willow', NEW = 'https://calendar.example.org/sam?a=1&b=2';
const draft = validateDocument(JSON.parse(JSON.stringify({ ...base, homePage: 'home', project: { ...base.project, pages: [
  { id: 'home', slug: '', name: 'Home', seoTitle: 'Willow', visible: true, frames: [{ component: { type: 'wrapper', components: [{ tagName: 'section', vbSection: true, vbCategory: 'Hero', components: [
    { type: 'text', tagName: 'h1', content: 'Hello' }, link('Book a visit', OLD), link('Call to book', 'tel:+15550102000'), link('Write to book', 'mailto:hello@willow.example'), link('Our calendar', OLD), link('Privacy', 'https://other.example.com/privacy'), { type: 'text', tagName: 'p', content: `Or <a href="${OLD}">book here</a> &amp; <a href="https://other.example.com">read more</a>.` }] }] } }] },
  { id: 'about', slug: 'about', name: 'About', visible: true, frames: [{ component: { type: 'wrapper', components: [{ tagName: 'section', vbSection: true, vbCategory: 'About', components: [{ type: 'text', tagName: 'p', content: 'Sam' }, link('Schedule', 'page:home')] }] } }] },
] } })));
const plainDraft = validateDocument(JSON.parse(JSON.stringify({ ...base, homePage: 'home', project: { ...base.project, pages: [{ id: 'home', slug: '', name: 'Home', visible: true, frames: [{ component: { type: 'wrapper', components: [{ tagName: 'section', vbSection: true, components: [{ type: 'text', tagName: 'p', content: 'Hello' }] }] } }] }] } })));
const ids = ['ann', 'ben', 'cat', 'dan'], day = (back: number) => new Date((Math.floor(Date.now() / 86_400_000) - back) * 86_400_000);
const { db, tables, sql, failOn } = store({
  user: ids.map(id => ({ id, email: `${id}@example.com`, name: 'Sam Rivera', plan: 'free', role: 'user' })), practiceProfile: ids.map(id => ({ userId: id, practiceName: 'Willow Street', googlePlaceId: null, bookingLink: OLD })),
  websiteSettings: ids.map(id => ({ id: `w-${id}`, userId: id, slug: `${id}-care`, published: id !== 'dan', customDomain: null, customDomainStatus: null, customDomainToken: null, customDomainCheck: null, healthCheck: null })),
  visualWebsite: ['ann', 'ben', 'dan'].map(id => ({ id: `w-${id}`, userId: id, draft: id === 'ben' ? plainDraft : draft, revision: 1, published: id === 'ann' ? draft : null, publishedRevision: id === 'ann' ? 1 : null, publishedAt: id === 'ann' ? new Date() : null, publishedVersionId: id === 'ann' ? 'v' : null, snapshotMinutes: 5, snapshotStructure: true, snapshotAI: true })),
  archivedWebsite: [{ id: 'a1', userId: 'gone', slug: 'deleted-practice' }, { id: 'a2', userId: 'ann', slug: 'ann-before' }],
  websiteDailyMetric: [{ websiteSettingsId: 'w-ann', day: day(0), views: 5, booking: 1, phone: 2, contact: 0 }, { websiteSettingsId: 'w-ann', day: day(29), views: 7, booking: 0, phone: 0, contact: 1 }, { websiteSettingsId: 'w-ann', day: day(30), views: 100, booking: 100, phone: 100, contact: 100 }, { websiteSettingsId: 'w-ben', day: day(1), views: 50, booking: 0, phone: 0, contact: 0 }],
});
let who: Session = null, dns = { cname: [] as string[], txt: [] as string[][] }, later: (() => Promise<void>)[] = [], speed: any = { ok: true, performance: 91, seo: 92, accessibility: 93, bestPractices: 94 }, tested: string[] = [];
const server = require('next/server');
loadReal(db, () => who, {
  'node:dns/promises': { __esModule: true, default: { resolveCname: async () => dns.cname, resolveTxt: async () => dns.txt } }, 'next/server': { NextRequest: server.NextRequest, NextResponse: server.NextResponse, after: (work: () => Promise<void>) => { later.push(work); } },
  '@/lib/jobs/auth': { appUrl: () => 'https://npsprout.com', sendEmail: async () => {}, isJobAuthorized: () => true }, '@/lib/website/health': { runPageSpeed: async (url: string) => { tested.push(url); if (speed instanceof Error) throw speed; return speed; }, fetchGoogleReviews: async () => ({ ok: false }) },
});
const { GET, PATCH } = require('../app/api/website-workspace/settings/route'), domain = require('../app/api/website-settings/custom-domain/route'), job = require('../app/api/jobs/custom-domain-verify/route'), health = require('../app/api/website-health/route'), { freeAddress } = require('../lib/website-workspace/address');
const as = (id: string | null) => { who = id ? { user: { id, email: `${id}@example.com` } } : null; }, json = async (response: any) => ({ status: response.status, body: await response.json() });
const get = async (id: string | null) => { as(id); return json(await GET()); }, patch = async (id: string | null, body: unknown, headers?: any) => { as(id); return json(await PATCH(request('/api/website-workspace/settings', 'PATCH', body, headers))); };
const row = (table: string, id: string) => tables[table].find(item => item.id === `w-${id}`), words = (id: string) => JSON.stringify(row('visualWebsite', id).draft);
const quiet = async <T,>(work: () => Promise<T>) => { const { error } = console; console.error = () => {}; try { return await work(); } finally { console.error = error; } };

(async () => {
  assert.equal((await get(null)).status, 401); assert.equal((await patch(null, { address: 'x' })).status, 401); assert.equal((await get('cat')).status, 404);
  let { settings } = (await get('ann')).body;
  assert.deepEqual(settings.address, { slug: 'ann-care', prefix: 'npsprout.com/practice/', shown: 'npsprout.com/practice/ann-care', link: 'https://npsprout.com/practice/ann-care' });
  assert.deepEqual(settings.visits, { views: 12, booking: 1, phone: 2, contact: 1 }, '30 days, only this website'); assert.deepEqual([settings.live, settings.first, settings.websiteId], [true, false, 'w-ann']);
  assert.deepEqual([(await get('ben')).body.settings.live, (await get('ben')).body.settings.first], [true, true], 'an older live website beside a never-live draft is live in settings');
  assert.deepEqual([(await get('dan')).body.settings.live, (await get('dan')).body.settings.first], [false, true], 'never live in either builder is offline in settings');
  assert.equal(settings.booking.link, OLD); assert.deepEqual(settings.domain, { state: 'none' }); assert.deepEqual(settings.health, { running: false, failed: false, checkedAt: null, scores: null });
  assert.deepEqual(settings.search[0], { pageId: 'home', name: 'Home', title: 'Willow', description: '' });
  for (const body of [{}, [], { address: 'willow', booking: OLD }, { published: true }, { address: 5 }]) assert.equal((await patch('ann', body)).body.code, 'invalid', JSON.stringify(body));
  assert.notEqual((await patch('ann', { address: 'willow' }, { origin: 'https://evil.example' })).status, 200); assert.equal(row('websiteSettings', 'ann').slug, 'ann-care');

  // The address.
  for (const address of ['ab', 'a--', '-abc', 'with space', 'a/b', 'é-care', 'x'.repeat(61), '../admin']) assert.equal((await patch('ann', { address })).body.code, 'invalid', address);
  for (const address of ['ben-care', 'BEN-CARE', 'deleted-practice']) { const { status, body } = await patch('ann', { address }); assert.deepEqual([status, body.field, body.code, body.error], [409, 'address', 'taken', 'This address is already in use. Try another one.']); }
  assert.equal((await patch('ann', { address: ' Willow-Street ' })).body.settings.address.slug, 'willow-street');
  assert.equal((await patch('ben', { address: 'ann-care' })).body.code, 'taken', 'an old address is not given to someone else');
  assert.equal((await patch('ann', { address: 'ann-before' })).body.ok, true, 'their own deleted website'); assert.equal((await patch('ann', { address: 'ann-care' })).body.ok, true, 'back to their own old one'); assert.equal((await patch('ben', { address: 'willow-street' })).body.code, 'taken');
  const { changeAddress } = require('../lib/website-workspace/address');
  assert.deepEqual((await Promise.all([changeAddress('w-ben', 'ben', 'same-moment'), changeAddress('w-dan', 'dan', 'same-moment')])).sort(), ['ok', 'taken']);
  const slug = row('websiteSettings', 'ann').slug, list = JSON.stringify(tables.adminConfig); failOn((table, action) => table === 'adminConfig' && action === 'update'); assert.equal((await quiet(() => patch('ann', { address: 'half-done' }))).body.code, 'failed'); failOn(null); assert.equal(row('websiteSettings', 'ann').slug, slug); assert.equal(JSON.stringify(tables.adminConfig), list);
  assert.equal(await db.$transaction((tx: any) => freeAddress(tx, 'new', 'deleted-practice')), 'deleted-practice-2'); assert.equal(await db.$transaction((tx: any) => freeAddress(tx, 'new', 'brand-new')), 'brand-new');
  assert(sql.some(line => /"AdminConfig".*FOR UPDATE/.test(line)));

  // Booking: every booking button, and nothing else.
  for (const booking of ['booking.example', 'http://booking.example.com', 'javascript:alert(1)', 'https://user:pw@booking.example.com', 'https://a"b.example.com', 'https://x', `https://a.example.com/${'x'.repeat(2000)}`, 7]) assert.equal((await patch('ann', { booking })).body.code, 'invalid', String(booking).slice(0, 40));
  assert.equal((await patch('ann', { booking: 'booking.example' })).body.error, 'Start the link with https://');
  const live = JSON.stringify(row('visualWebsite', 'ann').published), before = row('visualWebsite', 'ann').revision;
  let out = await patch('ann', { booking: NEW }); assert.equal(out.body.ok, true, JSON.stringify(out.body).slice(0, 300)); assert.equal(out.body.settings.booking.link, NEW);
  const now = words('ann'); assert(!now.includes(OLD)); for (const kept of ['tel:+15550102000', 'mailto:hello@willow.example', 'https://other.example.com/privacy', 'read more']) assert(now.includes(kept), kept);
  assert.equal(now.split('calendar.example.org').length - 1, 4, 'two buttons, the link in a line of text, and the one that went to a page'); assert.equal(row('visualWebsite', 'ann').revision, before + 1); assert.equal(JSON.stringify(row('visualWebsite', 'ann').published), live, 'the live website does not change'); assert.equal(tables.practiceProfile[0].bookingLink, OLD);
  assert.equal((await patch('ben', { booking: NEW })).body.error, 'There is no booking button on your website yet. Add one first, then come back.');

  // Search details.
  out = await patch('ann', { search: { pageId: 'about', title: ' About\nSam ', description: 'Care & calm.' } }); assert.deepEqual(out.body.settings.search[1], { pageId: 'about', name: 'About', title: 'About Sam', description: 'Care & calm.' });
  for (const search of [{ pageId: 'none', title: 'a', description: '' }, { pageId: 'about', title: 'x'.repeat(101), description: '' }, { pageId: 'about', title: '', description: 'x'.repeat(301) }, { pageId: 'about', title: '<b>x</b>', description: '' }, { pageId: 'about' }, null]) assert.equal((await patch('ann', { search })).body.code, 'invalid', JSON.stringify(search)?.slice(0, 60));
  failOn((table, action) => table === 'visualWebsite' && action === 'update'); out = await quiet(() => patch('ann', { search: { pageId: 'about', title: 'Lost', description: '' } })); assert.deepEqual([out.body.field, out.body.code], ['search', 'failed']); failOn(null); assert(!words('ann').includes('Lost'));

  // It was saved, and then the connection was lost: never "not saved".
  const metrics = tables.websiteDailyMetric; tables.websiteDailyMetric = [{ get websiteSettingsId() { if (row('websiteSettings', 'ann').slug === 'saved-then-lost') throw new Error('The connection was lost.'); return 'none'; } }]; out = await quiet(() => patch('ann', { address: 'saved-then-lost' })); tables.websiteDailyMetric = metrics;
  assert.equal(row('websiteSettings', 'ann').slug, 'saved-then-lost'); assert.equal(out.body.ok, false); assert.match(out.body.error, /^I couldn't confirm/);

  // The own domain.
  const save = async (id: string, name: unknown) => { as(id); return json(await domain.POST(request('/api/website-settings/custom-domain', 'POST', { domain: name }))); };
  for (const name of ['willow', '', 'a b.com', 'npsprout.com', 'my.npsprout.com']) { out = await save('ann', name); assert.deepEqual([out.status, out.body.error], [400, 'This domain cannot be used. Check the spelling or try another one.']); }
  out = await save('ann', 'https://www.Willow.example.com/'); assert.equal(out.body.view.state, 'records'); assert.deepEqual(out.body.view.records.map((item: any) => [item.type, item.host, item.found]), [['TXT', '_npsprout.willow', false], ['CNAME', 'www.willow', false]]); assert.equal(out.body.domain, 'willow.example.com', 'the older fields are still there');
  assert.equal((await save('ben', 'willow.example.com')).status, 409);
  for (const [name, host] of [['willow.com', 'www'], ['willow.co.uk', 'www'], ['care.willow.co.uk', 'www.care']]) assert.equal((await save('ann', name)).body.view.records[1].host, host, name);
  const token = row('websiteSettings', 'ann').customDomainToken; await save('ann', 'care.willow.co.uk'); assert.equal(row('websiteSettings', 'ann').customDomainToken, token, 'saving the same one keeps its records');
  assert.equal((await get('ann')).body.settings.domain.hourly, false); await job.GET(request('/api/jobs/custom-domain-verify?dryRun=1')); assert.equal((await get('ann')).body.settings.domain.hourly, false, 'a trial run does not count');
  dns = { cname: [], txt: [[`npsprout-verify=${token}`]] }; await job.GET(request('/api/jobs/custom-domain-verify')); ({ settings } = (await get('ann')).body); assert.equal(settings.domain.hourly, true); assert.deepEqual(settings.domain.records.map((item: any) => item.found), [true, false]);
  tables.adminConfig.find(item => item.key === 'website_domain_check_last_run').value = { at: new Date(Date.now() - 3 * 3_600_000).toISOString() }; assert.equal((await get('ann')).body.settings.domain.hourly, false);
  dns.cname = ['sites.npsprout.com.']; as('ann'); assert.deepEqual((await json(await domain.PATCH())).body.view, { state: 'team', name: 'care.willow.co.uk' }); row('websiteSettings', 'ann').customDomainStatus = 'connected'; assert.deepEqual((await get('ann')).body.settings.domain, { state: 'live', name: 'care.willow.co.uk' });
  as('ann'); assert.deepEqual((await json(await domain.DELETE())).body.view, { state: 'none' });

  // The health check.
  const check = async (id: string) => { as(id); return json(await health.POST()); }, finish = async () => { const work = later; later = []; for (const one of work) await quiet(one); }, seen = async (id: string) => { as(id); return (await json(await health.GET())).body.health; };
  out = await check('dan'); assert.deepEqual([out.status, out.body.error], [400, 'The check works on a live website. Put your website live first, then come back.']);
  out = await check('ann'); assert.equal(out.body.health.running, true); assert.deepEqual(tested, [], 'it answers before Google does'); await check('ann'); assert.equal(later.length, 1, 'one at a time');
  await finish(); let state = await seen('ann'); assert.deepEqual(state.scores, { speed: 91, search: 92, accessibility: 93, technical: 94 }); assert.equal(state.running, false); assert.equal(state.failed, false); assert.equal(tested[0], `https://npsprout.com/practice/${row('websiteSettings', 'ann').slug}`);
  assert.equal((await check('ann')).body.cached, true); assert.equal(later.length, 0, 'not again within ten minutes');
  const age = (minutes: number, key: string) => { const site = row('websiteSettings', 'ann'); site.healthCheck = { ...site.healthCheck, [key]: new Date(Date.now() - minutes * 60_000).toISOString() }; };
  age(11, 'checkedAt'); speed = { ok: false, error: 'busy' }; await check('ann'); await finish(); state = await seen('ann'); assert.equal(state.failed, true); assert.equal(state.scores.speed, 91, 'older scores stay');
  speed = new Error('no answer'); await check('ann'); await finish(); assert.equal((await seen('ann')).failed, true);
  await check('ann'); age(4, 'startedAt'); state = await seen('ann'); assert.deepEqual([state.running, state.failed], [false, true], 'no result after three minutes');
  await new Promise(done => setTimeout(done, 5)); // Two checks are always minutes apart, so never in the same millisecond.
  speed = { ok: true, performance: 50, seo: 50, accessibility: 50, bestPractices: 50 }; await check('ann'); assert.equal(later.length, 2); await quiet(later[0]); assert.equal((await seen('ann')).running, true, 'a late older check does not end the new one'); await quiet(later[1]); assert.equal((await seen('ann')).scores.speed, 50);
  Object.assign(row('visualWebsite', 'ann'), { publishedAt: null, publishedRevision: null }); assert.equal((await check('ann')).status, 400, 'not after it was taken offline'); assert.equal((await check('ben')).status, 200, 'an older live website beside a draft');
  console.log('website workspace, settings, domain and health: ok');
})().catch(e => { console.error(e); process.exit(1); });
