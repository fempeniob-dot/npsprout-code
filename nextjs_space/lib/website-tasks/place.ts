import { children, findPage, headingOf, isFooter, isHeader, rootOf, sectionsOf, short, tagOf, visit, WebsiteEditError, type EditResult } from '@/lib/visual-builder/edit';
import { sectionName } from '@/lib/visual-builder/parts';
import { clone, type Node, type Page, type WebsiteDocument } from '@/lib/visual-builder/types';
import type { ReadySite, TaskPlace } from '@/lib/website-workspace/contract';

const firstSection = (page: Page) => sectionsOf(page).find(({ node }) => !node.vbHidden && !isHeader(node) && !isFooter(node));
/** Where a photo can go without circling: the top of the home page, then each other page visitors can open. */
export function placesOf(document: WebsiteDocument): ReadySite['places'] {
  const pages = document.project.pages.filter(page => firstSection(page)), home = pages.find(page => page.id === document.homePage);
  return [...(home ? [{ id: `top:${home.id}`, label: `Top of ${short(home.name, 30)}` }] : []),
    ...pages.filter(page => page !== home && page.visible !== false).slice(0, 8).map(page => ({ id: `top:${page.id}`, label: `${short(page.name, 30)}${/\bpage$/i.test(page.name) ? '' : ' page'}` }))];
}
/** The part a place stands for, by its ref. A circled part keeps its own. */
export function refOfPlace(document: WebsiteDocument, at: TaskPlace): { ref: string; label: string } | null {
  if ('whole' in at) return null;
  if ('ref' in at) {
    const [pageId, path] = [at.ref.slice(0, at.ref.indexOf(':')), at.ref.slice(at.ref.indexOf(':') + 1)], page = document.project.pages.find(item => item.id === pageId);
    let found: Node | undefined;
    if (page) visit(page, located => { if (located.path === path) found = located.node; });
    if (!page || !found) return null;
    const section = sectionsOf(page).filter(item => path === item.path || path.startsWith(`${item.path}.`)).at(-1);
    return { ref: at.ref, label: section ? sectionName(page, section.node) : page.name };
  }
  const place = placesOf(document).find(item => item.id === at.place), page = place && document.project.pages.find(item => `top:${item.id}` === place.id), first = page && firstSection(page);
  return place && page && first ? { ref: `${page.id}:${first.path}`, label: place.label } : null;
}

const images = (node: Node): Node[] => [...(tagOf(node) === 'img' ? [node] : []), ...children(node).flatMap(images)];
/** The box that holds the words of a section, so a new picture lines up with them. */
function wordsBox(node: Node): Node {
  const inside = children(node).filter(child => ['div', 'section', 'article'].includes(tagOf(child)) && !!headingOf(child) && !child.vbHidden);
  return inside.length === 1 ? wordsBox(inside[0]) : node;
}

/** Puts the photo in the circled picture, else in the picture place of that part, else as a new picture under its words. */
export function putPhoto(original: WebsiteDocument, ref: string, src: string, alt: string): EditResult {
  const document = clone(original), page = findPage(document, ref.slice(0, ref.indexOf(':'))), path = ref.slice(ref.indexOf(':') + 1);
  let target: Node | undefined;
  visit(page, located => { if (located.path === path) target = located.node; });
  const section = sectionsOf(page).filter(item => path === item.path || path.startsWith(`${item.path}.`)).at(-1)?.node;
  if (!target || !section) throw new WebsiteEditError('That part is not on the website any more. Choose the place again.');
  const own = images(target), around = tagOf(target) === 'img' ? [] : images(section);
  const place = own.find(image => !image.attributes?.src) || own[0] || around.find(image => !image.attributes?.src);
  if (place) {
    place.attributes = { ...place.attributes, src, alt }; if ('src' in place) place.src = src;
  } else {
    if (isHeader(section) || isFooter(section)) throw new WebsiteEditError('A photo does not fit in the menu or at the bottom of the page. Choose another place.');
    const box = wordsBox(tagOf(target) === 'section' ? target : section);
    box.components = [...children(box), { type: 'image', tagName: 'img', name: 'Photo', src, attributes: { src, alt, loading: 'lazy' }, style: { display: 'block', width: '100%', 'max-width': '720px', height: 'auto', 'border-radius': 'var(--radius)', 'margin-top': '32px' } }];
  }
  return { document, lines: ['Photo added'], pages: [page.id], notes: [] };
}
/** A new description on that one picture, wherever it is by now. Null when the photo is not on the website any more. */
export function describeIn(original: WebsiteDocument, src: string, alt: string): EditResult | null {
  const document = clone(original), pages: string[] = [];
  for (const page of document.project.pages) for (const image of images(rootOf(page))) if (image.attributes?.src === src) { image.attributes = { ...image.attributes, alt }; pages.push(page.id); }
  return pages.length ? { document, lines: ['Changed the description of a photo'], pages: [...new Set(pages)], notes: [] } : null;
}
