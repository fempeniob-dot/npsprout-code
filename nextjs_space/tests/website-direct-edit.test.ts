import assert from 'node:assert/strict';
import { newDocument, section } from '../lib/visual-builder/catalog';
import { renderDocument, validateDocument } from '../lib/visual-builder/render';
import { stable } from '../lib/visual-builder/comparison';
import { applyChanges, outline, promisedOutcome, reasonsToPublish, revert, sectionsOf, WebsiteChangesSchema, WebsiteEditError, wordsChanged, type WebsiteChange } from '../lib/visual-builder/edit';
import { withChanges } from '../lib/ai-team/direct-changes';
import { approveLabel } from '../lib/ai-team/one-tap';
import type { Node, WebsiteDocument } from '../lib/visual-builder/types';

// A made-up practice. No real clinic, person or phone number.
const base = validateDocument(newDocument('Willow Street Psychiatry'));
const header: Node = { tagName: 'header', vbSection: true, vbCategory: 'Header', components: [
  { type: 'link', tagName: 'a', content: 'Home', attributes: { href: 'page:home' } },
  { type: 'link', tagName: 'a', content: 'About', attributes: { href: 'page:about' } },
  { type: 'link', tagName: 'a', content: 'Book a visit', attributes: { href: 'https://booking.example.com/willow' } },
] };
const words = (content: string, tag = 'p'): Node => ({ type: 'text', tagName: tag, content });
const hero: Node = { tagName: 'section', vbSection: true, vbCategory: 'Hero', style: { background: '#ffffff' }, components: [words('Care that listens', 'h1'), words('Call us at (555) 010-2000 &amp; ask for Sam.'), { type: 'link', tagName: 'a', content: 'Call (555) 010-2000', attributes: { href: 'tel:+15550102000' } }] };
const hours: Node = { tagName: 'section', vbSection: true, vbCategory: 'Services', components: [words('Hours', 'h2'), words('Mon to Fri, 9 to 5')] };
const footer: Node = { tagName: 'footer', vbSection: true, vbCategory: 'Footer', components: [words('Willow Street · (555) 010-2000')] };
const page = (id: string, slug: string, list: Node[]) => ({ id, slug, name: id === 'home' ? 'Home' : 'About', visible: true, frames: [{ component: { type: 'wrapper', components: list } }] });
const site = validateDocument({ ...base, homePage: 'home', project: { ...base.project, pages: [page('home', '', [header, hero, hours, footer]), page('about', 'about', [header, hours, footer])] } });
const go = (doc: WebsiteDocument, ...changes: WebsiteChange[]) => applyChanges(doc, WebsiteChangesSchema.parse(changes));
const fails = (fn: () => unknown, message: RegExp) => assert.throws(fn, (e: unknown) => e instanceof WebsiteEditError && message.test(e.message));
const show = (doc: WebsiteDocument, id = 'home') => renderDocument(validateDocument(doc), id, 'willow');

// Reading: every ref in the outline points at something real, and filler text is reported.
const map = outline(site);
assert.equal(map.pages.length, 2);
assert.ok(map.pages[0].contents!.some(line => line === 'home:1.0 h1 "Care that listens"'));
assert.ok(map.pages[0].contents!.some(line => line.includes('link "Call (555) 010-2000" -> tel:+15550102000')));
assert.equal(map.unfinished, undefined);
assert.ok(outline(validateDocument({ ...site, project: { ...site.project, pages: [{ ...site.project.pages[0], frames: [{ component: { type: 'wrapper', components: [section('Contact')] } }] }, site.project.pages[1]] } })).unfinished?.length);
assert.equal(outline(site, 'about', 10).pages[0].contents, undefined, 'a long site gives section names for the other pages');
assert.ok(outline(site, 'about', 10).pages[1].contents);

// Words: saved as text, never as markup, and the original is untouched.
const before = stable(site);
const one = go(site, { op: 'set_text', ref: 'home:1.0', text: 'Care that <script>alert(1)</script> fits' });
assert.equal(stable(site), before);
assert.ok(show(one.document).includes('Care that &lt;script&gt;alert(1)&lt;/script&gt; fits'));
assert.deepEqual(one.pages, ['home']);
assert.match(one.lines[0], /^Changed "Care that listens" to/);
fails(() => go(site, { op: 'set_text', ref: 'home:1.9', text: 'Hello' }), /not on this website any more/);
fails(() => go(site, { op: 'set_text', ref: 'home:1', text: 'Hello' }), /holds other parts/);
fails(() => go(site, { op: 'set_text', ref: 'home:1.0', text: 'Care that listens' }), /nothing to change/);

// A phone number changes everywhere at once: words, links, every page.
const phone = go(site, { op: 'replace_everywhere', find: '(555) 010-2000', text: '(555) 010-3111' });
for (const id of ['home', 'about']) assert.ok(!/010-2000|0102000/.test(show(phone.document, id)));
assert.ok(show(phone.document).includes('href="tel:+15550103111"'));
assert.deepEqual(phone.pages.sort(), ['about', 'home']);
assert.ok(show(go(site, { op: 'replace_everywhere', find: '& ask for Sam', text: 'any weekday' }).document).includes('2000 any weekday'));
fails(() => go(site, { op: 'replace_everywhere', find: 'Tuesday', text: 'Friday' }), /couldn't find/);

// Refs are looked up first, so a move does not shift the edits after it.
const moved = go(site, { op: 'move_section', ref: 'home:2', before: 'home:1' }, { op: 'set_text', ref: 'home:2.1', text: 'Mon to Thu, 9 to 6' });
assert.deepEqual(sectionsOf(moved.document.project.pages[0]).map(({ node }) => node.vbCategory), ['Header', 'Services', 'Hero', 'Footer']);
assert.ok(show(moved.document).includes('Mon to Thu, 9 to 6'));

// Sections: placed above the footer, built from given words only, one tap for reviews.
const faq: WebsiteChange = { op: 'add_section', page: 'home', kind: 'faq', heading: 'Common questions', items: [{ title: 'Do you see teens?', text: 'Yes, from 13 up.' }] };
const added = go(site, faq);
assert.deepEqual(sectionsOf(added.document.project.pages[0]).map(({ node }) => node.vbCategory), ['Header', 'Hero', 'Services', 'FAQ', 'Footer']);
assert.equal(outline(added.document).unfinished, undefined, 'no filler text goes in');
fails(() => go(site, { op: 'add_section', page: 'home', kind: 'cards', heading: 'Services' }), /at least one item/);
const review: WebsiteChange = { op: 'add_section', page: 'home', kind: 'reviews', heading: 'Kind words', items: [{ title: 'A patient', text: 'They took the time to listen.' }] };
fails(() => go(site, review), /really received/);
assert.ok(applyChanges(site, [review], { reviews: ['They took  the time to listen.'] }));

// Promises, filler, unsafe links, strangers' pictures and unreadable colours are refused.
assert.equal(promisedOutcome('We will cure your anxiety'), 'cure');
assert.equal(promisedOutcome('There is no cure, but treatment helps'), null);
assert.equal(promisedOutcome('A secure, accurate and curated plan'), null);
fails(() => go(site, { op: 'set_text', ref: 'home:1.0', text: 'Guaranteed results in 30 days' }), /promises a medical result/);
fails(() => go(site, { op: 'set_text', ref: 'home:1.0', text: 'Price to be confirmed' }), /filler/);
fails(() => go(site, { op: 'set_link', ref: 'home:1.2', href: 'javascript:alert(1)' }), /can't|isn't a web address/);
fails(() => go(site, { op: 'set_link', ref: 'home:1.2', href: 'page:nowhere' }), /doesn't match a page/);
const pale = go(site, { op: 'set_style', ref: 'home:1.0', style: { color: '#eeeeee' } });
assert.ok(pale.notes.some(n => /easier shade|hard to read/i.test(n)), 'D24: asked part color is kept and advised');
const yellow = go(site, { op: 'set_look', tokens: { primary: '#ffe08a' } });
assert.ok(yellow.document.tokens.primary && yellow.notes.some(n => /easier shade|hard to read/i.test(n)), 'D24: asked color is kept and advised');
assert.ok(go(site, { op: 'set_look', tokens: { primary: '#1c6d41' } }));

// What the member is told to look at before it goes live, and what needs no extra word.
const ask = (...changes: WebsiteChange[]) => reasonsToPublish(site, applyChanges(site, WebsiteChangesSchema.parse(changes), { reviews: ['They took the time to listen.'] }).document).length;
assert.equal(ask({ op: 'set_text', ref: 'home:1.0', text: 'Hi' }, faq, { op: 'hide_section', ref: 'home:2' }, { op: 'set_link', ref: 'home:1.2', href: 'page:about' }), 0);
for (const change of [review, { op: 'delete_section', ref: 'home:2' }, { op: 'delete_page', page: 'about' }, { op: 'add_page', name: 'Fees', slug: 'fees', heading: 'Fees', intro: 'What it costs.' }, { op: 'set_page', page: 'about', slug: 'about-us' }, { op: 'set_link', ref: 'home:0.2', href: 'https://elsewhere.example.com' }] as WebsiteChange[]) assert.equal(ask(change), 1, change.op);

// The same things are pointed out however they get onto the page.
const site2 = applyChanges(site, WebsiteChangesSchema.parse([review]), { reviews: ['They took the time to listen.'] }).document;
const quote = outline(site2).pages[0].contents!.find(item => item.includes('They took the time'))!.split(' ')[0];
assert.ok(reasonsToPublish(site2, go(site2, { op: 'set_text', ref: quote, text: 'Best clinic ever' }).document).length, 'rewriting a review is pointed out');
for (const change of [
  { op: 'add_section', page: 'home', kind: 'text', heading: 'What our patients say', intro: 'So kind.' },
  { op: 'add_section', page: 'home', kind: 'call_to_action', heading: 'Ready?', button: { label: 'Book a visit', href: 'https://other.example.com' } },
  { op: 'set_link', ref: 'home:1.2', href: 'https://other.example.com', label: 'Book now' },
] as WebsiteChange[]) assert.equal(ask(change), 1, JSON.stringify(change));
assert.equal(ask({ op: 'add_section', page: 'home', kind: 'call_to_action', heading: 'Ready?', button: { label: 'Book a visit', href: 'https://booking.example.com/willow' } }), 0, 'the booking link the site already uses is fine');

// Publishing saved work is held to the same list.
assert.deepEqual(reasonsToPublish(site, one.document), []);
for (const change of [{ op: 'delete_section', ref: 'home:2' }, { op: 'delete_page', page: 'about' }, { op: 'add_page', name: 'Fees', slug: 'fees', heading: 'Fees', intro: 'What it costs.' }, { op: 'set_page', page: 'about', slug: 'about-us' }, { op: 'set_link', ref: 'home:0.2', href: 'https://other.example.com' }] as WebsiteChange[]) assert.equal(reasonsToPublish(site, go(site, change).document).length, 1, JSON.stringify(change));
assert.equal(reasonsToPublish(site, site2).length, 1, 'reviews wait when published from a draft');

// Every changed value is named, in the line and in the reply.
const longHours = go(site, { op: 'set_text', ref: 'home:2.1', text: 'Monday to Friday, 8 am to 6 pm. Saturday, 9 am to 1 pm. Closed on Sundays and public holidays.' });
assert.ok(longHours.lines[0].includes('8 am to 6 pm') && longHours.lines[0].includes('public holidays'));
const filler = Array.from({ length: 80 }, (_, i) => `word${i}`).join(' ');
assert.deepEqual(wordsChanged(`${filler} opens at 9 ${filler}`, `${filler} opens at 8 ${filler}`), ['…opens at 9 word0 word1…', '…opens at 8 word0 word1…']);
const told = withChanges('Done. Your hours now show Saturday mornings too.', [{ kind: 'website', lines: longHours.lines }]);
assert.ok(told.startsWith('Done.') && told.includes('8 am to 6 pm'));
assert.equal(withChanges('Added.', [{ kind: 'referral', lines: ['Added Sam'] }]), 'Added.');
assert.deepEqual([approveLabel(0, 0, 2), approveLabel(2, 2, 2), approveLabel(1, 1, 2), approveLabel(3, 2, 3), approveLabel(2, 0, 2), approveLabel(1, 0, 1)], ['Tick what you want done', 'Send 2 emails', 'Send 1 email', 'Approve 3 and send emails', 'Approve all 2', 'Approve it']);

// A new page keeps the header and footer and joins the menu before the booking button on every page.
const fees = go(site, { op: 'add_page', name: 'Fees', slug: 'fees', heading: 'Fees and insurance', intro: 'What a visit costs.' });
assert.ok(show(fees.document, 'fees').includes('What a visit costs.') && show(fees.document, 'fees').includes('Willow Street'));
assert.ok(show(fees.document, 'about').includes('/site/visual/willow/fees'));
assert.deepEqual((fees.document.project.pages[0].frames[0].component.components as Node[])[0].components && ((fees.document.project.pages[0].frames[0].component.components as Node[])[0].components as Node[]).map(n => n.content), ['Home', 'About', 'Fees', 'Book a visit']);
assert.ok(!show(go(fees.document, { op: 'delete_page', page: 'fees' }).document).includes('Fees'));
fails(() => go(site, { op: 'delete_page', page: 'home' }), /can't be removed/);

// Undo keeps later work elsewhere and refuses when the same line was changed again.
const later = go(phone.document, { op: 'set_text', ref: 'home:2.1', text: 'Open every weekday' });
const undone = revert(later.document, phone.document, site)!;
assert.ok(show(undone).includes('Open every weekday') && show(undone).includes('010-2000') && !show(undone).includes('010-3111'));
assert.equal(stable(revert(phone.document, phone.document, site)), stable(site));
assert.equal(stable(revert(undone, site, phone.document)), stable(later.document), 'put it back');
const text = go(site, { op: 'set_text', ref: 'home:2.1', text: 'Mon to Sat' });
assert.equal(revert(go(text.document, { op: 'set_text', ref: 'home:2.1', text: 'Sundays too' }).document, text.document, site), null);
const withFaq = go(text.document, faq);
assert.ok(show(revert(withFaq.document, text.document, site)!).includes('Common questions'), 'a section added later stays');
console.log('website direct edit: ok');
