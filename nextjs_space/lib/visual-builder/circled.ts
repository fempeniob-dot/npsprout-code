import { createHash } from 'node:crypto';
import { children, sectionsOf, tagOf } from './edit';
import { partsOf } from './parts';
import { stable } from './comparison';
import type { Node, Page, WebsiteDocument } from './types';

/** Enough to find a circled part again after another change was saved first, without keeping a copy of it. */
export type CircledMark = { label: string; tag: string; same: string; section: string; sections: number };

const print = (node: Node) => createHash('sha256').update(stable(node)).digest('hex').slice(0, 24);
const pageOf = (document: WebsiteDocument, ref: string) => document.project.pages.find(page => page.id === ref.slice(0, ref.indexOf(':')));
function nodeAt(page: Page, path: string): Node | undefined {
  let node: Node | undefined = page.frames[0].component;
  for (const index of path ? path.split('.') : []) node = node && children(node)[Number(index)];
  return node;
}
const pathOf = (ref: string) => ref.slice(ref.indexOf(':') + 1);
function sectionAt(page: Page, path: string) {
  const list = sectionsOf(page), at = list.findIndex(item => path === item.path || path.startsWith(`${item.path}.`));
  return at < 0 ? '' : String(list[at].node.attributes?.id || `${at}:${partsOf(page).find(part => part.ref === `${page.id}:${list[at].path}`)?.label || ''}`);
}

export function markCircled(document: WebsiteDocument, ref: string): CircledMark | null {
  const page = pageOf(document, ref), path = pathOf(ref), node = page && nodeAt(page, path);
  if (!page || !node) return null;
  return { label: partsOf(page).find(part => part.ref === ref)?.label || page.name, tag: tagOf(node), same: print(node), section: sectionAt(page, path), sections: sectionsOf(page).length };
}

/**
 * Where that part is now, or null when it can't be told apart any more. Guessing is worse than asking:
 * the member would see a different part change.
 */
export function findCircled(document: WebsiteDocument, ref: string, mark: CircledMark): string | null {
  const page = pageOf(document, ref);
  if (!page) return null;
  const here = nodeAt(page, pathOf(ref));
  if (here && print(here) === mark.same) return ref;
  const moved = partsOf(page).filter(part => { const node = nodeAt(page, pathOf(part.ref)); return !!node && print(node) === mark.same; });
  if (moved.length === 1) return moved[0].ref;
  // The part itself was changed first: the same place on a page whose sections are still the same.
  return here && tagOf(here) === mark.tag && sectionsOf(page).length === mark.sections && sectionAt(page, pathOf(ref)) === mark.section ? ref : null;
}
