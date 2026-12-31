import { CALENDAR, CALENDAR_ATTRIBUTE, MISSING_ATTRIBUTE } from '@/lib/website-workspace/contract';
import { load } from 'cheerio';
import postcss from 'postcss';
import { z } from 'zod';
import { clone, freshIds, walk, type Node, type Page, type WebsiteDocument } from './types';
import { box, button, contactForm, text as textNode } from './catalog';
import { calendarHost, escape, safeUrl } from './render';
import { stable } from './comparison';
import { WebsiteCheckError, WebsiteEditError } from './edit-error';
import { cleanPageCss, readPageHtml, valueProblem, type PageRules } from './page-code';
import { fontSetting } from './google-fonts';
import { COLOR_SETTINGS, colorValue, isColor, sentence, settingName } from './colors';
import { recolor, type Recolored } from './design-styles';

/**
 * Direct, checked edits to a website document. This is the same document the visual builder opens,
 * so a member can carry on by hand after an agent and the other way round.
 *
 * Everything here is pure: no database, no session. `lib/ai-team/website-actions.ts` saves the change
 * to the draft and records how to undo it. Nothing here can put anything live.
 */
export { WebsiteCheckError, WebsiteEditError };

const REF = /^[\w-]+:(\d+(\.\d+)*)?$/;
const ref = z.string().max(200).regex(REF, 'Use a ref exactly as the website outline gives it.');
const line = (max: number) => z.string().trim().min(1).max(max);
const TOKEN_KEYS = ['primary', 'secondary', 'accent', 'background', 'surface', 'text', 'muted', 'border', 'heading-font', 'body-font', 'section-spacing', 'radius', 'button-radius', 'body-size', 'heading-size'] as const;
const PART_WORDS: [RegExp, string][] = [[/^color$/, 'text color'], [/^background/, 'background color'], [/^font-size$/, 'text size'], [/^font-weight$/, 'text thickness'], [/^font-family$/, 'font'], [/^line-height$/, 'line spacing'], [/^text-align$/, 'text position'], [/^border-radius$/, 'corners'], [/^(padding|gap|margin-.*)$/, 'spacing'], [/width$/, 'width'], [/^height$/, 'height']];
/** What a member calls these settings. Their names in the code never reach the screen. */
const partNames = (keys: string[]) => sentence([...new Set(keys.map(key => PART_WORDS.find(([test]) => test.test(key))?.[1] || 'style'))]);
function lookNames(keys: string[], whole: boolean) {
  const colours = [...new Set(keys.filter(isColor).map(settingName))], other = keys.filter(key => !isColor(key)).map(settingName);
  return sentence([...new Set([...(whole || colours.length > 2 ? ['colors'] : colours), ...other])]);
}
export const SECTION_KINDS = ['text', 'cards', 'steps', 'faq', 'call_to_action', 'contact', 'reviews', 'image_and_text'] as const;

export const WebsiteChangeSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('set_text'), ref, text: line(4000) }).strict(),
  z.object({ op: z.literal('replace_everywhere'), find: line(200), text: z.string().trim().max(400) }).strict(),
  z.object({ op: z.literal('set_link'), ref, href: line(500), label: line(120).optional() }).strict(),
  z.object({ op: z.literal('set_image'), ref, src: line(300), alt: line(250) }).strict(),
  z.object({ op: z.literal('set_style'), ref, style: z.record(z.string().regex(/^(--[a-z0-9-]+|-?[a-z][a-z-]*)$/, 'Use CSS property names.'), z.string().trim().min(1).max(600)) }).strict(),
  z.object({ op: z.literal('set_code'), ref, html: line(120_000).optional(), css: line(120_000).optional() }).strict(),
  z.object({ op: z.literal('write_page'), page: line(100), html: line(200_000).optional(), css: z.string().trim().max(120_000).optional() }).strict(),
  z.object({ op: z.literal('write_css'), css: z.string().trim().max(120_000), header: z.string().trim().max(60_000).optional(), footer: z.string().trim().max(60_000).optional() }).strict(),
  z.object({ op: z.literal('set_look'), tokens: z.record(z.enum(['main', ...TOKEN_KEYS, ...COLOR_SETTINGS]), z.string().trim().min(1).max(300)), everything: z.boolean().optional() }).strict(),
  z.object({
    op: z.literal('add_section'), page: line(100), kind: z.enum(SECTION_KINDS),
    after: ref.optional(), before: ref.optional(),
    heading: line(160), intro: line(1500).optional(),
    items: z.array(z.object({ title: line(200), text: line(1500) }).strict()).max(12).optional(),
    button: z.object({ label: line(80), href: line(500) }).strict().optional(),
    image: z.object({ src: line(300), alt: line(250) }).strict().optional(),
  }).strict(),
  z.object({ op: z.literal('move_section'), ref, after: ref.optional(), before: ref.optional() }).strict(),
  z.object({ op: z.literal('hide_section'), ref }).strict(),
  z.object({ op: z.literal('show_section'), ref }).strict(),
  z.object({ op: z.literal('delete_section'), ref }).strict(),
  z.object({ op: z.literal('set_page'), page: line(100), name: line(100).optional(), slug: z.string().trim().max(80).regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, 'Use lowercase letters, numbers and hyphens in a page address.').optional(), seoTitle: line(70).optional(), description: line(200).optional(), visible: z.boolean().optional() }).strict(),
  z.object({
    op: z.literal('add_page'), name: line(100), slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens in a page address.'),
    seoTitle: line(70).optional(), description: line(200).optional(), menu: z.boolean().optional(),
    html: line(200_000).optional(), css: z.string().trim().max(120_000).optional(),
    heading: line(160).optional(), intro: line(1500).optional(),
    sections: z.array(z.object({
      kind: z.enum(SECTION_KINDS), heading: line(160), intro: line(1500).optional(),
      items: z.array(z.object({ title: line(200), text: line(1500) }).strict()).max(12).optional(),
      button: z.object({ label: line(80), href: line(500) }).strict().optional(),
      image: z.object({ src: line(300), alt: line(250) }).strict().optional(),
    }).strict()).max(10).optional(),
  }).strict(),
  z.object({ op: z.literal('delete_page'), page: line(100) }).strict(),
]);
export type WebsiteChange = z.infer<typeof WebsiteChangeSchema>;
export const WebsiteChangesSchema = z.array(WebsiteChangeSchema).min(1).max(40);

// ── Reading the document ─────────────────────────────────────────────────────

export const children = (node: Node): Node[] => (Array.isArray(node.components) ? node.components : []);
export const rootOf = (page: Page) => page.frames[0].component;
export const tagOf = (node: Node) => node.tagName || (node.type === 'image' ? 'img' : node.type === 'link' ? 'a' : node.type === 'textnode' ? '#text' : node.type === 'wrapper' ? 'body' : 'div');

/** Plain words a visitor reads in one stored text field. Line breaks survive as newlines. */
export function plain(html: unknown): string {
  if (typeof html !== 'string' || !html) return '';
  const $ = load(html.replace(/<br\s*\/?>/gi, '\n'), null, false);
  return $.root().text().replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').trim();
}
export const ownText = (node: Node) => plain(typeof node.content === 'string' && node.content.trim() ? node.content : typeof node.components === 'string' ? node.components : '');
/** All the words inside a node, for labels and for comparing what a visitor sees. */
export function nodeText(node: Node): string {
  if (node.vbHidden) return '';
  return [ownText(node), ...children(node).map(nodeText)].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

const SECTION_TAGS = new Set(['section', 'header', 'footer', 'nav']);
export type Located = { page: Page; node: Node; parent: Node | null; path: string };

export function visit(page: Page, fn: (located: Located) => boolean | void) {
  const go = (node: Node, parent: Node | null, path: string) => {
    if (fn({ page, node, parent, path }) === false) return;
    children(node).forEach((child, index) => go(child, node, path ? `${path}.${index}` : String(index)));
  };
  go(rootOf(page), null, '');
}

/** The bands a visitor would call "sections": marked sections, or the page's direct children when nothing is marked. */
export function sectionsOf(page: Page): Located[] {
  const found: Located[] = [];
  visit(page, located => {
    if (located.parent && (located.node.vbSection || SECTION_TAGS.has(tagOf(located.node)))) { found.push(located); return false; }
  });
  if (found.length) return found;
  const root = rootOf(page);
  return children(root).map((node, index) => ({ page, node, parent: root, path: String(index) }));
}
export const headingOf = (node: Node): string => {
  let heading = '';
  walk(node, child => { if (!heading && /^h[1-6]$/.test(tagOf(child))) heading = nodeText({ ...child, vbHidden: false }); });
  return heading || nodeText({ ...node, vbHidden: false }).slice(0, 60);
};
export const short = (value: string, max = 160) => (value.length > max ? `${value.slice(0, max - 1)}…` : value);
/**
 * Before and after, shown so no changed value is ever cut off: short lines in full, long ones from the
 * first word that differs to the last. Opening hours sit well inside the first limit.
 */
export function wordsChanged(was: string, now: string): [string, string] {
  if (was.length <= 200 && now.length <= 200) return [was, now];
  const a = was.split(/\s+/), b = now.split(/\s+/);
  let start = 0; while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let end = 0; while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1;
  const cut = (words: string[]) => { const from = Math.max(0, start - 2), to = Math.min(words.length, words.length - end + 2); return `${from ? '…' : ''}${short(words.slice(from, to).join(' '), 400)}${to < words.length ? '…' : ''}`; };
  return [cut(a), cut(b)];
}

export function findPage(document: WebsiteDocument, idOrSlug: string): Page {
  const wanted = idOrSlug.replace(/^\//, '');
  const page = document.project.pages.find(item => item.id === wanted)
    || document.project.pages.find(item => item.slug === wanted && wanted !== '')
    || (['home', 'homepage', ''].includes(wanted.toLowerCase()) ? document.project.pages.find(item => item.id === document.homePage) : undefined)
    || document.project.pages.find(item => item.name.toLowerCase() === wanted.toLowerCase());
  if (!page) throw new WebsiteEditError(`There is no page called "${short(idOrSlug, 60)}". Read the website again and use a page it lists.`);
  return page;
}

function resolve(document: WebsiteDocument, value: string): Located {
  const split = value.indexOf(':');
  const page = document.project.pages.find(item => item.id === value.slice(0, split));
  let found: Located | null = null;
  if (page) {
    let node: Node | undefined = rootOf(page), parent: Node | null = null;
    const path = value.slice(split + 1);
    for (const index of path ? path.split('.') : []) { parent = node ?? null; node = node ? children(node)[Number(index)] : undefined; }
    if (node) found = { page, node, parent, path };
  }
  if (!found) throw new WebsiteEditError(`"${value}" is not on this website any more. Read the website again and use a fresh ref.`);
  return found;
}

export const PLACEHOLDER = /(replace this answer|add the information that matters|to be confirmed|\bTBD\b|placeholder|add your (practice|article|text)|introduce your practice, your approach|share your story and the values|explain what you want to make possible|describe this offering using|describe what is included|your practice’s footer details|team member name|verified role and credentials|enter a verified figure|lorem ipsum)/i;

const classNames = (node: Node | null) => (node?.classes || []).map(item => (typeof item === 'string' ? item : item.name));

export type WebsiteOutline = {
  look: Record<string, string>;
  pages: { id: string; name: string; address: string; home?: true; hidden?: true; seoTitle?: string; description?: string; sections: string[]; contents?: string[] }[];
  unfinished?: string[];
};
/**
 * A short, readable map of the site with a ref for everything that can be changed. The chosen page
 * comes in full; the other pages come in full too while they fit, and otherwise as section names.
 */
export function outline(document: WebsiteDocument, chosen?: string, limit = 24_000): WebsiteOutline {
  const main = chosen ? findPage(document, chosen) : findPage(document, document.homePage);
  const unfinished: string[] = [];
  const describe = (page: Page) => {
    const contents: string[] = [];
    visit(page, ({ node, path, parent }) => {
      const at = `${page.id}:${path}`, tag = tagOf(node), words = ownText(node), missing = node.attributes?.[MISSING_ATTRIBUTE], hidden = node.vbHidden ? ' (hidden)' : '';
      if (PLACEHOLDER.test(words) || missing !== undefined || node.type === 'image' && !node.attributes?.src && !classNames(parent).includes('vbd-pic')) unfinished.push(at);
      if (tag === 'a' || node.type === 'link') contents.push(`${at} link "${short(nodeText({ ...node, vbHidden: false }), 90)}" -> ${short(String(node.attributes?.href || '(no address)'), 140)}${hidden}`);
      else if (tag === 'img') contents.push(`${at} image "${short(String(node.attributes?.alt || ''), 90)}" ${node.attributes?.src ? short(String(node.attributes.src), 120) : '(no picture yet)'}${hidden}`);
      else if (words) contents.push(`${at} ${tag} "${short(words, 420)}"${missing !== undefined ? ' (a mark only the member sees: set_text here turns it into real text)' : ''}${hidden}`);
    });
    return contents;
  };
  const pages = document.project.pages.map(page => ({
    id: page.id, name: page.name, address: `/${page.slug}`,
    ...(page.id === document.homePage ? { home: true as const } : {}), ...(page.visible === false ? { hidden: true as const } : {}),
    ...(page.seoTitle ? { seoTitle: page.seoTitle } : {}), ...(page.description ? { description: page.description } : {}),
    sections: sectionsOf(page).map(({ node, path }) => `${page.id}:${path} ${node.vbCategory || tagOf(node)} "${short(headingOf(node), 80)}"${node.vbHidden ? ' (hidden)' : ''}`),
    contents: describe(page),
  }));
  let used = JSON.stringify(pages.map(({ contents: _contents, ...rest }) => rest)).length;
  const order = [main.id, ...pages.map(page => page.id).filter(id => id !== main.id)];
  const full = new Set<string>();
  for (const id of order) { const size = JSON.stringify(pages.find(page => page.id === id)!.contents).length; if (id === main.id || used + size <= limit) { full.add(id); used += size; } }
  return {
    look: Object.fromEntries([...new Set([...TOKEN_KEYS, ...COLOR_SETTINGS])].map(key => [key, document.tokens[key]]).filter(([, value]) => value)),
    pages: pages.map(({ contents, ...rest }) => (full.has(rest.id) ? { ...rest, contents } : rest)),
    ...(unfinished.length ? { unfinished: unfinished.slice(0, 40) } : {}),
  };
}

// ── What needs the member's one tap ─────────────────────────────────────────

const BOOKING_WORDS = /\b(book(ing)?|schedul(e|ing)|appointments?|request a visit|reserve)\b/i;
export const isBookingLink = (node: Node) => BOOKING_WORDS.test(`${nodeText({ ...node, vbHidden: false })} ${node.attributes?.href || ''} ${node.attributes?.title || ''}`);

const NEW_PAGE = 'This is a brand-new page.', GONE_PAGE = 'This removes a page.', GONE_SECTION = 'This removes a section.';
const NEW_ADDRESS = 'This changes a page address, so old links to it stop working.', NEW_BOOKING = 'This changes where patients book.', REVIEWS = 'This puts patient reviews on your site.';
const REVIEW_WORDS = /\b(reviews|testimonials?|kind words|what (our |my )?(patients|clients|people|families) (say|are saying))\b/i;
const hrefOf = (node: Node) => String(node.attributes?.href || '');
/** Every address a "Book" link on this website already goes to. */
function bookingAddresses(document: WebsiteDocument): Set<string> {
  const found = new Set<string>();
  for (const page of document.project.pages) walk(rootOf(page), node => { if (tagOf(node) === 'a' && hrefOf(node) && isBookingLink(node)) found.add(hrefOf(node)); });
  return found;
}
export const isReviews = (node: Node) => node.vbCategory === 'Testimonials' || REVIEW_WORDS.test(headingOf(node));

/** What the member is told to look at twice before the draft goes live. */
export function reasonsToPublish(live: WebsiteDocument, draft: WebsiteDocument): string[] {
  const reasons = new Set<string>(), was = new Map(live.project.pages.map(page => [page.id, page]));
  const reviews = (document: WebsiteDocument) => document.project.pages.flatMap(page => sectionsOf(page).filter(({ node }) => isReviews(node)).map(({ node }) => nodeText(node))).filter(Boolean);
  for (const page of draft.project.pages) {
    const old = was.get(page.id);
    if (!old) { reasons.add(NEW_PAGE); continue; }
    if (old.slug !== page.slug) reasons.add(NEW_ADDRESS);
    // A section with a new heading is the same section, so those left over are paired by their kind.
    const same = (a: Node, b: Node) => (!!a.attributes?.id && a.attributes.id === b.attributes?.id) || headingOf(a) === headingOf(b);
    const before = sectionsOf(old).map(item => item.node), now = sectionsOf(page).map(item => item.node);
    const added = now.filter(node => !before.some(item => same(item, node)));
    for (const node of before.filter(item => !now.some(other => same(item, other)))) {
      const twin = added.findIndex(item => item.vbCategory === node.vbCategory && tagOf(item) === tagOf(node));
      if (twin < 0) reasons.add(GONE_SECTION); else added.splice(twin, 1);
    }
  }
  if (live.project.pages.some(page => !draft.project.pages.some(item => item.id === page.id))) reasons.add(GONE_PAGE);
  const booked = bookingAddresses(live);
  if ([...bookingAddresses(draft)].some(href => !booked.has(href))) reasons.add(NEW_BOOKING);
  const shown = new Set(reviews(live));
  if (reviews(draft).some(words => !shown.has(words))) reasons.add(REVIEWS);
  return [...reasons];
}

// ── Safety on words, pictures and colours ───────────────────────────────────

const CLAIM = /\b(guaranteed? (results?|recovery|relief|cures?|outcomes?)|(results?|recovery|relief) guaranteed|100% (success|effective|cure[ds]?)|cure[sd]?|miracle|risk.free|permanently (fix|end|heal)(es|s)?|get off (your )?med(ication)?s)\b/ig;
const NOT_A_PROMISE = /\b(no|not|never|cannot|can't|don't|doesn't|isn't|without|there is no|rather than|instead of)\b[^.!?]{0,40}$/i;
/** Words that promise a medical outcome. Honest lines such as "there is no cure" are left alone. */
export function promisedOutcome(value: string): string | null {
  for (const match of value.matchAll(CLAIM)) if (!NOT_A_PROMISE.test(value.slice(0, match.index))) return match[0];
  return null;
}
function checkWords(...values: (string | undefined)[]) {
  for (const value of values) {
    if (!value) continue;
    const promise = promisedOutcome(value);
    if (promise) throw new WebsiteCheckError(`"${promise}" promises a medical result, so it can't go on a practice website. Word it as what the practice does instead.`);
    if (PLACEHOLDER.test(value)) throw new WebsiteCheckError(`"${short(value, 80)}" reads like filler text. Use the practice's real details, or ask the member for the missing fact.`);
  }
}

type Rgb = [number, number, number];
function rgb(value: string | undefined): Rgb | null {
  const input = String(value || '').trim().toLowerCase();
  if (input === 'white') return [255, 255, 255];
  if (input === 'black') return [0, 0, 0];
  const hex = input.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/)?.[1];
  if (hex) { const long = hex.length === 3 ? [...hex].map(c => c + c).join('') : hex; return [0, 2, 4].map(i => parseInt(long.slice(i, i + 2), 16)) as Rgb; }
  const parts = input.match(/^rgb\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*\)$/);
  return parts ? parts.slice(1, 4).map(Number) as Rgb : null;
}
/** WCAG contrast ratio, or null when either colour isn't a plain one we can measure. */
export function contrast(a: string | undefined, b: string | undefined): number | null {
  const one = rgb(a), two = rgb(b);
  if (!one || !two) return null;
  const light = (color: Rgb) => { const [r, g, bl] = color.map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [high, low] = [light(one), light(two)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}
const token = (document: WebsiteDocument, value: string | number | undefined) => { const name = String(value || '').match(/^var\(--([\w-]+)\)$/)?.[1]; return name ? document.tokens[name] : value === undefined ? undefined : String(value); };
function parentsOf(root: Node, target: Node): Node[] {
  if (root === target) return [root];
  for (const child of children(root)) { const chain = parentsOf(child, target); if (chain.length) return [root, ...chain]; }
  return [];
}
/** Advice, never a stop: the member gets the colours they picked, and Webster says when they are hard to read. */
function readable(document: WebsiteDocument, page: Page, node: Node): string[] {
  const chain = parentsOf(rootOf(page), node).reverse();
  const color = chain.map(item => item.style?.color).find(Boolean);
  const background = chain.map(item => item.style?.background ?? item.style?.['background-color']).find(value => value && !/^(transparent|none|inherit)$/i.test(String(value)));
  const ratio = contrast(token(document, color), token(document, background));
  return ratio !== null && ratio < 4.5 ? [`The words in "${short(headingOf(node), 40)}" are hard to read in these colours (${ratio.toFixed(1)} to 1, 4.5 is easy). It is saved as asked. Tell the member in one sentence and offer an easier shade.`] : [];
}
function checkLook(before: WebsiteDocument, after: WebsiteDocument, changed: string[]): string[] {
  const notes: string[] = [];
  const pairs: [string, string, string][] = [['text', 'background', 'text on the page background'], ['text', 'surface', 'text on the light bands'], ['white', 'primary', 'the text on buttons'], ['white', 'secondary', 'the text on dark bands']];
  for (const [front, back, name] of pairs) {
    if (!changed.includes(front) && !changed.includes(back)) continue;
    const at = (doc: WebsiteDocument) => contrast(front === 'white' ? doc.tokens[back === 'primary' ? 'on-primary' : 'on-dark'] || '#ffffff' : doc.tokens[front], doc.tokens[back]);
    const now = at(after), was = at(before);
    if (now !== null && now < 4.5 && !(was !== null && was <= now)) notes.push(`With that colour, ${name} is hard to read (${now.toFixed(1)} to 1, 4.5 is easy). It is saved as asked. Tell the member in one sentence and offer an easier shade.`);
  }
  return notes;
}

// ── Making the changes ──────────────────────────────────────────────────────

const html = (value: string) => escape(value).replace(/\n/g, '<br>');
function setWords(node: Node, value: string) {
  if (typeof node.components === 'string' && !(typeof node.content === 'string' && node.content.trim())) node.components = html(value);
  else node.content = html(value);
}
/** Swaps words inside stored HTML without touching tags or attributes. */
function swapWords(value: string, find: string, next: string): [string, number] {
  const pattern = new RegExp([...find.trim()].map(char => ({ '&': '&(?:amp;)?', "'": "(?:'|’|&#39;|&apos;)", '’': "(?:'|’|&#39;|&apos;)", '"': '(?:"|&quot;)', '<': '&lt;', '>': '(?:>|&gt;)' }[char] || (/\s/.test(char) ? '(?:\\s|&nbsp;)+' : char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).join(''), 'gi');
  let count = 0;
  const out = value.split(/(<[^>]*>)/).map(part => (part.startsWith('<') ? part : part.replace(pattern, () => { count += 1; return html(next); }))).join('');
  return [out, count];
}
const digits = (value: string) => value.replace(/\D/g, '');

const uniqueId = (page: Page, base: string) => {
  const taken = new Set<string>();
  walk(rootOf(page), node => { if (node.attributes?.id) taken.add(String(node.attributes.id)); });
  const stem = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'section';
  let id = stem; for (let n = 2; taken.has(id); n += 1) id = `${stem}-${n}`;
  return id;
};

export type EditContext = {
  /** Pictures from this member's own library, as `/api/visual-media/{id}`. Nothing else may be placed. */
  media?: Set<string>;
  /** Reviews this practice really has. Review sections may only repeat these. */
  reviews?: string[];
  /** Practice contact facts used when expanding `<np-book>`. */
  bookingLink?: string;
  phone?: string;
  email?: string;
};
/** Crisis notice text from `design-library.ts:73`, written by `<np-notice></np-notice>`. */
export const CRISIS_NOTICE_TEXT = 'In a crisis, call or text 988. If someone is in danger, call 911. This practice is not an emergency service.';
const BOOK_CALENDAR_MARK = 'data-np-book-cal';

/** Expands `<np-menu>`, `<np-book>` and `<np-notice>` into normal page HTML before `readPageHtml`. */
function expandAppParts(source: string, document: WebsiteDocument, context: EditContext): { html: string; notes: string[]; calendars: number } {
  const notes: string[] = [];
  let calendars = 0;
  // Normalize self-closing forms so cheerio does not nest following siblings inside them.
  let html = source.replace(/<(np-(?:menu|book|notice|form|pause))((?:\s[^<>]*?)?)\s*\/>/gi, '<$1$2></$1>');
  if (!/<np-(?:menu|book|notice)\b/i.test(html)) return { html, notes, calendars };
  const $ = load(html, null, false);
  const visible = document.project.pages.filter(item => item.visible !== false || item.id === document.homePage);
  $('np-menu').each((_, el) => {
    const links = visible.map(item => `<a href="page:${escape(item.id)}">${escape(item.name)}</a>`).join('');
    $(el).replaceWith(
      `<button class="vb-menu" type="button" aria-expanded="false" aria-controls="site-menu" data-vb-toggle="site-menu" data-vb-open-class="is-open">Menu</button><nav id="site-menu" class="vb-nav" aria-label="Main" data-np-menu="true">${links}</nav>`,
    );
  });
  $('np-notice').each((_, el) => {
    $(el).replaceWith(`<p class="vb-notice" data-np-notice="crisis">${escape(CRISIS_NOTICE_TEXT)}</p>`);
  });
  $('np-book').each((_, el) => {
    const node = $(el);
    const label = node.text().trim() || 'Book a visit';
    const wantCalendar = node.attr('view') === 'calendar';
    const rawBooking = (context.bookingLink || '').trim();
    if (wantCalendar && rawBooking && calendarHost(rawBooking)) {
      calendars += 1;
      node.replaceWith(`<span ${BOOK_CALENDAR_MARK}="${escape(rawBooking)}"></span>`);
    } else if (rawBooking && safeUrl(rawBooking)) {
      node.replaceWith(`<a class="vb-book" href="${escape(rawBooking)}">${escape(label)}</a>`);
    } else if (context.phone) {
      const num = context.phone.replace(/[^\d+]/g, '');
      notes.push('No booking link is saved in Practice Information yet, so the booking button calls the office.');
      node.replaceWith(`<a class="vb-book" href="tel:${escape(num || context.phone)}">${escape(label === 'Book a visit' ? 'Call the office' : label)}</a>`);
    } else if (context.email) {
      notes.push('No booking link is saved in Practice Information yet, so the booking button opens email.');
      node.replaceWith(`<a class="vb-book" href="mailto:${escape(context.email)}">${escape(label === 'Book a visit' ? 'Email the office' : label)}</a>`);
    } else {
      notes.push('No booking link, phone, or email is saved yet, so the booking button points to #contact.');
      node.replaceWith(`<a class="vb-book" href="#contact">${escape(label)}</a>`);
    }
  });
  return { html: $.root().html() || '', notes, calendars };
}

/** Replaces calendar marker spans (which survived `readPageHtml`) with validated booking calendar iframes. */
function restoreCalendars(nodes: Node[]): void {
  const visitList = (list: Node[]) => {
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const src = item.attributes?.[BOOK_CALENDAR_MARK];
      if (typeof src === 'string' && calendarHost(src)) {
        list[i] = { tagName: 'iframe', attributes: { [CALENDAR_ATTRIBUTE]: CALENDAR, src, title: 'Book a visit', loading: 'lazy' }, style: { width: '100%', 'min-height': '640px', border: '0' } };
      } else if (Array.isArray(item.components)) {
        visitList(item.components);
      }
    }
  };
  visitList(nodes);
}

/** Keeps every `<nav data-np-menu="true">` in step with the website's visible pages. Returns ids of pages whose menu changed. */
export function syncMenus(document: WebsiteDocument): string[] {
  const visible = document.project.pages.filter(item => item.visible !== false || item.id === document.homePage);
  const byId = new Map(visible.map(item => [item.id, item]));
  const changed = new Set<string>();
  for (const page of document.project.pages) {
    walk(rootOf(page), node => {
      if (tagOf(node) !== 'nav' || node.attributes?.['data-np-menu'] !== 'true') return;
      const existing = children(node);
      const kept: Node[] = [];
      const seen = new Set<string>();
      for (const child of existing) {
        const href = String(child.attributes?.href || '');
        const pageId = href.startsWith('page:') ? href.slice(5) : null;
        if (pageId) {
          const target = byId.get(pageId);
          if (!target) { changed.add(page.id); continue; }
          seen.add(pageId);
          if (ownText(child) !== target.name) {
            setWords(child, target.name);
            changed.add(page.id);
          }
          kept.push(child);
        } else {
          kept.push(child);
        }
      }
      for (const target of visible) {
        if (!seen.has(target.id)) {
          kept.push({ type: 'link', tagName: 'a', content: escape(target.name), attributes: { href: `page:${target.id}` } });
          changed.add(page.id);
        }
      }
      node.components = kept;
    });
  }
  return [...changed];
}
const CODE_HOSTS = new Set(['section', 'header', 'footer', 'div', 'article', 'aside']);
const codeClass = (node: Node) => [...(node.classes || []).map(item => typeof item === 'string' ? item : item.name), ...String(node.attributes?.class || '').split(/\s+/)].find(name => /^vb-code-\d+$/.test(name));
const usesClass = (rule: any, name: string) => new RegExp(`\\.${name}(?![\\w-])`).test(String(rule?.selectorsAdd || ''));
/** The CSS written for this part, for telling whether its look changed. */
export const codeRules = (document: WebsiteDocument, node: Node): unknown[] => { const name = codeClass(node), own = name ? partRule(document.ownCss, name) : ''; return name ? [...(document.project.styles || []).filter(rule => usesClass(rule, name)), ...(own ? [own] : [])] : []; };

const fontOf = (value: string) => { const found = fontSetting(value); if (!found) throw new WebsiteEditError(`"${short(value, 60)}" isn't a Google Font. Any family from fonts.google.com works, for example "Fraunces, serif".`); return found; };
const reason = <T,>(work: () => T): { use: T } | { why: string } => { try { return { use: work() }; } catch (e) { if (e instanceof WebsiteCheckError || e instanceof WebsiteEditError) return { why: e.message }; throw e; } };
/** Where code may point: this website, real addresses, and pictures that are the member's own or were already there. */
const rulesFor = (document: WebsiteDocument, context: EditContext, kept?: Set<string>): PageRules => ({ link: href => reason(() => checkLink(document, href)), image: src => reason(() => (kept?.has(src) ? src : checkImage(src, context))) });
const leftOut = (left: string[]) => left.map(item => `Left out: ${item}`);

type Written = { nodes: Node[]; css: string; notes: string[] };
/** Reads Webster's HTML and checks what it says. The design is his; the facts, the reviews and the pictures have to be real. */
function readWritten(document: WebsiteDocument, html: string, old: Node, context: EditContext): Written {
  const pictures = new Set<string>(), quotes: string[] = [];
  walk(old, item => { if (tagOf(item) === 'img' && item.attributes?.src) pictures.add(String(item.attributes.src)); if (tagOf(item) === 'blockquote') quotes.push(nodeText(item)); });
  const expanded = expandAppParts(html, document, context);
  const read = readPageHtml(expanded.html, rulesFor(document, context, pictures));
  if (expanded.calendars > 0) restoreCalendars(read.nodes);
  const holder: Node = { components: read.nodes }, said = nodeText(holder), notes = [...expanded.notes, ...leftOut(read.left)];
  let shows = expanded.calendars > 0;
  walk(holder, item => {
    if (['img', 'svg', 'form', 'iframe'].includes(tagOf(item))) shows = true;
    if (tagOf(item) === 'blockquote' && ![...quotes, ...(context.reviews || [])].some(review => same(review, nodeText(item)))) throw new WebsiteCheckError("I can only show reviews this practice really received, word for word. That one isn't in the practice's saved reviews.");
  });
  if (!said && !shows) throw new WebsiteCheckError('That would leave this part empty.');
  checkWords(said);
  if (read.scripts.length) notes.push('Left out: your own JavaScript. The sealed frame for it is not switched on yet. Tell the member so, and build the closest version with CSS and SVG.');
  return { nodes: read.nodes, css: read.css, notes };
}
/** Cleans CSS. Colours and fonts that the website has a setting for go into that setting, so one change later still reaches every page. */
function readCss(document: WebsiteDocument, css: string, context: EditContext): { css: string; notes: string[] } {
  const read = cleanPageCss(css, rulesFor(document, context).image);
  for (const [key, value] of Object.entries(read.tokens)) {
    const use = /-font$/.test(key) ? fontSetting(value) : isColor(key) ? colorValue(value, key === 'wash' || key === 'wash-deep') ?? value : value;
    if (use) document.tokens[key] = use; else read.left.push(`the font "${short(value, 40)}": it isn't a Google Font`);
  }
  return { css: read.css, notes: leftOut(read.left) };
}

/** The CSS Webster wrote for one part, for telling whether its look changed. */
const partRule = (css: string | undefined, name: string) => { let found = ''; if (css?.includes(`.${name}`)) postcss.parse(css).each(item => { if (item.type === 'rule' && item.selector === `.${name}`) found = item.toString(); }); return found; };

/** New insides and new CSS for one part. The part itself, its address and its place on the page stay. */
function setCode(document: WebsiteDocument, node: Node, change: { html?: string; css?: string }, context: EditContext): string[] {
  const notes: string[] = [], hasForm = (item: Node): boolean => tagOf(item) === 'form' || children(item).some(hasForm), hadForm = hasForm(node);
  let css = change.css;
  if (change.html !== undefined) {
    const read = readWritten(document, change.html, node, context), only = read.nodes.length === 1 ? read.nodes[0] : null;
    // He may write the part with its own <section> around it, or only what goes inside.
    if (only && tagOf(only) === tagOf(node)) { node.components = children(only); if (typeof only.content === 'string') node.components = [{ type: 'textnode', content: only.content }]; node.attributes = { ...node.attributes, ...Object.fromEntries(Object.entries(only.attributes || {}).filter(([key]) => key !== 'id')) }; if (only.style) node.style = only.style; const kept = codeClass({ classes: node.classes, attributes: {} }); if (kept) delete node.style?.contain; }
    else node.components = read.nodes;
    if (hadForm && !hasForm(node)) notes.push('This part had the contact form, and the new HTML has none. Put <np-form></np-form> where it should be.');
    delete node.content; notes.push(...read.notes);
    if (read.css) css = [read.css, css].filter(Boolean).join('\n');
  }
  if (css !== undefined) {
    const old = codeClass(node), styles = document.project.styles || [];
    let shared = 0;
    if (old) for (const page of document.project.pages) walk(rootOf(page), item => { if (codeClass(item) === old) shared += 1; });
    // A copied part (the header on every page, say) keeps its own look when only one copy is restyled.
    const fresh = !old || shared > 1;
    const name = fresh ? `vb-code-${1 + Math.max(0, ...[...JSON.stringify([document.project, document.reusable, document.ownCss]).matchAll(/vb-code-(\d+)/g)].map(match => Number(match[1])))}` : old!;
    if (fresh) {
      if (node.classes?.length) node.classes = [...node.classes.filter(item => (typeof item === 'string' ? item : item.name) !== old), name];
      else node.attributes = { ...node.attributes, class: [...String(node.attributes?.class || '').split(/\s+/).filter(item => item && item !== old), name].join(' ') };
    }
    const read = readCss(document, css, context), root = postcss.parse(read.css), part = postcss.rule({ selector: `.${name}` }), shares: postcss.ChildNode[] = [];
    notes.push(...read.notes);
    // Everything is tied to this part: "&" is the part itself, and any other rule is about what is inside it.
    for (const item of [...(root.nodes || [])]) {
      if (item.type === 'atrule' && /^(-webkit-)?(keyframes|property)$/.test(item.name)) shares.push(item);
      else if (item.type === 'rule' && (/\b(html|body)\b|:root/i.test(item.selector) || /&\s*[+~]/.test(item.selector))) notes.push(`Left out "${short(item.selector, 40)}": rules for one part stay inside that part.`);
      else part.append(item);
    }
    if (!fresh) document.project.styles = styles.filter(rule => !usesClass(rule, name));
    const site = postcss.parse(document.ownCss || '');
    if (!fresh) site.each(item => { if (item.type === 'rule' && item.selector === `.${name}`) item.remove(); });
    if (shares.length || part.nodes?.length) site.append(...shares.map(item => item.clone()), ...(part.nodes?.length ? [part] : []));
    document.ownCss = site.toString();
    if (!document.ownCss.trim()) delete document.ownCss;
    // What was set on the part directly would win over its CSS, so the newer choice replaces it.
    const own = (part.nodes || []).flatMap(item => (item.type === 'rule' && /^&$/.test(item.selector) ? (item.nodes || []).flatMap(one => (one.type === 'decl' ? [one.prop] : [])) : item.type === 'decl' ? [item.prop] : []));
    node.style = Object.fromEntries(Object.entries(node.style || {}).filter(([key]) => key !== 'contain' && !own.some(prop => key === prop || key.startsWith(`${prop}-`))));
  }
  return notes;
}

/** Everything between the shared header and footer. A header or footer inside `write_page` is left out and named. */
function writePage(document: WebsiteDocument, page: Page, change: { html?: string; css?: string }, context: EditContext): string[] {
  const notes: string[] = [];
  let css = change.css;
  if (change.html !== undefined) {
    const root = rootOf(page), read = readWritten(document, change.html, root, context), old = children(root);
    // <main> keeps its place, but the parts inside it stay the page's own parts, so each one can still be moved, hidden or circled.
    const rawParts = read.nodes.flatMap(node => (tagOf(node) === 'main' && Array.isArray(node.components) ? node.components : [node]));
    const parts: Node[] = [];
    for (const part of rawParts) {
      if (isHeader(part)) { notes.push('Left out <header> from this page: put the shared header in write_css instead.'); continue; }
      if (isFooter(part)) { notes.push('Left out <footer> from this page: put the shared footer in write_css instead.'); continue; }
      if (tagOf(part) !== '#text') part.vbSection = true;
      parts.push(part);
    }
    const top = old.filter(isHeader), bottom = old.filter(isFooter);
    root.components = [...top, ...parts, ...bottom]; delete root.content;
    notes.push(...read.notes);
    if (read.css) css = [read.css, css].filter(Boolean).join('\n');
  }
  if (css !== undefined) { const read = readCss(document, css, context); page.ownCss = read.css; if (!read.css) delete page.ownCss; notes.push(...read.notes); }
  return notes;
}
const same = (a: string, b: string) => a.replace(/[\s"“”'’]+/g, ' ').trim().toLowerCase() === b.replace(/[\s"“”'’]+/g, ' ').trim().toLowerCase();

function checkLink(document: WebsiteDocument, href: string): string {
  const value = href.trim();
  if (value.startsWith('page:')) { if (!document.project.pages.some(page => page.id === value.slice(5))) throw new WebsiteEditError(`"${short(value, 60)}" doesn't match a page on this website.`); return value; }
  if (!safeUrl(value)) throw new WebsiteCheckError(`"${short(value, 80)}" isn't a web address, phone link or email link that can be used.`);
  return value;
}
function checkImage(src: string, context: EditContext) {
  if (!context.media?.has(src)) throw new WebsiteCheckError("That picture isn't in the practice's own library yet. Add it to the website library first, then use the address it gives.");
  return src;
}

type SectionInput = { kind: typeof SECTION_KINDS[number]; heading: string; intro?: string; items?: { title: string; text: string }[]; button?: { label: string; href: string }; image?: { src: string; alt: string } };
function buildSection(document: WebsiteDocument, page: Page, input: SectionInput, context: EditContext, tone: number, top = false): Node {
  checkWords(input.heading, input.intro, ...(input.items || []).flatMap(item => [item.title, item.text]), input.button?.label);
  const need = (what: string) => { throw new WebsiteEditError(`A ${input.kind.replace(/_/g, ' ')} section needs ${what}. Ask the member if you don't have it.`); };
  const items = input.items || [];
  const heading = textNode(html(input.heading), top ? 'h1' : 'h2', top ? { 'font-size': 'clamp(32px, 5vw, 56px)', 'line-height': '1.1', margin: '0' } : { margin: '0' });
  const intro = input.intro ? [textNode(html(input.intro), 'p', { margin: '0', 'max-width': '68ch' })] : [];
  const action = input.button ? [box([button(html(input.button.label), checkLink(document, input.button.href))], { display: 'flex' })] : [];
  const picture = input.image ? [{ type: 'image', tagName: 'img', attributes: { src: checkImage(input.image.src, context), alt: input.image.alt, loading: 'lazy' }, style: { width: '100%', height: 'auto', 'border-radius': 'var(--radius)' } } as Node] : [];
  const grid = (nodes: Node[], min = 240) => box(nodes, { display: 'grid', 'grid-template-columns': `repeat(auto-fit, minmax(min(100%, ${min}px), 1fr))`, gap: '24px' });
  const card = (nodes: Node[]) => box(nodes, { padding: '28px', background: 'var(--background)', border: '1px solid var(--border)', 'border-radius': 'var(--radius)', display: 'flex', 'flex-direction': 'column', gap: '10px' });
  const title = (value: string) => textNode(html(value), 'h3', { margin: '0' });
  const words = (value: string) => textNode(html(value), 'p', { margin: '0' });
  let parts: Node[];
  if (input.kind === 'cards' || input.kind === 'steps') {
    if (!items.length) need('at least one item with a title and text');
    parts = [heading, ...intro, grid(items.map((item, index) => card([...(input.kind === 'steps' ? [textNode(String(index + 1), 'span', { 'font-weight': '700', color: 'var(--primary)' })] : []), title(item.title), words(item.text)]))), ...action];
  } else if (input.kind === 'faq') {
    if (!items.length) need('at least one question with its answer');
    parts = [heading, ...intro, ...items.map(item => ({ tagName: 'details', components: [textNode(html(item.title), 'summary', { 'font-weight': '600', cursor: 'pointer' }), textNode(html(item.text), 'p', { margin: '12px 0 0' })], style: { padding: '20px', border: '1px solid var(--border)', 'border-radius': 'var(--radius)', background: 'var(--background)' } } as Node)), ...action];
  } else if (input.kind === 'reviews') {
    if (!items.length) need('at least one real review');
    for (const item of items) if (!context.reviews?.some(review => same(review, item.text))) throw new WebsiteCheckError("I can only show reviews this practice really received, word for word. That one isn't in the practice's saved reviews.");
    parts = [heading, ...intro, grid(items.map(item => card([{ tagName: 'blockquote', components: [words(item.text)], style: { margin: '0' } }, textNode(html(item.title), 'p', { margin: '0', 'font-weight': '600' })])), 280), ...action];
  } else if (input.kind === 'contact') {
    parts = [box([box([heading, ...intro, ...items.map(item => box([title(item.title), words(item.text)])), ...action], { display: 'flex', 'flex-direction': 'column', gap: '18px' }), contactForm()], { display: 'grid', 'grid-template-columns': 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '40px' })];
  } else if (input.kind === 'image_and_text') {
    if (!picture.length) need("a picture from the practice's library");
    parts = [box([box([heading, ...intro, ...items.flatMap(item => [title(item.title), words(item.text)]), ...action], { display: 'flex', 'flex-direction': 'column', gap: '18px' }), ...picture], { display: 'grid', 'grid-template-columns': 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '40px', 'align-items': 'center' })];
  } else {
    if (input.kind === 'call_to_action' && !action.length) need('a button and where it goes');
    if (!intro.length && !items.length && !action.length) need('some words under the heading');
    parts = [heading, ...intro, ...items.flatMap(item => [title(item.title), words(item.text)]), ...picture, ...action];
  }
  const category = { text: 'About', cards: 'Services', steps: 'Features', faq: 'FAQ', call_to_action: 'CTA', contact: 'Contact', reviews: 'Testimonials', image_and_text: 'About' }[input.kind];
  return {
    tagName: 'section', name: input.heading.slice(0, 80), vbSection: true, vbCategory: top ? 'Hero' : category,
    attributes: { id: uniqueId(page, input.heading), 'data-vb-section': top ? 'Hero' : category },
    style: { padding: 'var(--section-spacing) 32px', background: tone % 2 ? 'var(--surface)' : 'var(--background)', color: 'var(--text)' },
    components: [box(parts, { 'max-width': 'var(--content-width)', margin: '0 auto', display: 'flex', 'flex-direction': 'column', gap: '24px' })],
  };
}

const sectionAt = (located: Located) => {
  if (!sectionsOf(located.page).some(item => item.node === located.node)) throw new WebsiteEditError('That ref is not a section. Use one from the "sections" list.');
  return located;
};
function parentIn(page: Page, node: Node): Node {
  const chain = parentsOf(rootOf(page), node);
  if (chain.length < 2) throw new WebsiteEditError('That part of the page was moved or removed by an earlier change in this list.');
  return chain[chain.length - 2];
}
const take = (page: Page, node: Node) => { const list = parentIn(page, node).components as Node[]; list.splice(list.indexOf(node), 1); };
const put = (page: Page, node: Node, anchor: Node, after: boolean) => { const list = parentIn(page, anchor).components as Node[]; list.splice(list.indexOf(anchor) + (after ? 1 : 0), 0, node); };
export const isHeader = (node: Node) => ['header', 'nav'].includes(tagOf(node)) || node.vbCategory === 'Header' || node.vbCategory === 'Navigation';
export const isFooter = (node: Node) => tagOf(node) === 'footer' || node.vbCategory === 'Footer';

/** Adds one link to a menu that already links to this website's own pages, shaped like its neighbours. */
function addToMenu(document: WebsiteDocument, page: Page, target: Page): boolean {
  const own = (node: Node) => { const href = String(node.attributes?.href || ''); return href.startsWith('page:') || document.project.pages.some(item => item.slug && href === `/${item.slug}`) || href === '/'; };
  for (const { node: header } of sectionsOf(page).filter(({ node }) => isHeader(node))) {
    let done = false;
    walk(header, node => {
      if (done) return;
      const links = children(node).filter(child => tagOf(child) === 'a' && own(child) && !isBookingLink(child));
      const wrapped = links.length ? [] : children(node).filter(child => tagOf(child) === 'li' && children(child).some(item => tagOf(item) === 'a' && own(item)));
      if (links.length + wrapped.length < 2) return;
      const model = (links.length ? links : wrapped)[(links.length || wrapped.length) - 1];
      const copy = freshIds(model);
      const anchor = links.length ? copy : children(copy).find(item => tagOf(item) === 'a')!;
      if (Array.isArray(anchor.components)) anchor.components = [];
      setWords(anchor, target.name);
      anchor.attributes = { ...anchor.attributes, href: `page:${target.id}` };
      delete anchor.attributes['aria-current']; delete anchor.attributes['data-active'];
      children(node).splice(children(node).indexOf(model) + 1, 0, copy);
      done = true;
    });
    if (done) return true;
  }
  return false;
}

export type EditResult = {
  document: WebsiteDocument; lines: string[]; pages: string[];
  /** For Webster, not for the member: code that was left out, and colours that are hard to read. */
  notes: string[];
};
/**
 * Applies every change or none. All refs are looked up before the first change is made, so moving or
 * adding one section never makes a later ref in the same list point somewhere else.
 */
export function applyChanges(original: WebsiteDocument, changes: WebsiteChange[], context: EditContext = {}): EditResult {
  const document = clone(original);
  const lines: string[] = [], notes: string[] = [], touched = new Set<string>();
  const at = changes.map(change => ({
    target: 'ref' in change ? resolve(document, change.ref) : null,
    after: 'after' in change && change.after ? resolve(document, change.after) : null,
    before: 'before' in change && change.before ? resolve(document, change.before) : null,
    page: 'page' in change ? findPage(document, change.page) : null,
  }));
  changes.forEach((change, index) => {
    const { target, after, before } = at[index];
    const page = at[index].page ?? target?.page ?? null;
    if (page) { if (!document.project.pages.includes(page)) throw new WebsiteEditError('That page was removed by an earlier change in this list.'); touched.add(page.id); }
    const on = page ? ` on ${page.name}` : '';
    switch (change.op) {
      case 'set_text': {
        const { node } = target!, was = ownText(node);
        if (!was && children(node).length) throw new WebsiteEditError(`"${change.ref}" holds other parts, not words. Use the ref of the line itself.`);
        if (['img', 'input', 'iframe', 'video'].includes(tagOf(node))) throw new WebsiteEditError(`"${change.ref}" isn't text.`);
        checkWords(change.text);
        setWords(node, change.text);
        const [before, now] = wordsChanged(was, change.text);
        // The mark of a missing fact becomes an ordinary line once the fact is there. Visitors never see a mark.
        const missing = node.attributes?.[MISSING_ATTRIBUTE] !== undefined;
        if (missing) {
          delete node.attributes![MISSING_ATTRIBUTE];
          node.classes = (node.classes || []).filter(item => (typeof item === 'string' ? item : item.name) !== 'vbd-missing');
          if (node.name === 'Missing') node.name = 'Text';
        }
        lines.push(was && !missing ? `Changed "${before}" to "${now}"${on}` : `Added "${short(change.text, 200)}"${on}`);
        break;
      }
      case 'replace_everywhere': {
        checkWords(change.text);
        const from = digits(change.find), to = digits(change.text), phone = from.length >= 7 && /^[\d\s().+-]+$/.test(change.find);
        const mail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(change.find);
        let count = 0; const names = new Set<string>();
        for (const item of document.project.pages) walk(rootOf(item), node => {
          let here = 0;
          for (const key of ['content', 'components'] as const) if (typeof node[key] === 'string') { const [next, n] = swapWords(node[key] as string, change.find, change.text); node[key] = next; here += n; }
          const href = String(node.attributes?.href || '');
          if (phone && to && /^tel:/i.test(href) && digits(href).endsWith(from.slice(-10))) { node.attributes!.href = `tel:${to.length === 10 ? '+1' : '+'}${to}`; here += 1; }
          if (mail && change.text && href.toLowerCase().startsWith(`mailto:${change.find.toLowerCase()}`)) { node.attributes!.href = `mailto:${change.text}${href.slice(7 + change.find.length)}`; here += 1; }
          if (here) { count += here; names.add(item.name); touched.add(item.id); }
        });
        if (!count) throw new WebsiteEditError(`I couldn't find "${short(change.find, 80)}" anywhere on the website.`);
        lines.push(change.text ? `Changed "${change.find}" to "${short(change.text, 400)}" on ${[...names].join(', ')}` : `Removed "${change.find}" from ${[...names].join(', ')}`);
        break;
      }
      case 'set_link': {
        const { node } = target!;
        if (tagOf(node) !== 'a') throw new WebsiteEditError(`"${change.ref}" isn't a link or button.`);
        const name = nodeText({ ...node, vbHidden: false }) || 'the link';
        node.attributes = { ...node.attributes, href: checkLink(document, change.href) };
        if (change.label) { checkWords(change.label); const inner = children(node).find(child => ownText(child)); setWords(inner && !ownText(node) ? inner : node, change.label); }
        lines.push(`Pointed "${short(change.label || name, 60)}" to ${change.href.startsWith('page:') ? findPage(document, change.href.slice(5)).name : short(change.href, 80)}${on}`);
        break;
      }
      case 'set_image': {
        const { node } = target!;
        if (tagOf(node) !== 'img') throw new WebsiteEditError(`"${change.ref}" isn't a picture.`);
        node.attributes = { ...node.attributes, src: checkImage(change.src, context), alt: change.alt };
        lines.push(`Changed the picture to "${short(change.alt, 60)}"${on}`);
        break;
      }
      case 'set_style': {
        const { node } = target!;
        const style = { ...change.style } as Record<string, string>;
        if (style['font-family'] && !/^var\(/.test(style['font-family'])) style['font-family'] = fontOf(style['font-family']);
        for (const [key, value] of Object.entries(style)) { const why = valueProblem(key, value, rulesFor(document, context).image); if (why) throw new WebsiteCheckError(`"${key}: ${short(value, 60)}" ${why}.`); }
        node.style = { ...node.style, ...style };
        if (style.color || style.background || style['background-color']) notes.push(...readable(document, target!.page, node));
        lines.push(`Changed the ${partNames(Object.keys(style))} of "${short(headingOf(node), 50)}"${on}`);
        break;
      }
      case 'set_code': {
        const { node, parent } = target!, name = short(headingOf(node), 60), was = nodeText({ ...node, vbHidden: false });
        if (change.html === undefined && change.css === undefined) throw new WebsiteEditError('Give the html, the css or both.');
        if (!parent || !CODE_HOSTS.has(tagOf(node))) throw new WebsiteEditError(`"${change.ref}" can't be rewritten as code. Use the ref of its section, or set_text for a line of words.`);
        notes.push(...setCode(document, node, change, context));
        const [old, now] = wordsChanged(was, nodeText({ ...node, vbHidden: false }));
        lines.push(old === now ? `Changed the look of "${name}"${on}` : `Changed "${old}" to "${now}"${on}`);
        break;
      }
      case 'write_page': {
        if (change.html === undefined && change.css === undefined) throw new WebsiteEditError('Give the html, the css or both.');
        notes.push(...writePage(document, page!, change, context));
        lines.push(change.html === undefined ? `Changed the design of the ${page!.name} page` : `Rewrote the ${page!.name} page`);
        break;
      }
      case 'write_css': {
        let css = change.css;
        let nextHeader: Node[] | undefined;
        let nextFooter: Node[] | undefined;
        if (change.header !== undefined) {
          const readH = readWritten(document, change.header, rootOf(findPage(document, document.homePage)), context);
          notes.push(...readH.notes);
          if (readH.css) css = [css, readH.css].filter(Boolean).join('\n');
          const found = readH.nodes.filter(isHeader);
          nextHeader = found.length ? found : readH.nodes.length ? [{ tagName: 'header', vbSection: true, components: readH.nodes }] : [];
        }
        if (change.footer !== undefined) {
          const readF = readWritten(document, change.footer, rootOf(findPage(document, document.homePage)), context);
          notes.push(...readF.notes);
          if (readF.css) css = [css, readF.css].filter(Boolean).join('\n');
          const found = readF.nodes.filter(isFooter);
          nextFooter = found.length ? found : readF.nodes.length ? [{ tagName: 'footer', vbSection: true, components: readF.nodes }] : [];
        }
        const read = readCss(document, css, context), parts = postcss.parse(document.ownCss || '').nodes.filter(item => item.type === 'rule' && /^\.vb-code-\d+$/.test(item.selector));
        // The CSS of single parts was written on purpose, so it stays below the new shared design.
        document.ownCss = [read.css, ...parts.map(item => item.toString())].filter(Boolean).join('\n');
        if (!document.ownCss) delete document.ownCss;
        if (nextHeader || nextFooter) {
          for (const item of document.project.pages) {
            const root = rootOf(item), existing = children(root);
            const top = nextHeader ? nextHeader.map(node => freshIds(node)) : existing.filter(isHeader);
            const mid = existing.filter(node => !isHeader(node) && !isFooter(node));
            const bot = nextFooter ? nextFooter.map(node => freshIds(node)) : existing.filter(isFooter);
            root.components = [...top, ...mid, ...bot];
          }
          syncMenus(document);
        }
        document.project.pages.forEach(item => touched.add(item.id)); notes.push(...read.notes);
        lines.push('Changed the design of the whole website');
        break;
      }
      case 'set_look': {
        const next = { ...change.tokens } as Record<string, string>, keys = Object.keys(next);
        if (!keys.length) throw new WebsiteEditError('Say which colour, font or spacing to change.');
        for (const key of ['heading-font', 'body-font']) if (next[key]) next[key] = fontOf(next[key]);
        if (Object.values(next).some(value => /url\s*\(|[<>{};\\]|expression|javascript|@import/i.test(value))) throw new WebsiteCheckError("That style value can't be used.");
        if (document.sourceDesign) {
          const used = JSON.stringify(document.project) + document.sourceDesign.css;
          const unused = keys.filter(key => !used.includes(`var(--${key})`));
          if (unused.length) throw new WebsiteEditError(`This design doesn't take its ${unused.join(', ').replace(/-/g, ' ')} from one shared setting. Change it on each part with set_style instead.`);
        }
        const was = clone(document), look = !document.sourceDesign && !!document.tokens['design-style'];
        for (const key of keys.filter(isColor)) {
          const value = colorValue(next[key], key === 'wash' || key === 'wash-deep');
          // An older website may use a colour this cannot read, such as a see-through one. One with a look needs a readable value.
          if (value) next[key] = value; else if (look || key === 'main') throw new WebsiteEditError(`"${short(next[key], 40)}" isn't a solid colour. Use a code such as #1F4E79 or a colour name.`);
        }
        let result: Recolored | undefined;
        if (look) document.tokens = (result = recolor(document.tokens, next, change.everything)).tokens;
        else {
          const { main, ...rest } = next, unused = Object.keys(rest).filter(key => !(TOKEN_KEYS as readonly string[]).includes(key));
          if (unused.length) throw new WebsiteEditError(`This website has no separate ${sentence([...new Set(unused.map(settingName))])}. Change it on each part with set_style instead.`);
          document.tokens = { ...document.tokens, ...(main ? { primary: main } : {}), ...rest };
        }
        const changed = Object.keys(document.tokens).filter(key => document.tokens[key] !== was.tokens[key] && key !== 'own-colors');
        if (!changed.length) { if (changes.length === 1) throw new WebsiteEditError('The website already looks like that, so nothing was changed.'); break; }
        notes.push(...checkLook(was, document, changed));
        document.project.pages.forEach(item => touched.add(item.id));
        // Only what really changed is named.
        lines.push(`Changed the ${lookNames(result?.whole ? ['main', ...keys.filter(key => !isColor(key) && changed.includes(key))] : keys.map(key => (key === 'main' ? 'primary' : key)).filter(key => changed.includes(key)), !!result?.whole)}`);
        for (const { key, darker } of result?.moved || []) lines.push(`Used a slightly ${darker ? 'darker' : 'lighter'} shade than you asked for the ${settingName(key)}, so the words stay easy to read`);
        break;
      }
      case 'add_section': {
        const list = sectionsOf(page!), anchor = after ?? before;
        if (anchor) { sectionAt(anchor); if (anchor.page !== page) throw new WebsiteEditError('The place you chose is on a different page.'); }
        const footer = list.find(({ node }) => isFooter(node));
        const place = anchor?.node ?? footer?.node ?? list[list.length - 1]?.node;
        const position = place ? list.findIndex(({ node }) => node === place) : 0;
        const made = buildSection(document, page!, change, context, position);
        if (place) put(page!, made, place, after ? true : before ? false : !footer);
        else { const root = rootOf(page!); root.components = [...children(root), made]; }
        lines.push(`Added a "${short(change.heading, 60)}" section${on}`);
        break;
      }
      case 'move_section': {
        const anchor = after ?? before;
        if (!anchor) throw new WebsiteEditError('Say which section it should go before or after.');
        sectionAt(target!); sectionAt(anchor);
        if (anchor.page !== page || anchor.node === target!.node) throw new WebsiteEditError('Pick a different section on the same page.');
        take(page!, target!.node); put(page!, target!.node, anchor.node, !!after);
        lines.push(`Moved "${short(headingOf(target!.node), 50)}" ${after ? 'below' : 'above'} "${short(headingOf(anchor.node), 50)}"${on}`);
        break;
      }
      case 'hide_section': case 'show_section': {
        sectionAt(target!);
        // The visual builder marks a hidden section in both places, so both are kept in step.
        const { 'data-vb-hidden': _mark, ...attributes } = target!.node.attributes || {};
        if (change.op === 'hide_section') { target!.node.vbHidden = true; target!.node.attributes = { ...attributes, 'data-vb-hidden': 'true' }; }
        else { delete target!.node.vbHidden; target!.node.attributes = attributes; }
        lines.push(`${change.op === 'hide_section' ? 'Hid' : 'Showed'} "${short(headingOf(target!.node), 60)}"${on}`);
        break;
      }
      case 'delete_section': {
        sectionAt(target!);
        const name = headingOf(target!.node);
        take(page!, target!.node);
        lines.push(`Removed "${short(name, 60)}"${on}`);
        break;
      }
      case 'set_page': {
        checkWords(change.name, change.seoTitle, change.description);
        if (change.visible === false && page!.id === document.homePage) throw new WebsiteEditError('The home page has to stay visible.');
        if (change.slug !== undefined && document.project.pages.some(item => item !== page && item.slug === change.slug)) throw new WebsiteEditError(`Another page already uses the address /${change.slug}.`);
        const said: string[] = [];
        if (change.name) { said.push(`name to "${change.name}"`); page!.name = change.name; }
        if (change.slug !== undefined) { said.push(`address to /${change.slug}`); page!.slug = change.slug; }
        if (change.seoTitle) { said.push(`Google title to "${short(change.seoTitle, 70)}"`); page!.seoTitle = change.seoTitle; }
        if (change.description) { said.push(`Google description to "${change.description}"`); page!.description = change.description; }
        if (change.visible !== undefined) { said.push(change.visible ? 'to show' : 'to hidden'); page!.visible = change.visible; }
        if (!said.length) throw new WebsiteEditError('Say what to change about the page.');
        if (change.name !== undefined || change.visible !== undefined) syncMenus(document).forEach(id => touched.add(id));
        lines.push(`Set the ${page!.name} page's ${said.join(', ')}`);
        break;
      }
      case 'add_page': {
        checkWords(change.name, change.seoTitle, change.description);
        if (document.project.pages.some(item => item.slug === change.slug)) throw new WebsiteEditError(`There is already a page at /${change.slug}.`);
        if (document.project.pages.length >= 50) throw new WebsiteEditError('This website already has the most pages it can hold.');
        const home = findPage(document, document.homePage);
        let id = change.slug; for (let n = 2; document.project.pages.some(item => item.id === id); n += 1) id = `${change.slug}-${n}`;
        const root = rootOf(home);
        const made: Page = { id, name: change.name, slug: change.slug, seoTitle: change.seoTitle || '', description: change.description || '', ogImage: '', visible: true, frames: [{ component: { ...clone({ ...root, components: [] }) } }] };
        document.project.pages.push(made);
        // The header and footer are shared by look, not by reference, so a new page starts with the home page's own.
        const top = sectionsOf(home).filter(({ node }) => isHeader(node)).map(({ node }) => clone(node));
        const bottom = sectionsOf(home).filter(({ node }) => isFooter(node)).map(({ node }) => clone(node));
        rootOf(made).components = [...top, ...bottom];
        if (change.html !== undefined) notes.push(...writePage(document, made, { html: change.html, css: change.css }, context));
        else {
          if (!change.heading) throw new WebsiteEditError('Give the html of the new page, or at least its heading.');
          const middle = [buildSection(document, made, { kind: 'text', heading: change.heading, intro: change.intro || change.description || nextIntro(change.sections) }, context, 0, true), ...(change.sections || []).map((item, n) => buildSection(document, made, item, context, n + 1))];
          rootOf(made).components = [...top, ...middle, ...bottom];
        }
        touched.add(made.id);
        let linked = 0;
        if (change.menu !== false) {
          const synced = syncMenus(document);
          if (synced.length) { linked = synced.length; synced.forEach(id => touched.add(id)); }
          else for (const item of document.project.pages) if (addToMenu(document, item, made)) { linked += 1; touched.add(item.id); }
        }
        lines.push(`Added the ${change.name} page${linked ? ' and put it in the menu' : ''}`);
        break;
      }
      case 'delete_page': {
        if (page!.id === document.homePage) throw new WebsiteEditError("The home page can't be removed.");
        const gone = page!;
        document.project.pages = document.project.pages.filter(item => item !== gone);
        touched.delete(gone.id);
        let links = 0;
        for (const item of document.project.pages) walk(rootOf(item), node => {
          if (!Array.isArray(node.components)) return;
          const kept = node.components.filter(child => { const href = String(child.attributes?.href || ''); const points = tagOf(child) === 'a' && (href === `page:${gone.id}` || (gone.slug && href === `/${gone.slug}`)); if (points) { links += 1; touched.add(item.id); } return !points; });
          node.components = kept;
        });
        syncMenus(document).forEach(id => touched.add(id));
        lines.push(`Removed the ${gone.name} page${links ? ' and the links to it' : ''}`);
        break;
      }
    }
  });
  if (stable(document) === stable(original)) throw new WebsiteEditError('The website already says that, so there was nothing to change.');
  return { document, lines, pages: [...touched], notes: [...new Set(notes)].slice(0, 30) };
}
const nextIntro = (sections: { intro?: string }[] | undefined) => sections?.find(item => item.intro)?.intro;

// ── Undo that keeps what came after ─────────────────────────────────────────

const CONFLICT = Symbol('conflict');
const plainObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const cssRulesOf = (css: string): [string, string][] | null => {
  if (!css.trim()) return [];
  try {
    const counts = new Map<string, number>();
    return postcss.parse(css).nodes.map(node => {
      const base = node.type === 'rule' ? node.selector.trim() : node.type === 'atrule' ? `@${node.name} ${node.params}`.trim() : node.toString();
      const n = (counts.get(base) || 0) + 1; counts.set(base, n);
      return [n === 1 ? base : `${base}#${n}`, node.toString()] as [string, string];
    });
  } catch { return null; }
};
function mergeCss(base: string, ours: string, theirs: string): string | undefined | typeof CONFLICT {
  if (ours === theirs || theirs === base) return ours || undefined;
  if (ours === base) return theirs || undefined;
  const b = cssRulesOf(base), o = cssRulesOf(ours), t = cssRulesOf(theirs);
  if (!b || !o || !t) return CONFLICT;
  const bMap = new Map(b), oMap = new Map(o), tMap = new Map(t);
  const order: string[] = [];
  for (const list of [o, t]) for (const [key] of list) if (!order.includes(key)) order.push(key);
  const out: string[] = [];
  for (const key of order) {
    const bv = bMap.get(key), ov = oMap.get(key), tv = tMap.get(key);
    if (ov === tv || tv === bv) { if (ov !== undefined) out.push(ov); }
    else if (ov === bv) { if (tv !== undefined) out.push(tv); }
    else return CONFLICT;
  }
  return out.length ? out.join('\n') : undefined;
}
function merge(base: unknown, ours: unknown, theirs: unknown): unknown {
  const b = stable(base), o = stable(ours), t = stable(theirs);
  if (o === t || t === b) return ours;
  if (o === b) return theirs;
  if (plainObject(base) && plainObject(ours) && plainObject(theirs)) {
    const out: Record<string, unknown> = {};
    for (const key of new Set([...Object.keys(ours), ...Object.keys(theirs)])) {
      const value = key === 'ownCss' && [base[key], ours[key], theirs[key]].every(v => v === undefined || typeof v === 'string')
        ? mergeCss(String(base[key] || ''), String(ours[key] || ''), String(theirs[key] || ''))
        : merge(base[key], ours[key], theirs[key]);
      if (value === CONFLICT) return CONFLICT;
      if (value !== undefined) out[key] = value;
    }
    return out;
  }
  if (Array.isArray(base) && Array.isArray(ours) && Array.isArray(theirs)) {
    if (base.length === ours.length && base.length === theirs.length) { const out = base.map((value, index) => merge(value, ours[index], theirs[index])); return out.includes(CONFLICT) ? CONFLICT : out; }
    return mergeList(base, ours, theirs);
  }
  return CONFLICT;
}
/** Lists that gained or lost items: keep both sides when their edits sit in different places. */
function mergeList(base: unknown[], ours: unknown[], theirs: unknown[]): unknown {
  const span = (from: unknown[], to: unknown[]) => {
    let start = 0; while (start < from.length && start < to.length && stable(from[start]) === stable(to[start])) start += 1;
    let end = 0; while (end < from.length - start && end < to.length - start && stable(from[from.length - 1 - end]) === stable(to[to.length - 1 - end])) end += 1;
    return { start, end: from.length - end, put: to.slice(start, to.length - end) };
  };
  const one = span(base, ours), two = span(base, theirs);
  const [first, second] = one.start < two.start || (one.start === two.start && one.end <= two.end) ? [one, two] : [two, one];
  if (first.end > second.start || (first.start === second.start && first.end === second.end)) return CONFLICT;
  return [...base.slice(0, first.start), ...first.put, ...base.slice(first.end, second.start), ...second.put, ...base.slice(second.end)];
}
/** Takes `after` back to `before` inside `current`. Returns null when later work changed the same place. */
export function revert(current: WebsiteDocument, after: WebsiteDocument, before: WebsiteDocument): WebsiteDocument | null {
  const merged = merge(after, current, before);
  return merged === CONFLICT ? null : merged as WebsiteDocument;
}
