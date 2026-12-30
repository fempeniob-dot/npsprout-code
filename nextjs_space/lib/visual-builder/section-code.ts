import { load } from 'cheerio';
import postcss from 'postcss';
import { escape, safeStyle } from './render';
import type { Node } from './types';
import { WebsiteCheckError } from './edit-error';

/**
 * HTML and CSS written for one part of a page. Everything is read into the same parts the rest of the
 * website is made of, so the usual cleaning still runs on it. What isn't on the lists below is refused
 * out loud, never quietly dropped, because a page that lost half its code would look like a success.
 */
const TAGS = new Set('div article aside h1 h2 h3 h4 h5 h6 p span a img br hr ul ol li strong b em i u s blockquote details summary table thead tbody tr td th'.split(' '));
const INLINE = new Set(['strong', 'b', 'em', 'i', 'u', 's', 'br', 'span']);
const ATTRIBUTES = /^(class|alt|title|href|src|role|aria-label|aria-hidden)$/;
const DROPPED = /^(id|data-[\w-]+|target|rel|loading|width|height|aria-[\w-]+)$/;

type Parsed = { type: string; name?: string; data?: string; attribs?: Record<string, string>; children?: Parsed[] };
export type HtmlRules = { link: (href: string) => string; image: (src: string) => string };
const refuse = (message: string): never => { throw new WebsiteCheckError(message); };

function attributesOf(el: Parsed, rules: HtmlRules): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(el.attribs || {})) {
    if (/^on/i.test(name)) refuse(`"${name}" runs code, and code can't run on a practice website.`);
    if (name === 'style') refuse('Put styling in the css part, not in style attributes.');
    if (DROPPED.test(name)) continue;
    if (!ATTRIBUTES.test(name)) refuse(`The attribute "${name}" can't be used here.`);
    if (name === 'href' && el.name !== 'a' || name === 'src' && el.name !== 'img') refuse(`"${name}" can't be used on <${el.name}>.`);
    // "vb-" names belong to the builder itself, for example the ones that scope a part's own styles.
    const kept = name === 'class' ? value.split(/\s+/).filter(item => /^[a-zA-Z][\w-]*$/.test(item) && !/^vb-/.test(item)).join(' ') : name === 'href' ? rules.link(value) : name === 'src' ? rules.image(value) : value;
    if (kept || name === 'alt') out[name] = kept;
  }
  if (el.name === 'img') { if (!out.src) refuse('A picture needs an address from the website library.'); if (!('alt' in out)) refuse('Every picture needs a description in alt.'); out.loading = 'lazy'; }
  return out;
}

export function readSectionHtml(html: string, rules: HtmlRules): Node[] {
  const kids = (el: Parsed) => (el.children || []).filter(child => child.type !== 'comment');
  const inline = (el: Parsed): boolean => el.type === 'text' || (INLINE.has(el.name || '') && kids(el).every(inline));
  const check = (el: Parsed) => {
    if (el.type === 'text') return;
    if (!TAGS.has(el.name || '')) refuse(`<${el.name || el.type}> can't be used here. Use plain parts such as div, h2, p, ul, a and img.`);
    el.attribs = attributesOf(el, rules);
    kids(el).forEach(check);
  };
  const written = (el: Parsed): string => {
    if (el.type === 'text') return escape(el.data);
    const attributes = Object.entries(el.attribs || {}).map(([name, value]) => ` ${name}="${escape(value)}"`).join('');
    return el.name === 'br' ? '<br>' : `<${el.name}${attributes}>${kids(el).map(written).join('')}</${el.name}>`;
  };
  const build = (el: Parsed): Node[] => {
    if (el.type === 'text') return el.data?.trim() ? [{ type: 'textnode', content: escape(el.data) }] : [];
    const node: Node = { ...(el.name === 'a' ? { type: 'link' } : el.name === 'img' ? { type: 'image' } : {}), tagName: el.name, attributes: el.attribs };
    const inner = kids(el);
    if (inner.length && inner.every(inline)) { node.content = inner.map(written).join('').trim(); if (!node.type) node.type = 'text'; }
    else if (inner.length) node.components = inner.flatMap(build);
    return [node];
  };
  const top = load(html, null, false).root().contents().toArray() as unknown as Parsed[];
  const parts = top.filter(el => el.type !== 'comment');
  parts.forEach(check);
  return parts.flatMap(build);
}

// ── CSS ─────────────────────────────────────────────────────────────────────

export type ScopedRule = { selectors: []; selectorsAdd: string; mediaText?: string; atRuleType?: 'media'; style: Record<string, string> };
const MEDIA = /^\((min|max)-width:\s*\d+(\.\d+)?(px|em|rem)\)(\s+and\s+\((min|max)-width:\s*\d+(\.\d+)?(px|em|rem)\))?$/;
const PSEUDO = /::?(hover|focus-visible|focus-within|focus|active|first-child|last-child|before|after|marker)\b/g;
/** On the part itself these would move it over its neighbours, or switch off the box that keeps its styles in. */
const OUTSIDE = /^(position|inset|top|right|bottom|left|z-index|margin|transform|translate|scale|rotate|float|contain|overflow|isolation|content-visibility|animation|transition|all|display|height|max-height|min-height)(-|$)/;

/** One selector, tied to the part. "&" is the part itself; anything else is something inside it. */
function scoped(selector: string, scopes: string[]): { selector: string; self: boolean } {
  const value = selector.trim().replace(/\s+/g, ' ');
  const own = value.startsWith('&'), rest = (own ? value.slice(1) : value).trim();
  const bare = rest.replace(PSEUDO, '');
  if (!value || !own && !rest || !/^[.a-zA-Z0-9_ >+~-]*$/.test(bare)) refuse(`The selector "${value}" can't be used. Use classes, tags, > and simple states such as :hover.`);
  if (/^[+~]/.test(rest)) refuse(`"${value}" would style something next to this part, not in it.`);
  if (own && rest && !/^[\s>:.]/.test(value.slice(1))) refuse(`The selector "${value}" can't be used.`);
  for (const word of bare.split(/[\s>+~]+/).filter(Boolean)) { const tag = word.match(/^[a-zA-Z][\w-]*/)?.[0]; if (tag && !TAGS.has(tag.toLowerCase())) refuse(`The selector "${value}" reaches outside this part.`); }
  if (/\.vb-/.test(bare)) refuse(`The selector "${value}" uses a name that belongs to the builder.`);
  const attached = own && /^[:.]/.test(value.slice(1));
  // "&", "&:hover" and "&.name" all paint the part's own box.
  const self = own && !/[\s>]/.test(value.slice(1).trim());
  return { selector: scopes.map(scope => `${scope}${rest ? (attached ? '' : ' ') + rest : ''}`).join(','), self };
}

export function scopeSectionCss(css: string, scopes: string[], image: (src: string) => string): ScopedRule[] {
  let root: postcss.Root;
  try { root = postcss.parse(css); } catch { return refuse("That CSS couldn't be read. Check its brackets."); }
  const out: ScopedRule[] = [];
  const add = (rule: postcss.Rule, media?: string) => {
    const style: Record<string, string> = {}, targets = rule.selectors.map(selector => scoped(selector, scopes)), self = targets.some(item => item.self);
    rule.each(item => {
      if (item.type === 'comment') return;
      if (item.type !== 'decl') { refuse('Write each CSS rule on its own, not inside another rule.'); return; }
      const prop = item.prop.toLowerCase(), value = item.value.trim();
      if (self && OUTSIDE.test(prop)) refuse(`"${prop}" on the part itself can push it over the rest of the page. Style what is inside it instead.`);
      if (prop === 'position' && !/^(static|relative|absolute)$/i.test(value)) refuse(`position: ${value} can cover the rest of the page.`);
      if (prop === 'content' && !/^(""|''|none)$/.test(value)) refuse("Put words in the HTML, so people and screen readers can read them, not in the CSS.");
      if (/image-set|cross-fade|\bsrc\s*\(|element\s*\(|\\/i.test(value)) refuse(`"${prop}" has a value that can't be used.`);
      for (const match of value.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)) image(match[2]);
      if (!Object.keys(safeStyle({ [prop]: value })).length) refuse(`"${prop}: ${value.slice(0, 60)}" can't be used.`);
      style[prop] = value;
    });
    if (Object.keys(style).length) out.push({ selectors: [], selectorsAdd: targets.map(item => item.selector).join(','), ...(media ? { mediaText: media, atRuleType: 'media' as const } : {}), style });
  };
  root.each(item => {
    if (item.type === 'comment') return;
    if (item.type === 'rule') { add(item); return; }
    if (item.type !== 'atrule' || item.name.toLowerCase() !== 'media' || !item.nodes) { refuse(`"@${item.type === 'atrule' ? item.name : item.type}" can't be used here. Only @media with a width can.`); return; }
    const media = item.params.trim();
    if (!MEDIA.test(media)) refuse(`"@media ${media}" can't be used. Use a width, such as (max-width: 700px).`);
    item.each(inner => { if (inner.type === 'comment') return; if (inner.type !== 'rule') { refuse('Only plain rules can go inside @media.'); return; } add(inner, media); });
  });
  if (out.length > 150) refuse('That is too much CSS for one part of a page.');
  return out;
}
