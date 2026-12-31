/**
 * Which controls send something to another person, schedule it, or start or resume emails that go out by
 * themselves. An agent working on the screen may only press these after the member says yes.
 *
 * Two independent checks, either one is enough:
 *  1. The marker. Every button whose click reaches a sending route carries `data-agent-send`, so renaming it changes nothing.
 *  2. The label, for a button somebody forgot to mark.
 * When in doubt it asks: a needless question costs one tap, a missed one cannot be taken back.
 */
export const SEND_MARKER = 'data-agent-send';
/** For a control that only picks an option and sends nothing, although its words say "Send". */
export const CHOICE_ONLY = 'choice-only';
/** What pressing the button is for, in words for the member's own question. It can hold names, so it goes nowhere else. */
export const ABOUT = 'data-agent-about';
/** Changes whenever the job behind the button changes, also when its words stay the same. Never shown, logged or sent. */
export const ABOUT_KEY = 'data-agent-about-key';

const CONTROL = `button, a[href], summary, input[type="submit"], input[type="button"], input[type="image"], [role="button"], [role="menuitem"], [role="link"], [role="switch"], [${SEND_MARKER}]`;
/** Words that turn "send" or "schedule" into the name of a thing. */
const THING = '(?:settings?|preferences?|options?|window|hours?|history|details?|limits?|list|view|tab|calendar|rules?|log|status|times?|address|name|reports?)';
const AUTOMATIC = '(?:sequences?|follow[- ]?ups?|campaigns?|reminders?|sending|emails?|mail(?:ing|s)?|contacts?|outreach|automations?|drips?|messages?|texts?)';
const SENDS = [
  // "Send", "Send reply", "Send to 12 people", "Approve and send". Not "Sender details", "Sent" or "Send settings".
  new RegExp(`\\b(?:re-?)?send\\b(?!\\s+${THING}\\b)`, 'i'),
  // "Schedule", "Schedule for Monday", "Approve and schedule". Not "Schedule settings", "Scheduled" or "Your schedule".
  new RegExp(`(?:^|\\b(?:and|then|or)\\s+|&\\s*)(?:re-?)?schedule\\b(?!\\s+${THING}\\b)`, 'i'),
  new RegExp(`\\b(?:start|re-?start|resume|launch|activate|begin|unpause|turn on|enable|enrol+)\\b[^.!?]{0,40}\\b${AUTOMATIC}\\b`, 'i'),
  /^(?:resume|unpause|enrol+)(?:\s+(?:now|all|\d+.*))?$/i,
  /^(?:mail|email|text|message|post)\s+(?:it|them|all|everyone|everybody|now|\d+)\b/i,
];

/** True when the words on a control say that pressing it sends, schedules or starts something. */
export function sendLabel(raw: string | null | undefined): boolean {
  // Icons, emoji and counters around the words are not part of them.
  const label = (raw || '').normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').replace(/^[^\p{L}\d]+/u, '').trim();
  return !!label && SENDS.some((rule) => rule.test(label));
}

type El = Pick<Element, 'tagName' | 'textContent' | 'getAttribute' | 'closest' | 'querySelectorAll'>;
const TEXT_FIELD = /^(?:text|search|url|number|date|time|datetime-local|month|week|color|range|file|checkbox|radio)?$/i;

function labels(control: El, find?: (id: string) => { textContent: string | null } | null): (string | null)[] {
  const named = (control.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map((id) => find?.(id)?.textContent ?? '').join(' ');
  const pictures = Array.from(control.querySelectorAll('img[alt], [aria-label], [title]')).flatMap((item) => [item.getAttribute('alt'), item.getAttribute('aria-label'), item.getAttribute('title')]);
  return [control.textContent, control.getAttribute('aria-label'), control.getAttribute('title'), control.getAttribute('value'), named, ...pictures];
}

function controlSends(control: El, find?: Parameters<typeof labels>[1]): boolean {
  const marker = control.getAttribute(SEND_MARKER);
  if (marker !== null) return marker !== CHOICE_ONLY;
  const tag = control.tagName.toLowerCase();
  // Typing in a field, or choosing from a list, sends nothing by itself.
  if (tag === 'select' || tag === 'textarea' || (tag === 'input' && TEXT_FIELD.test(control.getAttribute('type') || ''))) return false;
  // A link to another page only opens it: the runtime follows it as a page change, never as a click. `#` links are buttons in disguise.
  if (tag === 'a' && /^(?!#|javascript:)./i.test(control.getAttribute('href') || '')) return false;
  return labels(control, find).some(sendLabel);
}

/**
 * True when pressing this element could send. A click also reaches whatever is around it and, when the
 * element is a card or a row, a button inside it, so both are looked at.
 */
export function sendsSomething(el: El, find?: (id: string) => { textContent: string | null } | null): boolean {
  const around = el.closest(CONTROL) as El | null;
  return [el, ...(around ? [around] : []), ...(Array.from(el.querySelectorAll(CONTROL)) as El[])].some((control) => controlSends(control, find));
}

// ── What a button is for ──
export const LONGEST = 200;
const flat = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Cuts at a word where it can, and always shows the cut. */
export function shorten(raw: string, longest = LONGEST): string {
  const text = flat(raw);
  if (text.length <= longest) return text;
  const cut = text.slice(0, longest - 1), space = cut.lastIndexOf(' ');
  return `${(space > longest / 2 ? cut.slice(0, space) : cut).replace(/[\uD800-\uDBFF]$/, '').trimEnd()}…`;
}

/** Whole titles, as many as fit, and then how many more there are. Only a first title that is too long by itself is cut. */
export function nameJobs(titles: string[]): string {
  const all = titles.map(flat), rest = (shown: number) => (shown < all.length ? `; and ${all.length - shown} more` : '');
  for (let shown = all.length; shown > 0; shown -= 1) {
    const text = all.slice(0, shown).join('; ') + rest(shown);
    if (text.length <= LONGEST) return text;
  }
  return all.length ? shorten(all[0], LONGEST - rest(1).length) + rest(1) : '';
}

/** A short code for everything behind the button (cyrb53), so no id, name or email text ends up in the page. */
function codeOf(behind: unknown): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const letter of JSON.stringify(behind) ?? '') {
    const n = letter.codePointAt(0)!;
    a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

export interface AgentAbout { [ABOUT]?: string; [ABOUT_KEY]?: string }
/** For a button that gives the member's own OK. `behind` is everything the press would settle: all ids, and what they hold. */
export const agentAbout = (about: string, behind: unknown): AgentAbout => ({ [ABOUT]: about || undefined, [ABOUT_KEY]: codeOf(behind) });

/** The member's question before an agent presses a button. */
export function askToPress(words: string, about: string): string {
  return `Your agent wants to press "${words}".${about ? ` This is for: ${about}${/[.!?…]$/.test(about) ? '' : '.'}` : ''}`;
}

// ── Is it still the same button? ──
/** `words`: what the member sees on it. `all`: everything that must stay the same. It can hold names, so it is only ever compared. */
export interface ControlReading { words: string; about: string; off: boolean; all: string }
const MUST_STAY = [SEND_MARKER, ABOUT, ABOUT_KEY, 'href', 'data-agent-navigation', 'aria-checked', 'aria-pressed'];

export function readControl(el: El, find?: Parameters<typeof labels>[1]): ControlReading {
  // The icon or the words inside a button can be clicked, and a card can hold the button: the same three places as above.
  const control = (el.closest(CONTROL) as El | null) || el, inside = Array.from(el.querySelectorAll(CONTROL)) as El[];
  const about = control.getAttribute(ABOUT) ?? (inside.length === 1 ? inside[0].getAttribute(ABOUT) : null);
  return {
    words: labels(control, find).map((text) => flat(text || '')).find(Boolean) || '',
    about: about || '',
    off: control.getAttribute('disabled') !== null || control.getAttribute('aria-disabled') === 'true' || !!control.closest('fieldset[disabled]'),
    all: JSON.stringify([el, control, ...inside].map((item) => {
      const { value, checked } = item as unknown as { value?: unknown; checked?: unknown };
      return [item.tagName, ...labels(item, find), ...MUST_STAY.map((name) => item.getAttribute(name)), String(value ?? ''), !!checked];
    })),
  };
}

/** `now` is null when the button is gone. */
export const sameControl = (shown: ControlReading, now: ControlReading | null): boolean => !!now && !now.off && now.all === shown.all;
