import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { sampleSite } from './fixtures/website-memory';
import { loadReal, request, store, type Session } from './website-workspace-store.test';

/** "Delete website", the safety copy, bringing it back, and the 90 days. Real routes, made-up practices, no storage and no network. */
const person = (id: string) => ({ id, email: `${id}@example.com`, name: 'Sam Rivera', firstName: 'Sam', lastName: 'Rivera', plan: 'PRO', role: 'user' });
const { db, tables, failOn, sql, writes } = store({ user: ['ann', 'ben'].map(person) });
let who: Session = null, admin = true;
const files = new Set<string>(), deletedPaths: string[] = [], storage = { away: false };
class Gone extends Error {}
class Redirected extends Error { constructor(public to: string) { super(to); } }
let picture: any = null;
process.env.JOBS_SECRET = 'made-up-word';
// The shared test store has deleteMany but not delete; builder media/route.ts calls visualBuilderAsset.delete.
const storeDb = new Proxy(db, {
  get(target: any, key: string) {
    if (key !== 'visualBuilderAsset') return target[key];
    return new Proxy(target.visualBuilderAsset, {
      get: (model: any, action: string) => (action === 'delete' ? (args: any) => model.deleteMany({ where: args.where }) : model[action]),
    });
  },
});
loadReal(storeDb, () => who, {
  '@/lib/admin/auth': { requireAdmin: async () => (admin ? { admin: { id: 'boss', email: 'admin@example.com', name: null } } : { response: Response.json({ error: 'Forbidden' }, { status: 403 }) }) },
  '@/lib/s3': { deleteFile: async (path: string) => { if (storage.away) throw new Error('storage is away'); deletedPaths.push(path); files.delete(path); }, readObject: async () => Buffer.from('x'), putObject: async () => {}, getFileUrl: async (path: string) => `https://files.example/${path}` },
  '@/lib/aws-config': { getBucketConfig: () => ({ bucketName: 'none', folderPrefix: '7/' }), createS3Client: () => ({ send: () => { throw new Error('no storage in tests'); } }) },
  '@/lib/copilot/models': { DEFAULT_MODEL: 'made-up', chatCompletion: async () => '{}' },
  'next/navigation': { notFound: () => { throw new Gone('404'); }, redirect: (to: string) => { throw new Redirected(to); } },
  'next/headers': { headers: async () => new Headers({ host: 'npsprout.com' }) }, 'next/og': { ImageResponse: class { constructor(element: unknown) { picture = element; } } },
  '@/lib/np-inbox/mailbox': { getPublicPracticeEmail: async () => null }, '@/components/public-site-view': { PublicSiteView: 'older-site' }, '@/components/service-page-view': { ServicePageView: 'older-service' },
});
const { POST: remove } = require('../app/api/website-settings/delete/route');
const publicPage = require('../app/site/visual/[slug]/[[...path]]/route'), practicePage = require('../app/practice/[slug]/page'), sitemap = require('../app/sitemap.xml/route'), share = require('../app/practice/[slug]/opengraph-image'), media = require('../app/api/visual-media/[id]/route'), builderMedia = require('../app/api/visual-builder/[id]/media/route');
const { PUT: saveOlder } = require('../app/api/website-settings/route'), workspace = require('../app/api/website-workspace/route'), builder = require('../app/api/visual-builder/[id]/route');
const { saveFirstDraft } = require('../lib/website-start/save'), { carryOut, planDraft, planWebsiteChange, publishDraft } = require('../lib/ai-team/website-actions'), { workTask } = require('../lib/website-tasks/run'), { applyChanges } = require('../lib/visual-builder/edit');
// Not on the original code, where only check 0 runs.
const archives = require('../app/api/admin/website-archives/route'), archive = require('../lib/website-archive');
const job = (() => { try { return require('../app/api/jobs/website-archive-cleanup/route'); } catch { return null; } })();

const signIn = (id: string | null) => { who = id ? { user: { id, email: `${id}@example.com` } } : null; };
const quiet = async <T,>(work: () => Promise<T>) => { const { error } = console; console.error = () => {}; try { return await work(); } finally { console.error = error; } };
const read = async (response: Response) => ({ status: response.status, body: await response.json() });
const del = async (id: string | null, body: unknown = { confirm: 'DELETE' }) => { signIn(id); return quiet(async () => read(await remove(request('/api/website-settings/delete', 'POST', body)))); };
const visit = async (slug: string) => { signIn(null); return (await publicPage.GET(request(`/site/visual/${slug}`), { params: Promise.resolve({ slug }) })).status as number; };

/** A website from the new builder that is live, with an unpublished change, two earlier versions and two photos. */
const words = (from: string, to: string) => JSON.parse(JSON.stringify(sampleSite()).split(from).join(to));
const LIVE = words('Care that listens', 'Care with photo /api/visual-media/live-photo'), DRAFT = words('Care that listens', 'A newer headline');
const day = (n: number) => new Date(Date.now() - n * 86_400_000);
function newWebsite(id: string, { live = true } = {}) {
  tables.websiteSettings.push({ id: `w-${id}`, userId: id, slug: `${id}-care`, published: live, publishedAt: live ? day(3) : null, siteVersion: 1, enabledSections: [], contactPhone: '(555) 010-2000', builderHtml: null, heroTitle: null, aboutContent: null, servicesContent: null, createdAt: day(9), updatedAt: day(3) });
  tables.visualWebsite.push({ id: `w-${id}`, userId: id, draft: DRAFT, revision: 7, published: live ? LIVE : null, publishedRevision: live ? 5 : null, publishedAt: live ? day(3) : null, publishedVersionId: live ? `${id}-v2` : null, snapshotMinutes: 9, snapshotStructure: false, snapshotAI: true, updatedAt: day(1) });
  tables.visualWebsiteRevision.push(
    { id: `${id}-v1`, websiteId: `w-${id}`, document: sampleSite(), contentHash: 'h1', assetIds: [], revision: 1, name: 'First draft', notes: 'Kept', type: 'automatic', reason: 'Automatic snapshot', protected: true, authorId: id, authorName: 'Sam', requestId: 'r-1', createdAt: day(5) },
    { id: `${id}-v2`, websiteId: `w-${id}`, document: LIVE, contentHash: 'h2', assetIds: ['live-photo'], revision: 5, name: 'Published', notes: '', type: 'published', reason: 'Published version', protected: true, authorId: id, authorName: 'Sam', requestId: null, createdAt: day(3) });
}

const photo = (id: string, owner = 'ann', more: { cloud_storage_path?: string; [key: string]: unknown } = {}) => { files.add(more.cloud_storage_path ?? `photos/${id}`); tables.visualBuilderAsset.push({ id, websiteId: `w-${owner}`, userId: owner, name: `${id}.jpg`, contentType: 'image/jpeg', cloud_storage_path: `photos/${id}`, isPublic: false, complete: true, createdAt: day(9), ...more }); };
/** A live website from an older builder, with a service page and a version saved by name. */
function olderWebsite(id: string) {
  tables.websiteSettings.push({ id: `w-${id}`, userId: id, slug: `${id}-care`, published: true, publishedAt: day(20), siteVersion: 1, enabledSections: ['hero'], contactPhone: '(555) 010-2000', heroTitle: 'Older words', heroSubtitle: 'For adults', aboutContent: 'About Sam', servicesContent: null, builderHtml: '<p>Very old</p>', publishedContent: { heroTitle: 'Older words live' }, seoTitle: 'Sam', primaryColor: '#111111', createdAt: day(30), updatedAt: day(20) });
  tables.servicePage.push({ id: `${id}-s1`, websiteSettingsId: `w-${id}`, title: 'Evaluations', slug: 'evaluations', heroHeadline: null, content: 'A first visit.', seoTitle: null, seoDescription: null, sortOrder: 1, published: true });
  tables.websiteVersion.push({ id: `${id}-o1`, websiteSettingsId: `w-${id}`, name: 'Before summer', content: { heroTitle: 'Spring words' }, createdAt: day(25) });
}
const row = (table: string, userId: string) => tables[table].find(item => item.userId === userId);
const all = () => structuredClone(Object.fromEntries(['websiteSettings', 'visualWebsite', 'visualWebsiteRevision', 'servicePage', 'websiteVersion', 'visualBuilderAsset', 'archivedWebsite', 'adminConfig'].map(table => [table, tables[table]])));
/** The website itself, as text dates and without empty columns, the moments the database writes by itself and the ids of service pages. */
const website = (id: string) => {
  const now = all(), at = `w-${id}`, plain = (list: any[], ...not: string[]) => list.map(item => Object.fromEntries(Object.entries(JSON.parse(JSON.stringify(item))).filter(([key, value]) => value !== null && !['updatedAt', ...not].includes(key))));
  const [settings] = plain(now.websiteSettings.filter(item => item.id === at)); if (settings.stickyBooking === false) delete settings.stickyBooking;
  return {
    settings, site: plain(now.visualWebsite.filter(item => item.id === at), 'createdAt')[0], versions: plain(now.visualWebsiteRevision.filter(item => item.websiteId === at)), older: plain(now.websiteVersion.filter(item => item.websiteSettingsId === at)),
    pages: plain(now.servicePage.filter(item => item.websiteSettingsId === at), 'id', 'createdAt'), photos: plain(now.visualBuilderAsset.filter(item => item.websiteId === at)),
  };
};
const restore = (body: unknown) => quiet(async () => read(await archives.POST(request('/api/admin/website-archives', 'POST', body))));
const deleteCopy = (body: unknown) => quiet(async () => read(await archives.DELETE(request('/api/admin/website-archives', 'DELETE', body))));
const cleanup = (query = '', word = 'made-up-word') => quiet(async () => read(await job.GET(new Request(`https://npsprout.com/api/jobs/website-archive-cleanup${query}`, { headers: { 'x-jobs-secret': word } }))));
const startAgain = (id: string) => saveFirstDraft({ id, name: 'Sam' }, words('Care that listens', 'A brand new start'), { practice: 'Willow Street', owner: 'Sam' }) as Promise<string>;
const NO_COPY = 'Your website was not deleted, because we could not make a safety copy. Nothing has changed. Try again.';
const older = (slug: string) => { signIn(null); return practicePage.default({ params: Promise.resolve({ slug }) }); };

const only = process.argv[2];
const checks: [string, () => Promise<void>][] = [
  ['0. the fault: a website from the new builder goes offline and is in the copy', async () => {
    newWebsite('ann'); assert.equal(await visit('ann-care'), 200, 'live before');
    assert.equal((await del('ann')).status, 200);
    assert.equal(await visit('ann-care'), 404, 'after "Delete website" the public address still shows the website');
    assert(JSON.stringify(tables.archivedWebsite[0].settings).includes('A newer headline'), 'the draft is not in the safety copy');
  }],

  ['1. copy first: everything is in the copy, and when the copy fails nothing changes', async () => {
    newWebsite('ann'); olderWebsite('ben'); photo('live-photo', 'ann', { isPublic: true }); photo('spare');
    tables.websiteVersion.push({ id: 'ann-o1', websiteSettingsId: 'w-ann', name: 'From before', content: { heroTitle: 'x' }, createdAt: day(30) });
    const before = all();
    for (const broken of [(table: string, action: string) => table === 'archivedWebsite' && action === 'create']) {
      failOn(broken); const out = await del('ann'); failOn(null);
      assert.deepEqual([out.status, out.body], [500, { error: NO_COPY }]); assert.deepEqual(all(), before, 'nothing changed'); assert.equal(await visit('ann-care'), 200, 'still live');
    }
    // The copy worked and a later step did not: the copy is taken back too, and the member is not told that the copy failed.
    for (const step of ['visualWebsiteRevision.deleteMany', 'visualWebsite.deleteMany', 'visualBuilderAsset.updateMany', 'servicePage.deleteMany', 'websiteVersion.deleteMany', 'websiteSettings.update']) {
      failOn((table, action) => `${table}.${action}` === step); const out = await del('ann'); failOn(null);
      assert.deepEqual([out.status, out.body], [500, { error: 'Your website was not deleted. Nothing has changed. Try again.' }], step); assert.deepEqual(all(), before, step);
    }
    writes.length = 0; assert.deepEqual((await del('ann')).body, { ok: true, archivedLabel: "Sam Rivera's website" });
    assert.equal(writes.find(line => !line.startsWith('archivedWebsite')), 'visualWebsiteRevision.deleteMany'); assert.equal(writes[0], 'archivedWebsite.create', 'the copy comes first');
    const copy = tables.archivedWebsite[0], more = copy.settings.visualWebsite, doc = (key: string) => more.documents[key];
    assert.deepEqual([copy.userId, copy.slug, copy.wasPublished, copy.settings.contactPhone], ['ann', 'ann-care', true, '(555) 010-2000']);
    assert.deepEqual([doc(more.site.draft), doc(more.site.published), more.site.revision], [before.visualWebsite[0].draft, before.visualWebsite[0].published, 7]);
    assert.deepEqual(more.versions.map((item: any) => [item.id, item.name, doc(item.document)]), before.visualWebsiteRevision.map(item => [item.id, item.name, item.document]));
    assert.equal(Object.keys(more.documents).length, 3, 'the live version and its earlier version are the same, so that one is kept once');
    assert.deepEqual(more.olderVersions.map((item: any) => item.id), ['ann-o1']); assert.deepEqual(more.photos, [{ id: 'live-photo', isPublic: true }, { id: 'spare', isPublic: false }]);
    // The older format: settings, service pages, versions.
    assert.equal((await del('ben')).status, 200); const second = tables.archivedWebsite[1];
    assert.deepEqual([second.settings.heroTitle, second.settings.builderHtml, second.settings.publishedContent, second.servicePages.map((page: any) => page.slug), second.settings.visualWebsite.site, second.settings.visualWebsite.olderVersions[0].name, second.wasPublished], ['Older words', '<p>Very old</p>', { heroTitle: 'Older words live' }, ['evaluations'], null, 'Before summer', true]);
    // Taken offline before: the copy says so, whatever the older row says.
    tables.archivedWebsite.length = 0; tables.websiteSettings.length = 0; newWebsite('ann'); Object.assign(row('visualWebsite', 'ann'), { publishedAt: null, publishedRevision: null, publishedVersionId: null });
    assert.equal((await del('ann')).status, 200); assert.equal(tables.archivedWebsite[0].wasPublished, false);
  }],

  ['2. the public address shows no website, stays with the member, and nobody else gets it', async () => {
    newWebsite('ann'); olderWebsite('ben'); photo('live-photo', 'ann', { isPublic: true });
    const open = async (id: string) => { signIn(null); return (await media.GET(request(`/api/visual-media/${id}`), { params: Promise.resolve({ id }) })).status; };
    const listed = async () => (await (await sitemap.GET()).text()).match(/\/practice\/[^<]*/g) ?? [];
    await assert.rejects(older('ann-care'), (e: any) => e.to === '/site/visual/ann-care'); assert((await older('ben-care')).props, 'the older one is shown'); assert.equal(await open('live-photo'), 307); assert((await listed()).length >= 2);
    assert.equal((await del('ann')).status, 200); assert.equal((await del('ben')).status, 200);
    for (const slug of ['ann-care', 'ben-care']) { assert.equal(await visit(slug), 404, slug); await assert.rejects(older(slug), Gone, slug); assert.deepEqual(await practicePage.generateMetadata({ params: Promise.resolve({ slug }) }), {}); await share.default({ params: Promise.resolve({ slug }) }); assert(!/Older|Willow|Care with|Sam/.test(JSON.stringify(picture)), 'share picture'); }
    assert.deepEqual(await listed(), []); assert.equal(await open('live-photo'), 404, 'its photos are not public any more');
    assert.deepEqual(['ann', 'ben'].map(id => row('websiteSettings', id).slug), ['ann-care', 'ben-care']);
    tables.user.push(person('cat')); signIn('cat');
    try {
      for (const slug of ['ann-care', 'BEN-CARE']) { const out = await quiet(async () => read(await saveOlder(request('/api/website-settings', 'PUT', { slug, heroTitle: 'Mine now' })))); assert.equal(out.status, 409, slug); }
      // Also when the member moved on to another address and the copy that remembered this one is gone.
      tables.websiteSettings.find(item => item.userId === 'ann').slug = 'ann-other'; assert.equal((await deleteCopy({ id: tables.archivedWebsite[0].id })).status, 200);
      signIn('cat'); assert.equal((await quiet(async () => read(await saveOlder(request('/api/website-settings', 'PUT', { slug: 'ann-care', heroTitle: 'Mine now' }))))).status, 409, 'after the copy is gone');
      assert.deepEqual(tables.adminConfig.find(item => item.key === 'website_old_addresses').value.addresses, { 'ann-care': 'ann' });
    } finally { tables.user.pop(); }
  }],

  ['3. the member can start again, with no old draft and no old versions', async () => {
    for (const [id, make] of [['ann', newWebsite], ['ben', olderWebsite]] as const) {
      make(id); const state = async () => { signIn(id); return (await (await workspace.GET(request('/api/website-workspace'))).json()).state; };
      assert.equal(await state(), id === 'ann' ? 'ready' : 'older'); assert.equal((await del(id)).status, 200); assert.equal(await state(), 'none', 'the start screen');
      assert.deepEqual([tables.visualWebsite.length, tables.visualWebsiteRevision.length, tables.servicePage.length, tables.websiteVersion.length], [0, 0, 0, 0]);
      assert.equal(await startAgain(id), `w-${id}`); assert.equal(await state(), 'ready');
      assert(JSON.stringify(row('visualWebsite', id).draft).includes('A brand new start')); assert.deepEqual(tables.visualWebsiteRevision.map(item => item.name), ['First draft']); assert.equal(row('websiteSettings', id).slug, `${id}-care`); assert.equal(await visit(`${id}-care`), 404, 'a draft is not live');
      tables.visualWebsite.length = 0; tables.visualWebsiteRevision.length = 0;
    }
  }],

  ['4. a member can delete only their own website', async () => {
    newWebsite('ann'); newWebsite('ben'); const before = all();
    assert.deepEqual([(await del(null)).status, (await del('nobody')).status], [401, 401]);
    for (const body of [null, 'not json', {}, { confirm: 'delete' }, { confirm: true }]) assert.equal((await del('ann', body)).status, 400);
    who = { user: { id: 'ann', email: 'ann@example.com', previewActor: 'free_new_user' } } as Session; assert.equal((await quiet(async () => remove(request('/api/website-settings/delete', 'POST', { confirm: 'DELETE' })))).status, 409, 'an admin who looks at a preview');
    assert.deepEqual(all(), before);
    const mine = website('ann'); assert.equal((await del('ben', { confirm: 'DELETE', userId: 'ann', id: 'w-ann', websiteId: 'w-ann', email: 'ann@example.com' })).status, 200);
    assert.deepEqual(website('ann'), mine); assert.equal(await visit('ann-care'), 200); assert.equal(await visit('ben-care'), 404); assert.deepEqual(tables.archivedWebsite.map(item => item.userId), ['ben']);
  }],

  ['5. pressing twice, also at the same moment, makes one copy and never an empty one', async () => {
    newWebsite('ann'); sql.length = 0; const both = await Promise.all([del('ann'), del('ann')]);
    assert.deepEqual(both.map(out => [out.status, out.body.archivedLabel]), [[200, "Sam Rivera's website"], [200, "Sam Rivera's website"]]); assert.equal(tables.archivedWebsite.length, 1);
    assert.match(sql[0], /pg_advisory_xact_lock.*← website-first-draft:ann/); assert.match(sql[1], /"VisualWebsite".*FOR UPDATE/); assert.match(sql[2], /"WebsiteSettings".*FOR UPDATE/); assert.equal(sql.length, 6, 'both took the three locks');
    const copy = structuredClone(tables.archivedWebsite[0]); assert(copy.settings.visualWebsite.site);
    assert.equal((await del('ann')).status, 200, 'a retry after a lost answer'); assert.deepEqual(tables.archivedWebsite, [copy], 'the good copy is untouched');
    // Later there is simply no website, also when contact details were saved since.
    tables.archivedWebsite[0].archivedAt = day(1); row('websiteSettings', 'ann').bookingUrl = 'https://visits.example.com';
    const later = await del('ann'); assert.deepEqual([later.status, later.body], [409, { error: 'There is no website to delete yet.' }]); assert.equal(tables.archivedWebsite.length, 1); assert.equal((await del('ben')).status, 409, 'never had one');
    // A moved copy that is saved between the two locks: it starts again, and that one is in the copy too.
    olderWebsite('ben'); const push = sql.push, moved = () => tables.visualWebsite.push({ id: 'w-ben', userId: 'ben', draft: DRAFT, revision: 1, published: null, publishedRevision: null, publishedAt: null, publishedVersionId: null, snapshotMinutes: 5, snapshotStructure: true, snapshotAI: true }); let locks = 0;
    sql.push = line => { locks += 1; if (locks === 3 || locks === 4) moved(); return push.call(sql, line); };
    const out = await del('ben'); sql.push = push; assert.deepEqual([out.status, locks, tables.visualWebsite.length], [200, 6, 0]); const own = tables.archivedWebsite.find(item => item.userId === 'ben').settings; assert.equal(own.visualWebsite.site.revision, 1); assert.equal(own.heroTitle, 'Older words');
  }],

  ['6. a job of Webster that is still running does not bring the website back', async () => {
    const author = { id: 'ann', name: 'Sam' }, gone = () => { assert.deepEqual([tables.visualWebsite.length, tables.visualWebsiteRevision.length], [0, 0], 'nothing came back'); };
    const rename = (draft: any) => { return applyChanges(draft, [{ op: 'set_page', page: 'about', name: 'About Sam' }], { media: new Set(), reviews: [] }); };
    // Worked out before the delete, saved after it.
    newWebsite('ann'); let plan = await planDraft('ann', 'w-ann', 'Renamed a page', rename); assert.equal((await del('ann')).status, 200);
    await assert.rejects(carryOut(plan, author), /Save a draft first/); gone(); await assert.rejects(publishDraft('ann', author, 7)); gone(); assert.equal(await visit('ann-care'), 404);
    signIn('ann'); assert.equal((await quiet(async () => read(await builder.POST(request('/api/visual-builder/w-ann', 'POST', { action: 'save', document: DRAFT, revision: 7 }), { params: Promise.resolve({ id: 'w-ann' }) })))).status, 404, 'an editor left open'); gone();
    // At the same moment: the job is first, so its change is in the copy, and the website is gone all the same.
    tables.websiteSettings.length = 0; tables.archivedWebsite.length = 0; newWebsite('ann'); plan = await planDraft('ann', 'w-ann', 'Renamed a page', rename);
    const [saved, out] = await Promise.allSettled([carryOut(plan, author), del('ann')]); assert.equal((out as any).value.status, 200); gone(); assert.equal(tables.archivedWebsite[0].settings.visualWebsite.site.revision, 8); assert(saved.status === 'fulfilled' || /confirm/.test(String(saved.reason)));
    // The whole job, through the real code: the website is deleted while it looks at the photo.
    tables.websiteSettings.length = 0; tables.archivedWebsite.length = 0; newWebsite('ann'); photo('new-photo'); const { placesOf } = require('../lib/website-tasks/place'), place = placesOf(DRAFT)[0]; assert(place, 'a place for a photo');
    let looked = false; const done = await quiet(() => workTask({ userId: 'ann', messageId: 'm', meta: { task: 'photo', work: { websiteId: 'w-ann', at: { place: place.place ?? place.id }, part: 'Top of Home', assetId: 'new-photo' } }, stopped: async () => false, onStep: () => {}, onChange: async () => { throw new Error('nothing may be saved'); } }, { read: async () => Buffer.from('x'), describe: async () => { looked = true; assert.equal((await del('ann')).status, 200); return 'A room'; } })) as any;
    assert(looked); assert.equal(done.state, 'failed'); gone(); assert.equal(await visit('ann-care'), 404);
  }],

  ['7. an admin brings everything back, live or offline as it was, and never over a new website by accident', async () => {
    // Live, with everything.
    newWebsite('ann'); photo('live-photo', 'ann', { isPublic: true }); photo('spare'); let before = website('ann'); await del('ann'); let id = tables.archivedWebsite[0].id;
    admin = false; assert.equal((await restore({ id })).status, 403); admin = true; assert.deepEqual([(await restore({})).status, (await restore({ id: 'none' })).status], [400, 404]);
    const empty = all(); failOn((table, action) => table === 'visualWebsiteRevision' && action === 'createMany'); assert.equal((await restore({ id })).status, 500); failOn(null); assert.deepEqual(all(), empty, 'a restore that fails changes nothing');
    assert.deepEqual(await restore({ id }), { status: 200, body: { ok: true, slug: 'ann-care', addressChanged: false } }); assert.deepEqual(website('ann'), before); assert.equal(await visit('ann-care'), 200, 'live as it was'); assert.equal(tables.archivedWebsite[0].restoredBy, 'admin@example.com');
    assert(!('visualWebsite' in row('websiteSettings', 'ann')), 'the extra part is never written into the settings'); assert(!('visualWebsite' in archive.restorePayload({ visualWebsite: {}, heroTitle: 'x' })));
    // The member has a website now: 409 and nothing changes, unless the admin confirms. Then that website is copied first.
    await del('ann'); await startAgain('ann'); const now = all(), fresh = website('ann');
    for (const body of [{ id }, { id, confirm: 'yes' }, { id, confirm: false }]) { const out = await restore(body); assert.deepEqual([out.status, out.body.needsConfirm], [409, true]); assert.match(out.body.error, /^This member has a website now, so nothing was restored\./); assert.deepEqual(all(), now); }
    assert.equal((await restore({ id, confirm: true })).status, 200); assert.deepEqual(website('ann'), before); assert.equal(tables.archivedWebsite.length, 3);
    await del('ann'); assert.equal((await restore({ id: tables.archivedWebsite[2].id })).status, 200); assert.deepEqual(website('ann').site, fresh.site, 'the replaced website can come back too'); assert.equal(await visit('ann-care'), 404);
    // Offline and never live.
    for (const table of ['websiteSettings', 'visualWebsite', 'visualWebsiteRevision', 'archivedWebsite']) tables[table].length = 0;
    newWebsite('ann', { live: false }); before = website('ann'); await del('ann'); assert.equal((await restore({ id: tables.archivedWebsite[0].id })).status, 200); assert.deepEqual(website('ann'), before); assert.equal(await visit('ann-care'), 404, 'offline as it was');
    // The older format, and a copy from before this change, without the extra part.
    olderWebsite('ben'); before = website('ben'); await del('ben'); const copy = tables.archivedWebsite.find(item => item.userId === 'ben'); assert.equal((await restore({ id: copy.id })).status, 200); assert.deepEqual(website('ben'), before); assert((await older('ben-care')).props);
    await del('ben'); const { visualWebsite: _new, ...settings } = copy.settings; Object.assign(copy, { settings }); assert.equal((await restore({ id: copy.id })).status, 200); assert.deepEqual([website('ben').settings, website('ben').pages], [before.settings, before.pages]); assert((await older('ben-care')).props);
    // Another practice uses the domain by now: it stays theirs.
    Object.assign(row('websiteSettings', 'ben'), { customDomain: 'sam.example', customDomainStatus: 'connected', customDomainToken: 't' }); await del('ben'); row('websiteSettings', 'ann').customDomain = 'sam.example';
    const last = tables.archivedWebsite.at(-1); assert.deepEqual((await restore({ id: last.id })).body, { ok: true, slug: 'ben-care', addressChanged: false, domainLeftOut: true }); assert.deepEqual([row('websiteSettings', 'ben').customDomain, row('websiteSettings', 'ben').customDomainStatus], [null, null]);
    // Every column of the real tables is in the copy. A new column has to be added here on purpose.
    const schema = readFileSync('prisma/schema.prisma', 'utf8'), columns = (name: string) => [...schema.match(new RegExp(`model ${name} \\{([\\s\\S]*?)\\n\\}`))![1].matchAll(/^\s+(\w+)\s+(String|Int|Boolean|DateTime|Json|Float)\b/gm)].map(found => found[1]);
    const more = tables.archivedWebsite[0].settings.visualWebsite, same = (has: object, name: string, not: string[]) => assert.deepEqual(Object.keys(has).sort(), columns(name).filter(key => !not.includes(key)).sort(), name);
    same(more.site, 'VisualWebsite', ['id', 'userId', 'updatedAt']); same(more.versions[0], 'VisualWebsiteRevision', ['websiteId']); same(_new.olderVersions[0], 'WebsiteVersion', ['websiteSettingsId']);
    assert.deepEqual(Object.keys(archive.blankWebsiteReset()).filter(key => !columns('WebsiteSettings').includes(key)), [], 'the reset only names real columns');
  }],

  ['8. an admin, and only an admin, can delete one copy', async () => {
    newWebsite('ann'); photo('live-photo', 'ann', { isPublic: true }); await del('ann'); olderWebsite('ben'); await del('ben'); const [mine, other] = tables.archivedWebsite.map(item => item.id), before = all();
    admin = false; assert.equal((await deleteCopy({ id: mine })).status, 403); admin = true; for (const body of [{}, { id: '' }, { id: { not: 'x' } }]) assert.equal((await deleteCopy(body)).status, 400); assert.equal((await deleteCopy({ id: 'none' })).status, 404); assert.deepEqual(all(), before);
    assert.deepEqual(await deleteCopy({ id: mine }), { status: 200, body: { ok: true, photosRemoved: 1, photosFailed: 0 } }); assert.deepEqual(tables.archivedWebsite.map(item => item.id), [other]); assert.deepEqual([...files], []); assert.equal(tables.visualBuilderAsset.length, 0);
    assert.equal((await deleteCopy({ id: mine })).status, 404, 'a second time'); assert.equal((await restore({ id: mine })).status, 404);
    signIn(null); const list = await read(await archives.GET(request('/api/admin/website-archives'))); assert.deepEqual(list.body.items.map((item: any) => [item.id, item.servicePageCount]), [[other, 1]]); assert(!JSON.stringify(list.body).includes('About Sam'), 'the list does not load whole websites');
  }],

  ['9. the job deletes copies after 90 days, and only photos nothing uses', async () => {
    const NAMES = ['unused', 'in-draft', 'in-version', 'in-copy', 'in-older', 'in-older-copy', 'in-logo', 'in-service', 'in-other-member'];
    // Older pages may hold the address of the file instead of the id: as it is, as a web address, or inside another address.
    const FILES: Record<string, string> = { p1: 'my folder/uploads/one.jpg', p2: 'my folder/uploads/two.jpg', p3: 'my folder/uploads/three.jpg' }, KEPT = [...NAMES.slice(1), ...Object.keys(FILES)];
    newWebsite('ann'); for (const name of NAMES) photo(name); for (const [id, cloud_storage_path] of Object.entries(FILES)) photo(id, 'ann', { cloud_storage_path }); await del('ann'); const old = tables.archivedWebsite[0]; old.archivedAt = day(91);
    // The member started again. Each photo but one is still used somewhere, in one format or the other.
    const url = (name: string) => `/api/visual-media/${name}`, use = (name: string) => words('Care that listens', `Photo ${url(name)}`);
    await startAgain('ann'); row('visualWebsite', 'ann').draft = use('in-draft'); tables.visualWebsiteRevision[0].document = use('in-version'); row('websiteSettings', 'ann').sectionStyles = { hero: { imageUrl: url('in-older') } }; tables.practiceProfile.push({ userId: 'ann', logoUrl: url('in-logo') });
    tables.servicePage.push({ id: 's', websiteSettingsId: 'w-ann', title: 'A', slug: 'a', content: url('in-service') }); tables.visualWebsiteRevision.push({ id: 'theirs', websiteId: 'w-ben', document: {}, assetIds: ['in-other-member'] });
    tables.archivedWebsite.push({ id: 'young', userId: 'ann', label: 'x', slug: 'ann-care', archivedAt: day(89), restoredAt: null, settings: { visualWebsite: { format: 1, documents: { k: use('in-copy') }, site: null, versions: [], olderVersions: [], photos: [] } }, servicePages: null }, { id: 'before', userId: 'ann', label: 'x', slug: 'ann-care', archivedAt: day(5), restoredAt: null, settings: { heroImageUrl: url('in-older-copy') }, servicePages: null });
    row('websiteSettings', 'ann').heroImageUrl = FILES.p1; tables.websiteVersion.push({ id: 'named', websiteSettingsId: 'w-ann', name: 'x', content: { hero: 'https://files.example/my%20folder/uploads/two.jpg?signed=1' }, createdAt: day(1) }); tables.archivedWebsite.find(item => item.id === 'before').settings.providerPhotoUrl = '/_next/image?url=https%3A%2F%2Ffiles.example%2Fmy%20folder%2Fuploads%2Fthree.jpg&w=640';
    const before = all(), stored = [...files];
    assert.equal((await cleanup('', 'wrong')).status, 401); assert.deepEqual(all(), before); writes.length = 0;
    assert.deepEqual((await cleanup('?dryRun=1')).body, { ok: true, dryRun: true, expired: 1, wouldDelete: 1, photosWouldGo: 1 }); assert.deepEqual([all(), [...files], writes.length], [before, stored, 0], 'a dry run changes nothing');
    // It cannot be decided: the photo and the copy stay.
    const broken = tables.archivedWebsite.find(item => item.id === old.id).settings; old.settings = { visualWebsite: { ...broken.visualWebsite, format: 2 } }; assert.deepEqual([(await cleanup()).body.failed, files.size, tables.archivedWebsite.length], [1, KEPT.length + 1, 3]);
    assert(!tables.adminConfig.some(item => item.key === 'website_archive_cleanup'));
    tables.archivedWebsite.find(item => item.id === old.id).settings = broken;
    // The storage is away: the copy goes, and the photo is tried again the next time.
    storage.away = true; let out = (await cleanup()).body; assert.deepEqual([out.ok, out.deleted, out.photosRemoved, out.photosFailed], [false, 1, 0, 1]); assert.deepEqual(tables.archivedWebsite.map(item => item.id), ['young', 'before']); storage.away = false;
    assert(!tables.adminConfig.some(item => item.key === 'website_archive_cleanup'));
    out = (await cleanup()).body; assert.deepEqual([out.ok, out.expired, out.deleted, out.photosRemoved], [true, 0, 0, 1]); assert.deepEqual([...files], KEPT.map(id => FILES[id] ?? `photos/${id}`)); assert.deepEqual(tables.visualBuilderAsset.map(item => item.id), KEPT);
    // Two old copies with the same photo: it goes with the last one. The dry run says the same, and a second run at the same moment does no harm.
    for (const table of ['websiteSettings', 'visualWebsite', 'visualWebsiteRevision', 'archivedWebsite', 'visualBuilderAsset', 'practiceProfile', 'servicePage', 'websiteVersion']) tables[table].length = 0; files.clear();
    newWebsite('ann'); photo('shared'); await del('ann'); await restore({ id: tables.archivedWebsite[0].id }); await del('ann'); tables.archivedWebsite[0].archivedAt = day(95); tables.archivedWebsite[1].archivedAt = day(92);
    assert.equal((await cleanup('?dryRun=1')).body.photosWouldGo, 1); const runs = await Promise.all([cleanup(), cleanup()]); assert.deepEqual([runs[0].body.deleted + runs[1].body.deleted, runs.every(run => run.body.ok), tables.archivedWebsite.length, files.size], [2, true, 0, 0]);
  }],

  ['13. only the shared member route uses deleteWebsite', async () => {
    const callers: string[] = [];
    function scan(dir: string) {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = dir + '/' + entry.name;
        if (entry.isDirectory()) scan(path);
        else if (/\.[cm]?[jt]sx?$/.test(path) && path !== 'lib/website-archive.ts' && /\bdeleteWebsite\b/.test(readFileSync(path, 'utf8'))) callers.push(path);
      }
    }
    for (const dir of ['app', 'components', 'lib', 'scripts', 'hooks', 'integrations']) scan(dir);
    assert.deepEqual(callers, ['app/api/website-settings/delete/route.ts']);
  }],

  ['14. impersonation cannot delete either kind of website', async () => {
    olderWebsite('ann'); newWebsite('ben');
    const before = all();
    writes.length = 0;
    for (const id of ['ann', 'ben']) {
      who = { user: { id, email: id + '@example.com', impersonation: { adminId: 'boss', memberId: id, expiresAt: Date.now() + 60000 } } } as Session;
      const out = await read(await remove(request('/api/website-settings/delete', 'POST', { confirm: 'DELETE' })));
      assert.deepEqual(out, { status: 403, body: { error: 'Only the member can do this.' } });
      assert.deepEqual(all(), before);
      assert.deepEqual(writes, []);
    }
  }],

  ['15. a late move rolls back, and messages survive deletion and cleanup', async () => {
    olderWebsite('ann');
    const lead = { id: 'inbox', userId: 'ann', type: 'form', source: 'website', message: 'Fixture' };
    tables.lead.push({ ...lead });
    signIn('ann');
    const offer = (await read(await workspace.GET(request('/api/website-workspace')))).body.move;
    assert(offer.can);
    assert.equal((await del('ann')).status, 200);
    assert.deepEqual(tables.lead, [lead]);
    const late = await require('../lib/website-workspace/move').moveWebsite('w-ann', { id: 'ann', name: 'Fixture' }, { stamp: offer.stamp, document: sampleSite() });
    assert.deepEqual(late, { ok: false, code: 'invalid', error: 'There is no older website to move.' });
    assert.deepEqual([tables.visualWebsite, tables.visualWebsiteRevision], [[], []]);
    tables.archivedWebsite[0].archivedAt = day(91);
    assert.equal((await cleanup()).body.deleted, 1);
    assert.deepEqual(tables.lead, [lead]);
  }],

  ['16. a complete run creates the switch off and refreshes only the date', async () => {
    const config = (key: string) => tables.adminConfig.find(item => item.key === key);
    await cleanup('?dryRun=1');
    assert.equal(config('website_archive_cleanup'), undefined);
    assert.equal(config('website_start_new'), undefined);
    olderWebsite('ann'); photo('past'); await del('ann');
    olderWebsite('ben'); photo('kept', 'ben'); await del('ben');
    tables.archivedWebsite[0].archivedAt = day(91);
    tables.archivedWebsite[1].archivedAt = day(89);
    assert.equal((await cleanup()).body.deleted, 1);
    assert.deepEqual([...files], ['photos/kept']);
    assert.deepEqual(tables.archivedWebsite.map(item => item.userId), ['ben']);
    const toggle = config('website_start_new'), marker = config('website_archive_cleanup');
    assert.equal(toggle?.value, false, 'first complete run creates switch off');
    assert.equal(toggle.category, 'Older websites');
    assert.equal(marker.label, 'Last complete cleanup: ' + marker.value);
    assert.equal(marker.category, toggle.category);
    toggle.value = true;
    marker.value = day(4).toISOString();
    assert.equal((await cleanup()).body.expired, 0);
    assert.equal(config('website_start_new').value, true);
    assert.equal(await require('../lib/website-workspace/start-new').mayStartNew(), true);
  }],

  ['17. partial batches cannot refresh a previous success', async () => {
    const stale = day(4).toISOString();
    tables.adminConfig.push({ key: 'website_archive_cleanup', value: stale, label: 'Last complete cleanup: ' + stale });
    const unchanged = () => assert.equal(tables.adminConfig.find(item => item.key === 'website_archive_cleanup').value, stale);
    olderWebsite('ann'); await del('ann');
    const copy = tables.archivedWebsite[0];
    copy.archivedAt = day(91);
    for (let i = 0; i < 25; i++) tables.archivedWebsite.push({ ...copy, id: 'extra-' + i });
    assert.equal((await cleanup()).body.deleted, 25);
    unchanged();
    for (let i = 0; i < 501; i++) photo('pending-' + i, 'ann', { websiteId: 'removing:ann' });
    assert.equal((await cleanup()).body.photosRemoved, 500);
    unchanged();
    assert.equal((await cleanup()).body.photosRemoved, 1);
    assert.notEqual(tables.adminConfig.find(item => item.key === 'website_archive_cleanup').value, stale);
  }],

  ['10. lock order: deleteCopy and restoreWebsite lock AdminConfig before VisualWebsite and WebsiteSettings', async () => {
    newWebsite('ann');
    assert.equal((await del('ann')).status, 200);
    const id = tables.archivedWebsite[0].id;
    row('websiteSettings', 'ann').slug = 'ann-other';

    sql.length = 0;
    assert.equal((await restore({ id })).status, 200);
    const restoreLocks = sql.slice(0, 6);
    assert.match(restoreLocks[0], /pg_advisory_xact_lock.*website-custom-domain/);
    assert.match(restoreLocks[1], /pg_advisory_xact_lock.*← website-first-draft:ann/);
    assert.match(restoreLocks[2], /"AdminConfig".*FOR UPDATE.*← website_old_addresses/);
    assert.match(restoreLocks[3], /"VisualWebsite".*FOR UPDATE.*← ann/);
    assert.match(restoreLocks[4], /"WebsiteSettings".*FOR UPDATE.*← ann/);
    assert.match(restoreLocks[5], new RegExp(`"ArchivedWebsite".*FOR UPDATE.*← ${id}`));

    sql.length = 0;
    assert.equal((await deleteCopy({ id })).status, 200);
    const deleteCopyLocks = sql.slice(0, 5);
    assert.match(deleteCopyLocks[0], /pg_advisory_xact_lock.*← website-first-draft:ann/);
    assert.match(deleteCopyLocks[1], /"AdminConfig".*FOR UPDATE.*← website_old_addresses/);
    assert.match(deleteCopyLocks[2], /"VisualWebsite".*FOR UPDATE.*← ann/);
    assert.match(deleteCopyLocks[3], /"WebsiteSettings".*FOR UPDATE.*← ann/);
    assert.match(deleteCopyLocks[4], new RegExp(`"ArchivedWebsite".*FOR UPDATE.*← ${id}`));
  }],

  ['11. a Webster plan at revision 1 is refused after delete and a new draft at revision 1', async () => {
    const author = { id: 'ann', name: 'Sam' };
    const rename = (draft: any) => applyChanges(draft, [{ op: 'set_page', page: 'about', name: 'About Sam' }], { media: new Set(), reviews: [] });
    const resetToRev1 = () => {
      for (const table of ['websiteSettings', 'visualWebsite', 'visualWebsiteRevision', 'archivedWebsite']) tables[table].length = 0;
      newWebsite('ann', { live: false });
      Object.assign(row('visualWebsite', 'ann'), { revision: 1 });
      tables.visualWebsiteRevision.length = 0;
    };

    // Normal save against the unchanged revision-1 draft still works.
    resetToRev1();
    const okPlan = await planDraft('ann', 'w-ann', 'Renamed a page', rename);
    await carryOut(okPlan, author);
    assert.equal(row('visualWebsite', 'ann').revision, 2);
    assert(JSON.stringify(row('visualWebsite', 'ann').draft).includes('About Sam'));

    // planDraft: planned at revision 1, deleted, new draft created with same id at revision 1 -> refused.
    resetToRev1();
    const staleDraftPlan = await planDraft('ann', 'w-ann', 'Renamed a page', rename);
    assert.equal(staleDraftPlan.revision, 1);
    assert.equal((await del('ann')).status, 200);
    assert.equal(await startAgain('ann'), 'w-ann');
    assert.equal(row('visualWebsite', 'ann').revision, 1);
    await assert.rejects(carryOut(staleDraftPlan, author), /The website changed while I was working\. Read it again and retry once\./);
    assert.equal(row('visualWebsite', 'ann').revision, 1);
    assert(JSON.stringify(row('visualWebsite', 'ann').draft).includes('A brand new start'));
    assert(!JSON.stringify(row('visualWebsite', 'ann').draft).includes('About Sam'));

    // planWebsiteChange: same revision-1 race protection.
    resetToRev1();
    const staleChangePlan = await planWebsiteChange('ann', { revision: 1, changes: [{ op: 'set_page', page: 'about', name: 'About Sam' }], summary: 'Renamed a page' });
    assert.equal(staleChangePlan.revision, 1);
    assert.equal((await del('ann')).status, 200);
    assert.equal(await startAgain('ann'), 'w-ann');
    assert.equal(row('visualWebsite', 'ann').revision, 1);
    await assert.rejects(carryOut(staleChangePlan, author), /The website changed while I was working\. Read it again and retry once\./);
    assert.equal(row('visualWebsite', 'ann').revision, 1);
    assert(JSON.stringify(row('visualWebsite', 'ann').draft).includes('A brand new start'));
    assert(!JSON.stringify(row('visualWebsite', 'ann').draft).includes('About Sam'));
  }],

  ['12. builder media delete protects photos in archives across all 4 forms', async () => {
    const mediaDelete = async (assetId: string) => {
      signIn('ann');
      return quiet(async () => read(await builderMedia.POST(
        request('/api/visual-builder/w-ann/media', 'POST', { action: 'delete', assetId }),
        { params: Promise.resolve({ id: 'w-ann' }) },
      )));
    };
    newWebsite('ann', { live: false });
    const specs: [string, string][] = [
      ['arch-id', 'my folder/id zero.jpg'],
      ['arch-lit', 'my folder/lit one.jpg'],
      ['arch-seg', 'my folder/seg two.jpg'],
      ['arch-all', 'my folder/all three.jpg'],
      ['arch-free', 'my folder/free four.jpg'],
    ];
    for (const [id, cloud_storage_path] of specs) photo(id, 'ann', { cloud_storage_path });
    assert.deepEqual(archive.photoNeedles({ id: 'arch-all', cloud_storage_path: 'my folder/all three.jpg' }), [
      'arch-all',
      'my folder/all three.jpg',
      'my%20folder/all%20three.jpg',
      'my%20folder%2Fall%20three.jpg',
    ]);
    tables.archivedWebsite.push(
      { id: 'c1', userId: 'ann', label: 'old 1', slug: 'ann-old-1', archivedAt: day(10), settings: { heroImageUrl: '/api/visual-media/arch-id' }, servicePages: null },
      { id: 'c2', userId: 'ann', label: 'old 2', slug: 'ann-old-2', archivedAt: day(8), settings: {}, servicePages: [{ content: 'my folder/lit one.jpg' }] },
      { id: 'c3', userId: 'ann', label: 'old 3', slug: 'ann-old-3', archivedAt: day(6), settings: { heroImageUrl: 'https://files.example/my%20folder/seg%20two.jpg?signed=1' }, servicePages: null },
      { id: 'c4', userId: 'ann', label: 'old 4', slug: 'ann-old-4', archivedAt: day(4), settings: { providerPhotoUrl: '/_next/image?url=https%3A%2F%2Ffiles.example%2Fmy%20folder%2Fall%20three.jpg&w=640' }, servicePages: null },
      { id: 'c5', userId: 'ben', label: 'other', slug: 'ben-old', archivedAt: day(2), settings: { heroImageUrl: '/api/visual-media/arch-free' }, servicePages: null },
    );

    deletedPaths.length = 0;
    for (const [id, path] of specs.slice(0, 4)) {
      const out = await mediaDelete(id);
      assert.equal(out.status, 409, id);
      assert.deepEqual(deletedPaths, [], `${id} must not call deleteFile`);
      assert(files.has(path), `${id} file must remain`);
      assert(tables.visualBuilderAsset.some(item => item.id === id), `${id} row must remain`);
    }

    const free = await mediaDelete('arch-free');
    assert.deepEqual(free, { status: 200, body: { ok: true } });
    assert.deepEqual(deletedPaths, ['my folder/free four.jpg']);
    assert(!files.has('my folder/free four.jpg'));
    assert(!tables.visualBuilderAsset.some(item => item.id === 'arch-free'));
  }],
];

(async () => {
  let failed = 0;
  for (const [name, run] of checks) {
    if (only && !name.startsWith(only)) continue;
    for (const table of Object.keys(tables)) tables[table] = table === 'user' ? tables[table] : [];
    failOn(null); admin = true; storage.away = false; files.clear(); deletedPaths.length = 0; sql.length = 0;
    try { await run(); console.log(`ok      ${name}`); } catch (e) { failed += 1; console.log(`FAILED  ${name}\n        ${e instanceof Error ? e.message : e}`); if (process.env.SHOW) console.error(e); }
  }
  if (failed) process.exit(1);
  console.log('website delete, safety copy, restore and 90 days: ok');
})();
