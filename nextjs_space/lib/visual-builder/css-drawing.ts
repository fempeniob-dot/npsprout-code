import { load } from 'cheerio';
import postcss from 'postcss';
import { SVG_ATTRIBUTES, SVG_TAGS } from './page-tags';

/**
 * Small drawings inside a stylesheet, such as url("data:image/svg+xml,…") for waves or grain.
 * The drawing is read, only known shapes are kept, and it is written back with every sign encoded.
 * So the text in a stylesheet can hold nothing but letters, digits and %-codes there.
 */
const MOST = 20_000;
const DRAWING = /url\(\s*(?:"(data:image\/svg\+xml[^"]*)"|'(data:image\/svg\+xml[^']*)'|(data:image\/svg\+xml[^"'()\s]*))\s*\)/gi;
const LOCAL = /^url\(\s*(["']?)#[\w-]+\1\s*\)$/i;
type Shape = { type: string; name?: string; data?: string; attribs?: Record<string, string>; children?: Shape[] };
const escape = (value: string) => value.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const encode = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

function shape(el: Shape, depth = 0): string {
  if (el.type === 'text') return escape(el.data || '');
  const name = el.name || '';
  if (el.type !== 'tag' || !SVG_TAGS.has(name) || depth > 20) return '';
  const attributes: Record<string, string> = {};
  const keep = (key: string, value: string) => { if (key !== 'xmlns' && SVG_ATTRIBUTES.test(key) && !/[\\\x00-\x08]/.test(value) && (!/url\s*\(/i.test(value) || LOCAL.test(value.trim()))) attributes[key] = value; };
  for (const [key, value] of Object.entries(el.attribs || {})) {
    if (key === 'href' || key === 'xlink:href') { if (/^#[\w-]+$/.test(value)) attributes.href = value; }
    else if (key === 'style') { try { postcss.parse(`a{${value}}`).walkDecls(item => keep(item.prop, item.value)); } catch { /* A style that can't be read is left out. */ } }
    else keep(key, value);
  }
  if (name === 'svg' && !depth) attributes.xmlns = 'http://www.w3.org/2000/svg';
  return `<${name}${Object.entries(attributes).map(([key, value]) => ` ${key}="${escape(value)}"`).join('')}>${(el.children || []).map(child => shape(child, depth + 1)).join('')}</${name}>`;
}

function drawing(address: string): string | null {
  const cut = address.indexOf(','); if (cut < 0 || address.length > MOST * 3) return null;
  let source: string;
  try { source = /;base64$/i.test(address.slice(0, cut).trim()) ? Buffer.from(address.slice(cut + 1), 'base64').toString('utf8') : decodeURIComponent(address.slice(cut + 1).replace(/%(?![0-9a-f]{2})/gi, '%25')); } catch { return null; }
  if (source.length > MOST) return null;
  const root = (load(source, { xml: true }).root().contents().toArray() as unknown as Shape[]).find(el => el.type === 'tag');
  if (root?.name !== 'svg') return null;
  return `url("data:image/svg+xml,${encode(shape(root))}")`;
}

/** The same value with every drawing in it cleaned, and the value as other checks should see it, without the drawings. */
export function cleanDrawings(value: string): { value: string; rest: string } | null {
  if (!/data:image\/svg\+xml/i.test(value)) return { value, rest: value };
  let good = true;
  const clean = value.replace(DRAWING, (all, a, b, c) => { const next = drawing(a ?? b ?? c); if (!next) good = false; return next || all; });
  return good ? { value: clean, rest: clean.replace(DRAWING, 'none') } : null;
}
