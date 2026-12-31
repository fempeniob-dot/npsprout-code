import { z } from 'zod';
import { WebsiteEditError } from './edit-error';
import type { WebsiteChange } from './edit';

/** The part a member circled. The browser says which one; the server decides what that allows. */
export const FocusSchema = z.object({ websiteId: z.string().min(1).max(100), ref: z.string().max(200).regex(/^[\w-]+:(\d+(\.\d+)*)?$/), revision: z.number().int().min(0) }).strict();
export type Focus = z.infer<typeof FocusSchema> & {
  /** Their own words asked for more than the circled part. Worked out on the server, never sent by the browser. */
  more?: boolean;
  /** The part was moved or removed, so its ref now points at something else. */
  gone?: boolean;
};

const WIDER = [
  /\b(every ?where|site.?wide|every (page|section|part|place)|(all|both) (the |my |of |of the |of my )?(\w+ )?(pages|sections|parts|places)|(whole|entire|full) (site|website|page)|rest of (the|my)|across (the|my) (site|website|pages))\b/i,
  /\b(other|another|different) (pages?|sections?|parts?|places?)\b/i,
  /\b(add|create|insert|build|make|put)\b[^.!?;]{0,40}\b(a|new|another|an extra) (\w+ ){0,3}(section|page)\b/i,
  /\bmy (website|site)('s)? (colou?rs?|fonts?|style|look)\b/i,
  /\bpractice (details|info|information|profile)\b/i,
];
const NARROW = /\b(not|never|don'?t|doesn'?t|without|only|just|leave|keep|except|nothing|no)\b/i;
/** True only when the member plainly asked for more. "Don't touch the other pages" is the opposite, so one narrowing word in a sentence wins. */
export const asksForMore = (message: string) => message.replace(/’/g, "'").split(/[.!?;\n]+|\bbut\b/i).some(part => !NARROW.test(part) && WIDER.some(rule => rule.test(part)));

const within = (ref: string, focus: string) => ref === focus || ref.startsWith(focus.endsWith(':') ? focus : `${focus}.`);
/** The first change that would reach past the circled part, if any. Moving the part itself is fine; its neighbour is only a signpost. */
export const outsideFocus = (changes: WebsiteChange[], ref: string) => changes.find(change => !('ref' in change) || !within(change.ref, ref));

/** Checked before anything is worked out, on the version of the website the member was looking at. */
export function checkFocus(focus: Focus, websiteId: string, revision: number, changes: WebsiteChange[]) {
  if (focus.gone || focus.websiteId !== websiteId || focus.revision !== revision) throw new WebsiteEditError('The website changed after the member circled that part, so I can no longer be sure which part it is. Nothing was changed. Ask them to circle it again.');
  if (focus.more) return;
  const outside = outsideFocus(changes, focus.ref);
  if (outside) throw new WebsiteEditError(`The member circled one part (${focus.ref}) and asked about that only. "${outside.op}" reaches outside it, so nothing was changed. Stay inside that ref, or ask them if they want more changed.`);
}
/** Later changes in the same turn build on the ones just saved. */
export function followFocus(focus: Focus, changes: WebsiteChange[]) {
  focus.revision += 1;
  if (changes.some(change => ['add_section', 'move_section', 'delete_section', 'delete_page', 'write_page'].includes(change.op) || change.op === 'set_code' && change.html !== undefined && change.ref !== focus.ref)) focus.gone = true;
}
