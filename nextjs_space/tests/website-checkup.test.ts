import assert from 'node:assert/strict';
import Module from 'node:module';
import { newDocument } from '../lib/visual-builder/catalog';
import { renderDocument, validateDocument } from '../lib/visual-builder/render';
import { stable } from '../lib/visual-builder/comparison';
import { applyChanges, WebsiteChangesSchema, type WebsiteChange } from '../lib/visual-builder/edit';
import { checkWebsite, NOT_CHECKED, type Finding } from '../lib/visual-builder/checkup';
import { MISSING_ATTRIBUTE, REQUIRED_PARTS } from '../lib/website-workspace/contract';
import { designPage } from '../lib/visual-builder/design-library';
import { findStyle, styleTokens } from '../lib/visual-builder/design-styles';
import type { Node, Page, WebsiteDocument } from '../lib/visual-builder/types';

/** The check-up from Webster's website skill, and the two tools he reaches it with. A made-up practice, no database, no AI. */
const base = validateDocument(newDocument('Willow Street Psychiatry'));
const words = (content: string, tag = 'p'): Node => ({ type: 'text', tagName: tag, content });
const link = (content: string, href?: string): Node => ({ type: 'link', tagName: 'a', content, attributes: href === undefined ? {} : { href } });
const picture = (src?: string, alt = ''): Node => ({ type: 'image', attributes: { ...(src ? { src } : {}), alt } });
const part = (vbCategory: string, components: Node[], tagName = 'section'): Node => ({ tagName, vbSection: true, vbCategory, components });
const page = (id: string, slug: string, name: string, components: Node[], more: Partial<Page> = {}): Page => ({ id, slug, name, seoTitle: `${name} | Willow Street Psychiatry`, description: 'Psychiatric care for adults in Austin and online across Texas.', visible: true, frames: [{ component: { type: 'wrapper', components } }], ...more } as Page);
const site = (...pages: Page[]): WebsiteDocument => validateDocument({ ...base, homePage: 'home', tokens: { ...base.tokens }, project: { ...base.project, pages } });
const BOOK = 'https://booking.example.com/willow';
const practice = { ownerName: 'Sam Rivera', credentials: ['PMHNP-BC'], phone: '(555) 010-2000', contactEmail: 'hello@willow.example', bookingLink: BOOK };
const header = () => part('Header', [link('Home', 'page:home'), link('About', 'page:about'), link('Book a visit', BOOK)], 'header');
const footer = () => part('Footer', [words('Call or text 988 in a crisis.'), link('Privacy notice', 'page:privacy')], 'footer');
const good = site(
  page('home', '', 'Home', [header(), part('Hero', [words('Calm care for busy adults', 'h1'), words('Sam Rivera, PMHNP-BC, sees adults in Austin.'), link('Call (555) 010-2000', 'tel:+15550102000'), link('Our fees', '#fees')]), part('Services', [words('Services', 'h2'), words('Medication visits and evaluations.')]), { ...part('Pricing', [words('Fees and insurance', 'h2'), words('A visit costs $150.')]), attributes: { id: 'fees' } }, footer()]),
  page('about', 'about', 'About', [header(), part('About', [words('Meet Sam', 'h1'), picture('/api/visual-media/sam', 'Sam Rivera in the office'), words('Sam grew up in Austin.')]), footer()]),
  page('privacy', 'privacy', 'Privacy', [header(), part('Text', [words('Privacy notice', 'h1'), words('How we handle your information.')]), footer()]),
);
const says = (list: Finding[], pattern: RegExp) => { const found = list.find(item => pattern.test(item.what)); assert(found, `${pattern} not in:\n${list.map(item => item.what).join('\n') || '(nothing)'}`); return found; };
const change = (document: WebsiteDocument, at: string, next: (node: Node) => void) => { const copy: WebsiteDocument = JSON.parse(JSON.stringify(document)), [id, path] = at.split(':'); let node = copy.project.pages.find(item => item.id === id)!.frames[0].component; for (const index of path.split('.')) node = (node.components as Node[])[Number(index)]; next(node); return validateDocument(copy); };

// A finished website gets a clean list, and still says what nobody looked at.
const clean = checkWebsite(good, practice);
assert.deepEqual({ ...clean, notChecked: 0 }, { fixBeforeLive: [], fixSoon: [], canWait: [], askMember: [], missing: [], notChecked: 0 });
assert.deepEqual(clean.notChecked, NOT_CHECKED); assert(clean.notChecked.length >= 4);

// Nothing is changed by looking.
const was = stable(good); checkWebsite(good, practice); assert.equal(stable(good), was);

// Each fault is found where it is, with a ref that repairs it.
const repair = (document: WebsiteDocument, ...changes: WebsiteChange[]) => applyChanges(document, WebsiteChangesSchema.parse(changes)).document;
let bad = change(good, 'home:1.1', node => { node.content = 'Add your practice text here'; });
let found = says(checkWebsite(bad, practice).fixBeforeLive, /^Sample text is still there: "Add your practice text here"/);
assert.deepEqual([found.pages, found.refs], [['Home'], ['home:1.1']]);
assert.deepEqual(checkWebsite(repair(bad, { op: 'set_text', ref: found.refs[0], text: 'Sam Rivera, PMHNP-BC, sees adults.' }), practice).fixBeforeLive, []);

for (const [href, message] of [[undefined, /"Our fees" goes nowhere/], ['#', /"Our fees" goes nowhere/], ['#prices', /goes to a part of the page that does not exist/], ['/fees', /goes to a page that does not exist/], ['tel:', /phone link "Our fees" has no number/], ['mailto:', /email link "Our fees" has no email address/]] as [string | undefined, RegExp][]) {
  bad = change(good, 'home:1.3', node => { node.attributes = href === undefined ? {} : { href }; });
  assert.deepEqual(says(checkWebsite(bad, practice).fixBeforeLive, message).refs, ['home:1.3'], String(href));
}
for (const href of ['https://example.org/fees', '/fees', 'page:about#top', '#fees', 'tel:988', '/api/visual-media/fees.pdf']) {
  const pages = href === '/fees' ? site(...good.project.pages, page('fees', 'fees', 'Fees', [header(), part('Pricing', [words('Fees', 'h1')]), footer()])) : good;
  assert.deepEqual(checkWebsite(change(pages, 'home:1.3', node => { node.attributes = { href }; }), practice).fixBeforeLive, [], href);
}

// A page visitors can't open: the menu link to it is one entry for every page it is on, and the page itself is not checked.
const hidden = site(...good.project.pages.map(item => (item.id === 'about' ? { ...item, visible: false, seoTitle: '' } : item)));
found = says(checkWebsite(hidden, practice).fixBeforeLive, /"About" goes to the page "About", which visitors cannot open/);
assert.deepEqual([found.pages, found.refs], [['Home', 'Privacy'], ['home:0.1', 'privacy:0.1']]);
assert(!checkWebsite(hidden, practice).fixSoon.length, 'a hidden page has no search title to fix');
// The same for a hidden section.
assert.deepEqual(checkWebsite(change(change(good, 'home:2.1', node => { node.content = 'Lorem ipsum'; }), 'home:2', node => { node.vbHidden = true; }), practice).fixBeforeLive.filter(item => /Sample/.test(item.what)), []);

// Promised results, empty pictures and missing basics come before the smaller things.
says(checkWebsite(change(good, 'home:2.1', node => { node.content = 'We cure anxiety for good.'; }), practice).fixBeforeLive, /"cure" promises a medical result/);
assert.deepEqual(checkWebsite(change(good, 'home:2.1', node => { node.content = 'There is no cure, but there is help.'; }), practice).fixBeforeLive, []);
says(checkWebsite(change(good, 'about:1.1', node => { node.attributes = { alt: '' }; }), practice).fixBeforeLive, /A picture is empty/);
const bare = site(page('home', '', 'Home', [part('Hero', [words('Hello')])], { seoTitle: '', description: '' })), empty = checkWebsite(bare, practice);
for (const message of [/no headline/, /name of the nurse practitioner/, /credentials/, /no text about/, /services are not listed/, /no way to reach the practice/]) says(empty.fixBeforeLive, message);
assert.deepEqual(empty.missing, REQUIRED_PARTS, 'all five are named, in their fixed order');
for (const message of [/no search title/, /no search description/, /no booking button. The practice information has a booking link/]) says(empty.fixSoon, message);
for (const question of [/insurance/, /988/, /privacy/, /photo/]) assert(empty.askMember.some(item => question.test(item)), String(question));

// A mark for the owner is not text on the website: the part it stands for is still missing, whatever the heading says.
const mark = (what: string, content: string): Node => ({ type: 'text', tagName: 'span', content, attributes: { [MISSING_ATTRIBUTE]: what } });
const fresh = (about: Node, contact: Node[]) => site(page('home', '', 'Home', [part('Hero', [words('Calm care for busy adults', 'h1'), words('Sam Rivera, PMHNP-BC')]), part('Services', [words('Services', 'h2'), words('Anxiety')]), part('About', [words('About me', 'h2'), about]), part('Contact', [words('Contact', 'h2'), ...contact])]));
assert.deepEqual(checkWebsite(fresh(mark('about', 'Missing: a few words about you'), [mark('contact', 'Missing: (555) 010-9999 or email')]), practice).missing, ['about', 'contact']);
assert.deepEqual(checkWebsite(fresh(words('I see adults.'), [words('(555) 010-2000')]), practice).missing, []);
assert.deepEqual(checkWebsite(fresh(words('I see adults.'), [{ tagName: 'form', components: [{ tagName: 'input', attributes: { name: 'email' } }] }]), practice).missing, ['contact'], 'a form alone is not a phone number or an email address');
assert.deepEqual(checkWebsite(fresh(words('I see adults.'), [mark('fees', 'Missing: your fees'), words('(555) 010-2000')]), practice).missing, [], 'a mark for anything else does not hold up the website');

// Smaller things, each in its own list.
says(checkWebsite(change(good, 'about:1.1', node => { node.attributes = { src: '/api/visual-media/sam' }; }), practice).fixSoon, /no description/);
says(checkWebsite(change(good, 'home:2.0', node => { node.tagName = 'h1'; }), practice).fixSoon, /more than one main heading/);
says(checkWebsite(site({ ...good.project.pages[0], seoTitle: 'x'.repeat(61), description: 'y'.repeat(156) }, ...good.project.pages.slice(1)), practice).fixSoon, /search title has 61 characters/);
says(checkWebsite(validateDocument({ ...good, tokens: { ...good.tokens, primary: '#F4C34A' } }), practice).fixSoon, /words on the buttons would be hard to read/);
assert(!checkWebsite(validateDocument({ ...good, tokens: { ...good.tokens, primary: '#F4C34A', 'on-primary': '#0C2B3B' } }), practice).fixSoon.length, 'dark words on a light button are fine');
says(checkWebsite(change(good, 'home:2.1', node => { node.content = 'Compassionate care for you.'; }), practice).canWait, /"Compassionate care" is a phrase every practice uses/);
says(checkWebsite(change(good, 'home:2.1', node => { node.content = Array(61).fill('word').join(' '); }), practice).canWait, /A paragraph has 61 words/);

// Two sources that disagree are a question for the member, never a guess.
const other = checkWebsite(good, { ...practice, phone: '(555) 010-9999', bookingLink: 'https://other.example/book' });
assert(other.askMember.some(item => /Which phone number is right\? .*010-2000.*\(555\) 010-9999/.test(item)) && other.askMember.some(item => /Which booking link is right/.test(item)));
assert.deepEqual(checkWebsite(good, { ...practice, phone: '+1 555.010.2000', bookingLink: 'http://www.booking.example.com/willow/' }).askMember, [], 'the same number or address written another way');
assert.deepEqual(checkWebsite(good).askMember, [], 'no practice information, no questions about it');

// A page made from the design library keeps its artwork: an empty photo frame there is not a fault.
const tokens = styleTokens(findStyle('open-water')!), built = designPage([{ design: 'hero-split', headline: 'Calm care by the sea', text: 'Sam Rivera, PMHNP-BC.' }], { practice: 'Willow', provider: 'Sam Rivera', phone: '(555) 010-2000', book: { href: BOOK } }, tokens);
const designed = validateDocument({ ...good, tokens: { ...good.tokens, ...tokens }, project: { ...good.project, pages: [{ ...good.project.pages[0], frames: [{ component: { type: 'wrapper', components: built } }] }] } });
assert(!checkWebsite(designed, practice).fixBeforeLive.some(item => /picture is empty/i.test(item.what)));
assert(!renderDocument(good, 'home', 'willow').includes('data-vb-ref'), 'visitors never get the refs');

// ── The two tools ───────────────────────────────────────────────────────────
let website: any = { id: 'w', slug: 'willow' }, visual: any = { draft: change(good, 'home:1.3', node => { node.attributes = { href: '#' }; }), revision: 7, published: good, publishedRevision: 5 };
const writes: string[] = [], only = (name: string, find: () => unknown) => new Proxy({}, { get: (_, method: string) => async () => { if (!/^find/.test(method)) writes.push(`${name}.${method}`); return find(); } });
const db = { websiteSettings: only('websiteSettings', () => website), visualWebsite: only('visualWebsite', () => visual), practiceProfile: only('practiceProfile', () => ({ credentials: ['PMHNP-BC'], phone: '(555) 010-2000', contactEmail: null, bookingLink: BOOK })), user: only('user', () => ({ name: 'Sam Rivera', firstName: 'Sam', lastName: 'Rivera' })) };
const loader = Module as any, original = loader._load;
loader._load = function (id: string, ...rest: unknown[]) { return id === '@/lib/db' ? { prisma: db } : original.call(this, id, ...rest); };
require('../lib/ai-team/website-authority');
const { runServerTool, isServerTool } = require('../lib/copilot/tools');
const { getAgent } = require('../lib/copilot/agents');
const { stepLine } = require('../lib/ai-team/live-steps');
loader._load = original;

(async () => {
  let out = await runServerTool('member', 'np_check_website', {});
  assert.deepEqual(out.website, { revision: 7, live: true, changesNotLiveYet: 1 });
  assert.deepEqual(says(out.fixBeforeLive, /"Our fees" goes nowhere/).refs, ['home:1.3']);
  assert.deepEqual(out.notChecked, NOT_CHECKED); assert.match(out.note, /saved draft/);
  visual = null; out = await runServerTool('member', 'np_check_website', {}); assert.equal(out.website, null); assert.match(out.note, /older editor/);
  website = null; out = await runServerTool('member', 'np_check_website', {}); assert.match(out.note, /No website yet/);
  assert.deepEqual(writes, [], 'checking saves nothing');

  const guide = (topic?: string) => runServerTool('member', 'np_website_guide', topic === undefined ? {} : { topic });
  out = await guide(); assert.equal(out.guide, 'workflow'); assert.match(out.text, /Which job is it/); assert.match(out.text, /Only the member puts it live/);
  assert(out.guides.includes('8 final-check') && out.guides.includes('9 healthcare') && !out.guides.some((name: string) => /builder/.test(name)), 'the old builder is not offered');
  assert.equal((await guide('final check')).guide, 'final-check'); assert.equal((await guide('2')).guide, 'color'); assert.equal((await guide('9')).guide, 'healthcare'); assert.match((await guide('8')).text, /Only the member puts it live|check/i);
  for (const topic of ['16', '17', 'layers', 'zzz']) assert.equal((await guide(topic)).guide, null, topic);

  const webster = getAgent('team-webster', 'user', false);
  for (const tool of ['np_check_website', 'np_website_guide']) {
    assert(isServerTool(tool) && webster.tools.includes(tool), tool);
    for (const id of ['team-sage', 'team-maildred']) assert(!getAgent(id, 'user', false).tools.includes(tool), `${id} leaves ${tool} to Webster`);
  }
  for (const rule of [/First decide which job it is/, /Repair only when they asked/, /visitors see the repair only after the member puts it live/, /Give no score/, /name what you did not check/]) assert.match(webster.instructions, rule);
  assert.equal(stepLine('np_check_website'), 'Checking your website'); assert.equal(stepLine('np_website_guide'), null);
  console.log('PASS website check-up: faults found with refs that repair them, hidden parts left out, questions instead of guesses, nothing saved. Webster opens his guides, without the old builder.');
})().catch(error => { console.error(error); process.exitCode = 1; });
