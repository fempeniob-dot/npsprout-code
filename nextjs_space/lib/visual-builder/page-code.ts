import { load } from 'cheerio';
import postcss from 'postcss';
import { contactForm } from './catalog';
import { COLOR_SETTINGS, colorValue } from './colors';
import { cleanDrawings } from './css-drawing';
import { hexOf } from './design-styles';
import { HTML, OWN_DATA, SVG_ATTRIBUTES, SVG_TAGS } from './page-tags';
import { walk, type Node } from './types';

/**
 * A whole page, or the shared design of a website, written by Webster in his own HTML and CSS.
 *
 * The HTML is read into the same parts as the rest of the website, so undo, circling a part and editing by
 * hand keep working. The CSS is kept as cleaned text. Design is free here. What stays out is code that runs,
 * loads something from another address, or hides facts in a stylesheet. One bad line never loses a page:
 * it is left out and named in `left`, so Webster can put it right and can't claim it is there.
 */
export type PageRules = {
  /** The address to use, or a reason it can't be used. */
  link: (href: string) => { use: string } | { why: string };
  image: (src: string) => { use: string } | { why: string };
};
/** `root`: the class and style of <body>, for the part that holds the whole page. */
export type PageHtml = { nodes: Node[]; css: string; scripts: string[]; left: string[]; root: { attributes: Record<string, string>; style: Record<string, string> } };

const INLINE = new Set('strong b em i u s small sub sup mark abbr cite q code time br wbr span'.split(' '));
const HTML_ATTRIBUTES = /^(id|class|title|alt|role|lang|dir|hidden|open|width|height|colspan|rowspan|scope|span|datetime|tabindex|aria-[a-z-]+|data-vb-(toggle|open-class|tabs))$/;
const LOCAL = /^url\(\s*(["']?)#[\w-]+\1\s*\)$/i;
const MOST_LEFT = 40, MOST_HTML = 200_000;
/** A little under what a saved page may have (35 levels, 5,000 parts), because the page itself counts too. */
const MOST_LEVELS = 32, MOST_PARTS = 4_900;

type Parsed = { type: string; name?: string; data?: string; attribs?: Record<string, string>; children?: Parsed[] };
const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const clip = (value: string, max = 70) => { const flat = value.replace(/\s+/g, ' ').trim(); return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat; };
const collector = () => { const left: string[] = []; return { left, leave: (what: string) => { if (left.length < MOST_LEFT && !left.includes(what)) left.push(what); } }; };

// ── Values ──────────────────────────────────────────────────────────────────

/** Signs written as a code, such as "\\2192" for an arrow, become the sign itself, so every check sees what a visitor sees. */
const signs = (value: string) => value.replace(/\\([0-9a-f]{1,6})[ \t\n]?/gi, (all, code) => { const n = parseInt(code, 16); return n > 0xa0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : all; });
/** One value as it gets saved, or why it can't be. The same rules for style attributes and stylesheets. */
export function cleanValue(prop: string, value: string, image: PageRules['image']): { use: string } | { why: string } {
  const read = cleanDrawings(prop.toLowerCase() === 'content' ? signs(value.trim()) : value.trim());
  if (!read) return { why: 'holds a drawing that can’t be read' };
  const why = valueProblem(prop, read.rest, image);
  return why ? { why } : { use: read.value };
}
/** Why one CSS value can't be used, or null when it can. */
export function valueProblem(prop: string, value: string, image: PageRules['image']): string | null {
  if (!/^(--[\w-]+|-?[a-z][a-z-]*)$/i.test(prop) || /^(behavior|-moz-binding)$/i.test(prop)) return 'is not a CSS property';
  // A backslash can spell a blocked word in a way no check would see.
  if (/\\|<\/|<!|\/\*|[{};\x00-\x08]/.test(value)) return 'has signs that are not allowed';
  if (/expression\s*\(|javascript\s*:|vbscript\s*:|data\s*:/i.test(value)) return 'could run code';
  if (/\b(image-set|cross-fade|src|element|paint|image)\s*\(/i.test(value)) return 'can load something from outside';
  const all = value.match(/url\s*\(/gi)?.length || 0, read = [...value.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]*))\s*\)/gi)];
  if (all !== read.length) return 'has an address that can’t be read';
  for (const match of read) { const address = match[1] ?? match[2] ?? match[3] ?? ''; if (/^#[\w-]+$/.test(address)) continue; const answer = image(address); if ('why' in answer) return answer.why; }
  // Words belong in the page, where people, screen readers and the fact check can read them.
  if (prop.toLowerCase() === 'content' && /[\p{L}\p{N}]/u.test([...value.matchAll(/"([^"]*)"|'([^']*)'/g)].map(m => m[1] ?? m[2]).join(''))) return 'puts words in the CSS. Put them in the HTML';
  return null;
}

// ── HTML ────────────────────────────────────────────────────────────────────

/** Reads HTML into parts of the website. `<style>` and `<script>` are taken out and handed back separately. */
export function readPageHtml(source: string, rules: PageRules): PageHtml {
  let parts = 0;
  const { left, leave } = collector(), css: string[] = [], scripts: string[] = [];
  const kids = (el: Parsed) => (el.children || []).filter(child => child.type !== 'comment' && child.type !== 'directive');
  const text = (el: Parsed): string => (el.type === 'text' ? el.data || '' : (el.children || []).map(text).join(''));

  const attributesOf = (el: Parsed, svg: boolean) => {
    const attributes: Record<string, string> = {}, style: Record<string, string> = {};
    for (const [name, raw] of Object.entries(el.attribs || {})) {
      const value = String(raw);
      if (/^on/i.test(name)) { leave(`"${name}" on <${el.name}>: code can’t run in the page itself. Use the sealed frame.`); continue; }
      if (name === 'style') {
        let root: postcss.Root; try { root = postcss.parse(`a{${value}}`); } catch { leave(`a style on <${el.name}> that can’t be read`); continue; }
        root.walkDecls(item => { const prop = item.prop.toLowerCase(), read = cleanValue(prop, item.value, rules.image); if ('why' in read) leave(`"${prop}: ${clip(item.value)}" ${read.why}`); else style[prop.startsWith('--') ? item.prop : prop] = read.use; });
        continue;
      }
      if (name === 'href') {
        if (svg) { if (/^#[\w-]+$/.test(value)) attributes.href = value; else leave(`an address on <${el.name}>`); continue; }
        if (el.name !== 'a') { leave(`"href" on <${el.name}>`); continue; }
        const answer = rules.link(value); if ('use' in answer) attributes.href = answer.use; else leave(`the link "${clip(text(el), 40)}" to ${clip(value)}: ${answer.why}`);
        continue;
      }
      if (name === 'src') { if (el.name !== 'img') { leave(`"src" on <${el.name}>`); continue; } const answer = rules.image(value); if ('use' in answer) attributes.src = answer.use; else leave(`the picture ${clip(value)}: ${answer.why}`); continue; }
      if (/^(target|rel|loading|decoding|srcset|sizes|type)$/.test(name)) continue;
      if (!OWN_DATA.test(name) && !(svg ? SVG_ATTRIBUTES : HTML_ATTRIBUTES).test(name)) { leave(`"${name}" on <${el.name}>`); continue; }
      if (/url\s*\(/i.test(value) && !LOCAL.test(value.trim())) { leave(`an outside address in "${name}"`); continue; }
      // "vb-" and "vbd" names belong to the builder itself.
      const kept = name === 'class' ? value.split(/\s+/).filter(item => /^[a-zA-Z_][\w:/.-]*$/.test(item) && !/^vbd?(-|$)/.test(item)).join(' ') : name === 'id' ? (/^[a-zA-Z][\w-]*$/.test(value) && !/^vb-/.test(value) ? value : '') : value;
      if (kept || name === 'alt' || ['hidden', 'open'].includes(name)) attributes[name] = kept;
    }
    return { attributes, style };
  };

  const isInline = (el: Parsed): boolean => el.type === 'text' || (INLINE.has(el.name || '') && !Object.keys(el.attribs || {}).some(name => !['class', 'title', 'datetime', 'lang'].includes(name)) && kids(el).every(isInline));
  const written = (el: Parsed): string => {
    if (el.type === 'text') return escape(el.data);
    const { attributes } = attributesOf(el, false), names = Object.entries(attributes).map(([name, value]) => ` ${name}="${escape(value)}"`).join('');
    return /^w?br$/.test(el.name || '') ? `<${el.name}>` : `<${el.name}${names}>${kids(el).map(written).join('')}</${el.name}>`;
  };

  /** One space between two things that stand in a line is part of the words: "Calm care", not "Calmcare". */
  const inLine = (el?: Parsed) => !!el && (el.type === 'text' ? !!el.data?.trim() : INLINE.has(el.name || '') || /^(a|img|button|svg|output)$/.test(el.name || ''));
  const inside = (el: Parsed, svg: boolean, depth: number): Node[] => {
    const all = kids(el);
    return all.flatMap((child, i) => (!svg && child.type === 'text' && !child.data?.trim() ? (inLine(all[i - 1]) && inLine(all[i + 1]) ? [{ type: 'textnode', content: ' ' }] : []) : build(child, svg, depth + 1)));
  };
  const build = (el: Parsed, svg: boolean, depth = 0): Node[] => {
    if (el.type === 'text') return el.data?.trim() ? [{ type: 'textnode', content: escape(el.data) }] : [];
    if (++parts > MOST_PARTS) { leave(`everything after ${MOST_PARTS} parts: the page is too long`); return []; }
    if (depth > MOST_LEVELS) { leave(`what lies deeper than ${MOST_LEVELS} levels in <${clip(el.name || '', 30)}>`); return []; }
    const tag = el.name || '';
    if (tag === 'style') {
      const media = el.attribs?.media?.trim() || '';
      if (media && !/^[\w\s():,.<>=/%-]+$/.test(media)) { leave(`a <style> for "${clip(media)}"`); return []; }
      css.push(media && media.toLowerCase() !== 'all' ? `@media ${media}{${text(el)}}` : text(el)); return [];
    }
    if (tag === 'script') { const code = text(el).trim(); if (code) scripts.push(code); return []; }
    if (/^(html|body)$/.test(tag)) return inside(el, svg, depth);
    if (/^(head|meta|link|title|base|template|noscript)$/.test(tag) && !svg) { if (tag === 'link') leave('a <link>: fonts are set in the website’s settings, and CSS goes in the css part'); if (/^(template|noscript)$/.test(tag)) leave(`<${tag}> and what is in it`); return tag === 'head' ? inside(el, svg, depth) : []; }
    // The app's own form: its fields, its checks and its warning about health details stay as they are.
    if (tag === 'np-form') return [contactForm()];
    if (tag === 'form') { leave('your own form: the app’s contact form is in its place'); return [contactForm()]; }
    if (tag === 'np-pause') return [pauseButton()];
    const inSvg = svg || tag === 'svg';
    let named = tag;
    if (!(inSvg ? SVG_TAGS.has(tag) : HTML.includes(tag))) {
      if (inSvg || /^(iframe|object|embed|video|audio|canvas|input|select|textarea|option|label|math)$/.test(tag)) { leave(`<${clip(tag, 30)}>`); return []; }
      // A wrapper with another name still holds the layout and the member's words. A browser shows a name it doesn't know in the line.
      named = tag === 'menu' ? 'ul' : tag === 'output' || (tag.includes('-') && kids(el).every(isInline)) ? 'span' : 'div';
      if (!/^(hgroup|search|menu|output|center)$/.test(tag)) leave(`the name <${clip(tag, 30)}>: it became a <${named}> with the same class`);
    }
    const { attributes, style } = attributesOf(el, inSvg);
    if (tag === 'img') {
      if (!attributes.src) return [];
      if (attributes.alt === undefined) { attributes.alt = ''; leave(`the picture ${clip(attributes.src)} has no description. Add alt text`); }
      return [{ type: 'image', tagName: 'img', attributes: { loading: 'lazy', ...attributes }, style }];
    }
    if (tag === 'button') attributes.type = 'button';
    const node: Node = { ...(tag === 'a' && !inSvg ? { type: 'link' } : {}), tagName: named, attributes, ...(Object.keys(style).length ? { style } : {}) }, inner = kids(el);
    if (['section', 'header', 'footer'].includes(tag) && !inSvg) node.vbSection = true;
    if (!inSvg && inner.length && inner.every(isInline)) { node.content = inner.map(written).join('').trim(); if (!node.type) node.type = 'text'; }
    else if (inner.length) node.components = inside(el, inSvg, depth);
    return [node];
  };
  const none: PageHtml = { nodes: [], css: '', scripts, left, root: { attributes: {}, style: {} } };
  if (source.length > MOST_HTML) { leave(`the HTML: it is too long (more than ${MOST_HTML} signs)`); return none; }
  // "<np-form/>" means the same as "<np-form></np-form>". A browser would put everything after it inside.
  const body = source.replace(/<!doctype[^>]*>/gi, '').replace(/<(np-[a-z]+)((?:\s[^<>]*?)?)\s*\/>/gi, '<$1$2></$1>');
  const own = /<body(\s[^>]*)>/i.exec(body), holder = own ? (load(`<div${own[1]}></div>`, null, false).root().contents().toArray() as unknown as Parsed[])[0] : null;
  const top = { type: 'root', children: load(body, null, false).root().contents().toArray() as unknown as Parsed[] };
  const nodes = oneNameEach(inside(top, false, -1)), root = holder ? attributesOf(holder, false) : none.root;
  return { nodes, css: css.join('\n'), scripts, left, root };
}

const POINTERS = ['href', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'data-vb-toggle', 'headers'];
/** Two parts with one name: the second gets a new one, with everything near it that points to it. So a second drawing keeps its own colours. */
function oneNameEach(nodes: Node[]): Node[] {
  const taken = new Set<string>(), names = (node: Node) => { const out: string[] = []; walk(node, n => { if (n.attributes?.id) out.push(String(n.attributes.id)); }); return out; };
  const rename = (scope: Node, from: string, to: string) => walk(scope, n => {
    const swap = (value: string) => value.replace(/url\(\s*(["']?)#([\w-]+)\1\s*\)/gi, (all, _q, id) => (id === from ? `url(#${to})` : all));
    for (const [key, value] of Object.entries(n.attributes || {})) {
      if (typeof value !== 'string') continue;
      n.attributes![key] = key === 'id' ? (value === from ? to : value) : key === 'href' ? (value === `#${from}` ? `#${to}` : value) : POINTERS.includes(key) ? value.split(/\s+/).map(id => (id === from ? to : id)).join(' ') : swap(value);
    }
    for (const [key, value] of Object.entries(n.style || {})) if (typeof value === 'string') n.style![key] = swap(value);
  });
  const free = (id: string) => { let n = 2; while (taken.has(`${id}-${n}`)) n++; return `${id}-${n}`; };
  const visit = (node: Node) => {
    // A drawing is one world of its own. Everywhere else only the part itself gets the new name.
    if (node.tagName === 'svg') { for (const id of new Set(names(node))) { const next = taken.has(id) ? free(id) : id; if (next !== id) rename(node, id, next); taken.add(next); } return; }
    const id = node.attributes?.id; if (typeof id === 'string' && id) { const next = taken.has(id) ? free(id) : id; node.attributes!.id = next; taken.add(next); }
    if (Array.isArray(node.components)) node.components.forEach(visit);
  };
  nodes.forEach(visit); return nodes;
}

/** Where Webster wants the pause button. The app puts the working one there when the page is shown. */
export const pauseButton = (): Node => ({ tagName: 'span', attributes: { 'data-vb-pause': 'true' } });

// ── CSS ─────────────────────────────────────────────────────────────────────

const TOKEN_NAMES = new Set<string>([...COLOR_SETTINGS, 'heading-font', 'body-font', 'radius', 'button-radius', 'body-size', 'heading-size', 'section-spacing', 'content-width']);
const isTokenName = (name: string) => TOKEN_NAMES.has(name), COLORS = new Set<string>(COLOR_SETTINGS);
/** Splits what stands inside var(…) from its spare value. */
const VAR = /var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/;
function workedOut(value: string, known: Map<string, string>): string | null {
  let now = value; for (let i = 0; i < 20; i++) { const found = VAR.exec(now); if (!found) return /var\(/i.test(now) ? null : now; const next = known.get(found[1]) ?? found[2]; if (next === undefined) return null; now = now.replace(found[0], () => next.trim()); }
  return null;
}
/** A setting as the rest of the app reads it: every colour as a six-sign code. Null when it can't be worked out. */
function setting(name: string, value: string, known: Map<string, string>): string | null {
  const plain = workedOut(value, known); if (plain === null) return null;
  return COLORS.has(name) ? colorValue(plain.replace(/okl(?:ch|ab)\([^()]*\)/gi, item => hexOf(item) || item), /^wash/.test(name)) ?? null : plain.trim();
}
const AT_RULES = new Set(['media', 'supports', 'container', 'layer', 'keyframes', '-webkit-keyframes', 'property', 'starting-style']);
const MOST_CSS = 120_000;
export type PageCss = { css: string; tokens: Record<string, string>; left: string[]; moves: boolean };

/** Cleans a stylesheet. Colours and fonts set on :root that the website has a setting for become that setting. */
export function cleanPageCss(source: string, image: PageRules['image'] = () => ({ why: 'loads a picture from outside' }), saved = false): PageCss {
  const { left, leave } = collector(), tokens: Record<string, string> = {}, none = { css: '', tokens, left, moves: false };
  if (!source.trim()) return none;
  if (source.length > (saved ? 2 * MOST_CSS : MOST_CSS)) { leave('the CSS: it is too long'); return none; }
  let root: postcss.Root;
  try { root = postcss.parse(source); } catch { leave('the CSS: it can’t be read. Check its brackets'); return none; }
  root.walkComments(item => { item.remove(); });
  root.walkAtRules(item => {
    const name = item.name.toLowerCase();
    if (!AT_RULES.has(name)) { leave(`@${clip(item.name, 30)}`); item.remove(); return; }
    if (name === 'layer' && /(^|[\s,.])vbd?-/i.test(item.params)) { leave(`@layer ${clip(item.params)}: these names belong to the builder`); item.remove(); return; }
    if (/\\|<\/|<!|url\s*\(|["'][^"']*:/i.test(item.params)) { leave(`@${name} ${clip(item.params)}`); item.remove(); return; }
  });
  root.walkRules(rule => {
    if (/\\|<|url\s*\(|javascript/i.test(rule.selector)) { leave(`the selector "${clip(rule.selector)}"`); rule.remove(); return; }
    // The builder's own parts: the pause button, marks for the member, and the designed sections.
    if (saved && /^\.vb-code-\d+$/.test(rule.selector)) return;
    if (/\.vbd?(-|\b)|\[data-(vb|form)|data-website|\[\s*(class|id|data)[^\]]*vb/i.test(rule.selector)) { leave(`the selector "${clip(rule.selector)}": it belongs to the builder`); rule.remove(); }
  });
  const known = new Map<string, string>(), place = (item: postcss.Declaration) => { const rule = item.parent as postcss.Rule | undefined; return rule?.type === 'rule' && rule.parent?.type === 'root' ? rule.selector.trim() : ''; };
  const whole = /^(:root|html|body)(\s*,\s*(:root|html|body))*$/;
  root.walkDecls(item => {
    const read = cleanValue(item.prop, item.value, image);
    if ('why' in read) {
      leave(`"${clip(item.prop, 40)}: ${clip(item.value)}" ${read.why}`);
      // Without its mask, a pattern would become one solid block of colour.
      if (/^(-webkit-)?mask(-image)?$/i.test(item.prop)) { const beside: postcss.Declaration[] = []; item.parent?.each(other => { if (other.type === 'decl' && /^background(-color|-image)?$/i.test(other.prop)) beside.push(other); }); beside.forEach(other => { leave(`"${other.prop}" of the pattern that lost its shape`); other.remove(); }); }
      item.remove(); return;
    }
    item.value = read.use;
    if (item.important) { if (!saved) leave('"!important": your rules win without it'); item.important = false; }
    if (item.prop.startsWith('--') && whole.test(place(item))) known.set(item.prop, item.value);
  });
  // Settings of the website that stand in the CSS would win over the member's own choice later, so none stays behind.
  root.walkDecls(item => {
    const name = item.prop.slice(2); if (!item.prop.startsWith('--') || !isTokenName(name)) return;
    const at = place(item), dark = /^(\.dark|\[data-theme[^\]]*\]|:root\.dark|html\.dark)$/.test(at); if (!whole.test(at) && !dark) return;
    const value = dark ? null : setting(name, item.value, known);
    if (value === null) leave(dark ? `the dark version of "${name}": a website has one set of colours` : `"--${name}: ${clip(item.value)}" can’t be worked out`); else tokens[name] = value;
    item.remove();
  });
  root.walkRules(rule => { if (!rule.nodes?.length) rule.remove(); });
  // What was read is what gets written: the parser keeps the text as typed next to the text it checked.
  root.walk(item => { const raws = item.raws as Record<string, unknown>; for (const key of ['value', 'selector', 'params', 'important', 'between', 'afterName', 'before', 'after', 'semicolon', 'left', 'right']) delete raws[key]; });
  const css = root.toString();
  if (/<\/|<!|\\|@import|@charset|@namespace|@font-face/i.test(css)) { leave('the CSS: it holds something that can’t be used'); return { ...none, tokens: {} }; }
  return { css, tokens, left, moves: /animation(-name|-iteration-count)?\s*:[^;}]*\binfinite\b/i.test(css) };
}
/** The same cleaning again on what was saved, so nothing reaches a visitor that skipped it. Library pictures were checked when they were placed. */
export const savedCss = (value: unknown): string => (typeof value === 'string' && value ? cleanPageCss(value, src => (/^\/api\/visual-media\/[\w-]+$/.test(src) ? { use: src } : { why: 'loads a picture from outside' }), true).css : '');
