import assert from 'node:assert/strict';
import { sampleSite } from './fixtures/website-memory';
import { loadReal, request, store, type Session } from './website-workspace-store.test';

/** GET /api/website-workspace, the move offer and the page for an older draft. Made-up practices only. */
const person = (id: string, more = {}) => ({ id, email: `${id}@example.com`, name: 'Sam Rivera', firstName: 'Sam', lastName: 'Rivera', plan: 'PRO', ...more });
const practice = (userId: string, more = {}) => ({ userId, practiceName: 'Willow Street Psychiatry', specialties: ['Anxiety'], credentials: ['PMHNP-BC'], phone: '(555) 010-2000', contactEmail: 'hello@willow.example', bookingLink: null, ...more });
const older = (userId: string, more = {}) => ({ id: `w-${userId}`, userId, slug: `slug-${userId}`, published: false, publishedAt: null, publishedContent: null, siteVersion: 1, siteDocument: null, publishedSiteDocument: null, siteArchitecture: null, builderHtml: null, heroTitle: null, aboutContent: null, servicesContent: null, enabledSections: [], primaryColor: '#6B46C1', ...more });
const started = { heroTitle: 'Care that listens', heroSubtitle: 'Psychiatric care for adults.', aboutContent: 'Sam grew up in Austin.', servicesContent: 'Medication visits' };
const loom = { id: 'v', host: 'loom', embedUrl: 'https://www.loom.com/embed/abc', after: 'about' };
const draft = sampleSite();
const { db, tables, writes } = store({
  user: ['new', 'bare', 'draft', 'older', 'ready', 'moved', 'empty', 'full'].map(id => person(id)),
  practiceProfile: ['new', 'draft', 'older', 'ready', 'moved', 'empty', 'full'].map(id => practice(id)),
  websiteSettings: [older('draft', started), older('older', { ...started, published: true, publishedAt: new Date(), publishedContent: { ...started, primaryColor: '#abc', videoBlocks: [loom] }, heroTitle: 'A newer headline' }), older('ready'), older('moved', { ...started, published: true }), older('empty'),
    older('full', { ...started, published: true })],
  servicePage: [{ id: 's1', websiteSettingsId: 'w-older', title: 'Medication visits', slug: 'medication-visits', content: 'What a visit is like.', sortOrder: 1, published: true }, { id: 's2', websiteSettingsId: 'w-older', title: 'Hidden', slug: 'hidden', content: 'x', sortOrder: 2, published: false },
    { id: 's3', websiteSettingsId: 'w-draft', title: 'Evaluations', slug: 'evaluations', content: 'A first visit.', sortOrder: 1, published: true }, { id: 's4', websiteSettingsId: 'w-full', title: 'Odd', slug: 'Not_A_Slug', content: 'x', sortOrder: 1, published: true }],
  visualWebsite: [{ id: 'w-ready', userId: 'ready', draft, revision: 4, published: null, publishedRevision: null, publishedAt: null, publishedVersionId: null }, { id: 'w-moved', userId: 'moved', draft, revision: 1, published: null, publishedRevision: null, publishedAt: null, publishedVersionId: null }],
  visualWebsiteRevision: [{ id: 'r1', websiteId: 'w-moved', reason: 'Moved from your older website', document: draft }],
  adminConfig: [{ id: 'c', key: 'website_moved:w-moved', value: { checks: [{ page: 'Home', text: 'a picture was not copied.' }], closed: false } }],
});
let who: Session = null;
class Gone extends Error {}
let unreadable = false;
loadReal(new Proxy(db, { get(target, key) {
  if (key === 'adminConfig' && unreadable) throw new Error('settings unavailable');
  return target[key];
} }), () => who, { 'next/navigation': { notFound: () => { throw new Gone('404'); }, redirect: () => { throw new Error('redirect'); } }, '@/lib/np-inbox/mailbox': { getPublicPracticeEmail: async () => 'willow@inbox.example' }, '@/components/public-site-view': { PublicSiteView: 'older-site' }, '@/components/service-page-view': { ServicePageView: 'older-service' } });
const { GET } = require('../app/api/website-workspace/route'), page = require('../app/site-preview/older/[[...page]]/page');
const signIn = (id: string | null) => { who = id ? { user: { id, email: `${id}@example.com` } } : null; };
const get = async (id: string | null, query = '') => { signIn(id); const response = await GET(request(`/api/website-workspace${query}`)); return { status: response.status, cache: response.headers.get('cache-control'), body: await response.json() }; };
const open = async (id: string | null, ...path: string[]) => { signIn(id); return page.default({ params: Promise.resolve({ page: path.length ? path : undefined }) }); };

(async () => {
  assert.equal((await get(null)).status, 401);

  // No website: ready to start, or not.
  let { body } = await get('new');
  assert.equal(body.state, 'none'); assert.equal(body.start.enough, true); assert.equal(body.start.looks.length, 9); assert.deepEqual(body.start.questions.map((item: any) => item.id), ['voice', 'button'], 'only what the Practice Information does not say'); assert.equal(body.start.making, undefined);
  assert.equal((await get('bare')).body.start.enough, false);
  assert.equal((await get('empty')).body.state, 'none', 'a settings row with only an address is not a website');

  // An older website that is live: its live pages, and what the copy leaves out.
  let answer = await get('older'); body = answer.body;
  assert.equal(answer.cache, 'private, no-store');
  assert.equal(body.state, 'older'); assert.equal(body.live, true); assert.equal(body.publicPath, '/practice/slug-older'); assert.equal(body.websiteId, 'w-older');
  assert.equal(body.move.can, true); assert.equal(body.move.color, '#aabbcc'); assert.equal(body.move.name, 'Willow Street Psychiatry');
  assert.deepEqual(body.move.pages.map((item: any) => [item.slug, item.path]), [['', '/practice/slug-older'], ['medication-visits', '/practice/slug-older/medication-visits']]);
  assert.deepEqual(body.move.changes, ['The Loom video on Home is not copied.', 'Changes you saved but did not put live are not copied.', 'Some parts may look different. You can compare before you put it live.']);

  // The stamp follows what is copied, not every write to the row.
  const { stamp } = body.move, row = tables.websiteSettings.find(item => item.id === 'w-older');
  row.updatedAt = new Date(0); row.customDomainCheckedAt = new Date(); assert.equal((await get('older')).body.move.stamp, stamp);
  row.publishedContent = { ...row.publishedContent, heroTitle: 'Something else' }; assert.notEqual((await get('older')).body.move.stamp, stamp);
  assert.equal((await get('full')).body.move.can, false, 'an address the new builder cannot keep');

  // Never live: the page for its owner.
  body = (await get('draft')).body;
  assert.equal(body.live, false); assert.deepEqual(body.move.pages.map((item: any) => item.path), ['/site-preview/older', '/site-preview/older/evaluations']); assert.deepEqual(body.move.changes, ['Some parts may look different. You can compare before you put it live.']);
  let seen = await open('draft'); assert.equal(seen.type, 'older-site'); assert.equal(seen.props.settings.heroTitle, 'Care that listens'); assert.equal(seen.props.trackingToken, null); assert.equal(seen.props.settings.contactEmail, 'willow@inbox.example');
  seen = await open('draft', 'evaluations'); assert.equal(seen.type, 'older-service'); assert.equal(seen.props.page.title, 'Evaluations');
  for (const [id, ...path] of [[null], ['new'], ['empty'], ['older'], ['draft', 'unknown'], ['draft', 'evaluations', 'more']] as [string | null, ...string[]][]) await assert.rejects(open(id, ...path), Gone, `${id} ${path}`);
  assert.deepEqual(page.metadata.robots, { index: false, follow: false });
  const draftRow = tables.websiteSettings.find(item => item.id === 'w-draft'), kept = { ...draftRow };
  Object.assign(draftRow, { heroTitle: null, aboutContent: null, servicesContent: null, builderHtml: '<div class="sprout-section"><h1>Hello</h1><script>steal()</script></div>' });
  seen = await open('draft'); assert.match(seen.props.dangerouslySetInnerHTML.__html, /Hello/); assert.doesNotMatch(seen.props.dangerouslySetInnerHTML.__html, /script|steal/); Object.assign(draftRow, kept);

  // A draft in this builder.
  body = (await get('ready')).body;
  assert.equal(body.state, 'ready'); assert.equal(body.live, false); assert.equal(body.first, true); assert.equal(body.revision, 4); assert.deepEqual(body.pages, [{ id: 'home', name: 'Home', slug: '' }, { id: 'about', name: 'About', slug: 'about' }]);
  assert.deepEqual(body.missing, ['name', 'contact'], 'the same answer as the check-up'); assert.equal(body.moved, undefined);
  const same = `?pageId=home&since=${encodeURIComponent(`${body.stamp}:home`)}`;
  assert.deepEqual((await get('ready', same)).body, { unchanged: true });
  tables.practiceProfile.find(item => item.userId === 'ready').phone = null; assert.equal((await get('ready', same)).body.state, 'ready', 'new practice details give a new answer');
  tables.websiteSettings.find(item => item.id === 'w-ready').slug = 'new-address'; assert.equal((await get('ready')).body.publicPath, '/practice/new-address');

  // A moved copy: nothing is missing, and the older website is still what visitors see.
  body = (await get('moved')).body;
  assert.deepEqual(body.missing, []); assert.deepEqual(body.moved, { olderLive: true, checks: [{ page: 'Home', text: 'a picture was not copied.' }], closed: false });

  // Only a complete recent cleanup and an explicit boolean switch expose the choice.
  const clock = Date.now, now = clock(), limit = 3 * 86_400_000;
  Date.now = () => now;
  try {
    const hidden = async () => assert.deepEqual((await get('older')).body, baseline.body);
    const baseline = await get('older');
    assert(!('startNew' in baseline.body));
    const setting = { key: 'website_start_new', value: false as unknown };
    const run = (value: string) => ({ key: 'website_archive_cleanup', value, label: 'Last complete cleanup: ' + value });
    const iso = (age: number) => new Date(now - age).toISOString();
    const marker = run(iso(0));
    tables.adminConfig.push(marker);
    await hidden();
    tables.adminConfig.push(setting);
    await hidden();
    setting.value = 'true';
    await hidden();
    setting.value = true;
    tables.adminConfig.splice(tables.adminConfig.indexOf(marker), 1);
    await hidden();
    tables.adminConfig.push(marker);
    for (const value of ['invalid', iso(0).slice(0, 10), iso(-1), iso(limit), iso(limit + 1)]) {
      Object.assign(marker, run(value));
      await hidden();
    }
    marker.value = iso(0); // Admin config can edit value and updatedAt, but cannot change the job's label.
    await hidden();
    Object.assign(marker, run(iso(limit - 1)));
    unreadable = true;
    await hidden();
    unreadable = false;
    assert.deepEqual((await get('older')).body, { ...baseline.body, startNew: { reviews: false } });
    for (const id of ['ready', 'new']) assert(!('startNew' in (await get(id)).body));
    for (const id of ['full', 'draft']) assert.deepEqual((await get(id)).body.startNew, { reviews: false });

    const quote = 'Unique fixture text for the review flag';
    const content = row.publishedContent;
    content.testimonials = [{ name: 'Fixture', quote }];
    content.enabledSections = ['testimonials'];
    const visible = (await get('older')).body;
    assert.deepEqual(visible.startNew, { reviews: true });
    assert(!JSON.stringify(visible).includes(quote));
    content.enabledSections = ['hero'];
    assert.deepEqual((await get('older')).body.startNew, { reviews: false });
    content.enabledSections = ['testimonials'];
    content.testimonials = require('../lib/website-templates').WEBSITE_TEMPLATES.find((item: any) => item.testimonials?.length).testimonials;
    assert.deepEqual((await get('older')).body.startNew, { reviews: false });
  } finally { Date.now = clock; unreadable = false; }

  // Was live, then taken offline: not the first time any more.
  Object.assign(tables.visualWebsite[0], { published: draft }); body = (await get('ready')).body; assert.equal(body.first, false); assert.equal(body.live, false); assert.deepEqual(body.missing, []); assert.deepEqual(body.changes, []);
  assert.deepEqual(writes, [], 'reading writes nothing');
  console.log('website workspace, reading and the move offer: ok');
})().catch(e => { console.error(e); process.exit(1); });
