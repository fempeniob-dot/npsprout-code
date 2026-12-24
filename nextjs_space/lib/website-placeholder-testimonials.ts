import { WEBSITE_TEMPLATES } from '@/lib/website-templates';
import { GALLERY_TEMPLATES } from '@/lib/website-template-gallery';

// Sample testimonials shipped inside templates are illustrative only. They must
// never appear on a live practice site as if they were real patient reviews.
const normalize = (s: any) => String(s ?? '').toLowerCase().replace(/[\u2018\u2019'"]/g, '').replace(/\s+/g, ' ').trim();

let cache: Set<string> | null = null;
function placeholderQuotes(): Set<string> {
  if (cache) return cache;
  const set = new Set<string>();
  for (const t of WEBSITE_TEMPLATES) for (const q of t.testimonials || []) set.add(normalize(q.quote));
  for (const g of GALLERY_TEMPLATES) for (const q of g.demo?.testimonials || []) set.add(normalize(q.quote));
  cache = set;
  return set;
}

export function isPlaceholderTestimonial(t: { quote?: string | null } | null | undefined): boolean {
  if (!t?.quote) return true;
  return placeholderQuotes().has(normalize(t.quote));
}

/** Keep only testimonials a provider actually entered (drops template samples). */
export function realTestimonials<T extends { name?: string; quote?: string | null }>(list: T[] | null | undefined): T[] {
  if (!Array.isArray(list)) return [];
  return list.filter(t => t && t.name && t.quote && !isPlaceholderTestimonial(t));
}

/** Public-facing provider display name: never a bare login handle like "testing". */
export function displayProviderName(user: { name?: string | null; firstName?: string | null; lastName?: string | null } | null | undefined): string | null {
  const full = [user?.firstName, user?.lastName].map(s => String(s ?? '').trim()).filter(Boolean).join(' ');
  if (full) return full;
  const raw = String(user?.name ?? '').trim();
  if (!raw) return null;
  if (/^(test|testing|user|admin|demo|me|new user)$/i.test(raw)) return null;
  // Single lowercase token with no spaces reads like a username, not a person.
  if (!/\s/.test(raw) && raw === raw.toLowerCase()) return null;
  return raw;
}
