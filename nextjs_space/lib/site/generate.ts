/**
 * Two-stage site generation (three-pillars-plan §2.4).
 *
 *  Stage 1  Brief  — stronger model, temp 0.3: positioning sentence, audience,
 *           differentiators, voice, palette, hero layout, service-page plan.
 *  Stage 2  Pages  — one strict-schema call per page, in parallel, with the brief
 *           as context. Failing pages are linted and regenerated once with the
 *           findings fed back. Nothing is regex-parsed.
 *
 * Facts come ONLY from PracticeProfile / WebsiteSettings. Testimonials are
 * copied from the member's real entries, never generated.
 */
import { generateStructured } from '@/lib/ai/structured';
import { AI_FACT_RULES } from '@/lib/website-experience';
import { realTestimonials } from '@/lib/website-placeholder-testimonials';
import { SiteBrief, GeneratedPage, SiteDocument, type SitePage, type Section } from './schema';
import { lintPage, lintSiteDocument, type LintResult } from './lint';

export const BRIEF_MODEL = process.env.SITE_BRIEF_MODEL || 'gpt-5.4';
export const PAGE_MODEL = process.env.SITE_PAGE_MODEL || 'gpt-5.4-mini';

/* ---------- input ---------- */

export interface PracticeFacts {
  practiceName: string;
  providerName: string;
  credentials: string[];
  city: string;
  state?: string;
  phone?: string;
  email?: string;
  bookingUrl?: string;
  specialties: string[];
  insurances: string[];
  telehealthStates: string[];
  careModel: 'telehealth' | 'in-person' | 'both';
  languages: string[];
  ageGroups: string[];
  yearsExperience?: number | null;
  education?: string | null;
  bio?: string | null;
  tagline?: string | null;
  acceptingNewPatients?: boolean | null;
  officeHours?: string | null;
  feeModels: string[];
  providerPhotoUrl?: string | null;
  logoUrl?: string | null;
  testimonials: Array<{ name: string; quote: string; context?: string }>;
}

export interface QuickAnswers {
  idealPatient?: string;
  differentiator?: string;
  primaryGoal?: string;
  /** 2–3 sentences in the NP's own words, or a pasted bio */
  soundsLikeYou?: string;
  includeReferringProviders?: boolean;
  palette?: 'linen' | 'slate' | 'moss';
}

export interface GenerationTrace {
  brief: { model: string; retries: number; latencyMs: number };
  pages: Array<{ slug: string; model: string; retries: number; latencyMs: number; repaired: boolean }>;
  lint: LintResult;
  totalMs: number;
}

export interface GenerationOutput {
  document: SiteDocument;
  brief: SiteBrief;
  trace: GenerationTrace;
}

/* ---------- facts block ---------- */

export function factsBlock(f: PracticeFacts): string {
  const line = (k: string, v: unknown) => {
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) return `${k}: TBD (not provided — do not invent)`;
    return `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`;
  };
  return [
    line('Practice name', f.practiceName),
    line('Provider name', f.providerName),
    line('Credentials', f.credentials),
    line('City', f.city),
    line('State', f.state),
    line('Care model', f.careModel),
    line('Telehealth states', f.telehealthStates),
    line('Specialties / focus areas', f.specialties),
    line('Insurance accepted', f.insurances),
    line('Fee model', f.feeModels),
    line('Languages', f.languages),
    line('Ages served', f.ageGroups),
    line('Years of experience', f.yearsExperience),
    line('Education', f.education),
    line('Accepting new patients', f.acceptingNewPatients === null || f.acceptingNewPatients === undefined ? undefined : f.acceptingNewPatients ? 'yes' : 'not currently'),
    line('Office hours', f.officeHours),
    line('Phone', f.phone),
    line('Email', f.email),
    line('Booking link', f.bookingUrl ? 'yes' : undefined),
    line('Tagline (member-written)', f.tagline),
    line('Bio (member-written)', f.bio),
  ].join('\n');
}

const GROUND_RULES = `${AI_FACT_RULES}

House style (Atelier):
- Write like a thoughtful clinician talking to one person, not a brochure. Plain language, grade 7–8. Short sentences.
- No exclamation marks. No em-dashes. No rhetorical questions in headings.
- Banned words/phrases: unlock, unleash, embark, journey, tapestry, delve, elevate, empower, transformative, seamless, cutting-edge, thrive, your best self, whole person, passionate about, dedicated to providing, comprehensive care, compassionate care, welcome to, safe space, take the first step, in today's fast-paced world.
- Calls to action are permission-based ("Reach out when you're ready", "Request an appointment", "Ask a question"). Never "now", "today", "don't wait".
- Premium Web 150K copy rhythm: hero headlines run 3-9 words; section headings 8 words or fewer; call-to-action labels are verb-first and 1-4 words. Never use the generic labels "Get Started" or "Learn More" (name the real action instead, e.g. "Request an appointment", "Read the approach").
- No promises of outcomes, no superlatives ("best", "#1"), no statistics, no invented years/patients/percentages.
- Numbers: the ONLY numbers allowed in copy are ones that appear verbatim in PRACTICE FACTS. Never state age ranges as digits (write "children and teens", "adults", "older adults" exactly as the age groups are listed), never state session lengths, wait times, response times, prices or counts unless they appear in the facts.
- Length limits in the schema are hard limits in characters. Write well under them (a hero subheadline is one or two short sentences, not a paragraph).
- Insurance: list only what is provided; if TBD, say "Ask about insurance and fees" instead of naming plans.
- Never write testimonials. If a testimonials section is requested it will be filled from real entries by the system; you must not output one.
- Do not mention 988 in body copy; the footer already carries the crisis line on every page.`;

/* ---------- stage 1: brief ---------- */

export async function generateBrief(facts: PracticeFacts, answers: QuickAnswers) {
  const system = `You are a senior brand strategist for independent psychiatric nurse practitioners. You return ONLY JSON matching the schema.\n${GROUND_RULES}`;
  const user = `PRACTICE FACTS\n${factsBlock(facts)}\n\nOWNER'S ANSWERS\nIdeal patient: ${answers.idealPatient || 'TBD'}\nWhat makes this practice different: ${answers.differentiator || 'TBD'}\nPrimary goal of the website: ${answers.primaryGoal || 'new patient inquiries'}\nIn their own words: ${answers.soundsLikeYou || facts.bio || 'TBD'}\n\nTASK\nWrite the positioning brief for a five-page website.\n- narrative: ONE sentence (≤ 240 chars) the whole site hangs on. Concrete, specific to these facts.\n- audience: who this is for, one sentence.\n- differentiators: 2–4 short phrases grounded only in the facts above (no invented credentials or numbers).\n- voice: warm | steady | direct — pick the one that fits the owner's words.\n- palette: ${answers.palette ? `must be "${answers.palette}"` : 'linen (warm), slate (cool clinical) or moss (calm green) — pick the best fit'}.\n- heroLayout: "split" if a provider photo exists (${facts.providerPhotoUrl ? 'it does' : 'it does not'}), otherwise "editorial".\n- servicePages: 2–4 pages, one per top focus area from the specialties list. slug = lowercase-hyphenated. angle = what the page should say that the home page doesn't.`;
  return generateStructured(SiteBrief, system, user, { model: BRIEF_MODEL, temperature: 0.3, label: 'SiteBrief', maxTokens: 1500 });
}

/* ---------- stage 2: pages ---------- */

/** Nav labels are capped at 28 chars by the schema; brief titles may be longer. Cut on a word boundary. */
function navLabelFor(title: string): string {
  const t = title.trim().replace(/\s+/g, ' ');
  if (t.length <= 28) return t;
  const cut = t.slice(0, 28);
  const atWord = cut.lastIndexOf(' ');
  return (atWord > 12 ? cut.slice(0, atWord) : cut).replace(/[\s,;:&-]+$/, '');
}

/** Profile fields are free text in the database; clip to the schema bound without breaking words. */
function clip(value: string, max: number): string {
  const t = (value ?? '').trim().replace(/\s+/g, ' ');
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const atWord = cut.lastIndexOf(' ');
  return (atWord > max * 0.5 ? cut.slice(0, atWord) : cut).replace(/[\s,;:&-]+$/, '');
}

interface PagePlan {
  kind: SitePage['kind'];
  slug: string;
  navLabel: string;
  instructions: string;
  allowedSections: Section['kind'][];
}

function planPages(brief: SiteBrief, facts: PracticeFacts, answers: QuickAnswers): PagePlan[] {
  const serviceTitles = brief.servicePages.map((s) => s.title).join(', ');
  const plans: PagePlan[] = [
    {
      kind: 'home',
      slug: '',
      navLabel: 'Home',
      allowedSections: ['hero', 'intro', 'services', 'approach', 'trust', 'faq', 'cta'],
      instructions: `Home page. Sections in this order: hero, intro, services (one item per service page: ${serviceTitles}; set pageSlug to the matching slug), approach (3–4 steps of what working together looks like), trust (3–4 concrete reasons grounded in facts: credentials, care model, languages, ages served, insurance), cta. Hero imageRole: ${facts.providerPhotoUrl ? 'provider' : 'calm-interior'}.`,
    },
    {
      kind: 'about',
      slug: 'about',
      navLabel: 'About',
      allowedSections: ['hero', 'about', 'approach', 'trust', 'cta'],
      instructions: `About page. Sections: hero (imageRole "none", short statement headline), about (1–3 paragraphs in first person about training, why this work, how sessions feel; credentialsLine only from provided credentials/education), approach (how a first visit goes), cta.`,
    },
    ...brief.servicePages.map<PagePlan>((s) => ({
      kind: 'service',
      slug: s.slug,
      navLabel: navLabelFor(s.title),
      allowedSections: ['hero', 'intro', 'approach', 'faq', 'cta'],
      instructions: `Service page for "${s.title}". Angle: ${s.angle}. Sections: hero (imageRole "light" or "abstract"), intro (who this is for and what it is not), approach (3 steps: assessment, plan, follow-up), faq (3–5 practical questions: first visit, medication, telehealth, insurance/fees using only provided facts), cta.`,
    })),
  ];
  if (answers.includeReferringProviders) {
    plans.push({
      kind: 'referring',
      slug: 'referring-providers',
      navLabel: 'For Referring Providers',
      allowedSections: ['hero', 'intro', 'trust', 'approach', 'cta'],
      instructions: `Page for referring clinicians (therapists, PCPs). Sections: hero (imageRole "none"), intro (scope: what you treat and what you refer out), trust (how you communicate back, turnaround, coordination), approach (how to refer in 3 steps), cta ("Send a referral").`,
    });
  }
  plans.push({
    kind: 'contact',
    slug: 'contact',
    navLabel: 'Contact',
    allowedSections: ['hero', 'contact', 'faq'],
    instructions: `Contact page. Sections: hero (imageRole "none", headline like "Get in touch"), contact (showForm true; body explains what happens after they write: the practice reads it and replies by phone or email on business days; do NOT promise a specific number of days or hours), faq (3 items: new patient process, insurance/fees from facts only, telehealth/location).`,
  });
  return plans;
}

async function generatePage(plan: PagePlan, brief: SiteBrief, facts: PracticeFacts, feedback?: string) {
  const system = `You write website copy for one psychiatric nurse practitioner. You return ONLY JSON matching the schema.\n${GROUND_RULES}\nAllowed section kinds for this page: ${plan.allowedSections.join(', ')}. Do not output any other kind.`;
  const user = `BRIEF\nNarrative: ${brief.narrative}\nAudience: ${brief.audience}\nDifferentiators: ${brief.differentiators.join('; ')}\nVoice: ${brief.voice}\n\nPRACTICE FACTS\n${factsBlock(facts)}\n\nPAGE\n${plan.instructions}\n\nseoTitle ≤ 60 chars including the practice name; seoDescription ≤ 155 chars, plain and specific.${feedback ? `\n\nPREVIOUS ATTEMPT FAILED REVIEW. Fix every item below and keep everything else:\n${feedback}` : ''}`;
  return generateStructured(GeneratedPage, system, user, { model: PAGE_MODEL, temperature: 0.4, label: 'GeneratedPage', maxTokens: 3500 });
}

/* ---------- assembly ---------- */

function toSitePage(plan: PagePlan, gen: GeneratedPage): SitePage {
  // Drop any section kind the page did not allow (belt and braces on top of the prompt).
  const sections = gen.sections.filter((s) => plan.allowedSections.includes(s.kind));
  return { kind: plan.kind, slug: plan.slug, navLabel: plan.navLabel, seoTitle: gen.seoTitle, seoDescription: gen.seoDescription, sections: sections.length ? sections : gen.sections };
}

/** Service cards may only link to pages that exist; repair by title match, otherwise drop the link. */
function resolveServiceLinks(pages: SitePage[]): SitePage[] {
  const servicePages = pages.filter((p) => p.kind === 'service');
  const slugs = new Set(pages.map((p) => p.slug));
  const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const words = (v: string) => new Set(norm(v).split(' ').filter((w) => w.length > 3));
  return pages.map((p) => ({
    ...p,
    sections: p.sections.map((section) => {
      if (section.kind !== 'services') return section;
      return {
        ...section,
        items: section.items.map((item) => {
          if (!item.pageSlug || slugs.has(item.pageSlug)) return item;
          const target = words(item.title);
          let best: { slug: string; score: number } | null = null;
          for (const sp of servicePages) {
            const cand = words(`${sp.navLabel} ${sp.slug.replace(/-/g, ' ')}`);
            const overlap = Array.from(target).filter((w) => cand.has(w)).length;
            const score = overlap / Math.max(1, target.size);
            if (overlap && (!best || score > best.score)) best = { slug: sp.slug, score };
          }
          if (best && best.score >= 0.5) return { ...item, pageSlug: best.slug };
          const { pageSlug: _drop, ...rest } = item;
          return rest;
        }),
      };
    }),
  }));
}

function injectTestimonials(pages: SitePage[], facts: PracticeFacts): SitePage[] {
  const real = realTestimonials(facts.testimonials).slice(0, 4);
  if (!real.length) return pages;
  return pages.map((p) => {
    if (p.kind !== 'home') return p;
    const idx = p.sections.findIndex((s) => s.kind === 'cta');
    const section: Section = { kind: 'testimonials', headline: 'In their words', items: real.map((t) => ({ name: t.name, quote: t.quote, ...(t.context ? { context: t.context } : {}) })) };
    const sections = [...p.sections];
    sections.splice(idx < 0 ? sections.length : idx, 0, section);
    return { ...p, sections: sections.slice(0, 8) };
  });
}

export async function generateSiteDocument(facts: PracticeFacts, answers: QuickAnswers = {}): Promise<GenerationOutput> {
  const started = Date.now();
  const briefRes = await generateBrief(facts, answers);
  const brief = briefRes.data;
  const plans = planPages(brief, facts, answers);
  const knownNumbers = [facts.yearsExperience ?? -1].filter((n) => n > 0);

  const pageResults = await Promise.all(
    plans.map(async (plan) => {
      let res = await generatePage(plan, brief, facts);
      let page = toSitePage(plan, res.data);
      let repaired = false;
      const findings = lintPage(page, { knownNumbers, hasRealTestimonials: false });
      const errors = findings.filter((f) => f.level === 'error');
      const slop = findings.filter((f) => f.rule === 'slop-vocabulary');
      if (errors.length || slop.length >= 2) {
        const feedback = [...errors, ...slop].map((f) => `- [${f.section ?? (plan.slug || 'home')}] ${f.message}`).join('\n');
        const retry = await generatePage(plan, brief, facts, feedback);
        const candidate = toSitePage(plan, retry.data);
        const retryErrors = lintPage(candidate, { knownNumbers, hasRealTestimonials: false }).filter((f) => f.level === 'error');
        if (retryErrors.length <= errors.length) {
          page = candidate;
          res = retry;
          repaired = true;
        }
      }
      return { page, trace: { slug: plan.slug || 'home', model: res.model, retries: res.retries, latencyMs: res.latencyMs, repaired } };
    })
  );

  const pages = injectTestimonials(resolveServiceLinks(pageResults.map((r) => r.page)), facts);
  const document = SiteDocument.parse({
    version: 2,
    meta: {
      practiceName: clip(facts.practiceName, 80),
      providerName: clip(facts.providerName, 80),
      ...(facts.credentials.length ? { credentials: clip(facts.credentials.join(', '), 40) } : {}),
      city: clip(facts.city, 60),
      ...(facts.state ? { state: clip(facts.state, 30) } : {}),
      ...(facts.phone ? { phone: clip(facts.phone, 30) } : {}),
      ...(facts.email ? { email: clip(facts.email, 120) } : {}),
      ...(facts.bookingUrl ? { bookingUrl: clip(facts.bookingUrl, 300) } : {}),
      narrative: clip(brief.narrative, 240),
      specialties: (facts.specialties.length ? facts.specialties : brief.servicePages.map((s) => s.title)).slice(0, 8).map((x) => clip(x, 50)).filter(Boolean),
      insurances: facts.insurances.slice(0, 12).map((x) => clip(x, 50)).filter(Boolean),
      telehealthStates: facts.telehealthStates.slice(0, 12).map((x) => clip(x, 30)).filter(Boolean),
      careModel: facts.careModel,
    },
    design: {
      palette: answers.palette ?? brief.palette,
      heroLayout: facts.providerPhotoUrl ? brief.heroLayout : 'editorial',
      ...(facts.providerPhotoUrl ? { providerPhotoUrl: facts.providerPhotoUrl } : {}),
      ...(facts.logoUrl ? { logoUrl: facts.logoUrl } : {}),
    },
    pages,
  });

  const lint = lintSiteDocument(document, { knownNumbers, hasRealTestimonials: realTestimonials(facts.testimonials).length > 0 });
  return {
    document,
    brief,
    trace: {
      brief: { model: briefRes.model, retries: briefRes.retries, latencyMs: briefRes.latencyMs },
      pages: pageResults.map((r) => r.trace),
      lint,
      totalMs: Date.now() - started,
    },
  };
}

/* ---------- edit loop (§2.7): patch one section ---------- */

export const EDIT_INTENTS = {
  shorter: 'Make it about 30% shorter without losing any fact.',
  warmer: 'Make the tone warmer and more personal, still plain and unhurried.',
  clinical: 'Make the tone more clinical and precise; fewer adjectives.',
  insurance: 'Add one plain sentence about insurance and fees using ONLY the facts provided (or "Ask about insurance and fees" if TBD).',
} as const;

export async function reviseSection(section: Section, intent: keyof typeof EDIT_INTENTS | string, facts: PracticeFacts) {
  const { Section: SectionSchema } = await import('./schema');
  const instruction = (EDIT_INTENTS as Record<string, string>)[intent] ?? intent;
  const system = `You revise ONE website section for a psychiatric nurse practitioner and return ONLY JSON matching the schema. Keep "kind" exactly "${section.kind}" and keep the same fields.\n${GROUND_RULES}`;
  const user = `PRACTICE FACTS\n${factsBlock(facts)}\n\nCURRENT SECTION\n${JSON.stringify(section, null, 2)}\n\nCHANGE REQUESTED\n${instruction}`;
  const res = await generateStructured(SectionSchema, system, user, { model: PAGE_MODEL, temperature: 0.3, label: 'Section', maxTokens: 2000 });
  if (res.data.kind !== section.kind) throw new Error('Revised section changed kind');
  return res.data;
}
