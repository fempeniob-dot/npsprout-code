import assert from 'node:assert/strict';
import { selectAll, is } from 'css-select';
import { appendChild, removeElement, textContent } from 'domutils';
import { parseDocument } from 'htmlparser2';
import postcss from 'postcss';
import { copyWebsite, type Loader } from '../components/website-builder/move/copy-website';
import { linkFor, mediaSrc, parseStyle } from '../components/website-builder/move/read-page';
import { mergeRules, renameVars, type Rule } from '../components/website-builder/move/styles';
import { renderDocument, validateDocument } from '../lib/visual-builder/render';

// Copying an older website, on made-up pages. There is no browser here, so this file holds just enough
// of one: elements, selectors, clicks and stylesheets. No real practice, person or address.
const ORIGIN = 'https://np.test';

function fakeDocument(html: string, css: string) {
  const tree: any = parseDocument(html), wrapped = new WeakMap<any, any>(), clicks = new Map<string, (button: any) => void>();
  const wrap = (node: any): any => {
    if (!node || node.type === 'root') return null;
    const known = wrapped.get(node);
    if (known) return known;
    const element = node.type === 'tag' || node.type === 'script' || node.type === 'style';
    const made: any = {
      node,
      get nodeType() { return element ? 1 : node.type === 'text' ? 3 : 8; },
      get tagName() { return element ? node.name.toUpperCase() : undefined; },
      namespaceURI: 'http://www.w3.org/1999/xhtml',
      get attributes() { return Object.entries(node.attribs).map(([name, value]) => ({ name, value })); },
      getAttribute: (name: string) => node.attribs[name] ?? null,
      setAttribute: (name: string, value: string) => { node.attribs[name] = String(value); },
      hasAttribute: (name: string) => name in node.attribs,
      get classList() { return String(node.attribs?.class || '').split(/\s+/).filter(Boolean); },
      get childNodes() { return (node.children || []).map(wrap); },
      get children() { return (node.children || []).map(wrap).filter((child: any) => child.nodeType === 1); },
      get parentElement() { return wrap(node.parent); },
      get textContent() { return element ? textContent(node) : node.data; },
      querySelectorAll: (selector: string) => selectAll<any, any>(selector, node.children).map(wrap),
      querySelector: (selector: string) => wrap(selectAll<any, any>(selector, node.children)[0]),
      closest: (selector: string) => { let at = node; while (at && at.type !== 'root') { if (is<any, any>(at, selector)) return wrap(at); at = at.parent; } return null; },
      contains: (other: any) => { let at = other?.node; while (at) { if (at === node) return true; at = at.parent; } return false; },
      remove: () => removeElement(node),
      appendChild: (child: any) => appendChild(node, child.node),
      cloneNode: () => wrap(node.cloneNode(true)),
      click: () => clicks.get(node.attribs['aria-label'])?.(made),
      get ownerDocument() { return document; },
    };
    wrapped.set(node, made);
    return made;
  };
  const rulesOf = (container: any): any[] => container.nodes.map((rule: any) => {
    const cssText = rule.toString();
    if (rule.type === 'rule') return { selectorText: rule.selector, cssText };
    if (rule.name === 'font-face') return { cssText };
    if (rule.name === 'keyframes') return { cssText, name: rule.params, cssRules: [] };
    return { cssText, cssRules: rulesOf(rule) };
  });
  const all = (selector: string) => selectAll<any, any>(selector, tree.children).map(wrap);
  const document: any = {
    get body() { return all('body')[0]; },
    querySelectorAll: all,
    querySelector: (selector: string) => all(selector)[0] || null,
    getElementById: (id: string) => all(`[id="${id}"]`)[0] || null,
    styleSheets: [{ href: `${ORIGIN}/_next/static/css/app.css`, cssRules: rulesOf(postcss.parse(css)) }],
  };
  return { document, clicks };
}

const CSS = `:root{--primary:142 60% 30%;--border:200 10% 80%}
.hero{color:hsl(var(--primary))}.hero:hover{color:red}.hero::after{content:''}.unused{color:blue}
.nav{display:flex}
@media (max-width:700px){.nav{display:none}.nav.site_open{display:flex}.nothing-here{display:none}}
@media print{.nothing-at-all{display:none}}
figure{margin:0}
@font-face{font-family:'Willow Sans';src:url(../media/willow.woff2)}
@font-face{font-family:'Never Used';src:url(../media/never.woff2)}
.font_a{font-family:'Willow Sans'}
@keyframes rise{from{opacity:0}to{opacity:1}}
@keyframes unused-turn{to{opacity:1}}
.service-only{letter-spacing:1px}`;

const menu = `<header class="top"><button type="button" aria-label="Open page menu" aria-expanded="false">Menu</button>
<nav class="nav" aria-label="Website pages"><a href="/practice/willow">Home</a><div class="group"><div class="label"><a href="/practice/willow/services">Services</a><button type="button" aria-label="Show Services pages" aria-expanded="false">v</button></div></div></nav></header>`;
const page = (body: string) => `<html><body class="font_a"><div data-app-surface><div class="pmh-site" style="--site-color:#2f6690; font-family:var(--font-body); animation: rise 1s">${menu}${body}<footer><p>Willow Street Psychiatry</p><p>Made with <a href="/practice-websites">NP Sprout</a></p></footer><script>window.x=1</script></div></div><a class="sticky" href="https://booking.example/willow">Book an appointment</a><div data-concierge-widget><button type="button">Chat with us</button></div></body></html>`;
const HOME = page(`<section class="hero" onclick="go()"><h1>Care that listens</h1><a href="#contact">Get in touch</a><a href="https://booking.example/willow" target="_blank">Book</a><img src="/_next/image?url=https%3A%2F%2Fcdn.example%2Foffice.jpg&amp;w=640&amp;q=75" srcset="a 1x" alt="Our office"></section>
<section class="intro"><div><div class="video-box"><div class="video-frame"><iframe src="https://www.loom.com/embed/abc123" title="Welcome"></iframe></div><p>Welcome</p></div></div></section>
<section><h2>Watch and book</h2><iframe src="https://www.youtube-nocookie.com/embed/xyz" title="A talk"></iframe><iframe src="https://calendly.com/willow" title="Appointment scheduling calendar"></iframe></section>
<section><h2>How was your visit?</h2>${Array.from({ length: 11 }, (_, n) => `<button type="button">${n}</button>`).join('')}</section>
<section><form><input type="text" name="website" style="position:absolute;left:-9999px"><div><label>Name *</label><input type="text" required></div><div><label>Email</label><input type="email"></div><div><label>Message *</label><textarea></textarea></div><button type="submit">Send</button></form></section>
<figure><figcaption>Our front door</figcaption></figure>`);
const SERVICES = page(`<section class="service-only"><h1>Medication management</h1><p>Follow-up visits by video.</p><a href="/practice/willow/services?copy=1">This page</a></section>`);

const move = {
  can: true, changes: [], stamp: 's1', name: 'Willow Street Psychiatry', color: '#2f6690',
  pages: [
    { id: 'home', name: 'Home', slug: '', visible: true, seoTitle: 'Willow', description: 'Care by video.', path: '/practice/willow?copy=1' },
    { id: 'services', name: 'Services', slug: 'services', visible: true, seoTitle: '', description: '', path: '/practice/willow/services?copy=1' },
  ],
};
const site = { publicPath: '/practice/willow', move };

let opened = 0, closed = 0;
/** Both buttons behave as the older website's own code does. */
const loader = (pages: Record<string, string>): Loader => async path => {
  const made = fakeDocument(pages[path], CSS);
  made.clicks.set('Open page menu', button => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    made.document.querySelector('nav').setAttribute('class', open ? 'nav site_open' : 'nav');
  });
  made.clicks.set('Show Services pages', button => {
    const open = button.getAttribute('aria-expanded') !== 'true', group = made.document.querySelector('.group');
    button.setAttribute('aria-expanded', String(open));
    if (open) appendChild(group.node, parseDocument('<div class="dropdown"><a href="/practice/willow/services">Medication management</a></div>').children[0]);
    else made.document.querySelector('.dropdown').remove();
  });
  opened += 1;
  return { document: made.document, origin: ORIGIN, close: () => { closed += 1; } };
};
const tick = async () => {};
const good = loader({ '/practice/willow?copy=1': HOME, '/practice/willow/services?copy=1': SERVICES });

async function main() {
  const copy = await copyWebsite(site, { signal: new AbortController().signal, load: good, tick });
  assert.equal(closed, 2, 'every frame is closed');

  // ── The shape is what the server accepts ──
  const saved = validateDocument(JSON.parse(JSON.stringify(copy)));
  assert.deepEqual(saved.project.pages.map(item => [item.id, item.slug, item.visible]), [['home', '', true], ['services', 'services', true]]);
  assert.equal(saved.homePage, 'home'); assert.equal(saved.tokens.primary, '#2f6690'); assert.equal(saved.project.pages[0].description, 'Care by video.');
  const home = JSON.stringify(copy.project.pages[0]), services = JSON.stringify(copy.project.pages[1]), shown = renderDocument(saved, 'home', 'willow', true);
  for (const text of ['Care that listens', 'Our front door', 'Willow Street Psychiatry', 'Book an appointment']) assert.ok(shown.includes(text), text);
  for (const gone of ['loom.com', 'Welcome', 'Made with', 'Chat with us', 'How was your visit?', 'window.x', 'onclick', 'srcset']) assert.ok(!home.includes(gone), gone);
  assert.ok(!home.includes('video-box') && !home.includes('"intro"'), 'no empty box is left where the Loom video was');
  assert.ok(services.includes('Medication management'));

  // ── Links, pictures, frames ──
  assert.ok(home.includes('"href":"page:home"') && home.includes('"href":"page:services"'));
  assert.ok(services.includes('"href":"page:services"'), "a page's own copy address is a link to that page");
  assert.ok(home.includes('"href":"#contact"') && home.includes('"href":"https://booking.example/willow"'));
  assert.ok(home.includes('"src":"https://cdn.example/office.jpg"'));
  assert.ok(home.includes('youtube-nocookie.com/embed/xyz'));
  assert.match(home, /"src":"https:\/\/calendly\.com\/willow","title":"Appointment scheduling calendar","data-vb-booking":"calendar"/);

  // ── Menus still open ──
  assert.match(home, /"aria-label":"Open page menu","aria-expanded":"false","data-vb-toggle":"menu-home-1","data-vb-open-class":"site_open"/);
  assert.match(home, /"aria-label":"Show Services pages","aria-expanded":"false","data-vb-toggle":"menu-home-2"/);
  assert.match(home, /"class":"dropdown","id":"menu-home-2","hidden":""|"id":"menu-home-2","hidden":""/);
  assert.match(shown, /id="menu-home-2"/);
  assert.ok(home.includes('"aria-label":"Website pages","id":"menu-home-1"'));

  // ── The form still sends ──
  for (const name of ['website', 'name', 'email', 'message']) assert.ok(home.includes(`"name":"${name}"`), name);
  assert.ok(home.includes('"aria-label":"Message"'));

  // ── Only the styles in use, in the same order, and nothing that clashes ──
  const css = copy.sourceDesign!.css;
  assert.equal(validateDocument(JSON.parse(JSON.stringify(copy))).sourceDesign!.css.includes('.hero'), true);
  for (const kept of ['.hero', '.hero:hover', '.hero::after', '.nav.site_open', '.service-only', 'Willow Sans', '@keyframes rise', '.font_a']) assert.ok(css.includes(kept), kept);
  for (const gone of ['.unused', 'nothing-here', 'nothing-at-all', 'Never Used', 'unused-turn']) assert.ok(!css.includes(gone), gone);
  assert.ok(css.includes('url("/_next/static/media/willow.woff2")'));
  assert.ok(css.includes('--np-old-primary:142 60% 30%') && css.includes('var(--np-old-primary)') && !/--primary\b/.test(css));
  assert.ok(css.indexOf('.nav{') < css.indexOf('@media (max-width:700px)'), 'order decides which rule wins');
  assert.ok(css.includes(':is(div,span):where([data-vb-was=figure])') && home.includes('"data-vb-was":"figure"'));
  assert.equal(css.split('{').length, css.split('}').length);

  // ── Stopped, too slow, empty or missing: nothing comes out ──
  closed = 0; opened = 0;
  const hangs: Loader = (path, signal) => (path.includes('services') ? new Promise(() => {}) : good(path, signal));
  await assert.rejects(copyWebsite(site, { signal: new AbortController().signal, load: hangs, tick, timeout: 50 }), 'a page that does not load is a failure');
  assert.equal(closed, opened);
  const stopping = new AbortController();
  const stopped = copyWebsite(site, { signal: stopping.signal, load: hangs, tick });
  setTimeout(() => stopping.abort(), 30);
  await assert.rejects(stopped);
  await assert.rejects(copyWebsite(site, { signal: new AbortController().signal, tick, load: loader({ '/practice/willow?copy=1': '<html><body><div data-app-surface></div></body></html>' }) }), 'an empty page');
  await assert.rejects(copyWebsite(site, { signal: new AbortController().signal, tick, load: async () => { throw new Error('404'); } }));

  // ── Small rules ──
  const context = { origin: ORIGIN, publicPath: '/practice/willow', pages: move.pages };
  assert.equal(linkFor('/practice/willow/services#visits', context, () => false), 'page:services#visits');
  assert.equal(linkFor(`${ORIGIN}/practice/willow/`, context, () => false), 'page:home');
  assert.equal(linkFor('#services', context, () => false), 'page:services');
  assert.equal(linkFor('#services', context, () => true), '#services');
  assert.equal(linkFor('tel:5550102000', context, () => false), 'tel:5550102000');
  assert.equal(linkFor('https://other.example/practice/willow', context, () => false), 'https://other.example/practice/willow');
  assert.equal(mediaSrc('/_next/image?url=%2Fapi%2Fvisual-media%2Fa1&w=1&q=1', ORIGIN), '/api/visual-media/a1');
  assert.deepEqual(parseStyle('color: red; background-image:url("data:image/png;base64,AA"); --x: 1'), { color: 'red', 'background-image': 'url("data:image/png;base64,AA")', '--x': '1' });
  assert.equal(renameVars('--primary-foreground:1; --primary:2'), '--primary-foreground:1; --np-old-primary:2');
  const rule = (text: string): Rule => ({ kind: 'style', around: [], text });
  assert.deepEqual(mergeRules([rule('a'), rule('c')], [rule('a'), rule('b'), rule('c'), rule('d')]).map(item => item.text), ['a', 'b', 'c', 'd']);
  console.log('website move: ok'); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
