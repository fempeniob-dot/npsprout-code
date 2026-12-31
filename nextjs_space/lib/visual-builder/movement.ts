import type { CheerioAPI } from 'cheerio';
import postcss from 'postcss';

/**
 * Movement that goes on for more than five seconds gets a pause button, also when Webster forgot it.
 * The button is a real checkbox that looks like a button, so it works by keyboard and without any script,
 * in the draft preview too. The page's script only remembers the choice for the other pages.
 */
const PAUSE = 'data-vb-pause', LONG_MS = 5000;
const ms = (value: string) => (/ms$/i.test(value) ? parseFloat(value) : parseFloat(value) * 1000);

/** The whole selectors of a rule, also when it stands inside another one: "p" in ".card" is ".card p". */
function wholeSelectors(rule: postcss.Rule): string[] {
  let up: postcss.Container | postcss.Document | undefined = rule.parent as postcss.Container | undefined; while (up && up.type !== 'rule' && up.type !== 'root') up = up.parent as postcss.Container | undefined;
  if (up?.type !== 'rule') return rule.selectors;
  return wholeSelectors(up as postcss.Rule).flatMap(parent => rule.selectors.map(own => (own.includes('&') ? own.replace(/&/g, parent) : `${parent} ${own}`)));
}
/** Selectors of everything that moves for longer than five seconds, or for ever. Movement that can't be read counts as long. */
export function movingSelectors(css: string): string[] {
  if (!/animation/i.test(css)) return [];
  const found = new Set<string>();
  try {
    postcss.parse(css).walk(rule => {
      if (rule.type !== 'rule' && rule.type !== 'atrule' || !rule.nodes || rule.type === 'atrule' && /keyframes$/i.test(rule.name)) return;
      if (rule.parent?.type === 'atrule' && /keyframes$/i.test((rule.parent as postcss.AtRule).name)) return;
      let long = false, count = 1, time = 0, delay = 0;
      rule.each(item => {
        if (item.type !== 'decl') return;
        const prop = item.prop.toLowerCase().replace(/^-webkit-/, ''), value = item.value.toLowerCase();
        if (/^animation(-duration|-delay|-iteration-count)?$/.test(prop) && /var\(|calc\(|env\(/.test(value)) long = true;
        if (prop === 'animation') for (const one of value.split(/,(?![^(]*\))/)) {
          const words = one.replace(/\([^)]*\)/g, '').trim().split(/\s+/), times = words.filter(word => /^[\d.]+m?s$/.test(word)).map(ms);
          if (words.includes('infinite') || (times[0] || 0) * (parseFloat(words.find(word => /^[\d.]+$/.test(word)) || '1') || 1) + (times[1] || 0) > LONG_MS) long = true;
        }
        if (prop === 'animation-iteration-count') { if (/infinite/.test(value)) long = true; else count = Math.max(...value.split(',').map(one => parseFloat(one) || 1)); }
        if (prop === 'animation-duration') time = Math.max(...value.split(',').map(one => ms(one) || 0));
        if (prop === 'animation-delay') delay = Math.max(...value.split(',').map(one => ms(one) || 0));
      });
      if (!long && time * count + delay <= LONG_MS) return;
      let owner: postcss.Node | undefined = rule; while (owner && owner.type !== 'rule') owner = owner.parent as postcss.Node | undefined;
      // Movement the visitor starts with the pointer or a key ends when they stop, so it needs no button.
      for (const selector of owner ? wholeSelectors(owner as postcss.Rule) : []) if (!/:(hover|focus|focus-visible|focus-within|active)\b/i.test(selector)) found.add(selector.replace(/::?(before|after|first-line|first-letter)\b/gi, '').trim() || '*');
    });
  } catch { return ['*']; }
  return [...found];
}

/** In @layer vb-base, so Webster's own positioning wins over it. */
export const MOVING_CSS = `.vb-moving{position:relative}`;
/** Skip-to-main-content link for free pages, visible on keyboard focus (in @layer vb-base). */
export const SKIP_CSS = `.vb-skip{position:absolute;left:-9999px;top:8px;z-index:9999;padding:10px 16px;background:#fff;color:#1F2933;border:2px solid #1F2933;border-radius:8px;font:600 15px/1.2 var(--body-font),sans-serif;text-decoration:none}.vb-skip:focus-visible{left:8px;outline:3px solid var(--accent);outline-offset:2px}`;
/** Rules that cannot be hidden by ordinary CSS (in @layer vb-guard, the first layer). */
export const GUARD_CSS = `[data-vb-warning],[data-vb-notice]{display:block!important;visibility:visible!important;opacity:1!important}`;
export const PAUSE_CSS = `[${PAUSE}]{position:absolute;right:24px;bottom:24px;z-index:3;display:inline-flex!important;align-items:center;visibility:visible!important;opacity:1!important;pointer-events:auto!important;min-height:44px!important;padding:0 18px;border:1px solid #6B7A73;border-radius:999px;background:#fff;color:#1F2933;font:600 16px/1.2 var(--body-font),sans-serif;cursor:pointer}[${PAUSE}] input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}[${PAUSE}]:has(:focus-visible){outline:3px solid #1F2933;outline-offset:3px}[${PAUSE}] .vb-play,[${PAUSE}]:has(:checked) .vb-stop{display:none}[${PAUSE}]:has(:checked) .vb-play{display:inline}html:has([${PAUSE}] :checked) *,html:has([${PAUSE}] :checked) *::before,html:has([${PAUSE}] :checked) *::after{animation-play-state:paused!important}@media(max-width:767px){[${PAUSE}]{right:16px;bottom:16px}}`;
/** People who ask their device for less movement get the finished picture, and no button, because nothing moves. */
export const STILL_CSS = `@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto!important}*,*::before,*::after{animation-duration:.01ms!important;animation-delay:0s!important;animation-iteration-count:1!important;animation-timeline:auto!important;transition-duration:.01ms!important}[${PAUSE}]{display:none!important}}`;
const button = (n: number) => `<label ${PAUSE}="true"><input type="checkbox" aria-label="Pause movement" id="vb-pause-${n}"><span class="vb-stop" aria-hidden="true">Pause movement</span><span class="vb-play" aria-hidden="true">Play movement</span></label>`;

/** Puts the working button where Webster asked for it, or in the part that moves. Returns false when nothing moves for long. */
export function addPause($: CheerioAPI, css: string): boolean {
  const asked = $(`[${PAUSE}]`), selectors = movingSelectors(css), movers = selectors.map(selector => { try { return $(selector).first(); } catch { return $('body').children().first(); } }).filter(item => item.length);
  if (!movers.length) { asked.remove(); return false; }
  const place = asked.length ? asked.first() : null;
  const part = (place || movers[0]).closest('section,header,footer,article,main > *,body > *'), host = part.length ? part.first() : $('body');
  asked.remove();
  host.addClass('vb-moving').append(button(1));
  return true;
}
/** Remembers the choice on the other pages of this website, and lets Enter work like on any button. */
export const PAUSE_SCRIPT = `(()=>{const b=document.querySelector('[${PAUSE}] input');if(!b)return;const k='vb-still';try{b.checked=sessionStorage.getItem(k)==='1'}catch{}const keep=()=>{try{sessionStorage.setItem(k,b.checked?'1':'0')}catch{}dispatchEvent(new CustomEvent('vb-still',{detail:b.checked}))};b.addEventListener('change',keep);b.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();b.checked=!b.checked;keep()}})})();`;
