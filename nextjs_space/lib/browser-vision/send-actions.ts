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
