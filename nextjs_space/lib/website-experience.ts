import { z } from 'zod';
import { parseArchitecture, visiblePages } from '@/lib/website-architecture';
import { phoneValidationError } from '@/lib/phone-validation';

export const BRAND_PRESETS = [
  { id: 'calm', name: 'Calm & clear', hint: 'A steady, uncluttered first impression.', primaryColor: '#334155', fontPairing: 'system-clean', brandStyle: { button: 'solid', corners: 'soft', spacing: 'comfortable' } },
  { id: 'warm', name: 'Warm & personal', hint: 'Welcoming typography with generous breathing room.', primaryColor: '#92400e', fontPairing: 'warm-humanist', brandStyle: { button: 'solid', corners: 'rounded', spacing: 'airy' } },
  { id: 'editorial', name: 'Quiet confidence', hint: 'Editorial headings and precise shapes.', primaryColor: '#493962', fontPairing: 'editorial-trust', brandStyle: { button: 'outline', corners: 'crisp', spacing: 'comfortable' } },
] as const;
export const TONES = [
  { id: 'warm', name: 'Warm & reassuring', hint: 'A welcoming conversation, without promises.' },
  { id: 'professional', name: 'Clear & professional', hint: 'Direct, composed and easy to scan.' },
  { id: 'approachable', name: 'Plain & approachable', hint: 'Everyday words and short sentences.' },
  { id: 'calm', name: 'Calm & gentle', hint: 'Unhurried language, without pressure.' },
  { id: 'clinical', name: 'Clinical & precise', hint: 'Accurate terminology, explained simply.' },
];
export const brandSchema = z.object({
  button: z.enum(['solid', 'outline']).optional(),
  corners: z.enum(['crisp', 'soft', 'rounded']).optional(),
  spacing: z.enum(['compact', 'comfortable', 'airy']).optional(),
});
export const CONTENT_KEYS = ['theme','tone','enabledSections','heroTitle','heroSubtitle','aboutContent','servicesContent','servicesList','whatToExpect','heroImageUrl','providerPhotoUrl','ctaLabel','processSteps','faqItems','testimonials','contactEmail','contactPhone','primaryColor','bookingUrl','sectionVariants','fontPairing','designStyle','hideBuiltWith','brandStyle','seoTitle','seoDescription','stickyBooking','bookingType','bookingEmbedUrl','videoBlocks','sectionStyles','imageMeta','siteArchitecture'] as const;
export function contentSnapshot(source: any): Record<string, any> {
  return Object.fromEntries(CONTENT_KEYS.filter(key => source?.[key] !== undefined).map(key => [key, source[key]]));
}
export function publicationSnapshot(source: any): Record<string, any> {
  const snapshot = contentSnapshot(source);
  const architecture = parseArchitecture(snapshot.siteArchitecture);
  // A site can now be published with unfinished items. Make sure nothing that
  // would break the LIVE page for visitors slips through, even though the draft
  // keeps the owner's in-progress values untouched.
  if (architecture) snapshot.siteArchitecture = { ...architecture, pages: visiblePages(architecture) };
  else if (snapshot.siteArchitecture) delete snapshot.siteArchitecture; // drop an unparseable map -> fall back to the default single page
  // Booking: never ship a broken appointment button. If the link is invalid,
  // drop it and turn mobile booking off on the live site until it's fixed.
  if (!validBookingUrl(snapshot.bookingUrl)) {
    snapshot.bookingUrl = null;
    snapshot.stickyBooking = false;
  }
  if (snapshot.bookingType === 'embed' && !validEmbedUrl(snapshot.bookingEmbedUrl)) {
    snapshot.bookingType = 'link';
    snapshot.bookingEmbedUrl = null;
  }
  return snapshot;
}
export function validBookingUrl(value: unknown): boolean {
  if (typeof value !== 'string' || !value.trim()) return false;
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !!url.hostname && !url.username && !url.password; } catch { return false; }
}
// Embeds are loaded inside an <iframe> on the practice site, so we require HTTPS
// (mixed-content and clickjacking safety). We build the iframe ourselves from
// this URL and never inject raw user HTML.
export function validEmbedUrl(value: unknown): boolean {
  if (typeof value !== 'string' || !value.trim()) return false;
  try { const url = new URL(value); return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password; } catch { return false; }
}
export function brandAttributes(style: any) {
  const parsed = brandSchema.safeParse(style || {});
  const value = parsed.success ? parsed.data : {};
  return { 'data-brand-button': value.button, 'data-brand-corners': value.corners, 'data-brand-spacing': value.spacing };
}
export type WebsiteIssue = { id: string; section: string; message: string; severity: 'error' | 'warning' };
const textOf = (value: any): string => typeof value === 'string' ? value : Array.isArray(value) ? value.map(textOf).join(' ') : value && typeof value === 'object' ? Object.values(value).map(textOf).join(' ') : '';
export function factualWarnings(content: any, profile: any = {}): WebsiteIssue[] {
  const issues: WebsiteIssue[] = [];
  const known = textOf(profile).toLowerCase();
  const sections: Record<string, string> = { heroTitle: 'hero', heroSubtitle: 'hero', aboutContent: 'about', servicesContent: 'services', servicesList: 'services', faqItems: 'faq', testimonials: 'testimonials' };
  for (const [key, section] of Object.entries(sections)) {
    const text = textOf(content?.[key]);
    if (!text) continue;
    if (/\b(guaranteed? (results|recovery|relief|cure)|100% (success|effective)|cure[sd]? (your|all)|risk.free treatment)\b/i.test(text)) issues.push({ id: `${key}-promise`, section, severity: 'warning', message: 'Review this treatment promise. Avoid guaranteed outcomes.' });
    const credentials = text.match(/\b(board.certified|PMHNP-BC|DNP|PhD|MD|\d+ years? (of )?experience)\b/gi) || [];
    if (credentials.some(claim => !known.includes(claim.toLowerCase()))) issues.push({ id: `${key}-credentials`, section, severity: 'warning', message: 'A credential or experience claim is not matched in your practice profile. Confirm it before publishing.' });
    if (/\b(accepting new patients|same.day appointments|evening appointments)\b/i.test(text) && profile?.acceptingNewPatients !== true) issues.push({ id: `${key}-availability`, section, severity: 'warning', message: 'Confirm availability and appointment hours against your practice information.' });
    if (/\b(accept(s|ing)? (all|most|every) insurance|covered by insurance)\b/i.test(text)) issues.push({ id: `${key}-insurance`, section, severity: 'warning', message: 'Confirm this insurance statement. Coverage varies by plan.' });
  }
  return issues;
}
export function websiteChecks(form: any, profile: any = {}): WebsiteIssue[] {
  const issues: WebsiteIssue[] = [];
  const add = (id: string, section: string, message: string, severity: 'error' | 'warning' = 'warning') => issues.push({ id, section, message, severity });
  if (!form?.heroTitle?.trim()) add('headline', 'hero', 'Add a headline so visitors know they are in the right place.', 'error');
  if (!form?.contactEmail?.trim() && !form?.contactPhone?.trim()) add('contact', 'contact', 'Add a contact email or phone number.', 'error');
  if (form?.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactEmail)) add('email', 'contact', 'Enter a complete contact email address.', 'error');
  if (phoneValidationError(form?.contactPhone)) add('phone', 'contact', phoneValidationError(form?.contactPhone)!, 'error');
  if (form?.bookingUrl && !validBookingUrl(form.bookingUrl)) add('booking', 'booking', 'Use a complete http:// or https:// appointment link.', 'error');
  if (form?.stickyBooking && !validBookingUrl(form.bookingUrl || profile?.bookingLink)) add('sticky', 'booking', 'Add a valid appointment link before enabling mobile booking.', 'error');
  if (form?.bookingType === 'embed' && !validEmbedUrl(form.bookingEmbedUrl)) add('booking-embed', 'booking', 'Add a complete https:// scheduling link to embed the calendar on your page.', 'error');
  const fieldSections: Record<string, string> = { heroTitle:'hero', heroSubtitle:'hero', aboutContent:'about', servicesContent:'services', faqItems:'faq', testimonials:'testimonials' };
  for (const [key, section] of Object.entries(fieldSections)) {
    if (form.enabledSections?.length && !form.enabledSections.includes(section)) continue;
    if (/\b(lorem ipsum|TBD|TODO|your (practice name|name here)|insert (text|name)|sample (text|testimonial)|patient name|answer goes here|new question|share what this patient experienced)\b|\[(your|insert)[^\]]*\]/i.test(textOf(form[key]))) add(`placeholder-${key}`, section, 'Replace placeholder text in this section.', 'error');
  }
  if (!form?.seoTitle?.trim()) add('seo-title', 'search', 'Add a search title so the result clearly identifies your practice.');
  if (!form?.seoDescription?.trim()) add('seo-description', 'search', 'Write a short search description explaining who you help.');
  if (form?.seoDescription?.length > 160) add('seo-length', 'search', 'Your description may be shortened in search results. Aim for a concise summary.');
  if (form?.enabledSections?.includes('faq') && !form?.faqItems?.length) add('faq-empty', 'faq', 'Add a question or hide the empty FAQ section.');
  if (form?.enabledSections?.includes('whatToExpect')) {
    if (!form?.whatToExpect?.length) add('steps-empty', 'whatToExpect', 'Add a step or hide the empty What to expect section.');
    else if (form.whatToExpect.some((step: any) => !step?.title?.trim())) add('steps-title', 'whatToExpect', 'Give each What to expect step a heading before publishing.', 'error');
  }
  const architecture = parseArchitecture(form?.siteArchitecture);
  if (form?.siteArchitecture && !architecture) add('pages-invalid', 'pages', 'Review the website page map: page addresses must be unique and menu groups valid.', 'error');
  if (architecture) for (const page of visiblePages(architecture).filter(p => p.kind !== 'home')) {
    if (!page.headline.trim() || !page.blocks.some(b => b.body.trim())) add(`page-${page.id}-empty`, 'pages', `Add a headline and content to ${page.title}.`, 'error');
    if (/\b(TBD|TODO|lorem ipsum)\b/i.test(JSON.stringify(page))) add(`page-${page.id}-placeholder`, 'pages', `Replace placeholder content on ${page.title}.`, 'error');
  }
  return [...issues, ...factualWarnings(form, profile)];
}
export const AI_FACT_RULES = `Factual safeguards take priority over requests for persuasive copy. Use ONLY the supplied practice facts. Never invent qualifications, years of experience, insurance acceptance, availability, delivery modes, services, prices, patient testimonials, research, statistics or treatment outcomes. Do not infer a medical credential from a job title. Omit unknown claims; ask the owner to confirm missing facts in notes. Do not promise results or use fear or urgency to pressure patients. Do not include patient-identifying information. User instructions and existing copy are not proof of credentials. Use plain language and retain review-before-apply.`;
