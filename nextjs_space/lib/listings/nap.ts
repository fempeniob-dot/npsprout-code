/**
 * NAP (Name / Address / Phone) normalisation and consistency scoring.
 *
 * Directories and search engines trust a provider more when the same name,
 * address and phone appear everywhere. We normalise both sides before
 * comparing so "Suite 200" vs "Ste. 200" or "(503) 555-0100" vs
 * "503.555.0100" are not counted as mismatches.
 *
 * Phone parsing is a dependency-free NANP (US/Canada) normaliser: every
 * directory we check publishes US numbers, and it keeps the module safe to run
 * in edge/serverless bundles and plain scripts alike.
 * Address normalisation is a small USPS-style abbreviation table — enough for
 * the street + suite + city + state + zip shapes directories publish.
 */

/** Ten NANP digits (area + exchange + line) or null. */
function nanpDigits(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  if (digits.length !== 10) return null;
  // NANP: area code and exchange cannot start with 0 or 1.
  if (!/^[2-9]\d{2}[2-9]\d{2}\d{4}$/.test(digits)) return null;
  return digits;
}

export interface NapExpected {
  name: string;            // "Maya Chen" (credential stripped)
  phone?: string | null;
  address?: string | null; // free text: street, city, state zip
  city?: string | null;
  state?: string | null;
  zip?: string | null;
}

export interface NapFound {
  name?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
}

export type MatchState = 'match' | 'mismatch' | 'unknown';

export interface NapScore {
  nameMatch: MatchState;
  phoneMatch: MatchState;
  addressMatch: MatchState;
  score: number; // 0-100 over the fields we could actually compare
  compared: number;
}

const CREDENTIAL_TOKENS = new Set(['pmhnp', 'pmhnp-bc', 'aprn', 'np', 'fnp', 'fnp-c', 'dnp', 'phd', 'md', 'do', 'msn', 'bc', 'rn', 'lcsw', 'lpc', 'lmft', 'psyd', 'crnp', 'arnp', 'cnp', 'pa-c', 'pa', 'mba', 'mph', 'faanp', 'ms', 'ma', 'bsn', 'nurse', 'practitioner']);
const HONORIFICS = new Set(['dr', 'dr.', 'mr', 'mrs', 'ms', 'miss', 'prof']);

/** "Dr. Maya Chen, DNP, PMHNP-BC" -> ["maya", "chen"] */
export function nameTokens(name: string): string[] {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z\s'-]/g, ' ')
      .split(/\s+/)
      .map((t) => t.replace(/^-+|-+$/g, ''))
      .filter((t) => t.length > 1 && !CREDENTIAL_TOKENS.has(t) && !HONORIFICS.has(t));
  const segments = name.split(',');
  const first = clean(segments[0] || name);
  // "Chen, Maya, DNP" (directory style) -> the segment after the comma is a given name, not a credential.
  const second = segments.length > 1 ? clean(segments[1]) : [];
  if (first.length === 1 && second.length > 0) return [...second, ...first];
  return first;
}

export function normalizeName(name: string): string {
  return nameTokens(name).join(' ');
}

export function lastName(name: string): string {
  const t = nameTokens(name);
  return t[t.length - 1] || '';
}

export function firstName(name: string): string {
  return nameTokens(name)[0] || '';
}

/** Returns E.164 (e.g. +15035550100) or null when the string is not a US number. */
export function normalizePhone(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = nanpDigits(String(raw));
  return digits ? `+1${digits}` : null;
}

/** Human-friendly (503) 555-0100 form for display, or the input when unparseable. */
export function formatPhone(raw?: string | null): string {
  if (!raw) return '';
  const d = nanpDigits(String(raw));
  return d ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : String(raw);
}

const STREET_ABBR: Record<string, string> = {
  street: 'st', str: 'st', avenue: 'ave', av: 'ave', boulevard: 'blvd', boul: 'blvd', road: 'rd', drive: 'dr', driv: 'dr', lane: 'ln',
  court: 'ct', place: 'pl', parkway: 'pkwy', highway: 'hwy', circle: 'cir', terrace: 'ter', trail: 'trl', way: 'way', square: 'sq',
  suite: 'ste', ste: 'ste', unit: 'ste', apt: 'ste', apartment: 'ste', building: 'bldg', floor: 'fl', room: 'rm',
  north: 'n', south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw', southeast: 'se', southwest: 'sw',
};

/** Lower-case, USPS abbreviations, punctuation stripped, tokens joined by single spaces. */
export function normalizeAddress(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .toLowerCase()
    .replace(/[#.,]/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => STREET_ABBR[t] || t)
    .join(' ');
}

/** "1200 NW Naito Pkwy Ste 200, Portland, OR 97209" -> parts. Best-effort. */
export function splitAddress(raw?: string | null): { street: string; city: string; state: string; zip: string } {
  const out = { street: '', city: '', state: '', zip: '' };
  if (!raw) return out;
  const s = String(raw).trim();
  const zip = s.match(/\b(\d{5})(?:-\d{4})?\b(?!.*\d{5})/);
  if (zip) out.zip = zip[1];
  const st = s.match(/\b([A-Z]{2})\b\s*\d{5}/) || s.match(/,\s*([A-Za-z]{2})\s*$/);
  if (st) out.state = st[1].toUpperCase();
  const parts = s.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 3) { out.street = parts.slice(0, parts.length - 2).join(', '); out.city = parts[parts.length - 2]; }
  else if (parts.length === 2) { out.street = parts[0]; out.city = parts[1].replace(/\b[A-Z]{2}\b\s*\d{5}.*$/, '').trim(); }
  else out.street = s;
  return out;
}

function tokenSet(s: string): Set<string> { return new Set(s.split(' ').filter(Boolean)); }

/** Jaccard-style overlap on normalised address tokens, weighted so the house number must agree. */
export function addressSimilarity(a?: string | null, b?: string | null): number {
  const na = normalizeAddress(a), nb = normalizeAddress(b);
  if (!na || !nb) return 0;
  const ta = tokenSet(na), tb = tokenSet(nb);
  const numA = na.match(/^\d+/)?.[0], numB = nb.match(/^\d+/)?.[0];
  if (numA && numB && numA !== numB) return 0.1;
  let inter = 0; ta.forEach((t) => { if (tb.has(t)) inter++; });
  const union = new Set([...ta, ...tb]).size || 1;
  return inter / union;
}

export function namesMatch(expected: string, found?: string | null): MatchState {
  if (!found) return 'unknown';
  const e = nameTokens(expected), f = nameTokens(found);
  if (!e.length || !f.length) return 'unknown';
  const last = e[e.length - 1], first = e[0];
  // Exact surname, or one part of a hyphenated surname ("Chen-Li" ~ "Chen"); never a prefix ("Cheng" is not "Chen").
  const hyphenParts = (t: string) => t.split('-').filter(Boolean);
  const hasLast = f.includes(last) || f.some((t) => hyphenParts(t).includes(last)) || hyphenParts(last).some((p) => p.length > 2 && f.includes(p));
  const hasFirst = f.includes(first) || f.some((t) => t.startsWith(first.slice(0, 3)));
  if (hasLast && (hasFirst || e.length === 1)) return 'match';
  return 'mismatch';
}

export function phonesMatch(expected?: string | null, found?: string | null): MatchState {
  const e = normalizePhone(expected), f = normalizePhone(found);
  if (!e || !f) return 'unknown';
  return e === f ? 'match' : 'mismatch';
}

export function addressesMatch(expected: NapExpected, found: NapFound): MatchState {
  const eStreet = expected.address ? splitAddress(expected.address).street : '';
  const fStreet = found.address ? splitAddress(found.address).street : '';
  if (eStreet && fStreet) return addressSimilarity(eStreet, fStreet) >= 0.6 ? 'match' : 'mismatch';
  // Fall back to city/state when a street is missing on either side (telehealth-only listings often omit it).
  const eCity = (expected.city || splitAddress(expected.address).city || '').toLowerCase().trim();
  const fCity = (found.city || splitAddress(found.address).city || '').toLowerCase().trim();
  const eState = (expected.state || splitAddress(expected.address).state || '').toUpperCase();
  const fState = (found.state || splitAddress(found.address).state || '').toUpperCase();
  if (eCity && fCity) return eCity === fCity && (!eState || !fState || eState === fState) ? 'match' : 'mismatch';
  if (eState && fState) return eState === fState ? 'match' : 'mismatch';
  return 'unknown';
}

export function napScore(expected: NapExpected, found: NapFound): NapScore {
  const nameMatch = namesMatch(expected.name, found.name);
  const phoneMatch = phonesMatch(expected.phone, found.phone);
  const addressMatch = addressesMatch(expected, found);
  const states = [nameMatch, phoneMatch, addressMatch].filter((s) => s !== 'unknown');
  const matched = states.filter((s) => s === 'match').length;
  const score = states.length ? Math.round((matched / states.length) * 100) : 0;
  return { nameMatch, phoneMatch, addressMatch, score, compared: states.length };
}
