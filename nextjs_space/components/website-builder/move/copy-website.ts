// Copies an older website in the member's own browser, because only a browser can read a finished page.
// Each page is opened in a hidden frame, read, and written as a page of the new builder's document.
// Nothing is sent from here: the caller sends the document, or nothing when this throws.
import { DEFAULT_TOKENS, type Node, type Page, type WebsiteDocument } from '@/lib/visual-builder/types';
import type { OlderSite } from '@/lib/website-workspace/contract';
import { encode, leaveOut, nameFields, openMenus, type LinkContext } from './read-page';
import { mergeRules, pageStyles, renameVars, stylesheet, type Rule } from './styles';

/** A page that has not loaded by now is a failure, never an empty page. */
export const PAGE_TIMEOUT = 20_000;
/** The most the server takes. */
export const MAX_BYTES = 4_000_000;
const WIDTH = 1440;

export type Loaded = { document: any; origin: string; close: () => void };
export type Loader = (path: string, signal: AbortSignal) => Promise<Loaded>;
type Options = { signal: AbortSignal; load?: Loader; timeout?: number; tick?: () => Promise<void> };

const wait = (ms: number) => new Promise<void>(done => setTimeout(done, ms));

/** Waits for the promise, but gives up the moment the member stops or the time is over. */
function within<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () => reject(new Error('Stopped.'));
    if (signal.aborted) return stop();
    signal.addEventListener('abort', stop, { once: true });
    promise.then(value => { signal.removeEventListener('abort', stop); resolve(value); }, error => { signal.removeEventListener('abort', stop); reject(error); });
  });
}

/** The page in a frame nobody sees, once its words, fonts and pictures are there and its buttons work. */
export const loadInFrame: Loader = async (path, signal) => {
  // A frame cannot tell a missing page from a real one, so ask first.
  const response = await fetch(path, { cache: 'no-store', signal });
  if (!response.ok || response.redirected) throw new Error('The page could not be opened.');
  const frame = document.createElement('iframe');
  frame.title = 'Copying your website';
  frame.setAttribute('aria-hidden', 'true');
  frame.setAttribute('tabindex', '-1');
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  Object.assign(frame.style, { position: 'fixed', left: '-20000px', top: '0', width: `${WIDTH}px`, height: '900px', border: '0', opacity: '0', pointerEvents: 'none' });
  const close = () => frame.remove();
  signal.addEventListener('abort', close, { once: true });
  try {
    await within(new Promise<void>((done, failed) => { frame.onload = () => done(); frame.onerror = () => failed(new Error('The page did not load.')); frame.src = path; document.body.append(frame); }), signal);
    const page = frame.contentDocument;
    if (!page?.body) throw new Error('The page did not load.');
    const images = Array.from(page.images);
    for (const image of images) image.loading = 'eager';
    await within(Promise.all(images.map(image => (image.complete ? null : new Promise(done => { image.addEventListener('load', done); image.addEventListener('error', done); })))), signal);
    await within(Promise.resolve(page.fonts?.ready), signal);
    // Menus open only once the page's own code is running. A button from an outside script never gets that far, so wait five seconds at most.
    const asked = Date.now();
    while (Date.now() - asked < 5000 && Array.from(page.querySelectorAll('button[aria-expanded]')).some(button => !Object.keys(button).some(name => name.startsWith('__react')))) await within(wait(100), signal);
    // Then give it a moment to stop changing. A page that never settles is read after four seconds.
    let changed = Date.now();
    const started = changed, observer = new MutationObserver(() => { changed = Date.now(); });
    observer.observe(page.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    while (Date.now() - changed < 400 && Date.now() - started < 4000) await within(wait(100), signal);
    observer.disconnect();
    return { document: page, origin: window.location.origin, close };
  } catch (error) { close(); throw error; }
};

async function copyPage(site: Pick<OlderSite, 'publicPath' | 'move'>, index: number, options: Options) {
  const page = site.move.pages[index], limit = new AbortController();
  const stop = () => limit.abort();
  options.signal.addEventListener('abort', stop, { once: true });
  const timer = setTimeout(stop, options.timeout ?? PAGE_TIMEOUT);
  let loaded: Loaded | undefined;
  try {
    const loading = (options.load || loadInFrame)(page.path, limit.signal);
    loaded = await within(loading, limit.signal);
    const { document, origin } = loaded;
    const surface = document.querySelector('[data-app-surface]'), root = surface || document.body;
    leaveOut(root);
    nameFields(root);
    const openClasses = await within(openMenus(root, page.id, options.tick || (() => wait(60))), limit.signal);
    // The booking button that stays at the bottom of a phone sits outside the app's own box.
    const elements = [...Array.from<any>(root.childNodes), ...(surface ? Array.from<any>(document.body.children).filter(item => item.tagName === 'A') : [])];
    const context: LinkContext = { origin, publicPath: site.publicPath, pages: site.move.pages };
    const { nodes, renamed } = encode(elements, context, document);
    if (!String(root.textContent || '').trim()) throw new Error('The page was empty.');
    const { rules, fonts } = pageStyles(document, openClasses, origin);
    const component: Node = { type: 'wrapper', classes: Array.from<string>(document.body.classList), style: {}, components: nodes };
    const copied: Page = { id: page.id, name: page.name, slug: page.slug, visible: page.visible, seoTitle: page.seoTitle, description: page.description, frames: [{ component }] };
    return { page: copied, rules, fonts, renamed };
  } finally {
    clearTimeout(timer);
    options.signal.removeEventListener('abort', stop);
    loaded?.close();
  }
}

/** Every style written on an item, so its fonts and animations are kept and its variables renamed. */
function inlineStyles(node: Node, found: string[]) {
  if (node.style && Object.keys(node.style).length) {
    node.style = Object.fromEntries(Object.entries(node.style).map(([name, value]) => [renameVars(name), renameVars(String(value))]));
    found.push(Object.values(node.style).join(';'));
  }
  if (Array.isArray(node.components)) for (const child of node.components) inlineStyles(child, found);
  return found;
}

/** The whole older website as one draft. Throws when a page fails, when stopped, or when it is too big. */
export async function copyWebsite(site: Pick<OlderSite, 'publicPath' | 'move'>, options: Options): Promise<WebsiteDocument> {
  const { move } = site;
  if (!move.pages.length) throw new Error('There is no page to copy.');
  const pages: Page[] = [], rules: Rule[] = [], fonts = new Set<string>(), renamed = new Set<string>();
  for (let index = 0; index < move.pages.length; index += 1) {
    const copied = await copyPage(site, index, options);
    if (options.signal.aborted) throw new Error('Stopped.');
    pages.push(copied.page);
    mergeRules(rules, copied.rules);
    copied.fonts.forEach(font => fonts.add(font));
    copied.renamed.forEach(tag => renamed.add(tag));
  }
  const inline = pages.flatMap(page => inlineStyles(page.frames[0].component, [])).join(';');
  const result: WebsiteDocument = {
    version: 1, name: move.name, homePage: move.pages[0].id,
    context: { business: move.name, audience: '', tone: '', purpose: '' },
    tokens: { ...DEFAULT_TOKENS, primary: move.color },
    reusable: [], project: { pages, styles: [] },
    sourceDesign: { version: 1, css: stylesheet(rules, inline, renamed), fonts: [...fonts].slice(0, 5), importedAt: new Date().toISOString() },
  };
  if (new TextEncoder().encode(JSON.stringify(result)).length > MAX_BYTES - 1000) throw new Error('The copy is too big.');
  return result;
}
