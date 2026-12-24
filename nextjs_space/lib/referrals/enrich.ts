/**
 * Per-provider cross-enrichment between the NPI Registry and Google listings.
 *
 * Area searches of the two sources almost never overlap (NPI lists individual
 * clinicians, Google lists clinics), so instead each row is looked up in the
 * other source directly:
 *   NPI row    → Serper /places (Google Maps data, 1 credit) → listing, phone, rating, website
 *                (Google Find Place + Details only when Serper is unavailable)
 *   Google row → NPI Registry by organisation name / person name + ZIP → NPI number
 * A match is only accepted with location evidence (same street address, phone or
 * ZIP) — never on name alone, so enrichment can't attach the wrong clinic.
 */
import { namesMatch, normalizePhone, addressSimilarity, splitAddress, nameTokens } from '@/lib/listings/nap';
import { serperPlaces, type SerperLocalPlace } from '@/lib/enrichment/serper';
import { ownWebsite } from '@/lib/enrichment/classify-url';

export type EnrichmentKind = 'google_person' | 'google_practice' | 'npi_org' | 'npi_person';

export interface EnrichableRow {
  name: string;
  npi: string | null;
  placeId: string | null;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  website: string;
  rating: number | null;
  reviewCount: number | null;
  practiceName?: string;
  enrichment?: EnrichmentKind;
  /** Which API supplied the Google listing match (Serper /places or Google Places). */
  enrichedVia?: 'google' | 'serper';
  phoneSources?: string[];
  altPhones?: string[];
}

export interface EnrichStats {
  npiAttempted: number;
  npiToGooglePerson: number;
  npiToGooglePractice: number;
  googleAttempted: number;
  googleToNpi: number;
  googleCalls: number;
  npiCalls: number;
  /** Serper /places lookups made (1 credit each). */
  serperPlacesCalls: number;
  /** Rows that fell back to Google Find Place because Serper could not run. */
  serperFallbacks: number;
}

const TIMEOUT_MS = 8000;
const ORG_WORDS = /\b(clinic|center|centre|group|health|medical|medicine|associates|practice|pllc|llc|inc|pc|care|services|counseling|therapy|wellness|hospital|pediatrics|family|partners|institute)\b/i;
const CREDENTIAL = /\b(md|do|np|pa|pa-c|phd|psyd|lcsw|lpc|lmft|lmhc|rn|aprn|fnp|pmhnp|dnp|lisw|licsw|ncc)\b\.?/gi;

async function getJson(fetchImpl: typeof fetch, url: string): Promise<any | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function pool<T>(items: T[], size: number, fn: (t: T) => Promise<void>): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx]);
    }
  });
  await Promise.all(workers);
}

function personName(name: string): string {
  return name.replace(/,.*$/, '').replace(CREDENTIAL, '').replace(/\s+/g, ' ').trim();
}

const HEALTH_TYPES = new Set(['doctor', 'health', 'hospital', 'physiotherapist']);

/** A clinic/practice profile — not a bare address, a building, or another clinician's personal listing. */
function isPracticeListing(c: any): boolean {
  const name = String(c.name || '');
  const types: string[] = Array.isArray(c.types) ? c.types : [];
  if (!types.some((t) => HEALTH_TYPES.has(t))) return false;
  if (/^\d/.test(name)) return false;
  if (/\bdr\.?\s/i.test(name) || /\b(md|do|np|phd|psyd|lcsw|lmft|lpc)\b/i.test(name)) return false;
  return true;
}

function stripCountry(a: string): string {
  return a.replace(/,\s*(USA|United States)\s*$/i, '');
}

function sameLocation(row: EnrichableRow, formatted: string): { addr: boolean; area: boolean } {
  const found = splitAddress(stripCountry(formatted));
  const addr = !!row.address && !!found.street && addressSimilarity(row.address, found.street) >= 0.5;
  const zipOk = !!row.zip && !!found.zip && row.zip.slice(0, 5) === found.zip.slice(0, 5);
  const cityOk = !!row.city && formatted.toLowerCase().includes(row.city.toLowerCase());
  return { addr: addr && (zipOk || cityOk), area: zipOk || cityOk };
}

/** NPI clinician → Google Business Profile of the person, or of the practice at their address. */
async function enrichNpiRow(fetchImpl: typeof fetch, key: string, row: EnrichableRow, stats: EnrichStats): Promise<void> {
  const q = [personName(row.name), row.address, row.city, row.state].filter(Boolean).join(' ');
  const fp = await getJson(
    fetchImpl,
    `https://maps.googleapis.com/maps/api/place/findplacefromtext/json?input=${encodeURIComponent(q)}&inputtype=textquery&fields=name,formatted_address,place_id,rating,user_ratings_total,types&key=${key}`,
  );
  stats.googleCalls++;
  const candidates: any[] = fp?.status === 'OK' ? fp.candidates || [] : [];
  let hit: { c: any; kind: EnrichmentKind } | null = null;
  for (const c of candidates) {
    const formatted = String(c.formatted_address || '');
    const loc = sameLocation(row, formatted);
    const person = namesMatch(personName(row.name), String(c.name || '')) === 'match';
    if (person && (loc.addr || loc.area)) { hit = { c, kind: 'google_person' }; break; }
    if (!person && loc.addr && isPracticeListing(c)) { hit = { c, kind: 'google_practice' }; break; }
  }
  if (!hit) return;
  const d = await getJson(
    fetchImpl,
    `https://maps.googleapis.com/maps/api/place/details/json?place_id=${hit.c.place_id}&fields=formatted_phone_number,website&key=${key}`,
  );
  stats.googleCalls++;
  const gPhone = String(d?.result?.formatted_phone_number || '');
  const gSite = String(d?.result?.website || '');
  if (typeof hit.c.rating === 'number') {
    row.rating = hit.c.rating;
    row.reviewCount = typeof hit.c.user_ratings_total === 'number' ? hit.c.user_ratings_total : null;
  }
  if (!row.website && gSite) row.website = gSite;
  if (!row.phone && gPhone) row.phone = gPhone;
  row.enrichment = hit.kind;
  row.enrichedVia = 'google';
  if (hit.kind === 'google_person') {
    row.placeId = String(hit.c.place_id);
    stats.npiToGooglePerson++;
  } else {
    // A clinic at the clinician's address: keep the clinician's identity, attach the practice.
    row.practiceName = String(hit.c.name || '');
    stats.npiToGooglePractice++;
  }
}

/** Google clinic / clinician → NPI number (organisation NPI-2, or individual NPI-1 when the listing is a person). */
async function enrichGoogleRow(fetchImpl: typeof fetch, row: EnrichableRow, stats: EnrichStats): Promise<void> {
  if (!row.city || !row.state) return;
  const clean = personName(row.name.replace(/^dr\.?\s+/i, ''));
  const tokens = nameTokens(clean);
  const looksPerson = !ORG_WORDS.test(row.name) && tokens.length >= 2 && tokens.length <= 3;
  // City + state rather than ZIP: organisations often register a nearby ZIP for the same site.
  const params = new URLSearchParams({ version: '2.1', city: row.city, state: row.state, limit: '50' });
  if (looksPerson) {
    params.set('enumeration_type', 'NPI-1');
    params.set('first_name', tokens[0]);
    params.set('last_name', tokens[tokens.length - 1]);
  } else {
    const first = clean.toLowerCase().replace(/^the\s+/, '').match(/[a-z0-9&']{2,}/)?.[0];
    if (!first) return;
    params.set('enumeration_type', 'NPI-2');
    params.set('organization_name', `${first}*`);
  }
  const data = await getJson(fetchImpl, `https://npiregistry.cms.hhs.gov/api/?${params.toString()}`);
  stats.npiCalls++;
  const results: any[] = Array.isArray(data?.results) ? data.results : [];
  const rowPhone = normalizePhone(row.phone);
  const rowTokens = new Set(nameTokens(clean));
  for (const r of results) {
    const basic = r.basic || {};
    const addr = (r.addresses || []).find((a: any) => a.address_purpose === 'LOCATION') || {};
    const npiName = basic.organization_name || `${basic.first_name || ''} ${basic.last_name || ''}`.trim();
    const npiAddr = [addr.address_1, addr.address_2].filter(Boolean).join(' ');
    const phoneOk = !!rowPhone && normalizePhone(addr.telephone_number) === rowPhone;
    const street = splitAddress(stripCountry(row.address)).street || row.address;
    const addrOk = !!npiAddr && addressSimilarity(street, npiAddr) >= 0.5;
    let nameOk: boolean;
    if (looksPerson) nameOk = namesMatch(clean, npiName) === 'match';
    else {
      const t = nameTokens(npiName);
      const inter = t.filter((x) => rowTokens.has(x)).length;
      nameOk = inter / Math.max(1, Math.min(t.length, rowTokens.size)) >= 0.7;
    }
    // Name alone is never enough: require phone or street address agreement.
    if (nameOk && (phoneOk || addrOk)) {
      row.npi = String(r.number);
      row.enrichment = looksPerson ? 'npi_person' : 'npi_org';
      stats.googleToNpi++;
      return;
    }
  }
}

const LOCAL_HEALTH = /doctor|physician|medical|clinic|health|hospital|therap|counsel|psych|pediatric|practitioner|family practice|internist|gynecolog|obstetric|social work|mental|behavioral|wellness/;

/** Serper /places equivalent of isPracticeListing: health category, not a person's own listing. */
function isLocalPracticeListing(p: SerperLocalPlace): boolean {
  if (!p.categories.some((c) => LOCAL_HEALTH.test(c))) return false;
  if (/^\d/.test(p.title)) return false;
  if (/\bdr\.?\s/i.test(p.title) || /\b(md|do|np|phd|psyd|lcsw|lmft|lpc)\b/i.test(p.title)) return false;
  return true;
}

export interface SerperBudget { capUsd: number; warnAtPct: number }
export type PhoneObserver = (row: EnrichableRow, e164: string, source: string) => unknown;

/**
 * NPI clinician → the same Google Maps listing via Serper /places (1 credit, phone +
 * website + rating in one call). Returns false when Serper could not run so the
 * caller can fall back to Google Places.
 */
async function enrichNpiRowSerper(row: EnrichableRow, budget: SerperBudget, stats: EnrichStats, observePhone?: PhoneObserver): Promise<boolean> {
  const q = [personName(row.name), row.address, row.city, row.state].filter(Boolean).join(' ');
  const out = await serperPlaces(q, budget.capUsd, budget.warnAtPct);
  if (!out.ok) return false;
  stats.serperPlacesCalls++;
  let hit: { p: SerperLocalPlace; kind: EnrichmentKind } | null = null;
  for (const p of out.places.slice(0, 5)) {
    const loc = sameLocation(row, p.address);
    const person = namesMatch(personName(row.name), p.title) === 'match';
    if (person && (loc.addr || loc.area)) { hit = { p, kind: 'google_person' }; break; }
    if (!person && loc.addr && isLocalPracticeListing(p)) { hit = { p, kind: 'google_practice' }; break; }
  }
  if (!hit) return true;
  const { p } = hit;
  if (p.rating != null) {
    row.rating = p.rating;
    row.reviewCount = p.ratingCount;
  }
  if (!row.website && ownWebsite(p.website)) row.website = p.website;
  const e164 = normalizePhone(p.phone);
  if (e164) {
    if (observePhone) observePhone(row, e164, 'serper_places');
    else if (!row.phone) row.phone = p.phone;
  }
  row.enrichment = hit.kind;
  row.enrichedVia = 'serper';
  if (hit.kind === 'google_person') {
    if (p.placeId) row.placeId = p.placeId;
    stats.npiToGooglePerson++;
  } else {
    row.practiceName = p.title;
    stats.npiToGooglePractice++;
  }
  return true;
}

export async function crossEnrich(
  npiRows: EnrichableRow[],
  googleRows: EnrichableRow[],
  opts: {
    googleKey: string;
    fetchImpl: typeof fetch;
    npiCap?: number;
    googleCap?: number;
    /** Serper /places budget; when set it replaces Find Place + Details (Google is the fallback). */
    serper?: SerperBudget | null;
    observePhone?: PhoneObserver;
  },
): Promise<EnrichStats> {
  const stats: EnrichStats = { npiAttempted: 0, npiToGooglePerson: 0, npiToGooglePractice: 0, googleAttempted: 0, googleToNpi: 0, googleCalls: 0, npiCalls: 0, serperPlacesCalls: 0, serperFallbacks: 0 };
  const serper = opts.serper ?? null;
  // Serper is 1 credit per lookup, so more rows can be looked up than with Find Place + Details.
  const npiCap = opts.npiCap ?? (serper ? 45 : 20);
  const npiBatch = serper || opts.googleKey ? npiRows.slice(0, npiCap) : [];
  const googleBatch = googleRows.slice(0, opts.googleCap ?? 45);
  stats.npiAttempted = npiBatch.length;
  stats.googleAttempted = googleBatch.length;
  let serperDown = false;
  const enrichNpi = async (r: EnrichableRow) => {
    if (serper && !serperDown) {
      if (await enrichNpiRowSerper(r, serper, stats, opts.observePhone)) return;
      serperDown = true; // no key, cap reached or API down: stop spending, fall back.
    }
    if (!opts.googleKey) return;
    if (serper) stats.serperFallbacks++;
    await enrichNpiRow(opts.fetchImpl, opts.googleKey, r, stats);
  };
  await Promise.all([
    pool(npiBatch, 5, enrichNpi),
    pool(googleBatch, 5, (r) => enrichGoogleRow(opts.fetchImpl, r, stats)),
  ]);
  return stats;
}
