// One page of an older website, read from the page a visitor would see and written as a page of the new
// builder's document. Everything here works on the document it is given, which is a throwaway copy in a
// hidden frame, so it may be changed freely. No React, no requests.
import type { Node } from '@/lib/visual-builder/types';
import { CALENDAR, CALENDAR_ATTRIBUTE, type OlderPage } from '@/lib/website-workspace/contract';

export type LinkContext = { origin: string; publicPath: string; pages: OlderPage[] };

/** The same tags lib/visual-builder/render.ts accepts. That file is server code, so the list is repeated here. */
const ALLOWED = new Set('div section header footer main article aside nav h1 h2 h3 h4 h5 h6 p span a img video source br hr ul ol li strong b em i u s blockquote label input textarea button select option form details summary iframe table thead tbody tr td th pre code svg path circle ellipse line polyline polygon rect g title'.split(' '));
const DROPPED = new Set('script style link noscript template meta base object embed math canvas audio next-route-announcer nextjs-portal'.split(' '));
/** Tags the builder does not have, which were blocks. Everything else unknown becomes a span. */
const BLOCKS = new Set('figure figcaption address dl dt dd hgroup fieldset legend menu caption dialog search'.split(' '));
/** Parts of the app around the website, never part of it. */
const APP_PARTS = '[data-concierge-widget],[data-sonner-toaster],.toaster,next-route-announcer,nextjs-portal';
const VIDEO = /^https:\/\/(www\.)?(youtube(-nocookie)?\.com\/embed\/|player\.vimeo\.com\/video\/|openstreetmap\.org\/export\/embed)/i;
const LOOM = /^(https?:)?\/\/([\w-]+\.)*loom\.com\//i;
const BOOKING = /calendly|acuityscheduling|squareup|setmore|simplybook|youcanbook|cal\.com|intakeq|jane\.?app|simplepractice|headway|zocdoc|healthie|booking|schedul|appointment|calendar/i;

const list = (root: any, selector: string): any[] => Array.from(root.querySelectorAll(selector));
const text = (element: any) => String(element.textContent || '').replace(/\s+/g, ' ').trim();

/** Removes a part together with the boxes that only held it, so no empty space is left behind. */
function removeWithShell(element: any, root: any, caption = '') {
  let node = element;
  for (let parent = node.parentElement; parent && parent !== root; parent = node.parentElement) {
    const others = Array.from<any>(parent.childNodes).filter(child => child !== node && (child.nodeType === 1
      ? !(caption && child.tagName === 'P' && text(child) === caption)
      : child.nodeType === 3 && !!text(child)));
    if (others.length) break;
    node = parent;
  }
  node.remove();
}

/** What the copy does not keep: the app around the website, Loom videos, and things that would do nothing. */
export function leaveOut(root: any) {
  for (const element of list(root, APP_PARTS)) element.remove();
  // The score buttons of the feedback survey only work inside the older website.
  for (const section of list(root, 'section')) {
    const scores = new Set(list(section, 'button').map(text));
    if (Array.from({ length: 11 }, (_, n) => String(n)).every(n => scores.has(n)) && !list(section, 'section').length) section.remove();
  }
  // The "Made with NP Sprout" line ends with the older builders.
  for (const link of list(root, 'a[href="/practice-websites"]')) (link.closest('p') || link).remove();
  for (const frame of list(root, 'iframe')) {
    const src = String(frame.getAttribute('src') || ''), title = String(frame.getAttribute('title') || '');
    if (VIDEO.test(src)) continue;
    if (!LOOM.test(src) && /^https:\/\//i.test(src) && BOOKING.test(`${title} ${src}`)) {
      frame.setAttribute(CALENDAR_ATTRIBUTE, CALENDAR);
      if (!title) frame.setAttribute('title', 'Booking calendar');
      continue;
    }
    removeWithShell(frame, root, title);
  }
}

/** The older contact form sends by field name, and its boxes have none. */
export function nameFields(root: any) {
  for (const form of list(root, 'form')) for (const field of list(form, 'input,textarea,select')) {
    const type = String(field.getAttribute('type') || '').toLowerCase();
    if (field.getAttribute('name') || ['submit', 'button', 'reset', 'hidden', 'image', 'file'].includes(type)) continue;
    const label = field.closest('label') || field.parentElement?.querySelector('label');
    const words = label ? text(label).replace(/\s*\*$/, '') : String(field.getAttribute('placeholder') || '');
    field.setAttribute('name', type === 'email' ? 'email' : type === 'tel' ? 'phone' : field.tagName === 'TEXTAREA' ? 'message' : /\bname\b/i.test(words) ? 'name' : words || 'answer');
    if (words && !field.getAttribute('aria-label')) field.setAttribute('aria-label', words);
  }
}

/**
 * Presses each menu button once, to learn what it opens, and presses it again to close it. What only
 * exists while open is kept, hidden, so the copy can open it too. `tick` lets the page redraw.
 */
export async function openMenus(root: any, pageId: string, tick: () => Promise<void>): Promise<Set<string>> {
  const openClasses = new Set<string>(), later: [any, any][] = [];
  let serial = 0;
  for (const button of list(root, 'button[aria-expanded="false"]')) {
    if (button.closest('form') || button.getAttribute('data-vb-toggle')) continue;
    const controls = button.getAttribute('aria-controls');
    if (controls && button.ownerDocument.getElementById(controls)) { button.setAttribute('data-vb-toggle', controls); continue; }
    const before = new Map<any, string[]>(list(root, '*').map(element => [element, Array.from<string>(element.classList)]));
    button.click(); await tick();
    const now = list(root, '*');
    const added = now.find(element => !before.has(element) && !button.contains(element) && before.has(element.parentElement));
    const changed = now.find(element => element !== button && !button.contains(element) && before.has(element) && Array.from<string>(element.classList).some(name => !before.get(element)!.includes(name)));
    const id = `menu-${pageId}-${++serial}`;
    if (added) {
      const parent = added.parentElement, copy = added.cloneNode(true);
      button.click(); await tick();
      copy.setAttribute('id', id); copy.setAttribute('hidden', '');
      later.push([parent, copy]);
      button.setAttribute('data-vb-toggle', id);
    } else if (changed) {
      const word = Array.from<string>(changed.classList).find(name => !before.get(changed)!.includes(name))!;
      const target = changed.getAttribute('id') || id;
      changed.setAttribute('id', target);
      openClasses.add(word);
      button.click(); await tick();
      button.setAttribute('data-vb-toggle', target); button.setAttribute('data-vb-open-class', word);
    } else { button.click(); await tick(); }
  }
  for (const [parent, copy] of later) parent.appendChild(copy);
  return openClasses;
}

/** A link to one of the member's own pages becomes `page:<id>`. Every other link stays as it is. */
export function linkFor(href: string, { origin, publicPath, pages }: LinkContext, hasId: (name: string) => boolean): string {
  if (!href || /^(mailto:|tel:|sms:|page:|data:|javascript:)/i.test(href)) return href;
  if (href.startsWith('#')) {
    const name = href.slice(1), page = name && !hasId(name) ? pages.find(item => item.slug === name) : undefined;
    return page ? `page:${page.id}` : href;
  }
  let url: URL;
  try { url = new URL(href, origin + publicPath); } catch { return href; }
  if (url.origin !== origin) return href;
  const path = url.pathname.replace(/\/+$/, '');
  const page = pages.find(item => item.path === url.pathname + url.search)
    || (path === publicPath ? pages[0] : pages.find(item => !!item.slug && path === `${publicPath}/${item.slug}`));
  return page ? `page:${page.id}${url.hash}` : href;
}

/** A picture's own address: not the resized one, and without this site's name in front. */
export function mediaSrc(src: string, origin: string, depth = 0): string {
  if (!src || /^(data|blob):/i.test(src)) return src;
  let url: URL;
  try { url = new URL(src, `${origin}/`); } catch { return src; }
  if (url.origin !== origin) return url.href;
  const inner = url.pathname === '/_next/image' && url.searchParams.get('url');
  return inner && !depth ? mediaSrc(inner, origin, 1) : url.pathname + url.search;
}

/** A style attribute as names and values. Semicolons inside brackets or quotes belong to the value. */
export function parseStyle(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  let depth = 0, quote = '', part = '';
  const keep = () => {
    const at = part.indexOf(':');
    if (at > 0) { const name = part.slice(0, at).trim(), value = part.slice(at + 1).trim(); if (name && value) out[name] = value; }
    part = '';
  };
  for (const letter of raw) {
    if (quote) { if (letter === quote) quote = ''; }
    else if (letter === '"' || letter === "'") quote = letter;
    else if (letter === '(') depth += 1;
    else if (letter === ')') depth -= 1;
    else if (letter === ';' && depth <= 0) { keep(); continue; }
    part += letter;
  }
  keep();
  return out;
}

const escapeText = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export type Encoded = { nodes: Node[]; renamed: Set<string> };
/** The website's elements as builder items. `renamed` lists the tags that had to become a div or a span. */
export function encode(elements: any[], context: LinkContext, document: any): Encoded {
  const renamed = new Set<string>(), hasId = (name: string) => !!document.getElementById(name);
  const one = (node: any): Node | null => {
    if (node.nodeType === 3) return node.textContent ? { type: 'textnode', content: escapeText(node.textContent) } : null;
    if (node.nodeType !== 1) return null;
    const tag = String(node.tagName).toLowerCase(), svg = tag === 'svg' || node.namespaceURI === 'http://www.w3.org/2000/svg';
    if (DROPPED.has(tag) || (tag === 'dialog' && !node.hasAttribute('open')) || (svg && !ALLOWED.has(tag))) return null;
    const attributes: Record<string, string> = {};
    for (const { name, value } of Array.from<{ name: string; value: string }>(node.attributes)) {
      if (/^on/i.test(name) || ['class', 'style', 'srcset', 'sizes', 'data-nimg', 'data-testid'].includes(name)) continue;
      attributes[name] = value;
    }
    let out = tag;
    if (!ALLOWED.has(tag)) {
      if (tag === 'tfoot') out = 'tbody';
      else { out = BLOCKS.has(tag) ? 'div' : 'span'; attributes['data-vb-was'] = tag; renamed.add(tag); }
    }
    if (attributes.href !== undefined && out === 'a') attributes.href = linkFor(attributes.href, context, hasId);
    if (['img', 'video', 'source'].includes(out)) for (const name of ['src', 'poster']) if (attributes[name]) attributes[name] = mediaSrc(attributes[name], context.origin);
    // Every picture shows at once on the editing screen.
    if (out === 'img') attributes.loading = 'eager';
    const style = parseStyle(node.getAttribute('style') || '');
    for (const name of Object.keys(style)) style[name] = style[name].replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (_, __, address) => `url("${mediaSrc(address, context.origin)}")`);
    const components = Array.from<any>(node.childNodes).map(one).filter((child): child is Node => !!child);
    const section = ['section', 'header', 'footer'].includes(out);
    const heading = section ? node.querySelector('h1,h2') : null;
    return {
      tagName: out, type: tag === 'svg' ? 'svg' : svg ? 'svg-in' : out === 'img' ? 'image' : out === 'a' ? 'link' : undefined,
      attributes, classes: Array.from<string>(node.classList), style, components,
      ...(section ? { vbSection: true, name: (heading && text(heading).slice(0, 80)) || out } : {}),
    };
  };
  return { nodes: elements.map(one).filter((node): node is Node => !!node), renamed };
}
