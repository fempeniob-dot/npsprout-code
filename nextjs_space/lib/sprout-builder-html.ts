import { load } from 'cheerio';

const tags = new Set('div section header footer main article aside nav h1 h2 h3 h4 h5 h6 p span a img br hr ul ol li strong b em i u s blockquote label input textarea button'.split(' '));
const attrs = new Set(['class', 'style', 'title', 'data-title', 'aria-label']);
const styles = /^(background|background-color|color|padding(-top|-right|-bottom|-left)?|margin(-top|-right|-bottom|-left)?|font-size|font-weight|font-style|line-height|letter-spacing|text-align|text-decoration|text-transform|display|flex|flex-direction|flex-wrap|align-items|justify-content|gap|max-width|min-width|width|height|min-height|max-height|border(-top|-right|-bottom|-left)?|border-radius|box-sizing|list-style|white-space|resize|position|top|left|right|bottom|transform)$/;
const stateClasses = new Set(['sprout-selected', 'sprout-el-selected', 'sprout-editing', 'sprout-dragging', 'sprout-drag-over', 'sprout-no-edit']);
const legacy: Record<string, string> = { element: 'sprout-element', column: 'sprout-column', row: 'sprout-row', section: 'sprout-section' };

/** Saved HTML is untrusted: never insert scripts, handlers, embedded documents or arbitrary CSS. */
export function sanitizeBuilderHtml(html: string): string {
  const $ = load(html, null, false);
  $('script, style, iframe, object, embed, svg, math, link, meta, base, .sprout-drag-handle').remove();
  $('*').each((_, node) => {
    if (node.type !== 'tag') return;
    const el = $(node);
    if (!tags.has(node.name)) { el.replaceWith(el.contents()); return; }
    for (const name of Object.keys(node.attribs)) {
      const valid = attrs.has(name) || (node.name === 'a' && name === 'href') ||
        (node.name === 'img' && ['src', 'alt'].includes(name)) ||
        (['input', 'textarea'].includes(node.name) && ['type', 'placeholder', 'rows'].includes(name));
      if (!valid) el.removeAttr(name);
    }
    const classes = (el.attr('class') || '').split(/\s+/).map(c => legacy[c] || c)
      .filter(c => /^sprout-[a-z0-9_-]+$/i.test(c) && !stateClasses.has(c));
    if (classes.length) el.attr('class', [...new Set(classes)].join(' ')); else el.removeAttr('class');
    const style = (el.attr('style') || '').split(';').filter(declaration => {
      const colon = declaration.indexOf(':');
      const key = declaration.slice(0, colon).trim().toLowerCase();
      const value = declaration.slice(colon + 1).trim();
      return colon > 0 && styles.test(key) && !!value && !/url|expression|@|[<>\\{}]|\/\*/i.test(value) &&
        (key !== 'position' || /^(relative|static)$/.test(value));
    }).join(';');
    if (style) el.attr('style', style); else el.removeAttr('style');
    for (const key of ['href', 'src']) {
      const value = el.attr(key);
      if (value === undefined) continue;
      const safe = /^(https?:\/\/|\/(?!\/)|#)/i.test(value) || (key === 'href' && /^(mailto:|tel:)/i.test(value)) ||
        (key === 'src' && /^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(value));
      if (!safe || /[\x00-\x20\x7f]/.test(value)) el.removeAttr(key);
    }
    if (node.name === 'button') el.attr('type', 'button');
    if (node.name === 'input' && !['text', 'email', 'tel'].includes(el.attr('type') || 'text')) el.attr('type', 'text');
  });
  // Only top-level builder sections belong in the document.
  $.root().contents().each((_, node) => {
    if (node.type !== 'tag' || !$(node).hasClass('sprout-section')) $(node).remove();
  });
  return $.root().html()?.trim() || '';
}
