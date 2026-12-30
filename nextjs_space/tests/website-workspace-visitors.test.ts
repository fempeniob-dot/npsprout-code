import assert from 'node:assert/strict';
import { newDocument } from '../lib/visual-builder/catalog';
import { CALENDAR_NOTE, calendarHost, calendarHosts, renderDocument, validateDocument } from '../lib/visual-builder/render';
import type { Node } from '../lib/visual-builder/types';
import { loadReal, request, store, type Session } from './website-workspace-store.test';

/** What a visitor gets and what the owner sees: marks, booking calendars and photos. Made-up practices only. */
const base = newDocument('Willow Street Psychiatry'), frame = (src: string, more = {}): Node => ({ tagName: 'iframe', attributes: { 'data-vb-booking': 'calendar', title: 'Book a visit', src, ...more } });
const site = (...components: Node[]) => validateDocument(JSON.parse(JSON.stringify({ ...base, homePage: 'home', project: { ...base.project, pages: [
  { id: 'home', slug: '', name: 'Home', visible: true, frames: [{ component: { type: 'wrapper', components: [{ tagName: 'section', vbSection: true, components: [{ type: 'text', tagName: 'p', content: 'Hello' }, ...components] }] } }] },
  { id: 'about', slug: 'about', name: 'About', visible: true, frames: [{ component: { type: 'wrapper', components: [{ tagName: 'section', vbSection: true, components: [{ type: 'text', tagName: 'p', content: 'Sam' }] }] } }] }] } })));
const mark: Node = { tagName: 'span', attributes: { 'data-vb-missing': 'contact' }, content: 'Missing: phone number or email' };
const CAL = 'https://calendar.example.org/embed?a=1&b=2';

// Only a plain https address of another website gets into the frame rule.
assert.equal(calendarHost(CAL), 'calendar.example.org'); assert.equal(calendarHost('https://CAL.Example.org'), 'cal.example.org');
for (const bad of ['http://calendar.example.org', '//calendar.example.org', 'javascript:alert(1)', 'data:text/html,x', 'https://user@calendar.example.org', 'https://calendar.example.org:8443', 'https://*.example.org', "https://a.example.org;script-src 'unsafe-eval'", 'https://a.example.org https://evil.example', 'https://127.0.0.1/x', 'https://2130706433/', 'https://[::1]/', 'https://localhost', 'https://npsprout.com/dashboard', 'https://beta.npsprout.com', 'https://x.abacusai.app', `https://a.example.org/${'x'.repeat(2000)}`, '', null, 5, {}]) assert.equal(calendarHost(bad), null, String(bad).slice(0, 60));

const doc = site(mark, frame(CAL)), visitor = renderDocument(doc, 'home', 'willow'), owner = renderDocument(doc, 'home', 'willow', true);
assert(!/data-vb-missing|Missing: phone/.test(visitor), 'a visitor never gets a mark'); assert.match(owner, /Missing: phone number or email/); assert.match(owner, /\[data-vb-missing\]\{display:inline-block;border:2px dashed #A35A3B/); assert(!visitor.includes('2px dashed #A35A3B'));
assert.match(visitor, /<iframe[^>]*calendar\.example\.org\/embed\?a=1&amp;b=2/); assert.match(visitor, /sandbox="[^"]*allow-forms/); assert(!visitor.includes(CALENDAR_NOTE));
assert(owner.includes(CALENDAR_NOTE)); assert(!owner.includes('calendar.example.org/embed'), 'the preview does not load the calendar');
assert.deepEqual(calendarHosts(visitor), ['calendar.example.org']); assert.deepEqual(calendarHosts(renderDocument(doc, 'about', 'willow')), []);
// Any other frame stays out, and a calendar with a bad address is not shown at all.
const others = renderDocument(site(frame('https://evil.example/x', { 'data-vb-booking': 'other' }), { tagName: 'iframe', attributes: { src: 'https://evil.example/y' } }, frame('https://npsprout.com/dashboard'), frame('https://a.example.org:99/z')), 'home', 'willow');
assert(!/evil\.example|npsprout\.com\/dashboard|a\.example\.org/.test(others)); assert.deepEqual(calendarHosts(others), []); assert(!/data-vb-booking="calendar"/.test(others));
assert.match(renderDocument(site({ tagName: 'iframe', attributes: { src: 'https://www.youtube.com/embed/abc' } }), 'home', 'willow'), /youtube\.com\/embed\/abc/); assert(!/sandbox="[^"]*allow-forms/.test(renderDocument(site({ tagName: 'iframe', attributes: { src: 'https://www.youtube.com/embed/abc' } }), 'home', 'willow')));

const { db, tables } = store({
  user: ['ann', 'ben'].map(id => ({ id, email: `${id}@example.com`, name: 'Sam' })), practiceProfile: [], websiteSettings: [{ id: 'w-ann', userId: 'ann', slug: 'willow' }],
  visualWebsite: [{ id: 'w-ann', userId: 'ann', published: doc, publishedAt: new Date() }],
  visualBuilderAsset: [{ id: 'open', userId: 'ann', isPublic: true, complete: true }, { id: 'closed', userId: 'ann', isPublic: false, complete: true }, { id: 'half', userId: 'ann', isPublic: true, complete: false }].map(item => ({ ...item, websiteId: 'w-ann', cloud_storage_path: `public/uploads/${item.id}.png`, contentType: 'image/png' })),
});
let who: Session = null;
loadReal(db, () => who, {
  '@/lib/s3': { getFileUrl: async (path: string, _type: string, open: boolean) => `https://files.example.com/${path}?${open ? 'open' : 'signed'}`, putObject: async () => {}, deleteFile: async () => {} },
  '@/lib/aws-config': { createS3Client: () => ({ send: async () => ({}) }), getBucketConfig: () => ({ bucketName: 'b', folderPrefix: '' }) }, '@aws-sdk/s3-request-presigner': { getSignedUrl: async () => 'https://files.example.com/upload' },
  '@/lib/ai-team/files': { ownedFile: async () => ({ id: 'f', name: 'door.png', contentType: 'image/png' }), fileBytes: async () => Buffer.from('x'), validateBytes: () => {} },
});
const photo = require('../app/api/visual-media/[id]/route'), page = require('../app/site/visual/[slug]/[[...path]]/route'), upload = require('../app/api/visual-builder/[id]/media/route'), chat = require('../app/api/ai-team/files/[id]/website/route');
const as = (id: string | null) => { who = id ? { user: { id, email: `${id}@example.com` } } : null; };
const open = async (id: string | null, name: string) => { as(id); const response = await photo.GET(request(`/api/visual-media/${name}`), { params: Promise.resolve({ id: name }) }); return { status: response.status, to: response.headers.get('location'), cache: response.headers.get('cache-control'), text: await response.text() }; };

(async () => {
  assert.equal((await open(null, 'open')).to, 'https://files.example.com/public/uploads/open.png?open');
  const own = await open('ann', 'closed'); assert.equal(own.to, 'https://files.example.com/public/uploads/closed.png?signed'); assert.equal(own.cache, 'private, no-store');
  const none = await open('ben', 'not-there'); assert.deepEqual([none.status, none.cache], [404, 'private, no-store']);
  for (const [id, name] of [['ben', 'closed'], [null, 'closed'], ['ben', 'half'], [null, 'half'], ['ann', 'half']] as [string | null, string][]) assert.deepEqual(await open(id, name), none, `${id} ${name}: the same answer as for a photo that does not exist`);

  const visit = async (...path: string[]) => (await page.GET(request('/site/visual/willow'), { params: Promise.resolve({ slug: 'willow', path }) })).headers.get('content-security-policy').split('; ').find((rule: string) => rule.startsWith('frame-src'));
  const usual = 'frame-src https://www.openstreetmap.org https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com';
  assert.equal(await visit(), `${usual} https://calendar.example.org`); assert.equal(await visit('about'), usual, 'only on the page with the calendar');

  // New uploads are not public until they are on the live website.
  as('ann'); const first = await (await upload.POST(request('/x', 'POST', { action: 'init', name: 'a.png', contentType: 'image/png', size: 10 }), { params: Promise.resolve({ id: 'w-ann' }) })).json();
  assert.equal(tables.visualBuilderAsset.find(item => item.id === first.assetId).isPublic, false);
  const second = await (await chat.POST(request('/x', 'POST', { confirmPublic: true, websiteId: 'w-ann' }), { params: Promise.resolve({ id: 'f' }) })).json(); assert.equal(tables.visualBuilderAsset.find(item => item.id === second.asset?.id)?.isPublic, false, JSON.stringify(second));
  console.log('website workspace, marks, calendars and photos: ok');
})().catch(e => { console.error(e); process.exit(1); });
