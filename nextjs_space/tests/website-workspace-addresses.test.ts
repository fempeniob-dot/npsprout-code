import assert from 'node:assert/strict';
import { newDocument } from '../lib/visual-builder/catalog';
import { validateDocument } from '../lib/visual-builder/render';
import { loadReal, request, store, type Session } from './website-workspace-store.test';

/** The older addresses in the app: the older settings, the archive, the sitemap and the share picture. Made-up practices only. */
const base = newDocument('Willow Street Psychiatry'), page = (id: string, slug: string, more = {}) => ({ id, slug, name: id, visible: true, frames: [{ component: { type: 'wrapper', components: [{ type: 'text', tagName: 'p', content: 'Hello' }] } }], ...more });
const site = (name: string, pages: unknown[]) => validateDocument(JSON.parse(JSON.stringify({ ...base, name, homePage: 'home', project: { ...base.project, pages } })));
const live = site('Willow Street', [page('home', 'start', { description: 'Calm care, live now.' }), page('about', 'about'), page('hidden', 'hidden', { visible: false })]), draft = site('Draft name', [page('home', ''), page('secret', 'secret-draft')]);
const ids = ['ann', 'ben', 'cat', 'dan', 'eve', 'fay', 'gus'], OLDER = { heroTitle: 'Older words', aboutContent: 'Older about', publishedContent: { heroTitle: 'Older words', heroSubtitle: 'Older subtitle' }, contactPhone: null, contactEmail: null, bookingUrl: null, primaryColor: '#111111', siteVersion: 1, siteArchitecture: null, publishedSiteDocument: null, updatedAt: new Date('2026-01-01') };
const { db, tables, sql, failOn } = store({
  user: ids.map(id => ({ id, email: `${id}@example.com`, name: 'Sam Rivera', plan: 'free' })), practiceProfile: ids.map(id => ({ userId: id, practiceName: `Practice ${id}`, specialties: [], serviceCities: [], states: [] })),
  // ann: new and live. ben: older and live. cat: new, taken offline. dan: older and live, with a copy that was never live. eve, fay and gus: no website.
  websiteSettings: ['ann', 'ben', 'cat', 'dan'].map(id => ({ ...OLDER, id: `w-${id}`, userId: id, slug: `${id}-care`, published: id !== 'cat' })),
  visualWebsite: [['ann', live, new Date()], ['cat', live, null], ['dan', null, null]].map(([id, published, publishedAt]) => ({ id: `w-${id}`, userId: id, draft, published, publishedAt, publishedRevision: publishedAt ? 1 : null, publishedVersionId: null })),
  archivedWebsite: [{ id: 'a-gone', userId: 'gone', slug: 'deleted-practice' }], servicePage: [{ id: 's1', websiteSettingsId: 'w-ann', slug: 'older-service', published: true }, { id: 's2', websiteSettingsId: 'w-ben', slug: 'ben-service', published: true }, { id: 's3', websiteSettingsId: 'w-cat', slug: 'cat-service', published: true }],
});
let who: Session = null, picture: any = null; const events: string[] = [];
loadReal(db, () => who, {
  '@/lib/analytics/server': { recordEvent: async (id: string, name: string) => { events.push(`${id} ${name}`); } }, '@/lib/admin/auth': { requireAdmin: async () => ({ admin: { email: 'admin@example.com' } }) },
  'next/headers': { headers: async () => new Headers({ host: 'npsprout.com' }) }, 'next/og': { ImageResponse: class { constructor(element: unknown) { picture = element; } } },
});
const { PUT } = require('../app/api/website-settings/route'), archives = require('../app/api/admin/website-archives/route'), sitemap = require('../app/sitemap.xml/route'), share = require('../app/practice/[slug]/opengraph-image'), { savePracticeAnswers } = require('../lib/practice-profile/service');
const row = (id: string) => tables.websiteSettings.find(item => item.userId === id), state = () => JSON.stringify([tables.websiteSettings, tables.adminConfig, tables.visualWebsite, tables.websiteVersion]);
const quiet = async <T,>(work: () => Promise<T>) => { const { error } = console; console.error = () => {}; try { return await work(); } finally { console.error = error; } };
const put = async (id: string, body: unknown) => { who = { user: { id, email: `${id}@example.com` } }; const response = await quiet(() => PUT(request('/api/website-settings', 'PUT', body))) as Response; return { status: response.status, body: await response.json() }; };
const old = () => tables.adminConfig.find(item => item.key === 'website_old_addresses')?.value.addresses ?? {};

(async () => {
  // With a website in the new builder: no older words and no switching live or offline, with a clear answer and nothing saved.
  const NEW = 'This was not saved. You have a website in My Website now, so change it there.';
  for (const id of ['ann', 'cat', 'dan']) for (const body of [{ publish: true }, { unpublish: true }, { published: !row(id).published }, { heroTitle: 'Changed' }, { siteArchitecture: null }, { editHistory: null }, { restoreVersionId: 'v1' }, { contactPhone: '(555) 010-2000', aboutContent: 'Changed' }, { slug: `${id}-other`, publish: true }]) {
    const before = state(), out = await put(id, body); assert.deepEqual([out.status, out.body.error], [409, NEW], `${id} ${JSON.stringify(body)}`); assert.equal(state(), before, 'nothing was saved');
  }
  assert.deepEqual(events, []);
  // Practice details still save, and only those.
  let out = await put('ann', { contactPhone: '(555) 010-2000', contactEmail: 'hello@willow.example', bookingUrl: 'https://visits.example.com', primaryColor: '#222222', published: true });
  assert.equal(out.status, 200); assert.deepEqual([out.body.contactPhone, out.body.contactEmail, out.body.bookingUrl, out.body.primaryColor], ['(555) 010-2000', 'hello@willow.example', 'https://visits.example.com', '#222222']);
  assert.deepEqual([row('ann').heroTitle, row('ann').published, row('ann').bookingEmbedUrl], ['Older words', true, undefined]);
  assert.equal((await put('ann', { contactPhone: '12' })).status, 400); assert.equal((await put('ann', { contactPhone: '(555) 010-2001', expectedUpdatedAt: 'older' })).body.error, 'draft_conflict');
  assert.equal((await savePracticeAnswers({ id: 'ann', name: 'Sam' }, { phone: '(555) 010-2002', contactEmail: 'new@willow.example' })).ok, true); assert.deepEqual([row('ann').contactPhone, row('ann').contactEmail, row('ann').heroTitle, row('ann').slug], ['(555) 010-2002', 'new@willow.example', 'Older words', 'ann-care']);

  // Every change of address follows the rules of the new settings, for both kinds of website.
  for (const [id, other] of [['ann', 'ben-care'], ['ben', 'ann-care']]) {
    for (const slug of [other, other.toUpperCase(), 'deleted-practice']) { const before = JSON.stringify(row(id)), { status, body } = await put(id, { slug, contactPhone: '(555) 010-2009' }); assert.deepEqual([status, body.field, body.error], [409, 'slug', 'That website address is already in use. Choose a different address in Settings.'], slug); assert.equal(JSON.stringify(row(id)), before, 'a refused address saves nothing else'); }
    for (const slug of ['ab', 'with space', '-abc', 'a/b', 5, {}]) assert.equal((await put(id, { slug })).status, 400, String(slug));
  }
  out = await put('ann', { slug: 'Willow-Street', contactPhone: '(555) 010-2003' }); assert.deepEqual([out.status, out.body.slug, out.body.contactPhone], [200, 'willow-street', '(555) 010-2003']); assert.equal(old()['ann-care'], 'ann');
  assert.equal((await put('ben', { slug: 'ann-care' })).status, 409, 'an address someone had stays theirs');
  out = await put('ben', { slug: 'ben-new', heroTitle: 'Still my older website', publish: true }); assert.deepEqual([out.status, out.body.slug, out.body.heroTitle, out.body.published, out.body.publishedContent.heroTitle], [200, 'ben-new', 'Still my older website', true, 'Still my older website']); assert.equal(old()['ben-care'], 'ben'); assert.deepEqual(events, ['ben website_published']);
  for (const slug of [undefined, null, '', ' ', 'ben-new']) assert.deepEqual([(await put('ben', { slug, heroSubtitle: 'x' })).body.slug, Object.keys(old()).sort().join()], ['ben-new', 'ann-care,ben-care'], 'the same or an empty address changes nothing');
  assert.equal((await put('ben', { unpublish: true })).body.published, false, 'an older website still goes offline here'); await put('ben', { publish: true });
  // The address was saved and the rest was not: say exactly that.
  failOn((table, action) => table === 'websiteSettings' && action === 'upsert'); out = await put('ben', { slug: 'ben-third', heroTitle: 'Lost' }); failOn(null); assert.equal(out.status, 500); assert.match(out.body.error, /^Your new website address is saved, but I couldn't confirm your other changes/); assert.deepEqual([row('ben').slug, row('ben').heroTitle], ['ben-third', 'Still my older website']);
  // A copy was saved between the first look and the write.
  const push = sql.push; sql.push = line => { if (/"WebsiteSettings".*FOR UPDATE/.test(line)) tables.visualWebsite.push({ id: 'w-ben', userId: 'ben' }); return push.call(sql, line); };
  out = await put('ben', { heroTitle: 'Too late' }); sql.push = push; assert.deepEqual([out.status, out.body.error, row('ben').heroTitle], [409, NEW, 'Still my older website']);
  // The first address.
  out = await put('eve', { slug: 'deleted-practice', heroTitle: 'Hi' }); assert.equal(out.status, 409); assert.equal(row('eve'), undefined);
  out = await put('eve', { heroTitle: 'Hi' }); assert.deepEqual([out.status, out.body.slug, out.body.published], [200, 'practice-eve', false]);
  const start = sql.length; out = await put('fay', { slug: 'fay-care', heroTitle: 'Hi' }); assert.equal(out.body.slug, 'fay-care'); assert.match(sql[start], /"AdminConfig".*FOR UPDATE/, 'the list of old addresses is locked first');

  // The archive never takes an address that someone else has or had.
  const snapshot = { slug: 'ignored', published: true, heroTitle: 'From the archive', aboutContent: 'Back again' };
  tables.archivedWebsite.push(...[['gus', 'ann-care'], ['ann', 'ben-third'], ['cat', 'cat-care'], ['dan', 'dan-care']].map(([userId, slug]) => ({ id: `a-${userId}`, userId, slug, settings: snapshot, servicePages: [] })));
  tables.websiteSettings.find(item => item.userId === 'dan').published = false;
  const restore = async (id: string, more = {}) => (await archives.POST(request('/api/admin/website-archives', 'POST', { id: `a-${id}`, ...more }))).json();
  assert.deepEqual(await restore('gus'), { ok: true, slug: 'ann-care-2', addressChanged: true }); assert.deepEqual([row('gus').slug, row('gus').heroTitle, row('gus').published], ['ann-care-2', 'From the archive', true]);
  // A member who has a website now keeps it, live or offline, until the admin confirms.
  for (const id of ['ann', 'cat', 'dan']) { const before = state(); assert.match((await restore(id)).error, /^This member has a website now/); assert.equal(state(), before, 'nothing was restored'); }
  assert.deepEqual(await restore('dan', { confirm: true }), { ok: true, slug: 'dan-care', addressChanged: false }); assert.deepEqual([row('dan').heroTitle, row('dan').published], ['From the archive', true]);
  assert.equal(tables.visualWebsite.some(item => item.userId === 'dan'), false); assert.equal(tables.archivedWebsite.filter(item => item.userId === 'dan').length, 2, 'the replaced website is in a copy of its own');

  // Sitemap: what visitors can open, never a draft.
  tables.websiteSettings.find(item => item.userId === 'ann').published = false; // Live from before the settings row was kept in step.
  tables.websiteSettings.find(item => item.userId === 'cat').published = true; // The same, the other way round: offline in the new builder.
  const map = await (await sitemap.GET()).text(), listed = [...map.matchAll(/<loc>https:\/\/npsprout\.com\/practice\/([^<]*)<\/loc>/g)].map(found => found[1]);
  assert.deepEqual(listed.filter(path => /^willow-street/.test(path)), ['willow-street', 'willow-street/about'], 'its own pages: the home page once, no hidden page, no older page'); assert(!map.includes('secret-draft')); assert(!map.includes('cat-care'));
  assert.deepEqual(listed.filter(path => /^(ben|dan)/.test(path)).sort(), ['ben-third', 'ben-third/ben-service', 'dan-care'], 'older websites as before'); assert(map.includes('https://npsprout.com/academy'));
  const saved = tables.visualWebsite[0].published; tables.visualWebsite[0].published = { project: { pages: 'broken' } }; const other = await (await sitemap.GET()).text(); assert(other.includes('ben-third') && !other.includes('willow-street')); tables.visualWebsite[0].published = saved;

  // Share picture: what is live, never older or draft words.
  const shown = async (slug: string) => { await share.default({ params: Promise.resolve({ slug }) }); return JSON.stringify(picture); };
  const own = await shown('willow-street'); assert.match(own, /Willow Street/); assert.match(own, /Calm care, live now\./); assert(!/Older|archive|Draft name|Practice ann/i.test(own));
  const gone = await shown('cat-care'); assert(!/Older|archive|Willow|Practice cat|Draft/i.test(gone)); assert.match(gone, /Psychiatric care/);
  assert.match(await shown('ben-third'), /Practice ben/); assert.match(await shown('dan-care'), /Practice dan/); assert.match(await shown('nobody'), /Psychiatric care/);
  console.log('website workspace, older addresses: ok');
})().catch(e => { console.error(e); process.exit(1); });
