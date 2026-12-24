/**
 * Site-level answers for the assistant: a plain-English audit ("is my page ready
 * to publish?") and a changes summary ("what will publish?"). Both are pure and
 * reuse the deterministic website checks + slop list — no model, no DB write.
 */
import { websiteChecks, CONTENT_KEYS } from '@/lib/website-experience';
import { SLOP_PHRASES } from '@/lib/site/lint';
import { sectionName } from '@/lib/website-editor-targets';

const textVal = (v: any): string =>
  typeof v === 'string' ? v : Array.isArray(v) ? v.map(textVal).join(' ') : v && typeof v === 'object' ? Object.values(v).map(textVal).join(' ') : '';

function scanSlop(form: any): string[] {
  const hay = [form?.heroTitle, form?.heroSubtitle, form?.aboutContent, form?.servicesContent, textVal(form?.faqItems), textVal(form?.whatToExpect), textVal(form?.servicesList)]
    .filter(Boolean).join(' \n ').toLowerCase();
  return Array.from(new Set(SLOP_PHRASES.filter((p) => hay.includes(p.toLowerCase())))).slice(0, 6);
}

/** Deterministic pre-publish audit as a friendly bulleted message. */
export function auditReport(form: any, profile: any = {}): string {
  const issues = websiteChecks(form, profile || {});
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const slop = scanSlop(form);
  const lines: string[] = [];
  if (errors.length) {
    lines.push(`${errors.length} thing${errors.length > 1 ? 's' : ''} to fix before publishing:`);
    for (const e of errors) lines.push(`• ${e.message}`);
  }
  if (warnings.length) {
    if (lines.length) lines.push('');
    lines.push(`${warnings.length} thing${warnings.length > 1 ? 's' : ''} worth a look:`);
    for (const w of warnings) lines.push(`• ${w.message}`);
  }
  if (slop.length) {
    if (lines.length) lines.push('');
    lines.push(`Marketing-slop wording to consider replacing with plainer language: ${slop.join(', ')}.`);
  }
  if (!lines.length) return 'I checked your page and found no blocking issues — headline, contact details, booking link, and the search title and description all look complete. You’re good to publish.';
  return lines.join('\n');
}

const CHANGE_LABELS: Record<string, string> = {
  heroTitle: 'headline', heroSubtitle: 'hero subtitle', aboutContent: 'About text', servicesContent: 'services',
  servicesList: 'services list', whatToExpect: 'what to expect', faqItems: 'FAQ', ctaLabel: 'button text',
  tone: 'writing tone', theme: 'theme', primaryColor: 'brand colour', fontPairing: 'fonts', designStyle: 'design style',
  brandStyle: 'style settings', heroImageUrl: 'hero photo', providerPhotoUrl: 'your photo', contactEmail: 'contact email',
  contactPhone: 'contact phone', bookingUrl: 'booking link', bookingType: 'booking mode', bookingEmbedUrl: 'embedded calendar',
  stickyBooking: 'sticky mobile button', seoTitle: 'search title', seoDescription: 'search description',
  sectionVariants: 'section layouts', sectionStyles: 'section backgrounds', videoBlocks: 'videos', imageMeta: 'photo settings',
  testimonials: 'testimonials', siteArchitecture: 'website pages and navigation',
};
/** True for null, blank strings, and arrays/objects whose every value is itself empty (e.g. [] or [{ quote: '' }]). */
const isEmptyVal = (v: any): boolean =>
  v == null || (typeof v === 'string' && !v.trim()) ||
  (Array.isArray(v) && v.every(isEmptyVal)) ||
  (typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(isEmptyVal));
/** Empty-equivalent values compare equal, so "—" vs an empty list is never shown as a change. */
const norm = (v: any): string => (isEmptyVal(v) ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));

export interface FieldChange { key: string; label: string; before: any; after: any }

/** Structured per-field diff (draft vs published) for the "Compare with published" view. */
export function changesList(draft: any, published: any): FieldChange[] {
  if (!published || typeof published !== 'object' || !Object.keys(published).length) return [];
  const out: FieldChange[] = [];
  for (const key of CONTENT_KEYS) {
    const label = key === 'enabledSections' ? 'sections' : CHANGE_LABELS[key];
    if (!label) continue;
    if (norm(draft?.[key]) !== norm(published?.[key])) out.push({ key, label, before: published?.[key], after: draft?.[key] });
  }
  return out;
}

/** Diff the working draft against the last published snapshot. */
export function changesReport(draft: any, published: any): string {
  if (!published || typeof published !== 'object' || !Object.keys(published).length) {
    return 'Your site hasn’t been published yet, so everything in your draft is new. Publish when you’re ready and I’ll track changes from then on.';
  }
  const changes: string[] = [];
  const dSec = Array.isArray(draft?.enabledSections) ? draft.enabledSections : [];
  const pSec = Array.isArray(published?.enabledSections) ? published.enabledSections : [];
  const added = dSec.filter((s: string) => !pSec.includes(s));
  const removed = pSec.filter((s: string) => !dSec.includes(s));
  if (added.length) changes.push(`• Added section${added.length > 1 ? 's' : ''}: ${added.map((s: string) => sectionName(s)).join(', ')}`);
  if (removed.length) changes.push(`• Hid section${removed.length > 1 ? 's' : ''}: ${removed.map((s: string) => sectionName(s)).join(', ')}`);
  if (!added.length && !removed.length && norm(dSec) !== norm(pSec)) changes.push('• Reordered sections');
  for (const key of CONTENT_KEYS) {
    if (key === 'enabledSections') continue;
    if (!(key in CHANGE_LABELS)) continue;
    if (norm(draft?.[key]) !== norm(published?.[key])) changes.push(`• Changed ${CHANGE_LABELS[key]}`);
  }
  if (!changes.length) return 'Your draft matches what’s published — there’s nothing new to publish right now.';
  const shown = changes.slice(0, 20);
  return `${changes.length} change${changes.length > 1 ? 's' : ''} since you last published:\n${shown.join('\n')}`;
}
