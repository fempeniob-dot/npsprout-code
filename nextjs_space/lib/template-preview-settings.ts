// Builds a synthetic "settings" object — the exact shape <PublicSiteView> consumes —
// from a gallery template's demo payload. This lets us render a template preview through
// the SAME renderer patients see, so the preview is a faithful finished site (not a mockup).
//
// Optionally overlays the real provider's profile (name, practice, specialties, insurance)
// so the preview becomes personalized — the "that's my site" moment (Tier 3).

import type { GalleryTemplate } from '@/lib/website-template-gallery';
import { buildWebsiteArchitecture } from '@/lib/website-architecture';
import { stateName } from '@/lib/us-states';

export interface PreviewPersonalization {
  providerName?: string | null;
  practiceName?: string | null;
  specialties?: string[] | null;
  insurances?: string[] | null;
  states?: string[] | null;
  city?: string | null;
  zipCode?: string | null;
  credentials?: string | null;
  yearsExperience?: number | null;
  bookingUrl?: string | null;
  phone?: string | null;
  email?: string | null;
  /** Member's own logo / headshot (Sprout Guide); falls back to the template demo when empty. */
  logoUrl?: string | null;
  providerPhotoUrl?: string | null;
}

function firstNonEmpty<T>(...vals: (T | null | undefined)[]): T | undefined {
  for (const v of vals) {
    if (Array.isArray(v)) { if (v.length) return v; }
    else if (v !== null && v !== undefined && String(v).trim() !== '') return v;
  }
  return undefined;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Rewrite the place names baked into a template's demo copy so they match the real practice.
 *
 * Templates ship with demo geography ("…for adults in Austin and across Texas"). Rendering that
 * verbatim for an Alaska practice is the NPS-BUG-002 defect. This replaces the demo city/state
 * with the member's own, and falls back to a neutral phrase when no real location is known, so a
 * template can never show another state's place name.
 */
export function localizeCopy(
  text: string | null | undefined,
  opts: { demoCity?: string | null; demoState?: string | null; city?: string | null; state?: string | null },
): string | null | undefined {
  if (!text) return text;
  const demoCity = (opts.demoCity || '').trim();
  const demoState = (opts.demoState || '').trim();
  const demoStateName = stateName(demoState) || demoState;
  const realCity = (opts.city || '').trim();
  const realStateName = stateName(opts.state || '') || (opts.state || '').trim();

  let out = text;

  // "in <demoCity> and across <demoState>" — the full pair, handled first so the two
  // narrower rules below cannot leave a half-replaced sentence behind.
  if (demoCity && demoStateName) {
    const pair = new RegExp(`\\bin ${escapeRe(demoCity)} and across ${escapeRe(demoStateName)}\\b`, 'g');
    const replacement = realCity && realStateName
      ? `in ${realCity} and across ${realStateName}`
      : realStateName ? `across ${realStateName}` : 'in your area';
    out = out.replace(pair, replacement);
  }

  // "across <demoState>"
  if (demoStateName) {
    out = out.replace(new RegExp(`\\bacross ${escapeRe(demoStateName)}\\b`, 'g'), realStateName ? `across ${realStateName}` : 'in your area');
  }

  // "in-person in <demoCity>" / "in <demoCity>"
  if (demoCity) {
    out = out.replace(new RegExp(`\\bin ${escapeRe(demoCity)}\\b`, 'g'), realCity ? `in ${realCity}` : 'in your area');
  }

  // Catch-alls: any remaining standalone mention (e.g. "from anywhere in Colorado", which matches
  // none of the phrases above) is still rewritten, so no demo place name can survive.
  if (demoStateName) {
    out = out.replace(new RegExp(`\\b${escapeRe(demoStateName)}\\b`, 'g'), realStateName || 'your state');
  }
  if (demoCity) {
    out = out.replace(new RegExp(`\\b${escapeRe(demoCity)}\\b`, 'g'), realCity || 'your area');
  }

  return out;
}

/**
 * Produce a SiteSettings-compatible object for previewing a template.
 * @param template  the gallery template
 * @param p         optional real-profile overlay for personalization
 */
export function buildPreviewSettings(template: GalleryTemplate, p?: PreviewPersonalization) {
  const d = template.demo;

  const providerName = firstNonEmpty(p?.providerName, d.providerName) as string;
  const practiceName = firstNonEmpty(p?.practiceName, d.practiceName) as string;
  const specialties = (firstNonEmpty(p?.specialties, d.specialties) as string[]) || d.specialties;
  const insurances = (firstNonEmpty(p?.insurances, d.insurances) as string[]) || d.insurances;
  const states = (firstNonEmpty(p?.states, [d.state]) as string[]) || [d.state];
  const yearsExperience = (firstNonEmpty(p?.yearsExperience, d.yearsExperience) as number) ?? d.yearsExperience;
  const certifications = p?.credentials
    ? p.credentials.split(',').map(s => s.trim()).filter(Boolean)
    : [d.credentials];

  // Keep the template's beautifully-tuned hero copy; only the identity fields are personalized.
  // Place names inside that copy are rewritten to the member's own location (or neutralised).
  const location = {
    demoCity: d.city,
    demoState: d.state,
    city: p?.city ?? null,
    state: (p?.states && p.states[0]) || null,
  };
  const settings = {
    slug: `preview-${template.id}`,
    heroTitle: d.heroTitle,
    heroSubtitle: localizeCopy(d.heroSubtitle, location) as string,
    aboutContent: localizeCopy(d.aboutContent, location) as string,
    servicesContent: null,
    servicesList: d.services,
    whatToExpect: d.whatToExpect,
    heroImageUrl: d.heroImageUrl,
    providerPhotoUrl: firstNonEmpty(p?.providerPhotoUrl, d.providerPhotoUrl) ?? d.providerPhotoUrl,
    sectionVariants: template.sectionVariants,
    fontPairing: template.fontPairing,
    designStyle: template.designStyle,
    ctaLabel: firstNonEmpty(d.ctaLabel, template.ctaLabel) as string,
    contactEmail: firstNonEmpty(p?.email, d.contactEmail) as string,
    contactPhone: firstNonEmpty(p?.phone, d.contactPhone) as string,
    primaryColor: template.primaryColor,
    bookingUrl: firstNonEmpty(p?.bookingUrl, null) ?? null,
    theme: template.theme,
    faqItems: d.faqItems,
    enabledSections: template.enabledSections,
    testimonials: d.testimonials,
    servicePages: [],
    user: {
      name: providerName,
      practiceProfile: {
        practiceName,
        logoUrl: firstNonEmpty(p?.logoUrl, null) ?? null,
        specialties,
        insurances,
        states,
        zipCode: firstNonEmpty(p?.zipCode, null) ?? null,
        phone: firstNonEmpty(p?.phone, d.contactPhone) as string,
        certifications,
        education: null,
        yearsExperience,
        bookingLink: firstNonEmpty(p?.bookingUrl, null) ?? null,
      },
    },
  };
  return { ...settings, siteArchitecture: buildWebsiteArchitecture(settings, settings.user.practiceProfile, template.id === 'vantage' ? 'Admissions' : 'New Patients') };
}
