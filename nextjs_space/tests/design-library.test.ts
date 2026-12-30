import assert from 'node:assert/strict';
import { DESIGNS, designPage, designSection, findDesign, planProblems, type PlannedSection } from '../lib/visual-builder/design-library';
import { DESIGN_FONTS, DESIGN_STYLES, FINISHES, contrast, findFinish, findStyle, fontUrl, pairColor, styleTokens } from '../lib/visual-builder/design-styles';
import { art, withArt, withoutArt } from '../lib/visual-builder/design-art';
import { DESIGN_CSS } from '../lib/visual-builder/design-css';
import { cleanNode, renderDocument, validateDocument } from '../lib/visual-builder/render';
import { DEFAULT_TOKENS, freshIds, walk, type Node } from '../lib/visual-builder/types';
import { newDocument } from '../lib/visual-builder/catalog';
import { DESIGN_WORKFLOW, GUIDES, findGuide } from '../lib/visual-builder/design-guide';

const doc = (nodes: Node[], tokens: Record<string, string>) => validateDocument({ version: 1, name: 'Test', homePage: 'home', context: {}, tokens: { ...DEFAULT_TOKENS, ...tokens }, reusable: [], project: { pages: [{ id: 'home', name: 'Home', slug: '', visible: true, frames: [{ component: { type: 'wrapper', components: nodes } }] }], styles: [] } });
const items = (n: number) => Array.from({ length: n }, (_, i) => ({ title: `Item ${i + 1}`, text: 'A short line.' }));
const full = (id: string): PlannedSection => { const d = findDesign(id)!; return { design: id, headline: 'Care that listens', text: 'First part.\n\nSecond part.', note: 'Small note.', person: { name: 'Jo Reyes', role: 'PMHNP-BC' }, photo: { url: '/api/visual-media/a', alt: 'Jo Reyes' }, items: items(Math.max(d.items?.[0] || 0, 3)) }; };

// The library is complete: 25 sections, 9 styles, 7 finishes.
assert.equal(DESIGNS.length, 25); assert.equal(new Set(DESIGNS.map((d) => d.id)).size, 25);
for (const group of ['Header', 'Opening', 'Facts', 'Services', 'About', 'Steps', 'Trust', 'Questions', 'Closing', 'Footer']) assert(DESIGNS.some((d) => d.group === group), group);
assert.equal(DESIGN_STYLES.length, 9); assert.equal(FINISHES.length, 7);

// Every section survives saving in every style, with and without words and photos.
let built = 0;
for (const style of DESIGN_STYLES) {
  const tokens = styleTokens(style);
  for (const d of DESIGNS) for (const content of [{}, full(d.id)]) {
    const node = designSection(d.id, content, { tokens, site: { practice: 'Test Practice', phone: '(512) 555-0142', book: { href: 'https://example.com/book' } }, nav: [{ label: 'About', href: '#about' }] });
    const saved = doc([node], tokens), page = renderDocument(saved, 'home', 'x', true);
    assert(!/<script[^>]*src|javascript:/i.test(page.replace(/<script>[\s\S]*?<\/script>/g, '')), d.id);
    assert(page.includes('class="vbd '), `${d.id} keeps its look after saving`);
    assert.equal(/goes? here/.test(JSON.stringify(node)), !Object.keys(content).length && !['Header', 'Footer'].includes(d.group), `${d.id}: sample words only when the words are missing`);
    built++;
  }
}
// Artwork is small, uses the website's own colors, and can stay out of AI requests.
for (const style of DESIGN_STYLES) for (const slot of ['panel', 'wide', 'edge'] as const) { const a = art(style.id, slot, 2); assert(JSON.stringify(a).length < 24_000, `${style.id} ${slot} is small`); assert(!/#[0-9a-f]{3,6}/i.test(JSON.stringify(a)), 'artwork has no fixed colors'); assert.deepEqual(art(style.id, slot, 2), a, 'the same drawing every time'); }
const hero = designSection('hero-split', {}, { tokens: styleTokens(DESIGN_STYLES[1]) }), light = withoutArt(hero);
assert(JSON.stringify(light).length < JSON.stringify(hero).length / 2); assert.deepEqual(withArt(light, 'open-water'), hero);

// Readable colors in every style, also with a brand color, a matching button and gradients.
const PAIRS: [string, string, number][] = [['text', 'background', 7], ['text', 'surface', 7], ['text', 'tint', 7], ['secondary', 'tint', 7], ['muted', 'background', 4.5], ['muted', 'surface', 4.5], ['on-dark', 'secondary', 7], ['soft-dark', 'secondary', 4.5], ['on-primary', 'primary', 4.5], ['on-button-deep', 'button-deep', 4.5], ['button-deep', 'secondary', 3]];
let pairs = 0;
for (const style of DESIGN_STYLES) for (const main of [undefined, '#6B4FA0', '#00A99D', '#F4B400', '#8B0000', '#1E88E5', '#111111', '#EEEEEE']) for (const button of [undefined, 'opposite', 'neighbor', 'same', '#FFD700']) for (const gradient of [undefined, true, false]) {
  const t = styleTokens(style, { main, button, gradient });
  for (const [a, b, goal] of PAIRS) { pairs++; assert(contrast(t[a], t[b]) >= goal, `${style.id} ${main} ${button}: ${a} on ${b}`); }
  for (const c of t.wash.match(/#[0-9A-F]{6}/gi)!) { pairs++; assert(contrast(t.text, c) >= 7, `${style.id} ${main} gradient`); }
  for (const c of t['wash-deep'].match(/#[0-9A-F]{6}/gi)!) { pairs++; assert(contrast(t['soft-dark'], c) >= 4.5, `${style.id} ${main} dark gradient`); }
  assert.equal(/gradient/.test(t.wash), gradient ?? !!style.wash);
}
assert.throws(() => styleTokens(DESIGN_STYLES[0], { main: 'red;}' })); assert.throws(() => styleTokens(DESIGN_STYLES[0], { button: 'url(x)' }));
assert.match(pairColor('#1E88E5', 'opposite'), /^#[0-9A-F]{6}$/);
assert.equal(findStyle('Full Bloom')!.id, 'full-bloom'); assert.equal(findStyle('nope'), undefined);
for (const [said, id] of [['glassmorphism', 'glass'], ['frosted', 'glass'], ['neumorphism', 'soft'], ['claymorphism', 'clay'], ['neubrutalism', 'bold'], ['clean', 'minimal'], ['material', 'lifted']]) assert.equal(findFinish(said)!.id, id, said);

// A plain, boring plan is refused with a reason. A good plan gets a header, footer, menu and changing backgrounds.
const plan = (...ids: string[]) => ids.map(full);
assert.deepEqual(planProblems(plan('hero-split', 'facts-bar', 'signs-list', 'service-mosaic', 'about-story', 'steps-row', 'questions-split', 'closing-band')), []);
for (const [bad, why] of [[plan('facts-bar', 'signs-list', 'service-index', 'about-story', 'closing-band'), /hero/], [plan('hero-split', 'about-portrait', 'signs-list', 'steps-row', 'closing-band'), /same layout/], [plan('hero-words', 'signs-list', 'service-index', 'service-index', 'closing-details'), /twice/], [plan('hero-words', 'signs-list', 'service-index', 'about-story', 'steps-row'), /closing/], [[{ design: 'hero-words', headline: 'One two three four five six seven eight' }], /headline has 8 words/], [[{ design: 'service-mosaic', headline: 'x', items: items(1) }], /3 to 6 items/]] as [PlannedSection[], RegExp][]) assert(planProblems(bad).some((p) => why.test(p)), `${why}: ${planProblems(bad)}`);
const tokens = styleTokens(DESIGN_STYLES[0]), page = designPage(plan('hero-split', 'signs-list', 'service-index', 'about-story', 'closing-band'), { practice: 'P' }, tokens);
assert.equal(page[0].tagName, 'header'); assert.equal(page.at(-1)!.tagName, 'footer');
const grounds = page.slice(1, -1).map((n) => (n.classes as string[])[1]); grounds.forEach((g, i) => assert.notEqual(g, grounds[i - 1], 'neighbors never share a background'));
const all: string[] = [], links: string[] = []; page.forEach((n) => walk(n, (x) => { if (x.attributes?.id) all.push(String(x.attributes.id)); const h = String(x.attributes?.href || ''); if (/^#./.test(h) && h !== '#contact') links.push(h.slice(1)); }));
assert.equal(new Set(all).size, all.length, 'no ID twice'); for (const l of links) assert(all.includes(l), `menu link #${l} exists`);

// A copied header opens its own menu.
const copy = freshIds(designSection('header-bar')); let toggle = '', menu = ''; walk(copy, (n) => { if (n.attributes?.['data-vb-toggle']) toggle = String(n.attributes['data-vb-toggle']); if (n.tagName === 'nav') menu = String(n.attributes!.id); }); assert(toggle && toggle === menu && toggle !== 'site-menu');

// Visitors: only the fonts in use, a main area, and nothing extra on websites without designed sections.
const shown = renderDocument(doc(page, tokens), 'home', 'x'); assert(/family=Bricolage\+Grotesque/.test(shown) && !/family=(Inter|Lora|Outfit)/.test(shown)); assert(shown.includes('<main id="main-content">') && shown.includes('Skip to main content'));
const old = renderDocument(newDocument('Old'), 'home', 'x'); assert(!old.includes('.vbd') && !old.includes('main-content'), 'older websites are untouched'); assert(!old.includes('fonts.googleapis.com'), 'no fonts loaded when none are used');
assert(DESIGN_FONTS.every((f) => fontUrl(f).startsWith('https://fonts.googleapis.com/css2?family='))); assert.equal(fontUrl('Georgia, serif'), '');
assert(!/<|expression|javascript|@import/i.test(DESIGN_CSS)); assert.deepEqual(cleanNode(page[1]).classes, page[1].classes);
// Clicking Sections > Designed has the same 25, and the guides answer by number, name or word.
assert.equal(GUIDES.length, 14); assert.match(DESIGN_WORKFLOW, /Never publish without approval/); for (const [ask, id] of [['5', 'color'], ['guide 6', 'gradients'], ['frosted glass', 'finishes'], ['first screen', 'first-screen'], ['score', 'score'], ['words', 'words'], ['14', 'website-checkup'], ['website checkup', 'website-checkup'], ['broken', 'website-checkup']]) assert.equal(findGuide(ask)?.id, id, ask); assert.equal(findGuide('zzz'), undefined);
console.log(`PASS design library: 25 sections x 9 styles (${built} saved pages), 7 finishes, ${pairs} readable color pairs.`);
