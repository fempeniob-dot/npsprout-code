// The style rules the copied pages use, and no others, so the copy looks the same and stays small.
import { DEFAULT_TOKENS } from '@/lib/visual-builder/types';

export type Rule = {
  kind: 'style' | 'font' | 'frames';
  /** The @media, @supports, @container or @layer lines around the rule, outermost first. */
  around: string[];
  text: string;
  /** The animation or font family it defines. */
  name?: string;
};

/**
 * The builder writes its own colors and sizes as variables with these names, after the copied styles.
 * The older website used some of the same names for other things, so its ones are renamed.
 */
const TOKENS = new RegExp(`--(${Object.keys(DEFAULT_TOKENS).join('|')})(?![\\w-])`, 'g');
export const renameVars = (css: string) => css.replace(TOKENS, '--np-old-$1');

const escaped = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Splits a selector list at its top commas. */
function parts(selector: string) {
  const out: string[] = [];
  let depth = 0, part = '';
  for (const letter of selector) {
    if (letter === '(' || letter === '[') depth += 1;
    else if (letter === ')' || letter === ']') depth -= 1;
    if (letter === ',' && !depth) { out.push(part); part = ''; } else part += letter;
  }
  out.push(part);
  return out;
}

/** Whether something on the page could ever match: states such as hover or an open menu are ignored. */
function used(document: any, selector: string, openClasses: Set<string>) {
  return parts(selector).some(part => {
    let plain = part
      .replace(/::?-(webkit|moz|ms)-[\w-]+(\([^)]*\))?/g, '')
      .replace(/::?(before|after|placeholder|marker|selection|backdrop|first-letter|first-line|file-selector-button)\b/g, '')
      .replace(/(?<!\\):(hover|focus-visible|focus-within|focus|active|visited|link|checked|disabled|enabled|placeholder-shown|target|autofill|indeterminate|user-invalid|invalid|valid|open)(?![\w-])/g, '')
      .replace(/\[(open|hidden|data-state|aria-[\w-]+)([~|^$*]?=("[^"]*"|'[^']*'|[^\]]*))?\]/g, '');
    for (const name of openClasses) plain = plain.replace(new RegExp(`\\.${escaped(name)}(?![\\w-])`, 'g'), '');
    plain = plain.trim().replace(/([>+~])$/, '$1 *');
    try { return !!document.querySelector(plain || '*'); } catch { return true; }
  });
}

/** Addresses in a stylesheet are read from where the stylesheet is, which the copy no longer has. */
function absoluteUrls(css: string, base: string, origin: string) {
  return css.replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (whole, _, address) => {
    if (!address || /^(data:|#)/i.test(address)) return whole;
    try { const url = new URL(address, base); return `url("${url.origin === origin ? url.pathname + url.search : url.href}")`; } catch { return whole; }
  });
}

const GOOGLE = /^https:\/\/fonts\.googleapis\.com\/css2?\?/;

/** The rules of one page that the page uses, in their own order, and the Google font sheets it links. */
export function pageStyles(document: any, openClasses: Set<string>, origin: string): { rules: Rule[]; fonts: string[] } {
  const rules: Rule[] = [], fonts = new Set<string>();
  for (const link of Array.from<any>(document.querySelectorAll('link[rel="stylesheet"]'))) {
    const href = String(link.getAttribute('href') || '');
    if (GOOGLE.test(href)) fonts.add(href);
  }
  const walk = (from: any, around: string[], base: string) => {
    for (const rule of Array.from<any>(from)) {
      const css = String(rule.cssText);
      if (typeof rule.selectorText === 'string') { if (used(document, rule.selectorText, openClasses)) rules.push({ kind: 'style', around, text: absoluteUrls(css, base, origin) }); }
      else if (css.startsWith('@font-face')) rules.push({ kind: 'font', around, text: absoluteUrls(css, base, origin), name: /font-family:\s*["']?([^;"'}]+)/.exec(css)?.[1].trim() });
      else if (/^@(-webkit-)?keyframes/.test(css)) rules.push({ kind: 'frames', around, text: css, name: rule.name });
      else if (css.startsWith('@import')) { const href = String(rule.href || ''); if (GOOGLE.test(href)) fonts.add(href); }
      else if (rule.cssRules) walk(rule.cssRules, [...around, css.slice(0, css.indexOf('{')).trim()], base);
      else if (css.startsWith('@layer') || css.startsWith('@property')) rules.push({ kind: 'style', around, text: css });
    }
  };
  for (const sheet of Array.from<any>(document.styleSheets)) {
    const href = String(sheet.href || '');
    if (GOOGLE.test(href)) { fonts.add(href); continue; }
    let list: any;
    try { list = sheet.cssRules; } catch { throw new Error('A stylesheet of the website could not be read.'); }
    walk(list, [], href || `${origin}/`);
  }
  return { rules, fonts: [...fonts] };
}

const key = (rule: Rule) => `${rule.around.join('{')}{${rule.text}`;

/**
 * Adds one page's rules to those of the pages before it. A rule that is new goes right after the rule
 * it followed on its own page, because the order decides which of two rules wins.
 */
export function mergeRules(all: Rule[], page: Rule[]) {
  const at = new Map(all.map(rule => [key(rule), rule]));
  let last = -1;
  for (const rule of page) {
    const known = at.get(key(rule));
    if (known) last = all.indexOf(known);
    else { last += 1; all.splice(last, 0, rule); at.set(key(rule), rule); }
  }
  return all;
}

/**
 * One stylesheet. Fonts and animations stay only when something kept still names them. A tag that had to
 * become a div or a span keeps its own rules, with the same weight as before.
 */
export function stylesheet(rules: Rule[], inline: string, renamed: Set<string>) {
  const styles = rules.filter(rule => rule.kind === 'style').map(rule => rule.text).join('\n') + inline;
  const kept = rules.filter(rule => rule.kind === 'style' || (!!rule.name && styles.includes(rule.name)));
  let css = '', open: string[] = [];
  const close = (depth: number) => { while (open.length > depth) { css += '}'; open.pop(); } };
  for (const rule of kept) {
    let same = 0;
    while (same < open.length && open[same] === rule.around[same]) same += 1;
    close(same);
    for (const line of rule.around.slice(same)) { css += `${line}{`; open.push(line); }
    let body = rule.text;
    const at = body.indexOf('{');
    if (rule.kind === 'style' && at > 0 && renamed.size) {
      let selector = body.slice(0, at);
      for (const tag of renamed) selector = selector.replace(new RegExp(`(^|[\\s>+~(,])${escaped(tag)}(?![\\w-])`, 'g'), `$1:is(div,span):where([data-vb-was=${tag}])`);
      body = selector + body.slice(at);
    }
    css += `${body}\n`;
  }
  close(0);
  return renameVars(css);
}
