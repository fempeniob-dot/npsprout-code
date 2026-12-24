/**
 * Confidence scoring for contact facts (emails, phones) shown in My Referral
 * Network Discover. Pure — safe to import on the server and in the browser.
 *
 *   confidence = best source base + agreement bonus (+15 per extra independent
 *                source, max +30) + verification adjustment
 *
 * Display: ≥ 80 "Verified", 60–79 "Likely", < 60 hidden from members (the shared
 * lead pool still keeps the value for admins and later corroboration).
 */
export const VERIFIED_MIN = 80;
export const LIKELY_MIN = 60;
/** Member view floor: contacts in [SHOW_MIN, LIKELY_MIN) show as "Unverified" (members can still
 * try them); below SHOW_MIN they are hidden. Keeps the pool/admin thresholds (LIKELY_MIN) intact. */
export const SHOW_MIN = 30;
export type ConfidenceTier = 'verified' | 'likely' | 'low' | 'hidden';

/** Where a value was observed. Two pages of the same website are one origin. */
export type FactSource =
  | 'member'
  | 'website' // mailto / JSON-LD / cfemail / tel link on the practice's own site
  | 'website_text' // plain text on the practice's own site
  | 'apify' // Psychology Today profile scraped by the admin
  | 'google' // Google Places
  | 'serper_places' // Serper places / knowledge-graph card
  | 'serper_site' // Serper snippet from the practice's own domain
  | 'serper_snippet' // Serper snippet from a third-party page
  | 'npi'; // NPI registry

// 'inferred' = guessed from the practice's email pattern (lib/coref/infer.ts): 40 keeps it hidden
// until a mailbox check says 'safe' (+20 → 60, "Likely").
const EMAIL_BASE: Record<string, number> = { member: 100, website: 80, website_text: 70, apify: 70, serper_site: 65, serper_snippet: 50, inferred: 40 };

/**
 * Email verification outcomes that zero the address: never shown to members, never sent to.
 * bounced / complained / suppressed come from the global suppression list (lib/coref/verify.ts).
 */
export const BLOCKED_EMAIL_STATUS = new Set(['invalid', 'suppressed', 'bounced', 'complained', 'no_mx', 'rejected']);

/**
 * Review feedback (lib/coref/feedback.ts): a member accepting a suggested value adds this
 * marker source (+10, capped at 100). 'rejected' = two or more members said it is wrong.
 */
export const MEMBER_CONFIRMED = 'member_confirmed';
const MEMBER_CONFIRM_BONUS = 10;
const confirmBonus = (sources: string[]) => (sources.includes(MEMBER_CONFIRMED) ? MEMBER_CONFIRM_BONUS : 0);

/** Only ever guessed (pattern inference), never observed anywhere. */
export const isGuessOnly = (sources: string[] | undefined) => Boolean(sources?.length) && sources!.every((s) => s === 'inferred');
// NPI phones sit at 60 so registry numbers stay visible as "Likely" (they were always shown).
const PHONE_BASE: Record<string, number> = { member: 100, google: 75, serper_places: 75, website: 75, website_text: 70, serper_site: 65, apify: 65, npi: 60, serper_snippet: 50 };
// Same underlying listing or site counts once: Serper maps/places cards ARE Google Maps data.
const ORIGIN: Record<string, string> = { website_text: 'website', serper_site: 'website', serper_places: 'google' };

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

function combine(table: Record<string, number>, sources: string[]): number {
  const known = [...new Set(sources)].filter((s) => table[s] != null);
  if (!known.length) return 0;
  const base = Math.max(...known.map((s) => table[s]));
  const origins = new Set(known.map((s) => ORIGIN[s] ?? s)).size;
  return clamp(base + Math.min(30, 15 * (origins - 1)));
}

export function emailSourceFromVia(via?: string | null): FactSource {
  return via === 'mailto' || via === 'jsonld' || via === 'cfemail' ? 'website' : 'website_text';
}

export function phoneSourceFromVia(via?: string | null): FactSource {
  return via === 'text' ? 'website_text' : 'website';
}

export type ScorableEmail = {
  email: string;
  status?: string;
  sourceUrl?: string | null;
  via?: string;
  sources?: string[];
  confidence?: number;
};

/** Sources for an email, inferring them for rows saved before sources were tracked. */
export function inferEmailSources(e: ScorableEmail): string[] {
  if (e.sources?.length) return e.sources;
  if (e.via) return [emailSourceFromVia(e.via)];
  if (e.sourceUrl && /psychologytoday\.com/i.test(e.sourceUrl)) return ['apify'];
  if (e.sourceUrl && /^https?:/i.test(e.sourceUrl)) return ['website_text'];
  return [];
}

export function emailConfidence(e: ScorableEmail): number {
  if (BLOCKED_EMAIL_STATUS.has(e.status ?? '')) return 0;
  const sources = inferEmailSources(e);
  const base = combine(EMAIL_BASE, sources);
  if (!base) return 0;
  const verify = e.status === 'safe' ? 20 : e.status === 'risky' ? -15 : 0;
  return clamp(base + verify + confirmBonus(sources));
}

export function phoneConfidence(sources: string[]): number {
  const base = combine(PHONE_BASE, sources);
  return base ? clamp(base + confirmBonus(sources)) : 0;
}

export function confidenceTier(c: number | null | undefined): ConfidenceTier | null {
  if (typeof c !== 'number' || !Number.isFinite(c)) return null;
  return c >= VERIFIED_MIN ? 'verified' : c >= LIKELY_MIN ? 'likely' : c >= SHOW_MIN ? 'low' : 'hidden';
}

const SOURCE_LABEL: Record<string, string> = {
  member: 'you',
  website: 'practice website',
  website_text: 'practice website',
  apify: 'Psychology Today',
  google: 'Google',
  serper_places: 'Google Maps',
  serper_site: 'Google search',
  serper_snippet: 'web search',
  npi: 'NPI registry',
  inferred: 'practice email pattern',
  member_confirmed: 'confirmed by members',
};

/** Human list of where a value was seen, e.g. "practice website, Google". */
export function sourceLabels(sources: string[] | undefined): string {
  return [...new Set((sources ?? []).map((s) => SOURCE_LABEL[s] ?? s))].join(', ');
}

type ScorableProvider = {
  emails: ScorableEmail[];
  phone: string;
  phoneSources?: string[];
  phoneConfidence?: number;
  sources: string[];
};

/** Phone sources, inferring them from the provider's discovery sources for older rows. */
export function inferPhoneSources(p: ScorableProvider): string[] {
  if (p.phoneSources?.length) return p.phoneSources;
  if (!p.phone) return [];
  if (p.sources.includes('google')) return ['google'];
  if (p.sources.includes('npi')) return ['npi'];
  if (p.sources.includes('apify')) return ['apify'];
  return [];
}

/** Stamp confidence on every email and the phone (mutates and returns the provider). */
export function scoreProviderContacts<T extends ScorableProvider>(p: T): T {
  p.emails = p.emails.map((e) => {
    const sources = inferEmailSources(e);
    // Unknown provenance (very old rows): leave unscored so it stays visible without a chip.
    const confidence = sources.length ? emailConfidence({ ...e, sources }) : BLOCKED_EMAIL_STATUS.has(e.status ?? '') ? 0 : undefined;
    return { ...e, ...(sources.length ? { sources } : {}), confidence };
  });
  const phoneSources = inferPhoneSources(p);
  p.phoneSources = phoneSources;
  p.phoneConfidence = p.phone && phoneSources.length ? phoneConfidence(phoneSources) : undefined;
  return p;
}

/** Member view: drop emails and phones under the "Likely" threshold. Call after scoring. */
export function hideLowConfidence<T extends ScorableProvider>(p: T): T {
  p.emails = p.emails.filter((e) => (e.confidence ?? LIKELY_MIN) >= SHOW_MIN);
  if (p.phone && typeof p.phoneConfidence === 'number' && p.phoneConfidence < SHOW_MIN) {
    p.phone = '';
    p.phoneConfidence = undefined;
    p.phoneSources = [];
  }
  return p;
}
