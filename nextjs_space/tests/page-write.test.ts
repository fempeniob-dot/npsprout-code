import assert from 'node:assert/strict';
import test from 'node:test';
import { applyChanges, codeRules, outline, revert, sectionsOf, WebsiteChangesSchema } from '../lib/visual-builder/edit';
import { renderDocument, validateDocument } from '../lib/visual-builder/render';
import { factsFrom } from '../lib/website-start/facts';
import { buildDraft } from '../lib/website-start/pages';

// Webster writes whole pages. Made-up practice.
const facts = factsFrom({ name: 'Robin Vale' }, { credentials: ['PMHNP-BC'], specialties: ['Anxiety', 'ADHD'], phone: '512-555-0142' });
const site = () => buildDraft(facts, { look: 'open-water', answers: [] });
const change = (document: any, list: unknown[], context = {}) => { const done = applyChanges(document, WebsiteChangesSchema.parse(list), context); return { ...done, document: validateDocument(JSON.parse(JSON.stringify(done.document))) }; };
const home = (document: any) => document.project.pages.find((page: any) => page.id === document.homePage);
const PAGE = `<section class="mist-hero" id="top"><h1>Fog lifts slowly here</h1><p>Anxiety and ADHD care with Robin Vale.</p><a class="go" href="tel:+15125550142">Call the office</a><svg viewBox="0 0 9 9"><circle cx="4" cy="4" r="3"/></svg></section><section class="facts"><h2>Good to know</h2><p>Call 512-555-0142.</p><np-form></np-form></section>`;

test('a whole page is rewritten in one step, and the menu and footer stay', () => {
  const before = site(), page = home(before), was = sectionsOf(page).length;
  const done = change(before, [{ op: 'write_page', page: 'home', html: PAGE, css: ':root{--primary:#7A1F3D}.mist-hero{min-height:100svh;display:grid;place-items:center;background:conic-gradient(from 45deg,var(--wash),var(--tint))}@keyframes drift{to{transform:translateX(9px)}}.mist-hero svg{animation:drift 14s infinite alternate}' }]);
  const now = home(done.document), shown = renderDocument(done.document, now.id, 'x');
  assert.deepEqual(done.notes, []); assert.deepEqual(done.lines, [`Rewrote the ${page.name} page`]);
  assert.equal(sectionsOf(now).length, 4); assert.ok(was > 4); assert.ok(/<header/.test(shown) && /<footer/.test(shown) && /988/.test(shown));
  assert.equal(done.document.tokens.primary, '#7A1F3D'); assert.ok(shown.includes('conic-gradient') && shown.includes('Fog lifts slowly') && shown.includes('data-vb-form') && shown.includes('<label data-vb-pause'));
  // The parts are ordinary parts: they can be found, changed, moved and undone.
  const seen = outline(done.document, 'home').pages.find(item => item.id === now.id)!, line = seen.contents!.find(item => item.includes('Fog lifts slowly'))!.split(' ')[0];
  const next = change(done.document, [{ op: 'set_text', ref: line, text: 'Fog lifts here' }, { op: 'move_section', ref: seen.sections[1].split(' ')[0], after: seen.sections[2].split(' ')[0] }]);
  assert.ok(renderDocument(next.document, now.id, 'x').includes('Fog lifts here'));
  const back = revert(next.document, next.document, before); assert.deepEqual(JSON.parse(JSON.stringify(back)), JSON.parse(JSON.stringify(before)));
});

test('a new page and the design of the whole website can be written too', () => {
  const done = change(site(), [{ op: 'write_css', css: 'h2{letter-spacing:-.02em;font-family:var(--heading-font)}:root{--heading-font:Fraunces}' }, { op: 'add_page', name: 'First visit', slug: 'first-visit-guide', html: '<section class="a"><h1>Your first visit</h1><p>We talk.</p></section>', css: '.a{padding:3rem}' }]);
  assert.equal(done.document.tokens['heading-font'], 'Fraunces, serif'); assert.ok(done.document.ownCss?.includes('letter-spacing'));
  const page = done.document.project.pages.find((item: any) => item.slug === 'first-visit-guide'), shown = renderDocument(done.document, page!.id, 'x');
  assert.ok(shown.includes('Your first visit') && shown.includes('letter-spacing') && shown.includes('<footer')); assert.ok(renderDocument(done.document, done.document.homePage, 'x').includes('First visit'));
});

test('one part keeps its own CSS to itself, and it can be written again', () => {
  const start = change(site(), [{ op: 'write_page', page: 'home', html: PAGE }]).document, ref = outline(start, 'home').pages[0].sections[1].split(' ')[0];
  const one = change(start, [{ op: 'set_code', ref, css: '&{padding:9rem 1rem}h1{color:#7A1F3D}@media (max-width:700px){&{padding:2rem}}@keyframes in{from{opacity:0}}h1{animation:in 1s}' }]).document;
  const part = sectionsOf(home(one))[1].node, css = one.ownCss!;
  assert.ok(/\.vb-code-1\s*\{/.test(css) && css.includes('9rem') && css.includes('@keyframes in')); assert.equal(codeRules(one, part).length, 1);
  const two = change(one, [{ op: 'set_code', ref, html: '<section><h1>New words</h1><p>Still here.</p></section>', css: '&{padding:1rem}' }]);
  assert.ok(!two.document.ownCss!.includes('9rem') && two.document.ownCss!.includes('1rem')); assert.ok(renderDocument(two.document, home(two.document).id, 'x').includes('New words'));
  assert.equal(two.document.ownCss!.match(/\.vb-code-1/g)!.length, 1);
});

test('hard to read colours are kept and named, never refused', () => {
  const done = change(site(), [{ op: 'write_page', page: 'home', html: PAGE }]).document, ref = outline(done, 'home').pages[0].contents!.find(item => item.includes('Fog lifts'))!.split(' ')[0];
  const pale = change(done, [{ op: 'set_style', ref, style: { color: '#eeeeee', background: '#ffffff', 'mix-blend-mode': 'multiply', 'font-family': 'Sora' } }]);
  assert.ok(pale.notes[0].includes('offer an easier shade')); assert.ok(renderDocument(pale.document, home(pale.document).id, 'x').includes('color:#eeeeee')); assert.ok(renderDocument(pale.document, home(pale.document).id, 'x').includes('family=Sora:'));
});

test('the protections hold: no invented review, no promise, no outside picture, no own script', () => {
  const write = (html: string, context = {}) => () => change(site(), [{ op: 'write_page', page: 'home', html }], context);
  assert.throws(write('<section><h1>A</h1><blockquote>Robin saved me</blockquote></section>'), /real/); assert.doesNotThrow(write('<section><h1>A</h1><blockquote>Robin listens</blockquote></section>', { reviews: ['Robin listens'] }));
  assert.throws(write('<section><h1>We cure anxiety</h1></section>'), /promises/);
  const done = write('<section><h1>A</h1><img src="https://evil.example/a.png" alt="x"><script>steal()</script><p>B</p></section>')();
  assert.equal(done.notes.length, 2); assert.ok(!/evil|steal/.test(JSON.stringify(done.document)));
});

import { compareDocuments } from '../lib/visual-builder/comparison';
import { draftChanges } from '../lib/visual-builder/draft-changes';
import { checkedDocument } from '../lib/visual-builder/revisions';

test('style-only ownCss changes are reported and different CSS rules undo independently', () => {
  const start = change(site(), [{ op: 'write_css', css: '.a{color:#111111}.b{padding:12px}' }]).document;
  const pageEdited = change(start, [{ op: 'write_page', page: 'home', css: '.hero{padding:20px}' }]).document;
  assert.ok(draftChanges(start, pageEdited).some(c => c.part === 'Page design'));
  assert.ok(compareDocuments(start, pageEdited).some(c => c.detail === 'Page CSS changed'));
  const cssOne = change(start, [{ op: 'write_css', css: '.a{color:#222222}.b{padding:12px}' }]).document;
  assert.ok(draftChanges(start, cssOne).some(c => c.part === 'Styles'));
  assert.ok(compareDocuments(start, cssOne).some(c => c.detail === 'Shared CSS changed'));
  const cssTwo = change(cssOne, [{ op: 'write_css', css: '.a{color:#222222}.b{padding:40px}' }]).document;
  const undoneOne = revert(cssTwo, cssOne, start)!;
  assert.ok(undoneOne && undoneOne.ownCss!.includes('#111111') && undoneOne.ownCss!.includes('40px'), 'keeps later change to .b when undoing .a');
  const conflict = change(cssOne, [{ op: 'write_css', css: '.a{color:#333333}.b{padding:12px}' }]).document;
  assert.equal(revert(conflict, cssOne, start), null, 'same rule edited twice conflicts');
  const firstCheck = checkedDocument(start); firstCheck.name = 'Mutated';
  assert.notEqual(checkedDocument(start).name, 'Mutated', 'checkedDocument returns an independent clone');
});
