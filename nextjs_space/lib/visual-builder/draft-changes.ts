import postcss from 'postcss';
import { settingName } from './colors';
import { children, codeRules, nodeText, ownText, sectionsOf, short, tagOf, wordsChanged } from './edit';
import { sectionName } from './parts';
import { stable } from './comparison';
import { walk, type Node, type Page, type WebsiteDocument } from './types';

/**
 * Every difference between two versions of a website, one entry per part a member would name.
 * It feeds the count beside "Put it live", the list to confirm, and the card after each change,
 * so nothing that differs may be missing from it.
 */
export type DraftChange = {
  /** Page names, more than one when the same thing changed on several, such as the menu. */
  pages: string[];
  part: string;
  kind: 'changed' | 'added' | 'removed' | 'moved' | 'hidden' | 'shown';
  before?: string; after?: string;
  /** Links, pictures and looks, which the words alone would not show. */
  notes: string[];
  pageId?: string; ref?: string;
};

const linesOf = (node: Node): string[] => (node.vbHidden ? [] : [ownText(node), ...children(node).flatMap(linesOf)].filter(Boolean));
/** Only the lines that differ, each side in full unless very long. */
function wordsBetween(before: Node, after: Node): [string, string] {
  const a = linesOf(before), b = linesOf(after);
  let start = 0; while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let end = 0; while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1;
  return wordsChanged(a.slice(start, a.length - end).join(' · '), b.slice(start, b.length - end).join(' · '));
}
const collect = (node: Node, tag: string, key: string) => { const found: { name: string; value: string }[] = []; walk(node, item => { if (tagOf(item) === tag && !item.vbHidden) found.push({ name: tag === 'img' ? String(item.attributes?.alt || '') : nodeText(item), value: String(item.attributes?.[key] || '') }); }); return found; };

function notesFor(before: Node, after: Node, address: (href: string) => string, restyled: boolean): string[] {
  const notes: string[] = [];
  const was = collect(before, 'a', 'href'), now = collect(after, 'a', 'href');
  now.forEach((link, index) => { const old = was.find(item => item.name === link.name && item.value === link.value) || was.find(item => item.name === link.name) || (was.length === now.length ? was[index] : undefined); if (old?.value !== link.value) notes.push(`“${short(link.name || 'Link', 60)}” goes to ${short(address(link.value), 120)}`); });
  const images = (node: Node) => stable(collect(node, 'img', 'src'));
  if (images(before) !== images(after)) notes.push('A picture changed');
  const bare = (node: Node): unknown => { const { content: _c, components, attributes, ...rest } = node; const { href: _h, src: _s, alt: _a, ...kept } = attributes || {}; return [rest, kept, Array.isArray(components) ? components.map(bare) : []]; };
  if (restyled || (!notes.length && stable(linesOf(before)) === stable(linesOf(after)) && stable(before) !== stable(after)) || stable(bare(before)) !== stable(bare(after))) notes.push('The look or layout changed');
  return notes;
}

function pageDetails(before: Page, after: Page): string[] {
  const said: string[] = [];
  if (before.name !== after.name) said.push(`Name: ${after.name}`);
  if (before.slug !== after.slug) said.push(`Address: /${after.slug}`);
  if ((before.seoTitle || '') !== (after.seoTitle || '')) said.push(`Google title: ${after.seoTitle || 'none'}`);
  if ((before.description || '') !== (after.description || '')) said.push(`Google description: ${after.description || 'none'}`);
  if ((before.visible !== false) !== (after.visible !== false)) said.push(after.visible === false ? 'Hidden from visitors' : 'Shown to visitors');
  if ((before.ogImage || '') !== (after.ogImage || '')) said.push('The picture shown when the page is shared');
  return said;
}

export function draftChanges(live: WebsiteDocument, draft: WebsiteDocument): DraftChange[] {
  const found: DraftChange[] = [];
  const address = (document: WebsiteDocument) => (href: string) => (href.startsWith('page:') ? `the ${document.project.pages.find(page => page.id === href.slice(5))?.name || ''} page` : href || 'nowhere');
  const byId = new Map(live.project.pages.map(page => [page.id, page]));
  for (const page of draft.project.pages) {
    const old = byId.get(page.id);
    if (!old) { found.push({ pages: [page.name], part: 'New page', kind: 'added', after: short(sectionsOf(page).map(item => sectionName(page, item.node)).join(', '), 300), notes: [`Address: /${page.slug}`], pageId: page.id }); continue; }
    const details = pageDetails(old, page);
    if (details.length) found.push({ pages: [page.name], part: 'Page details', kind: 'changed', notes: details, pageId: page.id });

    const a = sectionsOf(old), b = sectionsOf(page), pair = new Map<number, number>(), used = new Set<number>();
    const id = (node: Node) => String(node.attributes?.id || '');
    const match = (same: (x: Node, y: Node) => boolean) => b.forEach((after, j) => { if (pair.has(j)) return; const i = a.findIndex((before, index) => !used.has(index) && same(before.node, after.node)); if (i >= 0) { pair.set(j, i); used.add(i); } });
    match((x, y) => !!id(x) && id(x) === id(y));
    match((x, y) => stable(x) === stable(y));
    match((x, y) => sectionName(old, x) === sectionName(page, y));
    if (a.length === b.length) b.forEach((_item, j) => { if (!pair.has(j) && !used.has(j)) { pair.set(j, j); used.add(j); } });

    b.forEach(({ node, path }, j) => {
      const at = { pages: [page.name], part: sectionName(page, node), pageId: page.id, ref: `${page.id}:${path}` };
      if (!pair.has(j)) { found.push({ ...at, kind: 'added', after: short(nodeText(node), 400), notes: collect(node, 'a', 'href').map(link => `“${short(link.name || 'Link', 60)}” goes to ${short(address(draft)(link.value), 120)}`) }); return; }
      const before = a[pair.get(j)!].node, restyled = stable(codeRules(live, before)) !== stable(codeRules(draft, node));
      if (stable(before) === stable(node) && !restyled) return;
      if (!!before.vbHidden !== !!node.vbHidden) { found.push({ ...at, kind: node.vbHidden ? 'hidden' : 'shown', ...(node.vbHidden ? {} : { after: short(nodeText(node), 400) }), notes: [] }); return; }
      const [was, now] = wordsBetween(before, node);
      found.push({ ...at, kind: 'changed', ...(was !== now ? { before: was, after: now } : {}), notes: notesFor(before, node, address(draft), restyled) });
    });
    a.forEach(({ node }, i) => { if (!used.has(i)) found.push({ pages: [page.name], part: sectionName(old, node), kind: 'removed', before: short(nodeText(node), 400), notes: [], pageId: page.id }); });
    const order = b.flatMap((_item, j) => (pair.has(j) ? [pair.get(j)!] : []));
    if (order.some((value, index) => index > 0 && value < order[index - 1])) found.push({ pages: [page.name], part: 'Order of the sections', kind: 'moved', after: b.map(item => sectionName(page, item.node)).join(', '), notes: [], pageId: page.id });
    // Anything on the page that isn't inside a section: its own background, a loose line between two sections.
    const rest = (document: Page) => { const inside = new Set(sectionsOf(document).map(item => item.node)); const strip = (node: Node): unknown => (inside.has(node) ? 'section' : { ...node, components: Array.isArray(node.components) ? node.components.map(strip).filter(item => item !== 'section') : node.components }); return stable(strip(document.frames[0].component)); };
    if (rest(old) !== rest(page)) found.push({ pages: [page.name], part: 'Page background or layout', kind: 'changed', notes: ['The look or layout changed'], pageId: page.id });
    if ((old.ownCss || '') !== (page.ownCss || '')) found.push({ pages: [page.name], part: 'Page design', kind: 'changed', notes: ['The look or layout changed'], pageId: page.id });
  }
  for (const page of live.project.pages) if (!draft.project.pages.some(item => item.id === page.id)) found.push({ pages: [page.name], part: 'Whole page', kind: 'removed', notes: [`Address: /${page.slug}`] });

  const everywhere = (part: string, notes: string[]) => found.push({ pages: ['Every page'], part, kind: 'changed', notes });
  const tokens = [...new Set([...Object.keys(live.tokens), ...Object.keys(draft.tokens)])].filter(key => key !== 'own-colors' && live.tokens[key] !== draft.tokens[key]);
  if (tokens.length) everywhere('Colours, fonts and spacing', [...new Set(tokens.map(settingName))].map(name => name[0].toUpperCase() + name.slice(1)));
  // Code for one part is reported with that part; styles left behind by a removed part paint nothing.
  const sharedOwnCss = (css?: string) => { if (!css) return ''; try { return postcss.parse(css).nodes.filter(n => !(n.type === 'rule' && /^\.vb-code-\d+$/.test(n.selector))).map(n => n.toString()).join('\n'); } catch { return css; } };
  const shared = (document: WebsiteDocument) => stable([(document.project.styles || []).filter(rule => !/\.vb-code-\d/.test(String(rule?.selectorsAdd || ''))), document.sourceDesign ?? null, sharedOwnCss(document.ownCss)]);
  if (shared(live) !== shared(draft)) everywhere('Styles', ['The look or layout changed']);
  if (live.homePage !== draft.homePage) everywhere('Home page', [`Now the ${draft.project.pages.find(page => page.id === draft.homePage)?.name || ''} page`]);
  if (live.name !== draft.name) everywhere('Website name', [draft.name]);
  if (Boolean(live.websiteChat) !== Boolean(draft.websiteChat)) everywhere('Website chat', [draft.websiteChat ? 'Turned on in your draft' : 'Turned off in your draft']);
  const menu = (document: WebsiteDocument) => stable(document.project.pages.map(page => page.id).filter(id => byId.has(id) && draft.project.pages.some(page => page.id === id)));
  if (menu(live) !== menu(draft)) everywhere('Order of the pages', [draft.project.pages.map(page => page.name).join(', ')]);

  // The same edit to the menu on five pages is one change to a person.
  const merged = new Map<string, DraftChange>();
  for (const change of found) {
    const { pages, pageId: _id, ref: _ref, ...same } = change, key = stable(same), first = same.part === 'Page background or layout' ? undefined : merged.get(key);
    if (first && !first.pages.includes(pages[0])) first.pages.push(...pages); else merged.set(first ? `${key}${merged.size}` : merged.has(key) ? `${key}${merged.size}` : key, { ...change, pages: [...pages] });
  }
  return [...merged.values()];
}
export { changeName, changeWords } from './change-words';
