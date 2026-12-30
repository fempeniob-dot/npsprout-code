import { load, type CheerioAPI } from 'cheerio';
import { MISSING_ATTRIBUTE, REQUIRED_PARTS, type RequiredPart } from '@/lib/website-workspace/contract';
import { PLACEHOLDER, contrast, isBookingLink, promisedOutcome, sectionsOf, headingOf, short } from './edit';
import { withRefs } from './parts';
import { REF_ATTRIBUTE } from './ref-attribute';
import { renderDocument } from './render';
import type { WebsiteDocument } from './types';

/**
 * The website check-up from Webster's website skill (reference-materials/design-skills, guide 14).
 * It reads each page the way it is sent to a visitor, so hidden parts don't count and a link is judged by
 * where it really goes. It changes nothing, and it names what it cannot see instead of passing it.
 */
export type Finding = { what: string; pages: string[]; refs: string[] };
export type Checkup = {
  fixBeforeLive: Finding[]; fixSoon: Finding[]; canWait: Finding[];
  /** Facts only the member can give or confirm. */
  askMember: string[];
  /** Which of the five parts a website needs before its first visitor are not there yet. */
  missing: RequiredPart[];
  notChecked: string[];
};
/** What the practice information says, to compare with the website. All of it is optional. */
export type PracticeFacts = { ownerName?: string | null; credentials?: string[]; phone?: string | null; contactEmail?: string | null; bookingLink?: string | null };

export const NOT_CHECKED = ['how the pages look on a computer or a phone', 'how fast the website opens', 'whether links to other websites still work', 'whether messages from the contact form arrive'];

const SAMPLE = new RegExp(`${PLACEHOLDER.source}|\\bgo(es)? here\\b|a thoughtful next step|click twice to edit|^(article title|product name|your (link|heading))$|tell visitors what they can expect`, 'i');
export const WORN = /compassionate care|holistic (approach|journey)|you(’|')?( a)?re not alone|safe space|unlock your|empower(ing|ed)? you|transform your life|seamless|cutting-edge|world-class/i;
const PHONE = /\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4}\b/g, EMAIL = /\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b/g;
const CREDENTIALS = /\b(PMHNP|FNP|AGNP|AGPCNP|AGACNP|ANP|PNP|NNP|WHNP|CNM|DNP|APRN|ARNP|CRNP|CNP|NP|MSN)(-(BC|C))?\b/;
const ABOUT = /\b(about|meet|who (i am|we are)|(my|our) story|your (provider|nurse practitioner))\b/i;
const SERVICES = /\b(services?|specialt(y|ies)|treatments?|conditions|what (i|we) (treat|offer|do|help)|(i|we) (can )?help|care for)\b/i;

const tidy = (value: string) => value.replace(/\s+/g, ' ').trim();
const digits = (value: string) => value.replace(/\D/g, '').slice(-10);
const address = (value: string) => value.trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '').toLowerCase();

/** The words that belong to one part itself, not to the smaller parts inside it. */
function ownWords($: CheerioAPI, element: Parameters<CheerioAPI>[0]): string {
  return tidy($(element as any).contents().toArray().map(node => (node.type === 'text' ? node.data : node.type === 'tag' && !(REF_ATTRIBUTE in node.attribs) ? ownWords($, node as any) : '')).join(' '));
}

export function checkWebsite(document: WebsiteDocument, practice: PracticeFacts = {}): Checkup {
  const lists = { fixBeforeLive: new Map<string, Finding>(), fixSoon: new Map<string, Finding>(), canWait: new Map<string, Finding>() };
  /** The same fault on several pages, such as in the menu, is one entry. */
  const add = (list: keyof typeof lists, what: string, page?: string, ref?: string) => {
    const found = lists[list].get(what) || { what, pages: [], refs: [] };
    if (page && !found.pages.includes(page)) found.pages.push(page);
    if (ref && !found.refs.includes(ref)) found.refs.push(ref);
    lists[list].set(what, found);
  };
  const pages = document.project.pages.filter(page => page.visible !== false || page.id === document.homePage);
  const shown = new Set(pages.map(page => page.id)), names = new Map(document.project.pages.map(page => [page.id, page.name]));
  const marked = new Set<string>(), all: string[] = [], phones = new Map<string, string>(), emails = new Map<string, string>(), booking = new Set<string>();
  let form = false, headline = false, about = false, services = false, privacy = false, photo = false;

  for (const page of pages) {
    const $ = load(renderDocument(withRefs(document, page.id), page.id, 'check', true)), name = page.name;
    const refOf = (element: any) => $(element).closest(`[${REF_ATTRIBUTE}]`).attr(REF_ATTRIBUTE);
    $('script,style,noscript,svg,.vbd-skip').remove();
    // A mark such as "Missing: phone number or email" is for the owner. It is not text on the website.
    $(`[${MISSING_ATTRIBUTE}]`).each((_, element) => { marked.add($(element).attr(MISSING_ATTRIBUTE)!); }).remove();

    $(`body [${REF_ATTRIBUTE}]`).each((_, element) => {
      const words = ownWords($, element), ref = $(element).attr(REF_ATTRIBUTE);
      if (!words) return;
      all.push(words);
      for (const match of words.match(PHONE) || []) phones.set(digits(match), match);
      for (const match of words.match(EMAIL) || []) emails.set(match.toLowerCase(), match);
      if (SAMPLE.test(words)) add('fixBeforeLive', `Sample text is still there: "${short(words, 90)}"`, name, ref);
      const promise = promisedOutcome(words);
      if (promise) add('fixBeforeLive', `"${promise}" promises a medical result: "${short(words, 90)}"`, name, ref);
      const worn = words.match(WORN)?.[0];
      if (worn) add('canWait', `"${worn}" is a phrase every practice uses: "${short(words, 90)}"`, name, ref);
      const count = words.split(' ').length;
      if (count > 60 && $(element).is('p,li,div,td')) add('canWait', `A paragraph has ${count} words. 40 or fewer reads better: "${short(words, 60)}"`, name, ref);
    });

    $('body a').each((_, element) => {
      const link = $(element), href = tidy(link.attr('href') || ''), label = tidy(link.text()) || tidy(link.attr('aria-label') || '') || tidy(link.find('img').attr('alt') || '') || 'without words', at = `"${short(label, 50)}"`, ref = refOf(element);
      if (link.is('[data-vb-toggle],[aria-controls]')) return;
      const target = href.match(/^#vb-page:([\w-]+)/)?.[1];
      if (!href || href === '#') add('fixBeforeLive', `The link ${at} goes nowhere.`, name, ref);
      else if (target) { if (!shown.has(target)) add('fixBeforeLive', `The link ${at} goes to the page "${names.get(target)}", which visitors cannot open.`, name, ref); }
      else if (/^(page:|\/(?!api\/|practice\/|site\/))/i.test(href)) add('fixBeforeLive', `The link ${at} goes to a page that does not exist.`, name, ref);
      else if (href.startsWith('#') && !$('[id]').toArray().some(item => $(item).attr('id') === href.slice(1))) add('fixBeforeLive', `The link ${at} goes to a part of the page that does not exist.`, name, ref);
      else if (/^tel:/i.test(href)) { if (/\d{3}/.test(href)) { if (digits(href).length === 10 && !phones.has(digits(href))) phones.set(digits(href), href.slice(4)); } else add('fixBeforeLive', `The phone link ${at} has no number.`, name, ref); }
      else if (/^mailto:/i.test(href)) { const email = decodeURIComponent(href.slice(7).split('?')[0]).toLowerCase(); if (/^\S+@\S+\.\S+$/.test(email)) emails.set(email, email); else add('fixBeforeLive', `The email link ${at} has no email address.`, name, ref); }
      if (href && href !== '#' && isBookingLink({ tagName: 'a', content: label, attributes: { href } })) booking.add(href);
      if (/privacy/i.test(label)) privacy = true;
    });

    const used = new Map<string, number>();
    $('body img').each((_, element) => {
      const image = $(element), src = image.attr('src'), ref = refOf(element);
      // An empty frame inside a designed picture shows the look's own artwork instead.
      if (!src) { if (!image.closest('.vbd-pic').length) add('fixBeforeLive', 'A picture is empty.', name, ref); return; }
      photo = true;
      if (!tidy(image.attr('alt') || '') && image.attr('aria-hidden') !== 'true' && image.attr('role') !== 'presentation' || /choose an image/i.test(image.attr('alt') || '')) add('fixSoon', 'A picture has no description, so people who use a screen reader miss it.', name, ref);
      if (!image.closest('header,footer,nav').length) { used.set(src, (used.get(src) || 0) + 1); if (used.get(src) === 2) add('canWait', 'The same photo is used twice on one page.', name, ref); }
    });

    const main = $('h1').toArray().filter(element => tidy($(element).text()));
    if (page.id === document.homePage) headline = main.some(element => !SAMPLE.test(tidy($(element).text())));
    if (main.length > 1) add('fixSoon', 'There is more than one main heading (H1). Google and screen readers expect one.', name, refOf(main[1]));
    else if (!main.length && page.id !== document.homePage) add('fixSoon', 'There is no main heading (H1).', name);
    const title = tidy(page.seoTitle || ''), description = tidy(page.description || '');
    if (!title) add('fixSoon', 'There is no search title, the line Google can show for this page.', name); else if (title.length > 60) add('fixSoon', `The search title has ${title.length} characters. Google may cut it off after about 60.`, name);
    if (!description) add('fixSoon', 'There is no search description, the text Google can show under the title.', name); else if (description.length > 155) add('fixSoon', `The search description has ${description.length} characters. Google may cut it off after about 155.`, name);

    if ($('form').length) form = true;
    const sections = sectionsOf(page).filter(({ node }) => !node.vbHidden), topics = [page.name, ...sections.map(({ node }) => headingOf(node))];
    if (sections.some(({ node }) => node.vbCategory === 'About' || node.vbCategory === 'Team') || topics.some(topic => ABOUT.test(topic))) about = true;
    if (sections.some(({ node }) => node.vbCategory === 'Services') || topics.some(topic => SERVICES.test(topic))) services = true;
  }

  const text = all.join(' '), last = tidy(practice.ownerName || '').split(' ').pop() || '';
  const missing = new Set<RequiredPart>(), lacks = (part: RequiredPart | null, what: string) => { add('fixBeforeLive', what); if (part) missing.add(part); };
  if (!phones.size && !emails.size) lacks('contact', form ? 'There is a contact form, but no phone number or email address.' : 'Visitors have no way to reach the practice: no phone number, no email address and no contact form.');
  if (!headline || marked.has('headline')) lacks('headline', 'The home page has no headline.');
  if (marked.has('name')) missing.add('name');
  if (last.length > 1 && !text.toLowerCase().includes(last.toLowerCase())) lacks('name', 'The name of the nurse practitioner is not on the website.');
  if (!CREDENTIALS.test(text) && !(practice.credentials || []).some(item => item && text.includes(item))) lacks('name', 'The credentials, such as PMHNP-BC, are not on the website.');
  if (!about || marked.has('about')) lacks('about', 'There is no text about the nurse practitioner.');
  if (!services || marked.has('services')) lacks('services', 'The services are not listed.');

  const tokens = document.tokens, colors: [string, string | undefined, string | undefined][] = [['The text', tokens.text, tokens.background], ['The text on the light bands', tokens.text, tokens.surface], ['The words on the buttons', tokens['on-primary'] || '#ffffff', tokens.primary]];
  for (const [what, front, back] of colors) { const ratio = contrast(front, back); if (ratio !== null && ratio < 4.5) add('fixSoon', `${what} would be hard to read (${ratio.toFixed(1)} to 1, and it needs 4.5 to 1).`); }

  const askMember: string[] = [], differs = (own: string, found: Map<string, string>, key: string) => !!key && found.size > 0 && !found.has(key) && !!own;
  if (differs(practice.phone || '', phones, digits(practice.phone || ''))) askMember.push(`Which phone number is right? The website has ${[...phones.values()].slice(0, 3).join(' and ')}. The practice information has ${practice.phone}.`);
  if (differs(practice.contactEmail || '', emails, (practice.contactEmail || '').trim().toLowerCase())) askMember.push(`Which email address is right? The website has ${[...emails.values()].slice(0, 3).join(' and ')}. The practice information has ${practice.contactEmail}.`);
  const away = [...booking].filter(href => /^https?:/i.test(href));
  if (practice.bookingLink && away.length && !away.some(href => address(href) === address(practice.bookingLink!))) askMember.push('Which booking link is right? The one on the website is different from the one in the practice information.');
  if (!booking.size) { if (practice.bookingLink) add('fixSoon', 'There is no booking button. The practice information has a booking link to use.'); else askMember.push('How do patients book a visit? The website has no booking button, and there is no booking link in the practice information.'); }
  if (!/insurance|private pay|self-?pay|out of pocket|\bfees?\b|\bcost|\bcash\b/i.test(text)) askMember.push('Which insurance do they take, or what does a visit cost? The website says nothing about it.');
  if (!/\b(988|911)\b/.test(text)) askMember.push('Do they want a line about what to do in an emergency or a crisis, such as 911 or 988? The website has none.');
  if (!privacy) askMember.push('Do they have a privacy notice to link to? The website has no link to one.');
  if (!photo) askMember.push('Do they have a real photo to use? The website has no photo.');

  return { fixBeforeLive: [...lists.fixBeforeLive.values()], fixSoon: [...lists.fixSoon.values()], canWait: [...lists.canWait.values()], askMember, missing: REQUIRED_PARTS.filter(part => missing.has(part)), notChecked: NOT_CHECKED };
}
