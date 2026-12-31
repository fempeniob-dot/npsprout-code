import assert from 'node:assert/strict';
import vm from 'node:vm';
import { load } from 'cheerio';
import { newDocument } from '../lib/visual-builder/catalog';
import { renderDocument, validateDocument } from '../lib/visual-builder/render';
import type { Node } from '../lib/visual-builder/types';
import { loadReal, request, store, type Session } from './website-workspace-store.test';

/** Counting on a live website, from the visitor's page to the stored total. The page's own scripts really run. Made-up practices only. */
process.env.AUTH_SECRET = 'made-up-secret-for-this-test';
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/140.0', ADDRESS = '203.0.113.77', SLUG = 'willow-book-care';
const link = (content: string, href: string): Node => ({ type: 'link', tagName: 'a', content, attributes: { href } });
const base = newDocument('Willow Street Psychiatry');
const doc = validateDocument(JSON.parse(JSON.stringify({ ...base, homePage: 'home', project: { ...base.project, pages: [
  { id: 'home', slug: '', name: 'Home', visible: true, frames: [{ component: { type: 'wrapper', components: [{ tagName: 'section', vbSection: true, components: [
    link('Book a visit', 'https://visits.example.com/sam'), link('Call to book', 'tel:+15550102000'), link('Write to book', 'mailto:hello@willow.example'), link('Our services', 'page:services'), link('Appointments', 'page:visits'), link('Book now', 'page:visits'), link('Book', '#'), link('Privacy', 'https://other.example.com/privacy'),
    { type: 'text', tagName: 'p', content: 'Or <a href="https://visits.example.com/sam">schedule online</a> &amp; <a href="https://other.example.com">read more</a>.' },
    { tagName: 'form', components: [{ tagName: 'input', attributes: { name: 'message' } }] }] }] } }] },
  { id: 'services', slug: 'services', name: 'Services', visible: true, frames: [{ component: { type: 'wrapper', components: [{ tagName: 'section', vbSection: true, components: [{ type: 'text', tagName: 'p', content: 'Care' }] }] } }] },
  { id: 'visits', slug: 'appointments', name: 'Appointments', visible: true, frames: [{ component: { type: 'wrapper', components: [{ tagName: 'section', vbSection: true, components: [{ type: 'text', tagName: 'p', content: 'Times' }] }] } }] },
] } })));
const today = new Date(Math.floor(Date.now() / 86_400_000) * 86_400_000), back = (days: number) => new Date(+today - days * 86_400_000);
const { db, tables } = store({
  user: ['ann', 'ben', 'cat', 'dan'].map(id => ({ id, email: `${id}@example.com` })),
  // ann: new and live. ben: older and live. cat: new, taken offline. dan: a moved copy that was never live, the older one is.
  websiteSettings: [['ann', SLUG, true], ['ben', 'ben', true], ['cat', 'cat', false], ['dan', 'dan', true], ['eve', 'eve', false]].map(([id, slug, published]) => ({ id: `w${id}`, userId: id, slug, published })),
  visualWebsite: [['ann', doc, new Date()], ['cat', doc, null], ['dan', null, null]].map(([id, published, publishedAt]) => ({ id: `w${id}`, userId: id, draft: doc, published, publishedAt })),
});
let who: Session = null, authFails = false;
loadReal(db, () => { if (authFails) throw new Error(`sign-in broke for ${ADDRESS}`); return who; });
const page = require('../app/site/visual/[slug]/[[...path]]/route'), { POST } = require('../app/api/website-metrics/collect/route'), { metricToken } = require('../lib/website-metrics');

const visit = async (headers: Record<string, string> = {}, slug = SLUG, path: string[] = []) => { const response = await page.GET(request(`/site/visual/${slug}`, 'GET', undefined, { 'user-agent': BROWSER, ...headers }), { params: Promise.resolve({ slug, path }) }); return { status: response.status, html: await response.text(), rules: response.headers.get('content-security-policy') }; };
const collect = async (body: unknown, headers: Record<string, string> = {}) => (await POST(request('/api/website-metrics/collect', 'POST', body, { 'user-agent': BROWSER, 'x-forwarded-for': ADDRESS, ...headers }))).status as number;
const total = (id: string) => tables.websiteDailyMetric.filter(row => row.websiteSettingsId === `w${id}` && +row.day === +today).map(row => [row.views, row.booking, row.phone, row.contact])[0] ?? null;
const errors: string[] = []; console.error = (...words: unknown[]) => { errors.push(words.map(word => (word instanceof Error ? word.stack : String(word))).join(' ')); };

/** A small browser: runs every script of the page and gives back what was sent. */
type Options = { navigator?: Record<string, unknown>; window?: Record<string, unknown>; document?: Record<string, unknown>; beacon?: 'full' | 'throws' | 'none'; contact?: 'ok' | 'refused' | 'offline' };
function open(html: string, { navigator = {}, window = {}, document: more = {}, beacon, contact = 'ok' }: Options = {}) {
  const $ = load(html), sent: { by: string; body: any }[] = [], requests: string[] = [], listeners: Record<string, { fn: (event: any) => void; options: any }[]> = {};
  const status = { textContent: '', setAttribute() {} }, submits: ((event: any) => Promise<void>)[] = [];
  const form = { dataset: {} as Record<string, string>, elements: [{ name: 'message', value: 'Private words', type: 'text' }], querySelector: () => status, append() {}, setAttribute() {}, removeAttribute() {}, reset() {}, addEventListener: (_: string, fn: any) => { submits.push(fn); } };
  const document = { querySelectorAll: (what: string) => (what === 'form' ? [form] : []), addEventListener: (type: string, fn: any, options: any) => { (listeners[type] ??= []).push({ fn, options }); }, getElementById: () => null, createElement: () => status, ...more };
  const world: any = {
    document, console, setInterval, Date, JSON, addEventListener() {},
    navigator: { ...(beacon === 'none' ? {} : { sendBeacon: (_to: string, body: string) => { if (beacon === 'throws') throw new Error('no'); if (beacon === 'full') return false; sent.push({ by: 'beacon', body: JSON.parse(body) }); return true; } }), ...navigator },
    fetch: async (to: string, options: any) => { requests.push(to); if (to === '/api/website-metrics/collect') { sent.push({ by: `fetch${options.keepalive ? ' keepalive' : ''}`, body: JSON.parse(options.body) }); return { ok: true }; } if (contact === 'offline') throw new Error('offline'); return { ok: contact === 'ok', json: async () => (contact === 'ok' ? { success: true } : { error: 'Too many messages.' }) }; }, ...window,
  };
  world.window = world.parent = world; vm.createContext(world);
  $('script').each((_, item) => { vm.runInContext($(item).html() || '', world); });
  const press = (words: string, { trusted = true } = {}) => {
    const found = $('a').toArray().find(item => $(item).text() === words); assert(found, `no link "${words}"`);
    let stopped = false; const stop = () => { stopped = true; }, target = { closest: () => ({ getAttribute: (name: string) => $(found).attr(name) ?? null }) };
    for (const { fn, options } of listeners.click || []) { assert.equal(options?.passive, true); fn({ isTrusted: trusted, target, preventDefault: stop, stopPropagation: stop, stopImmediatePropagation: stop }); }
    assert.equal(stopped, false, 'a press is never stopped');
  };
  return { sent, requests, status, press, world, fire: (type: string) => listeners[type]?.forEach(({ fn }) => fn({})), submit: () => submits[0]({ preventDefault() {} }), events: () => sent.map(item => item.body.event) };
}
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));

(async () => {
  // Each visit gets a one-time script nonce in CSP and on every inline script tag.
  const first = await visit(), html = first.html, nonceMatch = /script-src 'nonce-([A-Za-z0-9+/=_-]+)'/.exec(first.rules || '');
  assert(nonceMatch, `missing nonce in CSP: ${first.rules}`);
  const nonce = nonceMatch[1], RULES = `default-src 'self'; img-src 'self' https: data:; media-src 'self' https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'nonce-${nonce}'; frame-src https://www.openstreetmap.org https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'`;
  const plain = renderDocument(doc, 'home', SLUG), stripNonce = (s: string) => s.replace(/<script nonce="[A-Za-z0-9+/=_-]+">/g, '<script>');
  assert.equal(first.rules, RULES); assert(!/unsafe-inline/.test(first.rules.split('; ').find(p => p.startsWith('script-src')) || '')); assert.equal((html.match(new RegExp(`<script nonce="${nonce.replace(/[+]/g, '\\+')}">`, 'g')) || []).length, 2); assert(!/<script[^>]+src=/.test(html)); assert(!/cookie|localStorage|sessionStorage|indexedDB|userAgent/.test(html));
  assert.equal(stripNonce(html).replace(/<script>\(\(\)=>\{try\{[\s\S]*?<\/script>/, '').replace(/ data-vb-visit="booking"/g, ''), plain, 'nothing else on the page changes');

  // Who is not counted gets the page without the counter, with its own fresh nonce.
  for (const headers of [{ dnt: '1' }, { 'sec-gpc': '1' }, { 'user-agent': '' }, ...['Googlebot/2.1', 'Mozilla/5.0 HeadlessChrome/140', 'Mozilla/5.0 Chrome-Lighthouse', 'facebookexternalhit/1.1', 'curl/8.0'].map(name => ({ 'user-agent': name }))] as Record<string, string>[]) { const out = await visit(headers); assert.equal(stripNonce(out.html), plain, JSON.stringify(headers)); assert.match(out.rules || '', /script-src 'nonce-[A-Za-z0-9+/=_-]+'/); assert(!out.rules?.includes(nonce), 'each request gets a fresh nonce'); }
  who = { user: { id: 'ann', email: 'ann@example.com' } }; assert.equal(stripNonce((await visit()).html), plain, 'the owner is not counted');
  who = { user: { id: 'ben', email: 'ben@example.com' } }; assert.notEqual(stripNonce((await visit()).html), plain, 'another member is a visitor'); who = null;
  authFails = true; assert.equal(stripNonce((await visit()).html), plain, 'when counting breaks, the page works'); authFails = false;
  assert(!renderDocument(doc, 'home', SLUG, true).includes('website-metrics'), 'a preview has no counter');
  const offline = await visit({}, 'cat'); assert.equal(offline.status, 404); assert(!offline.html.includes('website-metrics'));

  // In the browser.
  const seen = open(html); assert.deepEqual(seen.events(), ['views']); assert.deepEqual(seen.requests, [], 'a beacon, so nothing waits');
  const kind = (words: string) => { const one = open(html); one.press(words); return one.events()[1] ?? null; };
  for (const [words, want] of [['Book a visit', 'booking'], ['Book now', 'booking'], ['schedule online', 'booking'], ['Call to book', 'phone'], ['Write to book', null], ['Our services', null], ['Appointments', null], ['Book', null], ['Privacy', null], ['read more', null]] as const) assert.equal(kind(words), want, words);
  seen.press('Call to book', { trusted: false }); assert.equal(seen.sent.length, 1, 'a script is not a press'); seen.press('Call to book'); seen.press('Call to book'); assert.deepEqual(seen.events(), ['views', 'phone'], 'a double press is one'); await wait(820); seen.press('Call to book'); assert.equal(seen.sent.length, 3);
  for (const options of [{ navigator: { doNotTrack: '1' } }, { navigator: { doNotTrack: 'yes' } }, { window: { doNotTrack: '1' } }, { navigator: { globalPrivacyControl: true } }, { navigator: { webdriver: true } }] as Options[]) { const one = open(html, options); one.press('Call to book'); await one.submit(); assert.deepEqual(one.sent, [], JSON.stringify(options)); }
  for (const beacon of ['full', 'none'] as const) assert.deepEqual(open(html, { beacon }).sent.map(item => item.by), ['fetch keepalive']);
  const broken = open(html, { beacon: 'throws' }); broken.press('Book a visit'); await broken.submit(); assert.equal(broken.status.textContent, 'Thank you. Your message has been received.');
  const early = open(html, { document: { prerendering: true } }); assert.deepEqual(early.sent, [], 'loaded ahead, not seen yet'); early.fire('prerenderingchange'); assert.deepEqual(early.events(), ['views']);

  // A message counts after the server said it was sent. What was typed is not in it.
  const wrote = open(html); await wrote.submit(); assert.deepEqual(wrote.events(), ['views', 'contact']); assert.deepEqual(wrote.requests, ['/api/website-contact']); assert(!JSON.stringify(wrote.sent).includes('Private words')); assert.deepEqual(Object.keys(wrote.sent[1].body).sort(), ['event', 'token']);
  for (const contact of ['refused', 'offline'] as const) { const one = open(html, { contact }); await one.submit(); assert.deepEqual(one.events(), ['views'], contact); assert.equal(one.status.textContent, contact === 'refused' ? 'Too many messages.' : 'offline'); }

  // On the server: the messages of the page really add up.
  for (const { body } of [...wrote.sent, ...seen.sent]) assert.equal(await collect(body), 204);
  assert.deepEqual(total('ann'), [2, 0, 2, 1]); assert.equal(tables.websiteDailyMetric.length, 1, 'one row a day');
  const token = wrote.sent[0].body.token, before = JSON.stringify(tables.websiteDailyMetric);
  for (const [headers, status] of [[{ dnt: '1' }, 204], [{ 'sec-gpc': '1' }, 204], [{ 'user-agent': 'Googlebot/2.1' }, 204], [{ origin: 'https://evil.example' }, 403], [{ origin: '' }, 403], [{ origin: 'null' }, 400]] as [Record<string, string>, number][]) assert.equal(await collect({ token, event: 'views' }, headers), status, JSON.stringify(headers));
  const [id, day, sign] = token.split('.');
  for (const body of [{}, null, [], 'x', '', { token, event: 'constructor' }, { token, event: 'id' }, { token, event: ['views'] }, { token: `${id}.${day}.${'0'.repeat(64)}`, event: 'views' }, { token: `wben.${day}.${sign}`, event: 'views' }, { token: metricToken('wann', Date.now() - 2 * 86_400_000), event: 'views' }, { token: metricToken('wann', Date.now() + 86_400_000), event: 'views' }, { token: 5, event: 'views' }]) assert.equal(await collect(body), 400, JSON.stringify(body));
  assert.equal(await collect({ token, event: 'views', more: 'x'.repeat(1500) }), 413);
  const { NextRequest } = require('next/server'), endless = new NextRequest('https://npsprout.com/api/website-metrics/collect', { method: 'POST', duplex: 'half', headers: { host: 'npsprout.com', origin: 'https://npsprout.com', 'user-agent': BROWSER }, body: new ReadableStream({ pull: controller => controller.enqueue(new Uint8Array(1000)) }) }); assert.equal((await POST(endless)).status, 413, 'stops reading by itself');
  // Live at that moment, not when the page was opened.
  for (const website of ['wcat', 'weve', 'wnobody']) assert.equal(await collect({ token: metricToken(website), event: 'views' }), 404, website);
  const visual = tables.visualWebsite[0], at = visual.publishedAt; visual.publishedAt = null; assert.equal(await collect({ token, event: 'views' }), 404, 'taken offline a moment ago'); visual.publishedAt = at;
  assert.equal(JSON.stringify(tables.websiteDailyMetric), before, 'nothing above made or changed a row');

  // Older websites count as before, also next to a copy that was never live.
  for (const website of ['ben', 'dan']) { for (const event of ['views', 'booking', 'phone', 'contact']) assert.equal(await collect({ token: metricToken(`w${website}`), event }), 204); assert.deepEqual(total(website), [1, 1, 1, 1]); }

  // Totals older than 90 days go, and only for this website.
  for (const [website, days] of [['wann', 90], ['wann', 89], ['wben', 90]] as const) tables.websiteDailyMetric.push({ id: `${website}${days}`, websiteSettingsId: website, day: back(days), views: 1, booking: 0, phone: 0, contact: 0 });
  assert.equal(await collect({ token, event: 'views' }), 204); assert.deepEqual(['wann90', 'wann89', 'wben90'].map(name => tables.websiteDailyMetric.some(row => row.id === name)), [false, true, true]);

  // Neither the rows nor the log hold anything about a visitor.
  const kept = JSON.stringify(tables.websiteDailyMetric); for (const secret of [ADDRESS, 'Firefox', 'Private words']) { assert(!kept.includes(secret)); assert(!errors.join('\n').includes(secret), errors.join('\n')); }
  assert(errors.length > 0, 'the failures above were written down'); assert.deepEqual([...new Set(tables.websiteDailyMetric.flatMap(row => Object.keys(row)))].sort(), ['booking', 'contact', 'createdAt', 'day', 'id', 'phone', 'updatedAt', 'views', 'websiteSettingsId']);
  console.log('website visits: ok');
})().catch(e => { process.stderr.write(`${e?.stack || e}\n`); process.exit(1); });
