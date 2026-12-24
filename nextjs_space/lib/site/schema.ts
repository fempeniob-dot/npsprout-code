import { z } from 'zod';

/**
 * Site document v2 — "JSON is the site".
 *
 * The whole member website is one validated document: a small set of section
 * kinds (10), rendered by `components/site/sections/*`. Generation writes it,
 * lint checks it, the public route renders it, and edits are diffs on it.
 *
 * Keep this schema FLAT and BOUNDED (enums, max lengths, fixed arrays) — that is
 * what makes strict structured output reliable (see lib/ai/structured.ts).
 */

export const PALETTES = ['linen', 'slate', 'moss'] as const;
export type PaletteId = (typeof PALETTES)[number];

export const HERO_LAYOUTS = ['editorial', 'split'] as const;
export type HeroLayout = (typeof HERO_LAYOUTS)[number];

const short = (max: number) => z.string().trim().min(1).max(max);
const optShort = (max: number) => z.string().trim().max(max).optional();

/* ---------- Sections (exactly 10 kinds) ---------- */

export const HeroSection = z.object({
  kind: z.literal('hero'),
  eyebrow: optShort(60),
  headline: short(90),
  subheadline: short(220),
  primaryCta: short(32),
  secondaryCta: optShort(32),
  imageRole: z.enum(['provider', 'calm-interior', 'light', 'abstract', 'none']),
});

export const IntroSection = z.object({
  kind: z.literal('intro'),
  headline: short(90),
  body: short(600),
});

export const ServicesSection = z.object({
  kind: z.literal('services'),
  headline: short(90),
  lead: optShort(220),
  items: z
    .array(
      z.object({
        title: short(60),
        description: short(200),
        /** slug of a service page if one exists */
        pageSlug: optShort(60),
      })
    )
    .min(3)
    .max(6),
});

export const ApproachSection = z.object({
  kind: z.literal('approach'),
  headline: short(90),
  steps: z
    .array(z.object({ title: short(60), description: short(200) }))
    .min(3)
    .max(4),
});

export const AboutSection = z.object({
  kind: z.literal('about'),
  headline: short(90),
  paragraphs: z.array(short(500)).min(1).max(3),
  credentialsLine: optShort(160),
});

export const TrustSection = z.object({
  kind: z.literal('trust'),
  headline: short(90),
  points: z.array(z.object({ title: short(50), description: short(160) })).min(3).max(4),
});

export const FaqSection = z.object({
  kind: z.literal('faq'),
  headline: short(90),
  items: z.array(z.object({ question: short(120), answer: short(400) })).min(3).max(6),
});

export const TestimonialsSection = z.object({
  kind: z.literal('testimonials'),
  headline: short(90),
  /** Filled from real, member-entered testimonials only. Never generated. */
  items: z.array(z.object({ name: short(60), quote: short(320), context: optShort(60) })).min(1).max(4),
});

export const CtaSection = z.object({
  kind: z.literal('cta'),
  headline: short(90),
  body: optShort(220),
  buttonLabel: short(32),
});

export const ContactSection = z.object({
  kind: z.literal('contact'),
  headline: short(90),
  body: optShort(220),
  showForm: z.boolean(),
});

export const Section = z.discriminatedUnion('kind', [
  HeroSection,
  IntroSection,
  ServicesSection,
  ApproachSection,
  AboutSection,
  TrustSection,
  FaqSection,
  TestimonialsSection,
  CtaSection,
  ContactSection,
]);
export type Section = z.infer<typeof Section>;
export type SectionKind = Section['kind'];
export const SECTION_KINDS: SectionKind[] = ['hero', 'intro', 'services', 'approach', 'about', 'trust', 'faq', 'testimonials', 'cta', 'contact'];

/* ---------- Pages ---------- */

export const PageKinds = ['home', 'service', 'about', 'contact', 'referring'] as const;

export const SitePage = z.object({
  kind: z.enum(PageKinds),
  /** '' for home; otherwise a URL slug */
  slug: z.string().trim().max(60).regex(/^[a-z0-9-]*$/),
  navLabel: short(28),
  seoTitle: short(60),
  seoDescription: short(155),
  sections: z.array(Section).min(1).max(8),
});
export type SitePage = z.infer<typeof SitePage>;

/* ---------- Document ---------- */

export const SiteMeta = z.object({
  practiceName: short(80),
  providerName: short(80),
  credentials: optShort(40),
  city: short(60),
  state: optShort(30),
  phone: optShort(30),
  email: optShort(120),
  bookingUrl: optShort(300),
  /** one sentence, the whole site hangs on it */
  narrative: short(240),
  /** 2–4 short phrases */
  specialties: z.array(short(50)).min(1).max(8),
  insurances: z.array(short(50)).max(12),
  telehealthStates: z.array(short(30)).max(12),
  careModel: z.enum(['telehealth', 'in-person', 'both']),
});

export const SiteDesign = z.object({
  palette: z.enum(PALETTES),
  heroLayout: z.enum(HERO_LAYOUTS),
  providerPhotoUrl: optShort(500),
  logoUrl: optShort(500),
});

export const SiteDocument = z.object({
  version: z.literal(2),
  meta: SiteMeta,
  design: SiteDesign,
  pages: z.array(SitePage).min(1).max(7),
});
export type SiteDocument = z.infer<typeof SiteDocument>;

/* ---------- Generation-time schemas (what the LLM returns) ---------- */

/** Stage 1: the brief. Small, deliberate, human-checkable. */
export const SiteBrief = z.object({
  narrative: short(240),
  audience: short(160),
  differentiators: z.array(short(90)).min(2).max(4),
  voice: z.enum(['warm', 'steady', 'direct']),
  palette: z.enum(PALETTES),
  heroLayout: z.enum(HERO_LAYOUTS),
  servicePages: z.array(z.object({ title: short(50), slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/), angle: short(160) })).min(2).max(4),
});
export type SiteBrief = z.infer<typeof SiteBrief>;

/** Stage 2: each page is generated separately against the same section schema. */
export const GeneratedPage = z.object({
  seoTitle: short(60),
  seoDescription: short(155),
  sections: z.array(Section).min(1).max(8),
});
export type GeneratedPage = z.infer<typeof GeneratedPage>;

export function parseSiteDocument(input: unknown): SiteDocument | null {
  const r = SiteDocument.safeParse(input);
  return r.success ? r.data : null;
}

export type Palette = PaletteId;
export type HeroImageRole = z.infer<typeof HeroSection>['imageRole'];
