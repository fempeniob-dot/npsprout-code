import postcss from 'postcss';

/** Imported design CSS is isolated inside the canvas/public iframe, never the app shell. */
export function cleanSourceCss(value: unknown): string {
  if (typeof value !== 'string' || !value) return '';
  if (value.length > 3_000_000) throw new Error('The imported stylesheet is too large.');
  const root = postcss.parse(value);
  root.walkComments(c => { c.remove(); });
  root.walkAtRules(rule => {
    if (!['media','supports','container','layer','font-face','keyframes','-webkit-keyframes','property'].includes(rule.name) || /[<>]/.test(rule.params)) rule.remove();
  });
  root.walkRules(rule => { if (/[<]/.test(rule.selector)) rule.remove(); });
  root.walkDecls(d => {
    // No escaped executable identifiers, imports, bindings, or HTML breakout.
    if (/[<>]|expression\s*\(|javascript\s*:|vbscript\s*:|-moz-binding|behavior\s*:/i.test(d.value) || /\\/.test(d.value.replace(/\\["']/g, '')) || /^(behavior|-moz-binding)$/i.test(d.prop)) { d.remove(); return; }
    const urls = [...d.value.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)];
    if (urls.some(m => !/^(https:\/\/|\/(?!\/)|#|data:image\/(png|gif|jpeg|webp);base64,)/i.test(m[2]))) d.remove();
  });
  // The parser prints some parts as they were typed. Only the checked text stays.
  root.walk(node => {
    const raws = node.raws as Record<string, unknown>;
    for (const key of Object.keys(raws)) {
      const raw = raws[key], typed = typeof raw === 'string' ? raw : raw && typeof raw === 'object' ? String((raw as { raw?: unknown }).raw ?? '') : '';
      if (typed.includes('<')) delete raws[key];
    }
    if (node.type === 'decl' && /[<>]/.test(node.prop)) node.remove();
  });
  const css = root.toString();
  // Markup is not part of a stylesheet.
  return css.includes('</') ? '' : css;
}
