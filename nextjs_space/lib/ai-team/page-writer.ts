import { load } from 'cheerio';
import { z } from 'zod';
import { chatText, DEFAULT_MODEL, type ChatMessage, type TextAnswer } from '@/lib/copilot/models';
import { findGuide } from '@/lib/visual-builder/design-guide';
import { CRISIS_NOTICE_TEXT, type WebsiteChange } from '@/lib/visual-builder/edit';
import { ideasFor, RECIPES } from '@/lib/visual-builder/idea-library';
import { toSlug, type WebsiteDocument } from '@/lib/visual-builder/types';
import type { StartFacts } from '@/lib/website-start/facts';
import { buildDraft } from '@/lib/website-start/pages';
import { unsaid } from '@/lib/website-start/words';

/**
 * Writes whole websites and whole pages freely via `chatText` (one AI call per page).
 * Hard per-request budget: at most 24 AI calls and 160,000 output tokens.
 * Pure with respect to the database: returns concrete `WebsiteChange[]`, `notes[]`, and `WriteRecord`.
 */
export const MAX_CALLS = 24;
export const MAX_OUT_TOKENS = 160_000;
export const PAGE_MAX_TOKENS = 16_000;
const END_MARK = '<!-- np-end -->';
const NOTICE_TAG = '<np-notice></np-notice>';

const briefLine = z.string().trim().min(1).max(4000);
export const BriefChangeSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('write_site'), brief: briefLine }).strict(),
  z.object({ op: z.literal('write_page'), page: z.string().trim().min(1).max(100), brief: briefLine }).strict(),
  z.object({ op: z.literal('add_page'), name: z.string().trim().min(1).max(100), slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/), menu: z.boolean().optional(), brief: briefLine }).strict(),
  z.object({ op: z.literal('write_css'), brief: briefLine }).strict(),
  z.object({ op: z.literal('set_code'), ref: z.string().max(200).regex(/^[\w-]+:(\d+(\.\d+)*)?$/), brief: briefLine }).strict(),
]);
export type AskedChange = z.infer<typeof BriefChangeSchema>;

export type WriteRecord = {
  guides: string[];
  look: string | null;
  parts: string[];
  calls: number;
  tokens: { in: number; out: number } | null;
  spare: string[];
};

export type Written = {
  changes: WebsiteChange[];
  notes: string[];
  record: WriteRecord;
  stopped?: boolean;
};

export type PlanPage = {
  name: string;
  slug: string;
  title?: string;
  description?: string;
  job?: string;
  parts?: string[];
  recipes?: string[];
};

export type SitePlan = {
  idea: string;
  tokens?: Record<string, string>;
  pages: PlanPage[];
  leave?: string[];
  movement?: string;
  recipes?: string[];
};

export type ParsedPlan = {
  plan: SitePlan;
  css: string;
  header: string;
  footer: string;
  complete: boolean;
};

export type AskText = (args: {
  model: string;
  messages: ChatMessage[];
  maxTokens: number;
  temperature?: number;
  stopped?: () => Promise<boolean>;
}) => Promise<TextAnswer>;

const PlanPageSchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().max(80).default(''),
  title: z.string().max(200).optional(),
  description: z.string().max(400).optional(),
  job: z.string().max(400).optional(),
  parts: z.array(z.string().max(200)).max(20).optional(),
  recipes: z.array(z.string().max(60)).max(6).optional(),
});

const SitePlanSchema = z.object({
  idea: z.string().trim().min(1).max(500),
  tokens: z.record(z.string(), z.string()).optional(),
  pages: z.array(PlanPageSchema).min(1).max(8),
  leave: z.array(z.string().max(80)).optional(),
  movement: z.string().max(300).optional(),
  recipes: z.array(z.string().max(60)).max(8).optional(),
});

const stripFences = (raw: string) => raw.replace(/^```(?:html|xml|css)?\s*/i, '').replace(/\s*```$/i, '').trim();

/** Parses `<np-plan>{...}</np-plan>`, shared `<style>`, `<header>`, `<footer>`, and end mark. */
export function parsePlan(raw: string): ParsedPlan | null {
  const text = stripFences(raw);
  const complete = text.includes(END_MARK);
  const planMatch = /<np-plan>([\s\S]*?)<\/np-plan>/i.exec(text);
  if (!planMatch) return null;
  let parsed: SitePlan;
  try {
    parsed = SitePlanSchema.parse(JSON.parse(planMatch[1].trim()));
  } catch {
    return null;
  }
  const seen = new Set<string>();
  const pages = parsed.pages.map((page, index) => {
    const rawSlug = index === 0 ? '' : toSlug(page.slug || page.name) || `page-${index + 1}`;
    let slug = rawSlug;
    let n = 2;
    while (seen.has(slug)) slug = `${rawSlug || 'page'}-${n++}`;
    seen.add(slug);
    return { ...page, slug };
  });
  const rest = text.slice(planMatch.index + planMatch[0].length).replace(END_MARK, '').trim();
  const styleMatch = /<style[^>]*>([\s\S]*?)<\/style>/i.exec(rest);
  const headerMatch = /<header\b[\s\S]*?<\/header>/i.exec(rest);
  const footerMatch = /<footer\b[\s\S]*?<\/footer>/i.exec(rest);
  return {
    plan: { ...parsed, pages },
    css: styleMatch ? styleMatch[1].trim() : '',
    header: headerMatch ? headerMatch[0].trim() : '',
    footer: footerMatch ? footerMatch[0].trim() : '',
    complete,
  };
}

/**
 * Splits a page answer into `<style>` and whole top-level `<section>` blocks using cheerio's
 * `sourceCodeLocationInfo` so unfinished trailing sections are accurately detected and dropped.
 */
export function splitPage(raw: string): { css: string; html: string; sections: string[]; complete: boolean; cutInCss: boolean; cutInSection: boolean } {
  const text = stripFences(raw);
  const complete = text.includes(END_MARK);
  const body = text.replace(END_MARK, '').trim();
  const openStyle = /<style[^>]*>/i.exec(body);
  let css = '';
  let afterStyle = body;
  if (openStyle) {
    const closeStyle = /<\/style>/i.exec(body.slice(openStyle.index + openStyle[0].length));
    if (!closeStyle) {
      return { css: '', html: '', sections: [], complete: false, cutInCss: true, cutInSection: false };
    }
    const start = openStyle.index + openStyle[0].length;
    const end = start + closeStyle.index;
    css = body.slice(start, end).trim();
    afterStyle = (body.slice(0, openStyle.index) + body.slice(end + closeStyle[0].length)).trim();
  }

  const sections: string[] = [];
  let cutInSection = false;
  const $ = load(afterStyle, { sourceCodeLocationInfo: true }, false);
  const nodes = $.root().contents().toArray();
  const collectSections = (list: any[]) => {
    for (const node of list) {
      if (node.type !== 'tag') continue;
      if (node.name === 'main') {
        collectSections(node.children || []);
        continue;
      }
      if (node.name !== 'section') continue;
      const loc = node.sourceCodeLocation;
      if (loc && loc.endTag) {
        sections.push(afterStyle.slice(loc.startOffset, loc.endOffset).trim());
      } else {
        cutInSection = true;
      }
    }
  };
  collectSections(nodes);
  return {
    css,
    html: sections.join('\n'),
    sections,
    complete: complete && !cutInSection,
    cutInCss: false,
    cutInSection,
  };
}

type Flagged = { where: string; sentence: string; why: string; el: any; attr?: string };
const splitSentences = (text: string) => text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
const isNoticeText = (text: string) => text.replace(/\s+/g, ' ').trim() === CRISIS_NOTICE_TEXT || /call or text 988.*call 911/i.test(text);

function findUnsaid(html: string, facts: StartFacts, own: string): { $: ReturnType<typeof load>; flagged: Flagged[] } {
  const $ = load(html, null, false);
  const flagged: Flagged[] = [];
  $('p,li,h1,h2,h3,h4,h5,h6,blockquote,figcaption,summary,a,button,span,text,tspan').each((_, el) => {
    const node = $(el);
    if (node.closest('np-notice,[data-np-notice],[data-vb-notice]').length) return;
    if (node.children().length > 0 && !['a', 'button', 'p', 'li'].includes(el.tagName)) return;
    if (el.tagName === 'p' || el.tagName === 'li') {
      if (node.children().length > 0) return;
    }
    const text = node.text().replace(/\s+/g, ' ').trim();
    if (!text || isNoticeText(text)) return;
    for (const sentence of splitSentences(text)) {
      const why = unsaid(sentence, facts, own);
      if (why) flagged.push({ where: el.tagName, sentence, why, el });
    }
  });
  $('[alt],[aria-label],[title]').each((_, el) => {
    const node = $(el);
    for (const attr of ['alt', 'aria-label', 'title']) {
      const value = node.attr(attr);
      if (!value) continue;
      const why = unsaid(value, facts, own);
      if (why) flagged.push({ where: attr, sentence: value, why, el, attr });
    }
  });
  return { $, flagged };
}

/**
 * Checks visible text, `alt`, `aria-label`, `title`, and SVG text inside HTML against Practice Information
 * and the member's own request words. Removes offending sentences/attributes and names the topic.
 */
export function filterUnsaid(html: string, facts: StartFacts, own: string): { html: string; notes: string[] } {
  if (!html.trim()) return { html: '', notes: [] };
  const { $, flagged } = findUnsaid(html, facts, own);
  const notes: string[] = [];
  const flag = (why: string, where: string) => {
    const line = `Removed a line in ${where} (${why}).`;
    if (!notes.includes(line) && notes.length < 20) notes.push(line);
  };
  for (const item of flagged) {
    const node = $(item.el);
    flag(item.why, item.where);
    if (item.attr) {
      if (item.attr === 'alt') node.attr('alt', '');
      else node.removeAttr(item.attr);
      continue;
    }
    const current = node.text().replace(/\s+/g, ' ').trim();
    const parts = splitSentences(current);
    const kept = parts.filter(part => part !== item.sentence && !unsaid(part, facts, own));
    if (kept.length) node.text(kept.join(' '));
    else node.remove();
  }
  return { html: $.root().html() || '', notes };
}

/** Rewrites flagged sentences once via AI before falling back to `filterUnsaid` removal. */
async function checkAndRepairUnsaid(
  html: string,
  facts: StartFacts,
  own: string,
  retry: (sentences: string[]) => Promise<Record<string, string> | null>,
): Promise<{ html: string; notes: string[] }> {
  if (!html.trim()) return { html: '', notes: [] };
  const initial = findUnsaid(html, facts, own);
  if (!initial.flagged.length) return { html, notes: [] };
  const bad = [...new Set(initial.flagged.map(f => f.sentence))].slice(0, 12);
  const rewritten = await retry(bad);
  let next = html;
  if (rewritten) {
    const { $, flagged } = findUnsaid(html, facts, own);
    for (const item of flagged) {
      const replacement = rewritten[item.sentence];
      if (!replacement || unsaid(replacement, facts, own)) continue;
      const node = $(item.el);
      if (item.attr) node.attr(item.attr, replacement);
      else node.text(node.text().replace(item.sentence, replacement));
    }
    next = $.root().html() || '';
  }
  return filterUnsaid(next, facts, own);
}

const GUIDE_NUMBERS = [1, 2, 3, 4, 5, 9];
const guideIds = GUIDE_NUMBERS.map(n => String(n).padStart(2, '0'));
const guidePack = () => GUIDE_NUMBERS.map(n => findGuide(`guide ${n}`)).filter(Boolean).map(g => g!.text).join('\n\n');

const factsBlock = (facts: StartFacts) =>
  `<facts>\n${JSON.stringify({
    owner: facts.owner,
    practice: facts.practice,
    credentials: facts.credentials,
    services: facts.services,
    ages: facts.ages,
    groups: facts.groups,
    states: facts.states,
    cities: facts.cities,
    video: facts.video,
    office: facts.office,
    phone: facts.phone,
    email: facts.email,
    booking: facts.booking,
    languages: facts.languages,
    plans: facts.plans,
    payment: facts.payment,
    hours: facts.hours,
    bio: facts.bio.slice(0, 1500),
    accepting: facts.accepting,
    team: facts.team,
  })}\n</facts>`;

const recipeCssFor = (names: string[] | undefined) =>
  (names || []).map(name => RECIPES[name]?.css).filter(Boolean).join('\n');

const ensureNoticeInFooter = (footer: string, addIfMissing: boolean) => {
  if (!footer) return `<footer class="site-footer"><np-menu></np-menu>${addIfMissing ? NOTICE_TAG : ''}</footer>`;
  if (!addIfMissing || /988|<np-notice|data-(?:np|vb)-notice/i.test(footer)) return footer;
  return footer.replace(/<\/footer>/i, `${NOTICE_TAG}</footer>`);
};

const safeTokens = (raw: Record<string, string> | undefined): Record<string, string> => {
  if (!raw) return {};
  const allowed = new Set(['primary', 'secondary', 'accent', 'background', 'surface', 'text', 'muted', 'border', 'heading-font', 'body-font', 'section-spacing', 'radius', 'button-radius', 'body-size', 'heading-size']);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (allowed.has(k) && typeof v === 'string' && v.trim() && !/url\s*\(|[<>{};\\]|expression|javascript|@import/i.test(v)) out[k] = v.trim();
  }
  return out;
};

/** Writes a complete website (or rebuild of an existing draft) with one plan call + one call per page. */
export async function writeSite(a: {
  facts: StartFacts;
  wishes: string;
  now: WebsiteDocument | null;
  websiteId?: string;
  stopped?: () => Promise<boolean>;
  onStep?: (label: string) => void;
  askText?: AskText;
  model?: string;
}): Promise<Written> {
  const ask: AskText = a.askText ?? (args => chatText({ ...args, model: args.model }));
  const model = a.model ?? DEFAULT_MODEL;
  const record: WriteRecord = { guides: guideIds, look: null, parts: [], calls: 0, tokens: null, spare: [] };
  const notes: string[] = [];
  let sawTokens = false;
  let totalIn = 0;
  let totalOut = 0;

  const track = (ans: TextAnswer) => {
    if (!ans.tokens) return;
    sawTokens = true;
    totalIn += ans.tokens.in;
    totalOut += ans.tokens.out;
    record.tokens = { in: totalIn, out: totalOut };
  };
  const stoppedNow = async () => !!(await a.stopped?.());
  const canCall = async () => !(await stoppedNow()) && record.calls < MAX_CALLS && totalOut < MAX_OUT_TOKENS;
  const call = async (messages: ChatMessage[], maxTokens: number): Promise<TextAnswer | null> => {
    if (!(await canCall())) return null;
    record.calls += 1;
    const ans = await ask({ model, messages, maxTokens, temperature: 0.4, stopped: a.stopped });
    track(ans);
    if (await stoppedNow()) return null;
    return ans;
  };
  const stoppedResult = (): Written => ({ changes: [], notes: ['Stopped before anything was saved.'], record, stopped: true });

  const rewriteSentences = async (sentences: string[]): Promise<Record<string, string> | null> => {
    if (!(await canCall())) return null;
    const ans = await call([
      { role: 'system', content: 'Rewrite each sentence using only the facts provided. Keep it plain and truthful. Return JSON object mapping original sentence to safer sentence, or empty string to remove it.' },
      { role: 'user', content: `${factsBlock(a.facts)}\n<wishes>${a.wishes}</wishes>\n<sentences>${JSON.stringify(sentences)}</sentences>` },
    ], 1_500);
    if (!ans) return null;
    try {
      const parsed = JSON.parse(stripFences(ans.text));
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  };

  if (await stoppedNow()) return stoppedResult();

  const spareDoc = buildDraft(a.facts, { look: 'open-water', answers: [] });
  const sparePage = (slug: string, name: string) => {
    const found = spareDoc.project.pages.find(p => p.slug === slug) || spareDoc.project.pages[0];
    return { name: found?.name || name, slug: found?.slug || slug };
  };

  const ideas = ideasFor(a.wishes, a.facts, a.websiteId || a.now?.name || a.facts.practice);
  const recipeNames = Object.keys(RECIPES).join(', ');
  const existingPages = a.now?.project.pages.map(p => ({ id: p.id, name: p.name, slug: p.slug })) || [];
  const systemPlan = `You plan a nurse practitioner practice website. Use only the facts given. Never invent facts, reviews, promises, numbers, prices, credentials, or sample text.
Output exactly:
<np-plan>{"idea":"...","tokens":{"primary":"#...","secondary":"#...","accent":"#..."},"pages":[{"name":"Home","slug":"","title":"...","description":"...","job":"...","parts":["..."],"recipes":["horizon"]}],"leave":[],"movement":"...","recipes":["horizon"]}</np-plan>
<style>/* shared CSS for header, footer, body, typography; put :root only here */</style>
<header>/* use <np-menu></np-menu> and <np-book>Book a visit</np-book> */</header>
<footer>/* use <np-menu></np-menu> and <np-notice></np-notice> */</footer>
${END_MARK}
Available CSS recipe names (use or ignore): ${recipeNames}.
${existingPages.length ? 'This is a rebuild: every existing page must appear in pages (to keep/rewrite) or in leave (to remove).' : ''}
${guidePack()}`;

  const userPlan = `${factsBlock(a.facts)}\n<wishes>${a.wishes}</wishes>\n<ideas>${ideas.map(i => `${i.name}: ${i.idea} (${i.layout}; ${i.colors}; fonts ${i.letters.join(' / ')})`).join('\n')}</ideas>${existingPages.length ? `\n<existing>${JSON.stringify(existingPages)}</existing>` : ''}`;

  a.onStep?.('Planning your website');
  let parsedPlan: ParsedPlan | null = null;
  for (let tryPlan = 0; tryPlan < 2; tryPlan++) {
    const ans = await call([
      { role: 'system', content: systemPlan },
      { role: 'user', content: tryPlan === 0 ? userPlan : `${userPlan}\nPrevious reply was unreadable. Return valid <np-plan>{...}</np-plan> JSON with 1 to 8 pages, followed by <style>, <header>, <footer> and ${END_MARK}.` },
    ], 4_000);
    if (!ans) return stoppedResult();
    parsedPlan = parsePlan(ans.text);
    if (parsedPlan) break;
  }
  if (!parsedPlan) {
    notes.push('The website plan could not be read, so the ready-made draft was used.');
    record.spare.push(...spareDoc.project.pages.map(p => p.name));
    return { changes: [], notes, record };
  }

  record.look = parsedPlan.plan.idea;
  const sharedCss = [recipeCssFor(parsedPlan.plan.recipes), parsedPlan.css].filter(Boolean).join('\n');
  const sharedHeader = parsedPlan.header || '';
  const sharedFooter = ensureNoticeInFooter(parsedPlan.footer, !a.now);
  const changes: WebsiteChange[] = [];
  const tokens = safeTokens(parsedPlan.plan.tokens);
  if (Object.keys(tokens).length) changes.push({ op: 'set_look', tokens: tokens as any });
  if (sharedCss || sharedHeader || sharedFooter) {
    changes.push({
      op: 'write_css',
      css: sharedCss,
      ...(sharedHeader ? { header: sharedHeader } : {}),
      ...(sharedFooter ? { footer: sharedFooter } : {}),
    });
  }

  const writeOnePage = async (page: PlanPage): Promise<{ page: PlanPage; css: string; html: string; spare: boolean } | null> => {
    a.onStep?.(`Writing ${page.name}`);
    const pageRecipes = recipeCssFor(page.recipes);
    const sys = `You write one complete HTML/CSS page for a nurse practitioner practice website.
Use only the facts provided. Never invent facts, promises, reviews, sample text, or dead links.
Put <style> first (no :root here), then <section> blocks only (no <header>, no <footer>), then ${END_MARK}.
Use <np-form></np-form> for contact forms, <np-book>Book a visit</np-book> for booking, and <np-notice></np-notice> for the crisis notice.
${guidePack()}`;
    const baseUser = `${factsBlock(a.facts)}\n<wishes>${a.wishes}</wishes>\n<plan>${JSON.stringify(page)}</plan>\n<shared-css>${sharedCss.slice(0, 6000)}</shared-css>${pageRecipes ? `\n<recipes>${pageRecipes}</recipes>` : ''}`;

    let bestCss = '';
    let bestSections: string[] = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      const prompt = attempt === 0 ? baseUser : `${baseUser}\nPrevious answer was unusable or cut off inside <style>. Return shorter, valid <style>...</style> followed by whole <section>...</section> blocks and ${END_MARK}.`;
      const ans = await call([{ role: 'system', content: sys }, { role: 'user', content: prompt }], PAGE_MAX_TOKENS);
      if (!ans) return null;
      let split = splitPage(ans.text);
      if (split.cutInCss) {
        notes.push(`${page.name}: stylesheet was cut off; retried with shorter CSS.`);
        continue;
      }
      bestCss = split.css;
      bestSections = [...split.sections];
      let stillOpen = split.cutInSection;
      let rounds = 0;
      let needMore = (split.cutInSection || (ans.cut && !split.complete)) && bestSections.length > 0;
      while (needMore && rounds < 2 && (await canCall())) {
        rounds += 1;
        const cont = await call([
          { role: 'system', content: sys },
          { role: 'user', content: `${baseUser}\nYou already wrote these complete sections:\n${bestSections.join('\n').slice(-4000)}\nContinue with the remaining <section> blocks only and finish with ${END_MARK}.` },
        ], PAGE_MAX_TOKENS);
        if (!cont) return null;
        const more = splitPage(cont.text);
        if (!more.sections.length) break;
        bestSections.push(...more.sections);
        stillOpen = more.cutInSection;
        needMore = more.cutInSection || (cont.cut && !more.complete);
      }
      if (stillOpen) notes.push(`${page.name}: an unfinished section at the end was left out.`);
      if (bestSections.length > 0) break;
    }

    if (!bestSections.length) {
      if (a.now) {
        notes.push(`${page.name} could not be written, so the existing page was left as it was.`);
        record.spare.push(page.name);
      } else {
        const fb = sparePage(page.slug, page.name);
        record.spare.push(fb.name);
        notes.push(`${page.name} could not be written, so the ready-made page was used.`);
      }
      return { page, css: '', html: '', spare: true };
    }

    const checked = await checkAndRepairUnsaid(bestSections.join('\n'), a.facts, a.wishes, rewriteSentences);
    notes.push(...checked.notes);
    record.parts.push(page.name);
    return {
      page,
      css: [pageRecipes, bestCss].filter(Boolean).join('\n'),
      html: checked.html,
      spare: false,
    };
  };

  // Home first, then remaining pages up to 3 at a time.
  const [homePlan, ...otherPlans] = parsedPlan.plan.pages;
  const writtenPages: NonNullable<Awaited<ReturnType<typeof writeOnePage>>>[] = [];
  const homeRes = await writeOnePage(homePlan);
  if (!homeRes) return stoppedResult();
  writtenPages.push(homeRes);
  for (let i = 0; i < otherPlans.length; i += 3) {
    if (await stoppedNow()) return stoppedResult();
    const batch = otherPlans.slice(i, i + 3);
    const results = await Promise.all(batch.map(p => writeOnePage(p)));
    if (results.some(r => r === null) || (await stoppedNow())) return stoppedResult();
    writtenPages.push(...(results as NonNullable<Awaited<ReturnType<typeof writeOnePage>>>[]));
  }

  // On rebuild, remove old pages not kept (except home) BEFORE adding new ones so slugs never collide.
  const homeId = a.now?.homePage || 'home';
  const existingBySlug = new Map((a.now?.project.pages || []).map(p => [p.slug, p]));
  const keptSlugs = new Set(parsedPlan.plan.pages.map(p => p.slug));
  if (a.now) {
    const leftOut = a.now.project.pages.filter(p => p.id !== homeId && !keptSlugs.has(p.slug));
    for (const gone of leftOut) {
      changes.push({ op: 'delete_page', page: gone.id });
      notes.push(`Left out page "${gone.name}" during rebuild.`);
    }
  }

  for (const res of writtenPages) {
    if (res.spare || !res.html) continue;
    const isHome = res.page === homePlan;
    if (isHome) {
      changes.push({ op: 'write_page', page: a.now ? homeId : 'home', html: res.html, ...(res.css ? { css: res.css } : {}) });
      continue;
    }
    const existing = existingBySlug.get(res.page.slug);
    if (existing) {
      changes.push({ op: 'write_page', page: existing.id, html: res.html, ...(res.css ? { css: res.css } : {}) });
    } else {
      changes.push({
        op: 'add_page',
        name: res.page.name,
        slug: res.page.slug,
        menu: true,
        ...(res.page.title ? { seoTitle: res.page.title.slice(0, 70) } : {}),
        ...(res.page.description ? { description: res.page.description.slice(0, 200) } : {}),
        html: res.html,
        ...(res.css ? { css: res.css } : {}),
      } as WebsiteChange);
    }
  }

  if (!sawTokens) record.tokens = null;
  return { changes, notes: [...new Set(notes)], record };
}

/** Turns brief-based edit requests (`write_site`, `write_page`, `add_page`, `write_css`, `set_code`) into concrete changes. */
export async function fillBriefs(
  asked: AskedChange[],
  ctx: {
    facts: StartFacts;
    now?: WebsiteDocument | null;
    websiteId?: string;
    wishes?: string;
    stopped?: () => Promise<boolean>;
    onStep?: (label: string) => void;
    askText?: AskText;
    model?: string;
  },
): Promise<Written> {
  const ask: AskText = ctx.askText ?? (args => chatText({ ...args, model: args.model }));
  const model = ctx.model ?? DEFAULT_MODEL;
  const record: WriteRecord = { guides: ['03', '06', '09'], look: null, parts: [], calls: 0, tokens: null, spare: [] };
  const changes: WebsiteChange[] = [];
  const notes: string[] = [];
  let sawTokens = false;
  let totalIn = 0;
  let totalOut = 0;

  const track = (tokens: { in: number; out: number } | null) => {
    if (!tokens) return;
    sawTokens = true;
    totalIn += tokens.in;
    totalOut += tokens.out;
    record.tokens = { in: totalIn, out: totalOut };
  };
  const stoppedResult = (): Written => ({ changes: [], notes: ['Stopped before anything was saved.'], record, stopped: true });

  for (const item of asked) {
    if (await ctx.stopped?.()) return stoppedResult();
    if (record.calls >= MAX_CALLS || totalOut >= MAX_OUT_TOKENS) break;
    if (item.op === 'write_site') {
      const sub = await writeSite({
        facts: ctx.facts,
        wishes: item.brief,
        now: ctx.now ?? null,
        websiteId: ctx.websiteId,
        stopped: ctx.stopped,
        onStep: ctx.onStep,
        askText: ask,
        model,
      });
      if (sub.stopped) return stoppedResult();
      changes.push(...sub.changes);
      notes.push(...sub.notes);
      record.calls += sub.record.calls;
      record.look = sub.record.look ?? record.look;
      record.spare.push(...sub.record.spare);
      record.parts.push(...sub.record.parts);
      track(sub.record.tokens);
      continue;
    }
    ctx.onStep?.(item.op === 'add_page' ? `Writing ${item.name}` : item.op === 'write_css' ? 'Updating design' : 'Writing page');
    record.calls += 1;
    const sharedCss = ctx.now?.ownCss?.slice(0, 4000) || '';
    const ans = await ask({
      model,
      maxTokens: PAGE_MAX_TOKENS,
      temperature: 0.35,
      stopped: ctx.stopped,
      messages: [
        { role: 'system', content: `Return <style>...</style> (optional), then HTML <section> blocks (for pages) or CSS (for write_css), ending with ${END_MARK}. Use only facts provided. Use <np-form></np-form>, <np-book>Book a visit</np-book>, <np-menu></np-menu>, <np-notice></np-notice>.` },
        { role: 'user', content: `${factsBlock(ctx.facts)}\n<task>${JSON.stringify(item)}</task>${sharedCss ? `\n<shared-css>${sharedCss}</shared-css>` : ''}` },
      ],
    });
    track(ans.tokens);
    if (await ctx.stopped?.()) return stoppedResult();
    const split = splitPage(ans.text);
    if (item.op === 'write_css') {
      const headerMatch = /<header\b[\s\S]*?<\/header>/i.exec(ans.text);
      const footerMatch = /<footer\b[\s\S]*?<\/footer>/i.exec(ans.text);
      if (split.css || headerMatch || footerMatch) {
        changes.push({
          op: 'write_css',
          css: split.css,
          ...(headerMatch ? { header: headerMatch[0].trim() } : {}),
          ...(footerMatch ? { footer: footerMatch[0].trim() } : {}),
        });
        record.parts.push('shared-css');
      }
      continue;
    }
    if (split.html) {
      const checked = filterUnsaid(split.html, ctx.facts, `${ctx.wishes || ''} ${item.brief}`);
      notes.push(...checked.notes);
      if (item.op === 'write_page') changes.push({ op: 'write_page', page: item.page, html: checked.html, ...(split.css ? { css: split.css } : {}) });
      else if (item.op === 'add_page') changes.push({ op: 'add_page', name: item.name, slug: item.slug, menu: item.menu ?? true, html: checked.html, ...(split.css ? { css: split.css } : {}) } as WebsiteChange);
      else if (item.op === 'set_code') changes.push({ op: 'set_code', ref: item.ref, html: checked.html, ...(split.css ? { css: split.css } : {}) });
      record.parts.push(item.op);
    } else if (item.op === 'set_code' && split.css) {
      changes.push({ op: 'set_code', ref: item.ref, css: split.css });
      record.parts.push(item.op);
    }
  }
  if (!sawTokens) record.tokens = null;
  return { changes, notes: [...new Set(notes)], record };
}
