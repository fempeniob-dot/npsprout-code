import { children, headingOf, isFooter, isHeader, isReviews, nodeText, ownText, sectionsOf, short, tagOf, visit } from './edit';
import { REF_ATTRIBUTE } from './ref-attribute';
import { clone, type Node, type Page, type WebsiteDocument } from './types';

/**
 * The parts of a page a member can point at, by the same refs the edit engine uses. The refs are added to
 * a copy made for the preview, so neither the saved draft nor the published website ever holds them.
 */
export function withRefs(document: WebsiteDocument, pageId: string): WebsiteDocument {
  const copy = clone(document), page = copy.project.pages.find(item => item.id === pageId);
  if (page) visit(page, ({ node, path }) => { if (node.type !== 'textnode') node.attributes = { ...node.attributes, [REF_ATTRIBUTE]: `${page.id}:${path}` }; });
  return copy;
}

export type Part = {
  ref: string; parent: string | null; section: boolean;
  /** A line of words or a picture: the smallest thing worth circling. */
  leaf: boolean;
  label: string; words: string;
};

/** What a section is called when talking to a member. */
export function sectionName(page: Page, node: Node): string {
  if (isHeader(node)) return 'Menu at the top';
  if (isFooter(node)) return 'Bottom of the page';
  const first = sectionsOf(page).find(item => !isHeader(item.node))?.node;
  if (node.vbCategory === 'Hero' || first === node && hasTag(node, 'h1')) return 'Top banner';
  return short(headingOf(node), 40) || (isReviews(node) ? 'Reviews' : 'Section with no heading');
}
const hasTag = (node: Node, tag: string): boolean => tagOf(node) === tag || children(node).some(child => hasTag(child, tag));
const isLeaf = (node: Node) => tagOf(node) === 'img' || !!ownText(node) || children(node).some(child => child.type === 'textnode' && !!nodeText(child));

export function partsOf(page: Page): Part[] {
  const out: Part[] = [], sections = new Map(sectionsOf(page).map(item => [item.node, sectionName(page, item.node)]));
  const go = (node: Node, path: string, parent: string | null, section: string, held: boolean) => {
    if (node.vbHidden || node.type === 'textnode') return;
    const ref = `${page.id}:${path}`, name = sections.get(node), tag = tagOf(node), leaf = !held && isLeaf(node), words = tag === 'img' ? String(node.attributes?.alt || '') : nodeText(node), inside = name || section;
    if (path) {
      const label = name ?? (tag === 'img' ? `Picture${words ? `: ${short(words, 40)}` : ''}`
        : tag === 'a' ? `“${short(words, 40)}” link`
        : /^h[1-6]$/.test(tag) ? (nodeText(node) === inside ? `${inside} heading` : `Heading “${short(words, 40)}”`)
        : leaf || held ? `“${short(words, 40)}”`
        : headingOf(node) && hasHeading(node) && headingOf(node) !== inside ? short(headingOf(node), 40) : `Part of ${inside}`);
      out.push({ ref, parent, section: !!name, leaf, label, words: short(words, 220) });
    }
    children(node).forEach((child, index) => go(child, path ? `${path}.${index}` : String(index), path ? ref : null, inside, held || leaf));
  };
  go(page.frames[0].component, '', null, page.name, false);
  return out;
}
const hasHeading = (node: Node): boolean => /^h[1-6]$/.test(tagOf(node)) || children(node).some(hasHeading);
