/**
 * Discovery orchestrator (three-pillars-plan §4.2).
 * Sources: NPI registry (free, authoritative) + Google Places (when key set)
 * → normalise → dedupe (name + phone + address) → enrich → rank by fit score.
 * Never invents rows: every provider carries an NPI number and/or a Google placeId.
 */
import { nameTokens, normalizePhone, normalizeAddress, formatPhone, splitAddress } from '@/lib/listings/nap';
import { crossEnrich, type EnrichmentKind, type EnrichStats, type SerperBudget } from './enrich';
import { scanWebsiteOnServer, type WebsiteScan } from '@/lib/lead-generation/server';
import { type EmailEvidence } from '@/lib/lead-generation/core';
import { emailSourceFromVia, inferEmailSources, inferPhoneSources, phoneSourceFromVia } from '@/lib/enrichment/confidence';
import { serperMaps } from '@/lib/enrichment/serper';
import { getEnrichmentSettings, serperConfigured } from '@/lib/enrichment/config';
import { ownWebsite } from '@/lib/enrichment/classify-url';

export type DiscoverySource = 'npi' | 'google' | 'apify' | 'serper';

export interface DiscoveredProvider {
  /** Stable dedupe key (npi:<n>, place:<id>, or cid:<maps cid> for a Maps listing without a place id). */
  key: string;
  name: string;
  npi: string | null;
  placeId: string | null;
  specialty: string;
  /** Partner category label used for fit scoring (e.g. "Primary care"). */
  partnerType: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  website: string;
  rating: number | null;
  reviewCount: number | null;
  /** Public emails cross-referenced from any source (NPI site, Google Business site, Google page result). */
  emails: EmailEvidence[];
  sources: DiscoverySource[];
  /** Practice (Google Business Profile) found at a clinician's NPI address; rating/website belong to it. */
  practiceName?: string;
  /** How the row was cross-enriched from the other source, if at all. */
  enrichment?: EnrichmentKind;
  /** 0–100. taxonomy fit × distance × completeness. */
  fitScore: number;
  fit: { taxonomy: number; distance: number; completeness: number };
  /** Where the phone was seen (lib/enrichment/confidence.ts FactSource values). */
  phoneSources?: string[];
  /** 0–100; ≥80 Verified, 60–79 Likely, <60 hidden from members. */
  phoneConfidence?: number;
  /** Other numbers seen for this provider (kept, never shown as the main phone). */
  altPhones?: string[];
  /** Last pre-enrichment (website crawl + web search); skipped again for 30 days. */
  enrichedAt?: string | null;
  /** True once the website was crawled in this run (avoids a second crawl). */
  websiteScanned?: boolean;
  /** Labeled numbers from the identity graph (lib/coref/read.ts), members see ≥ 60 only. */
  phoneFacts?: PhoneFact[];
}

/** One labeled contact number: front desk, NPI-registered, switchboard, the practice's line, … */
export interface PhoneFact {
  phone: string;
  /** front_desk | registry | switchboard | directory_forwarding | general */
  label: string;
  confidence: number;
  sources: string[];
  /** The provider's main phone (shown first). */
  main?: boolean;
  /** Belongs to the practice this clinician works at (LeadPoolEntry.worksAtId). */
  practice?: boolean;
}

/** Fields the contact-fill helpers read and write (discovered rows and providers). */
export interface ContactTarget {
  emails?: EmailEvidence[];
  phone: string;
  phoneSources?: string[];
  altPhones?: string[];
  address: string;
  city: string;
  state: string;
  zip: string;
  sources?: string[];
  source?: string;
}

/** Add a phone observation: fills an empty phone, corroborates an equal one, keeps others as alternates. */
export function addPhoneObservation(r: ContactTarget, e164: string, source: string): 'filled' | 'corroborated' | 'alternate' {
  const cur = normalizePhone(r.phone);
  if (!cur) {
    r.phone = formatPhone(e164);
    r.phoneSources = [source];
    return 'filled';
  }
  if (cur === e164) {
    const prior = inferPhoneSources({ emails: [], phone: r.phone, phoneSources: r.phoneSources, sources: r.sources ?? (r.source ? [r.source] : []) });
    r.phoneSources = [...new Set([...prior, source])];
    return 'corroborated';
  }
  const alt = formatPhone(e164);
  if (!(r.altPhones ?? []).includes(alt)) r.altPhones = [...(r.altPhones ?? []), alt].slice(0, 8);
  return 'alternate';
}

/** Fill an empty street address (and city/state/ZIP gaps) from a full one-line address. */
export function fillAddress(r: ContactTarget, full: string): boolean {
  if (r.address || !full.trim()) return false;
  const parts = splitAddress(full);
  r.address = parts.street || full.trim();
  if (!r.city && parts.city) r.city = parts.city;
  if (!r.state && parts.state) r.state = parts.state;
  if (!r.zip && parts.zip) r.zip = parts.zip;
  return true;
}

/** Merge a website crawl into a row: emails (with sources), phones and an address. */
export function applyWebsiteScan(r: ContactTarget, scan: WebsiteScan): { emails: number; phone: boolean; address: boolean } {
  const before = r.emails?.length ?? 0;
  if (scan.emails.length) r.emails = mergeEmails(r.emails ?? [], scan.emails.map((e) => ({ ...e, sources: [emailSourceFromVia(e.via)] })));
  let phone = false;
  for (const ph of scan.phones) if (addPhoneObservation(r, ph.e164, phoneSourceFromVia(ph.via)) === 'filled') phone = true;
  const address = scan.addresses[0] ? fillAddress(r, scan.addresses[0]) : false;
  return { emails: (r.emails?.length ?? 0) - before, phone, address };
}

export interface DiscoverInput {
  zipCode: string;
  state?: string;
  /** Member's own specialties — steers which partner types rank higher. */
  specialties?: string[];
  /** Already-in-CRM identifiers to drop from results. */
  existing?: { names?: string[]; phones?: string[]; placeIds?: string[]; npis?: string[] };
  sources?: DiscoverySource[];
  /** Max rows returned after ranking. */
  limit?: number;
  /** Per-taxonomy NPI page size. */
  npiPageSize?: number;
  googleApiKey?: string | null;
  fetchImpl?: typeof fetch;
  /** Per-provider cross-lookup NPI⇄Google (default on). */
  enrich?: boolean;
  /** Scan each provider's website for public emails (default on). */
  scanEmails?: boolean;
  /** Max websites to scan for emails per run (default 25). */
  emailScanCap?: number;
  /**
   * Serper budget. Undefined = use the admin enrichment settings; null = never
   * spend search credits. Pass 'serper' in `sources` to run the /maps area sweep.
   */
  serper?: SerperBudget | null;
}

export interface DiscoverResult {
  /** Ranked and cut to `limit` (what the member sees). */
  providers: DiscoveredProvider[];
  /** Every ranked provider found in this run, uncut, so the shared pool keeps them all. */
  pool: DiscoveredProvider[];
  stats: {
    npiRaw: number;
    googleRaw: number;
    /** Rows returned by the Serper /maps area sweep, and sweep requests made (3 credits each). */
    serperRaw: number;
    serperMapsCalls: number;
    deduped: number;
    removedExisting: number;
    widenedToZip3: boolean;
    sourcesUsed: DiscoverySource[];
    warnings: string[];
    enrichment: EnrichStats | null;
    /** How many websites were scanned for emails, and how many emails that surfaced. */
    sitesScanned: number;
    emailsFound: number;
  };
}

const NPI_API = 'https://npiregistry.cms.hhs.gov/api/';

/** Partner taxonomies that commonly refer to psychiatric NPs, with a base relevance weight. */
export const PARTNER_TAXONOMIES: { taxonomy: string; partnerType: string; base: number; boosts: string[] }[] = [
  { taxonomy: 'Family Medicine', partnerType: 'Primary care', base: 0.95, boosts: ['adult', 'medication', 'anxiety', 'depression', 'general'] },
  { taxonomy: 'Internal Medicine', partnerType: 'Primary care', base: 0.9, boosts: ['adult', 'medication', 'geriatric'] },
  { taxonomy: 'Pediatrics', partnerType: 'Pediatrics', base: 0.7, boosts: ['child', 'adolescent', 'adhd', 'teen', 'pediatric'] },
  { taxonomy: 'Clinical Psychologist', partnerType: 'Psychologist', base: 0.85, boosts: ['therapy', 'testing', 'adhd', 'trauma'] },
  { taxonomy: 'Clinical Social Worker', partnerType: 'Therapist', base: 0.85, boosts: ['therapy', 'trauma', 'anxiety', 'depression'] },
  { taxonomy: 'Marriage & Family Therapist', partnerType: 'Therapist', base: 0.8, boosts: ['family', 'couples', 'adolescent'] },
  { taxonomy: 'Counselor', partnerType: 'Therapist', base: 0.75, boosts: ['therapy', 'substance', 'addiction'] },
  { taxonomy: 'Obstetrics & Gynecology', partnerType: 'OB/GYN', base: 0.6, boosts: ['perinatal', 'postpartum', 'women', 'maternal'] },
];

export function taxonomyFit(partner: (typeof PARTNER_TAXONOMIES)[number], specialties: string[]): number {
  const hay = specialties.join(' ').toLowerCase();
  const boosted = partner.boosts.some((b) => hay.includes(b));
  return Math.min(1, partner.base + (boosted ? 0.15 : 0));
}

function pick<T>(arr: T[], predicate: (t: T) => boolean): T | undefined {
  return arr.find(predicate) ?? arr[0];
}

/** Bounded-concurrency map over items (used for website email scans). */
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

interface RawRow {
  name: string;
  npi: string | null;
  placeId: string | null;
  specialty: string;
  partnerType: string;
  taxonomyIdx: number;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  website: string;
  rating: number | null;
  reviewCount: number | null;
  emails?: EmailEvidence[];
  source: DiscoverySource;
  sources?: DiscoverySource[];
  practiceName?: string;
  enrichment?: EnrichmentKind;
  enrichedVia?: 'google' | 'serper';
  /** Google Maps cid (Serper rows); the key when a listing has no placeId. */
  cid?: string;
  phoneSources?: string[];
  altPhones?: string[];
  websiteScanned?: boolean;
}

/**
 * Merge two email-evidence lists, de-duplicated case-insensitively. Keeps the entry
 * with a real verification status and UNIONS where the address was seen, so the
 * same email found on two independent sources scores higher.
 */
export function mergeEmails(a: EmailEvidence[] = [], b: EmailEvidence[] = []): EmailEvidence[] {
  const byEmail = new Map<string, EmailEvidence>();
  for (const e of [...a, ...b]) {
    if (!e?.email) continue;
    const k = e.email.toLowerCase();
    const prior = byEmail.get(k);
    if (!prior) { byEmail.set(k, { ...e }); continue; }
    const keep = prior.status === 'unchecked' && e.status && e.status !== 'unchecked' ? { ...e } : { ...prior };
    const sources = [...new Set([...inferEmailSources(prior), ...inferEmailSources(e)])];
    if (sources.length) keep.sources = sources;
    if (!keep.via && (prior.via || e.via)) keep.via = prior.via || e.via;
    byEmail.set(k, keep);
  }
  return [...byEmail.values()];
}

async function searchNpi(
  fetchImpl: typeof fetch,
  taxonomyIdx: number,
  locator: { postalPrefix?: string; state?: string },
  limit: number,
): Promise<RawRow[]> {
  const t = PARTNER_TAXONOMIES[taxonomyIdx];
  const params = new URLSearchParams({
    version: '2.1',
    taxonomy_description: t.taxonomy,
    enumeration_type: 'NPI-1',
    limit: String(Math.min(200, Math.max(1, limit))),
  });
  if (locator.postalPrefix) params.set('postal_code', `${locator.postalPrefix}*`);
  else if (locator.state) params.set('state', locator.state);
  try {
    const res = await fetchImpl(`${NPI_API}?${params.toString()}`, { headers: { Accept: 'application/json' } });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data?.results)) return [];
    return data.results
      .map((r: any): RawRow | null => {
        const basic = r.basic || {};
        const addr = pick<any>(r.addresses || [], (a) => a.address_purpose === 'LOCATION') || {};
        const tax = pick<any>(r.taxonomies || [], (x) => x.primary) || {};
        const first = basic.first_name || '';
        const last = basic.last_name || '';
        const cred = basic.credential || '';
        const name = basic.organization_name || `${first} ${last}${cred ? `, ${cred}` : ''}`.replace(/\s+/g, ' ').trim();
        if (!name || !r.number) return null;
        return {
          name,
          npi: String(r.number),
          placeId: null,
          specialty: tax.desc || t.taxonomy,
          partnerType: t.partnerType,
          taxonomyIdx,
          address: [addr.address_1, addr.address_2].filter(Boolean).join(' ').trim(),
          city: titleCase(addr.city || ''),
          state: addr.state || '',
          zip: String(addr.postal_code || '').slice(0, 5),
          phone: addr.telephone_number || '',
          phoneSources: addr.telephone_number ? ['npi'] : [],
          website: '',
          rating: null,
          reviewCount: null,
          source: 'npi',
        };
      })
      .filter((x: RawRow | null): x is RawRow => !!x);
  } catch {
    return [];
  }
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

async function geocodeZip(fetchImpl: typeof fetch, zip: string, apiKey: string): Promise<{ lat: number; lng: number } | null> {
  // Google Geocoding resolves bare ZIP codes; the Census geocoder needs a street address, so it is only a fallback.
  if (apiKey) {
    try {
      const res = await fetchImpl(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(zip)}&components=country:US&key=${apiKey}`);
      const data = await res.json();
      const loc = data?.results?.[0]?.geometry?.location;
      if (typeof loc?.lat === 'number' && typeof loc?.lng === 'number') return { lat: loc.lat, lng: loc.lng };
    } catch {
      /* fall through */
    }
  }
  try {
    const res = await fetchImpl(
      `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(zip)}&benchmark=Public_AR_Current&format=json`,
    );
    const data = await res.json();
    const m = data?.result?.addressMatches?.[0]?.coordinates;
    return m ? { lat: parseFloat(m.y), lng: parseFloat(m.x) } : null;
  } catch {
    return null;
  }
}

function parseCityState(addr: string): { city: string; state: string; zip: string } {
  const m = addr.match(/,\s*([^,]+),\s*([A-Z]{2})(?:\s+(\d{5}))?/);
  return { city: m?.[1]?.trim() || '', state: m?.[2] || '', zip: m?.[3] || '' };
}

async function searchGoogle(fetchImpl: typeof fetch, apiKey: string, zip: string, specialties: string[], warnings: string[]): Promise<RawRow[]> {
  const coords = await geocodeZip(fetchImpl, zip, apiKey);
  if (!coords) {
    warnings.push(`google: could not geocode ZIP ${zip}`);
    return [];
  }
  const keywords = ['primary care physician', 'therapist counseling', 'pediatrician'];
  const rows: RawRow[] = [];
  for (const keyword of keywords) {
    try {
      const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${coords.lat},${coords.lng}&radius=16000&keyword=${encodeURIComponent(keyword)}&type=health&key=${apiKey}`;
      const res = await fetchImpl(url);
      const data = await res.json();
      if (data?.status && data.status !== 'OK' && data.status !== 'ZERO_RESULTS') continue;
      const taxonomyIdx = keyword.startsWith('primary') ? 0 : keyword.startsWith('pedi') ? 2 : 4;
      for (const p of (data?.results ?? []).slice(0, 12)) {
        if (!p?.place_id || !p?.name) continue;
        const addr = p.vicinity || p.formatted_address || '';
        const loc = parseCityState(addr);
        rows.push({
          name: p.name,
          npi: null,
          placeId: p.place_id,
          specialty: PARTNER_TAXONOMIES[taxonomyIdx].partnerType,
          partnerType: PARTNER_TAXONOMIES[taxonomyIdx].partnerType,
          taxonomyIdx,
          address: addr,
          city: loc.city,
          state: loc.state,
          zip: loc.zip || zip,
          phone: '',
          website: '',
          rating: typeof p.rating === 'number' ? p.rating : null,
          reviewCount: typeof p.user_ratings_total === 'number' ? p.user_ratings_total : null,
          source: 'google',
        });
      }
    } catch {
      /* skip keyword */
    }
  }
  // Enrich phone + website (Place Details) for the rows we keep.
  await Promise.all(
    rows.map(async (r) => {
      try {
        const res = await fetchImpl(
          `https://maps.googleapis.com/maps/api/place/details/json?place_id=${r.placeId}&fields=formatted_phone_number,website,formatted_address&key=${apiKey}`,
        );
        const d = await res.json();
        r.phone = d?.result?.formatted_phone_number || '';
        r.phoneSources = r.phone ? ['google'] : [];
        r.website = d?.result?.website || '';
        // Nearby Search only returns a short "vicinity"; the full address gives the real city/state/ZIP.
        const full = parseCityState(String(d?.result?.formatted_address || ''));
        if (full.state) {
          r.city = full.city;
          r.state = full.state;
          if (full.zip) r.zip = full.zip;
        }
      } catch {
        /* leave empty */
      }
    }),
  );
  void specialties;
  return rows;
}

/** Serper /maps area sweep categories (partner type → query), best fit first. */
const SWEEP_QUERIES: { taxonomyIdx: number; keyword: string }[] = [
  { taxonomyIdx: 0, keyword: 'primary care physician' },
  { taxonomyIdx: 4, keyword: 'therapist counseling' },
  { taxonomyIdx: 2, keyword: 'pediatrician' },
];
const SWEEP_HEALTH = /doctor|physician|medical|clinic|health|therap|counsel|psych|pediatric|practitioner|family practice|internist|internal medicine|gynecolog|obstetric|social work|mental|behavioral|wellness|primary care/;
const SWEEP_EXCLUDE = /pharmac|dentist|dental|veterinar|laborator|medical supply|insurance|optician|optometr|chiropract|massage|spa\b|gym|fitness/;

/** Pick the partner taxonomy from the listing's Maps categories, else the query's. */
function taxonomyFromCategories(categories: string[], fallback: number): number {
  const c = categories.join(' ');
  if (/pediatric/.test(c)) return 2;
  if (/psycholog/.test(c)) return 3;
  if (/gynecolog|obstetric/.test(c)) return 7;
  if (/internist|internal medicine/.test(c)) return 1;
  if (/counsel|therap|social work|mental|behavioral|psychiatr/.test(c)) return 4;
  if (/family practice|primary care|family medicine/.test(c)) return 0;
  return fallback;
}

/**
 * Area sweep: Serper /maps "{partner category} near {ZIP}" for the member's two
 * best-fit categories (3 credits / up to 20 practices each). Rows carry the
 * Google placeId, so dedupe links them to Google rows by placeId and to NPI
 * clinicians by phone or name + ZIP.
 */
async function searchSerperMaps(zip: string, specialties: string[], budget: SerperBudget): Promise<{ rows: RawRow[]; calls: number }> {
  const picks = [...SWEEP_QUERIES]
    .sort((a, b) => taxonomyFit(PARTNER_TAXONOMIES[b.taxonomyIdx], specialties) - taxonomyFit(PARTNER_TAXONOMIES[a.taxonomyIdx], specialties))
    .slice(0, 2);
  const rows: RawRow[] = [];
  let calls = 0;
  for (const { taxonomyIdx: queryIdx, keyword } of picks) {
    const out = await serperMaps(`${keyword} near ${zip}`, budget.capUsd, budget.warnAtPct);
    if (!out.ok) {
      if (out.reason === 'cap_reached' || out.reason === 'no_key') break;
      continue;
    }
    calls += 1;
    for (const p of out.places) {
      if (!p.placeId && !p.cid) continue;
      const cats = p.categories.join(' ');
      if (cats && (!SWEEP_HEALTH.test(cats) || SWEEP_EXCLUDE.test(cats))) continue;
      const parts = splitAddress(p.address.replace(/,\s*(USA|United States)\s*$/i, ''));
      const taxonomyIdx = taxonomyFromCategories(p.categories, queryIdx);
      const phone = normalizePhone(p.phone);
      rows.push({
        name: p.title,
        npi: null,
        placeId: p.placeId || null,
        cid: p.cid || undefined,
        specialty: p.categories[0] ? titleCase(p.categories[0]) : PARTNER_TAXONOMIES[taxonomyIdx].partnerType,
        partnerType: PARTNER_TAXONOMIES[taxonomyIdx].partnerType,
        taxonomyIdx,
        address: parts.street || p.address,
        city: parts.city,
        state: parts.state,
        zip: parts.zip,
        phone: phone ? formatPhone(phone) : '',
        phoneSources: phone ? ['serper_places'] : [],
        website: ownWebsite(p.website),
        rating: p.rating,
        reviewCount: p.ratingCount,
        source: 'serper',
      });
    }
  }
  return { rows, calls };
}

/** Serper budget for this run: explicit input, else the admin enrichment settings (null = don't spend). */
async function resolveSerperBudget(input: DiscoverInput): Promise<SerperBudget | null> {
  if (input.serper !== undefined) return input.serper;
  if (!serperConfigured()) return null;
  try {
    const s = await getEnrichmentSettings();
    return s.enabled && s.monthlyCapUsd > 0 ? { capUsd: s.monthlyCapUsd, warnAtPct: s.warnAtPct } : null;
  } catch {
    return null;
  }
}

/** Name key that survives credential suffixes and "Last, First" ordering. */
export function nameKey(name: string): string {
  return nameTokens(name).sort().join(' ');
}

function completeness(r: RawRow): number {
  let c = 0;
  if (normalizePhone(r.phone)) c += 0.4;
  if (r.website) c += 0.3;
  if (r.address && r.city) c += 0.3;
  return c;
}

function distanceFactor(r: RawRow, zip: string): number {
  if (!r.zip) return 0.5;
  if (r.zip === zip.slice(0, 5)) return 1;
  if (r.zip.slice(0, 3) === zip.slice(0, 3)) return 0.8;
  return 0.6;
}

/**
 * Dedupe rule: same NPI, same placeId, same normalised phone, or same
 * name-key + (zip or normalised address). Sources are merged; richer fields win.
 */
export function dedupeRows(rows: RawRow[]): RawRow[] {
  const byNpi = new Map<string, RawRow>();
  const byPlace = new Map<string, RawRow>();
  const byPhone = new Map<string, RawRow>();
  const byNameLoc = new Map<string, RawRow>();
  const out: RawRow[] = [];

  const merge = (target: RawRow & { sources?: DiscoverySource[] }, r: RawRow) => {
    const t = target as RawRow & { sources: DiscoverySource[] };
    if (!t.sources) t.sources = [t.source];
    for (const s of r.sources ?? [r.source]) if (!t.sources.includes(s)) t.sources.push(s);
    if (!t.practiceName && r.practiceName) t.practiceName = r.practiceName;
    if (!t.enrichment && r.enrichment) t.enrichment = r.enrichment;
    if (!t.enrichedVia && r.enrichedVia) t.enrichedVia = r.enrichedVia;
    if (!t.npi && r.npi) t.npi = r.npi;
    if (!t.placeId && r.placeId) t.placeId = r.placeId;
    if (!t.cid && r.cid) t.cid = r.cid;
    if (!t.phone && r.phone) { t.phone = r.phone; t.phoneSources = r.phoneSources; }
    else if (t.phone && r.phone && normalizePhone(t.phone) === normalizePhone(r.phone)) {
      t.phoneSources = [...new Set([...(t.phoneSources ?? []), ...(r.phoneSources ?? [])])];
    } else if (t.phone && normalizePhone(r.phone)) {
      addPhoneObservation(t, normalizePhone(r.phone) as string, (r.phoneSources ?? [])[0] ?? r.source);
    }
    if (!t.website && r.website) t.website = r.website;
    if (!t.address && r.address) t.address = r.address;
    if (t.rating == null && r.rating != null) { t.rating = r.rating; t.reviewCount = r.reviewCount; }
    if (r.emails?.length) t.emails = mergeEmails(t.emails ?? [], r.emails);
  };

  for (const r of rows) {
    const phone = normalizePhone(r.phone);
    const nk = nameKey(r.name);
    const locKey = nk ? `${nk}|${r.zip || normalizeAddress(r.address)}` : '';
    const existing =
      (r.npi && byNpi.get(r.npi)) ||
      (r.placeId && byPlace.get(r.placeId)) ||
      (r.cid && byPlace.get(`cid:${r.cid}`)) ||
      (phone && byPhone.get(phone)) ||
      (locKey && byNameLoc.get(locKey)) ||
      null;
    if (existing) {
      merge(existing, r);
      continue;
    }
    const row: RawRow & { sources: DiscoverySource[] } = { ...r, sources: r.sources ? [...r.sources] : [r.source] };
    out.push(row);
    if (r.npi) byNpi.set(r.npi, row);
    if (r.placeId) byPlace.set(r.placeId, row);
    if (r.cid) byPlace.set(`cid:${r.cid}`, row);
    if (phone) byPhone.set(phone, row);
    if (locKey) byNameLoc.set(locKey, row);
  }
  return out;
}

export async function discoverPartners(input: DiscoverInput): Promise<DiscoverResult> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const zip = (input.zipCode || '').replace(/\D/g, '').slice(0, 5);
  const specialties = input.specialties ?? [];
  const sources = input.sources ?? ['npi', 'google'];
  const limit = input.limit ?? 30;
  const pageSize = input.npiPageSize ?? 15;
  const warnings: string[] = [];
  const sourcesUsed: DiscoverySource[] = [];

  let npiRows: RawRow[] = [];
  let widened = false;
  if (sources.includes('npi')) {
    const run = (prefix: string) =>
      Promise.all(PARTNER_TAXONOMIES.map((_, i) => searchNpi(fetchImpl, i, { postalPrefix: prefix, state: input.state }, pageSize)));
    if (zip.length === 5) {
      npiRows = (await run(zip)).flat();
      if (dedupeRows(npiRows).length < 20) {
        widened = true;
        npiRows = npiRows.concat((await run(zip.slice(0, 3))).flat());
      }
    } else if (input.state) {
      npiRows = (await Promise.all(PARTNER_TAXONOMIES.map((_, i) => searchNpi(fetchImpl, i, { state: input.state }, pageSize)))).flat();
    } else {
      warnings.push('No ZIP or state provided; NPI search skipped.');
    }
    if (npiRows.length) sourcesUsed.push('npi');
  }

  const serper = await resolveSerperBudget(input);
  const googleKey = input.googleApiKey ?? process.env.GOOGLE_PLACES_API_KEY ?? '';
  if (sources.includes('google') && !googleKey) warnings.push('Google Places key not set; Google source skipped.');
  const runSweep = sources.includes('serper') && zip.length === 5;
  if (runSweep && !serper) warnings.push('Search credits unavailable (no key, disabled or monthly cap); area sweep skipped.');
  // Google nearby search and the Serper /maps area sweep run side by side; dedupe links them.
  const [googleRows, sweep] = await Promise.all([
    sources.includes('google') && googleKey && zip.length === 5 ? searchGoogle(fetchImpl, googleKey, zip, specialties, warnings) : Promise.resolve([] as RawRow[]),
    runSweep && serper ? searchSerperMaps(zip, specialties, serper) : Promise.resolve({ rows: [] as RawRow[], calls: 0 }),
  ]);
  if (googleRows.length) sourcesUsed.push('google');
  const mapsRows = sweep.rows;
  const mapsCalls = sweep.calls;
  if (mapsRows.length) sourcesUsed.push('serper');

  // NPI first so a Maps listing at a clinician's phone / name + ZIP folds INTO the NPI row.
  const merged = dedupeRows([...npiRows, ...googleRows, ...mapsRows]);

  const exNames = new Set((input.existing?.names ?? []).map(nameKey).filter(Boolean));
  const exPhones = new Set((input.existing?.phones ?? []).map((p) => normalizePhone(p)).filter(Boolean) as string[]);
  const exPlaces = new Set(input.existing?.placeIds ?? []);
  const exNpis = new Set(input.existing?.npis ?? []);
  let removedExisting = 0;
  const notExisting = (r: RawRow) => {
    const dup =
      (r.npi && exNpis.has(r.npi)) ||
      (r.placeId && exPlaces.has(r.placeId)) ||
      exNames.has(nameKey(r.name)) ||
      (normalizePhone(r.phone) ? exPhones.has(normalizePhone(r.phone) as string) : false);
    if (dup) removedExisting += 1;
    return !dup;
  };
  let fresh = merged.filter(notExisting);

  // Per-provider cross-lookup: area searches rarely overlap, so look each row up in the other source.
  let enrichStats: EnrichStats | null = null;
  if (input.enrich !== false && fresh.length) {
    const googleKey = input.googleApiKey ?? process.env.GOOGLE_PLACES_API_KEY ?? '';
    const prelim = (r: RawRow) => taxonomyFit(PARTNER_TAXONOMIES[r.taxonomyIdx], specialties) * distanceFactor(r, zip);
    const byPrelim = (a: RawRow, b: RawRow) => prelim(b) - prelim(a);
    // NPI clinicians the area sweep did not already link to a listing (and still missing a site or phone).
    const npiOnly = fresh.filter((r) => r.npi && !r.placeId && (!r.website || !normalizePhone(r.phone))).sort(byPrelim);
    const googleOnly = fresh.filter((r) => (r.placeId || r.cid) && !r.npi).sort(byPrelim);
    enrichStats = await crossEnrich(npiOnly, googleOnly, { googleKey, fetchImpl, serper, observePhone: addPhoneObservation });
    for (const r of fresh) {
      const s = r.sources ?? [r.source];
      const via: DiscoverySource = r.enrichedVia === 'serper' ? 'serper' : 'google';
      if (r.enrichment?.startsWith('google') && !s.includes(via)) s.push(via);
      if (r.enrichment?.startsWith('npi') && !s.includes('npi')) s.push('npi');
      r.sources = s;
    }
    // A clinician now carrying a Google place (or a clinic now carrying an NPI) may duplicate another row.
    fresh = dedupeRows(fresh).filter(notExisting);
  }

  // Email cross-reference: scan the public website each source handed us (an NPI
  // clinician's site, or the site on a Google Business / Maps listing) for public
  // emails. This is the one place every source's web presence is mined for an email.
  let emailsFound = 0;
  let sitesScanned = 0;
  if (input.scanEmails !== false && fresh.length) {
    const prelim = (r: RawRow) => taxonomyFit(PARTNER_TAXONOMIES[r.taxonomyIdx], specialties) * distanceFactor(r, zip);
    // Any row with a site that is still missing an email, phone OR address is crawled.
    const targets = fresh
      .filter((r) => r.website && (!(r.emails?.length) || !normalizePhone(r.phone) || !r.address))
      .sort((a, b) => prelim(b) - prelim(a))
      .slice(0, input.emailScanCap ?? 60);
    await pool(targets, 5, async (r) => {
      try {
        const scan = await scanWebsiteOnServer(r.website);
        emailsFound += applyWebsiteScan(r, scan).emails;
        r.websiteScanned = true;
        sitesScanned += 1;
      } catch {
        /* unreadable site — skip, no email added */
      }
    });
  }

  const providers: DiscoveredProvider[] = fresh.map((r) => {
    const sourcesOf = (r as RawRow & { sources?: DiscoverySource[] }).sources ?? [r.source];
    const tax = taxonomyFit(PARTNER_TAXONOMIES[r.taxonomyIdx], specialties);
    const dist = distanceFactor(r, zip);
    const comp = completeness(r);
    const fitScore = Math.round(100 * (0.5 * tax + 0.25 * dist + 0.25 * comp));
    return {
      key: r.npi ? `npi:${r.npi}` : r.placeId ? `place:${r.placeId}` : `cid:${r.cid}`,
      name: r.name,
      npi: r.npi,
      placeId: r.placeId,
      specialty: r.specialty,
      partnerType: r.partnerType,
      address: r.address,
      city: r.city,
      state: r.state,
      zip: r.zip,
      phone: r.phone,
      website: r.website,
      rating: r.rating,
      reviewCount: r.reviewCount,
      emails: r.emails ?? [],
      sources: sourcesOf,
      ...(r.practiceName ? { practiceName: r.practiceName } : {}),
      ...(r.enrichment ? { enrichment: r.enrichment } : {}),
      ...(r.phoneSources?.length ? { phoneSources: r.phoneSources } : {}),
      ...(r.altPhones?.length ? { altPhones: r.altPhones } : {}),
      ...(r.websiteScanned ? { websiteScanned: true } : {}),
      fitScore,
      fit: { taxonomy: tax, distance: dist, completeness: comp },
    };
  });
  providers.sort((a, b) => b.fitScore - a.fitScore || a.name.localeCompare(b.name));

  return {
    providers: providers.slice(0, limit),
    pool: providers,
    stats: {
      npiRaw: npiRows.length,
      googleRaw: googleRows.length,
      serperRaw: mapsRows.length,
      serperMapsCalls: mapsCalls,
      deduped: merged.length,
      removedExisting,
      widenedToZip3: widened,
      sourcesUsed,
      warnings,
      enrichment: enrichStats,
      sitesScanned,
      emailsFound,
    },
  };
}
