/**
 * Site-document lint: anti-slop + compliance rules from three-pillars-plan §2.3 / §2.7.
 *
 * `errors` block publish. `warnings` are shown in the studio but do not block.
 * Pure function — no I/O — so it runs identically in the API, the studio and
 * the offline quality gate.
 */
import type { SiteDocument, SitePage, Section } from './schema';

export interface LintFinding {
  level: 'error' | 'warning';
  rule: string;
  page: string;
  section?: string;
  message: string;
}

export interface LintResult {
  ok: boolean;
  errors: LintFinding[];
  warnings: LintFinding[];
  /** 0–100; 100 = no findings */
  score: number;
}

/* ---------- word lists ---------- */

/** Marketing-slop vocabulary. Any hit is a warning; three or more on a page is an error. */
export const SLOP_PHRASES = [
  'unlock', 'unleash', 'embark', 'journey', 'tapestry', 'delve', 'elevate', 'empower', 'transformative', 'holistic approach to',
  "in today's fast-paced world", 'look no further', 'seamless', 'cutting-edge', 'state-of-the-art', 'game-changer', 'synergy',
  'navigate the complexities', 'take the first step', 'a safe space', 'thrive', 'your best self', 'whole person', 'passionate about',
  'dedicated to providing', 'comprehensive care', 'personalized care plan', 'compassionate care', 'we understand that',
  'it’s important to', 'welcome to', 'nestled', 'vibrant', 'testament', 'landscape', 'realm', 'robust', 'leverage',
];

/** Outcome guarantees and superlatives — always errors (compliance). */
export const GUARANTEE_PATTERNS: RegExp[] = [
  /\bguarantee[sd]?\b/i,
  /\bcure[sd]?\b/i,
  /\b100\s?%/,
  /\bproven (results|to)\b/i,
  /\b(the )?best (psychiatric|mental health|provider|practice|care)\b/i,
  /\b#\s?1\b/,
  /\bnumber one\b/i,
  /\bpermanent(ly)? (relief|fix|solution)\b/i,
  /\bnever (feel|struggle|worry) again\b/i,
  /\bfast(est)? results\b/i,
  /\bimmediate relief\b/i,
];

/** Facts the model must never invent. Warn when a number appears that is not in the profile. */
const INVENTED_FACT_PATTERNS: RegExp[] = [
  /\b\d{1,2}\+? years? of experience\b/i,
  /\bover \d+ (patients|clients|families)\b/i,
  /\b\d{2,}% of (patients|clients)\b/i,
  /\b(board[- ]certified|licensed) in \d+ states\b/i,
];

const URGENCY_PATTERNS: RegExp[] = [/\bdon'?t wait\b/i, /\bact now\b/i, /\blimited (spots|availability|time)\b/i, /\bbefore it'?s too late\b/i, /\bhurry\b/i];

/* ---------- helpers ---------- */

function textOf(section: Section): string[] {
  switch (section.kind) {
    case 'hero':
      return [section.eyebrow ?? '', section.headline, section.subheadline, section.primaryCta, section.secondaryCta ?? ''];
    case 'intro':
      return [section.headline, section.body];
    case 'services':
      return [section.headline, section.lead ?? '', ...section.items.flatMap((i) => [i.title, i.description])];
    case 'approach':
      return [section.headline, ...section.steps.flatMap((s) => [s.title, s.description])];
    case 'about':
      return [section.headline, ...section.paragraphs, section.credentialsLine ?? ''];
    case 'trust':
      return [section.headline, ...section.points.flatMap((p) => [p.title, p.description])];
    case 'faq':
      return [section.headline, ...section.items.flatMap((i) => [i.question, i.answer])];
    case 'testimonials':
      return [section.headline, ...section.items.flatMap((i) => [i.quote, i.name])];
    case 'cta':
      return [section.headline, section.body ?? '', section.buttonLabel];
    case 'contact':
      return [section.headline, section.body ?? ''];
  }
}

function headlineOf(section: Section): string {
  return 'headline' in section ? section.headline : '';
}

function words(s: string) {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

/* ---------- rules ---------- */

export interface LintContext {
  /** Facts the copy is allowed to state as numbers. */
  knownNumbers?: number[];
  /** Whether the member supplied real testimonials. */
  hasRealTestimonials?: boolean;
}

export function lintPage(page: SitePage, ctx: LintContext = {}): LintFinding[] {
  const findings: LintFinding[] = [];
  const pageLabel = page.slug || 'home';
  const seenHeadlines = new Map<string, string>();
  let slopHits = 0;
  let ctaCount = 0;

  page.sections.forEach((section, idx) => {
    const label = `${section.kind}#${idx + 1}`;
    const chunks = textOf(section);
    const joined = chunks.join(' \n ');

    // Compliance: guarantees / superlatives
    for (const re of GUARANTEE_PATTERNS) {
      const m = joined.match(re);
      if (m) findings.push({ level: 'error', rule: 'no-guarantees', page: pageLabel, section: label, message: `Outcome guarantee or superlative: “${m[0]}”` });
    }
    // Compliance: urgency / pressure
    for (const re of URGENCY_PATTERNS) {
      const m = joined.match(re);
      if (m) findings.push({ level: 'error', rule: 'no-pressure', page: pageLabel, section: label, message: `Pressure language: “${m[0]}”` });
    }
    // Facts: invented numbers
    for (const re of INVENTED_FACT_PATTERNS) {
      const m = joined.match(re);
      if (m) {
        const n = Number((m[0].match(/\d+/) ?? ['NaN'])[0]);
        const known = ctx.knownNumbers?.includes(n);
        if (!known) findings.push({ level: 'error', rule: 'no-invented-facts', page: pageLabel, section: label, message: `Unverified numeric claim: “${m[0]}”` });
      }
    }
    // Testimonials must be real
    if (section.kind === 'testimonials' && !ctx.hasRealTestimonials) {
      findings.push({ level: 'error', rule: 'no-fake-testimonials', page: pageLabel, section: label, message: 'Testimonials section present but the member has not entered any testimonials.' });
    }
    // Anti-slop vocabulary
    const lower = joined.toLowerCase();
    for (const phrase of SLOP_PHRASES) {
      if (lower.includes(phrase)) {
        slopHits++;
        findings.push({ level: 'warning', rule: 'slop-vocabulary', page: pageLabel, section: label, message: `Overused phrase: “${phrase}”` });
      }
    }
    // Headlines: no exclamation marks, ≤ 12 words, no duplicates
    const h = headlineOf(section);
    if (h) {
      if (/!/.test(h)) findings.push({ level: 'error', rule: 'no-exclamation-headings', page: pageLabel, section: label, message: `Exclamation mark in heading: “${h}”` });
      if (words(h) > 12) findings.push({ level: 'warning', rule: 'headline-length', page: pageLabel, section: label, message: `Heading longer than 12 words (${words(h)}).` });
      const key = h.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
      if (seenHeadlines.has(key)) findings.push({ level: 'warning', rule: 'duplicate-headline', page: pageLabel, section: label, message: `Heading repeats ${seenHeadlines.get(key)}: “${h}”` });
      else seenHeadlines.set(key, label);
    }
    // Em-dash overuse (a reliable AI tell)
    const dashes = (joined.match(/—/g) ?? []).length;
    if (dashes > 2) findings.push({ level: 'warning', rule: 'em-dash-overuse', page: pageLabel, section: label, message: `${dashes} em-dashes in one section.` });
    // Permission-based CTAs: no imperative pressure, no exclamation
    if (section.kind === 'hero' || section.kind === 'cta') {
      ctaCount++;
      const ctaText = section.kind === 'hero' ? section.primaryCta : section.buttonLabel;
      if (/!/.test(ctaText)) findings.push({ level: 'error', rule: 'cta-tone', page: pageLabel, section: label, message: `CTA has an exclamation mark: “${ctaText}”` });
      if (/\b(now|today|immediately)\b/i.test(ctaText)) findings.push({ level: 'warning', rule: 'cta-tone', page: pageLabel, section: label, message: `CTA is not permission-based: “${ctaText}”` });
    }
    // Plain-language proxy: average sentence length in body copy
    const sentences = joined.split(/[.!?]+\s/).filter((s) => words(s) > 0);
    const avg = sentences.length ? sentences.reduce((a, s) => a + words(s), 0) / sentences.length : 0;
    if (avg > 26) findings.push({ level: 'warning', rule: 'plain-language', page: pageLabel, section: label, message: `Average sentence length ${avg.toFixed(0)} words (target ≤ 22).` });
  });

  if (slopHits >= 3) findings.push({ level: 'error', rule: 'slop-density', page: pageLabel, message: `${slopHits} overused phrases on one page.` });
  if (ctaCount > 2) findings.push({ level: 'warning', rule: 'cta-count', page: pageLabel, message: `${ctaCount} hero/CTA sections on one page; keep one clear call to action.` });
  if (page.sections[0]?.kind !== 'hero' && page.kind === 'home') findings.push({ level: 'error', rule: 'home-starts-with-hero', page: pageLabel, message: 'Home page must begin with a hero section.' });
  if (page.seoTitle.length > 60) findings.push({ level: 'warning', rule: 'seo-title-length', page: pageLabel, message: 'SEO title longer than 60 characters.' });
  if (page.seoDescription.length > 155) findings.push({ level: 'warning', rule: 'seo-description-length', page: pageLabel, message: 'SEO description longer than 155 characters.' });
  return findings;
}

export function lintSiteDocument(doc: SiteDocument, ctx: LintContext = {}): LintResult {
  const findings = doc.pages.flatMap((p) => lintPage(p, ctx));
  // Cross-page: every service item pageSlug must resolve
  const slugs = new Set(doc.pages.map((p) => p.slug));
  for (const page of doc.pages) {
    for (const s of page.sections) {
      if (s.kind === 'services') {
        for (const item of s.items) {
          if (item.pageSlug && !slugs.has(item.pageSlug)) findings.push({ level: 'warning', rule: 'dangling-service-link', page: page.slug || 'home', message: `Service “${item.title}” links to missing page “${item.pageSlug}”.` });
        }
      }
    }
  }
  // Cross-page: home + contact must exist; slugs unique
  if (!doc.pages.some((p) => p.kind === 'home' && p.slug === '')) findings.push({ level: 'error', rule: 'missing-home', page: 'site', message: 'No home page (slug "").' });
  if (!doc.pages.some((p) => p.kind === 'contact')) findings.push({ level: 'error', rule: 'missing-contact', page: 'site', message: 'No contact page.' });
  const dupes = doc.pages.map((p) => p.slug).filter((s, i, a) => a.indexOf(s) !== i);
  if (dupes.length) findings.push({ level: 'error', rule: 'duplicate-slug', page: 'site', message: `Duplicate page slugs: ${dupes.join(', ')}` });

  const errors = findings.filter((f) => f.level === 'error');
  const warnings = findings.filter((f) => f.level === 'warning');
  const score = Math.max(0, 100 - errors.length * 15 - warnings.length * 3);
  return { ok: errors.length === 0, errors, warnings, score };
}
