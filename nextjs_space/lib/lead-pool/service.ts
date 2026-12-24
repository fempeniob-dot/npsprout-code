/**
 * Shared Lead Pool — the single cached “database” both engines use.
 *
 * Admin lead-gen (B2B PMHNP prospecting) and member referral-partner discovery
 * both READ this pool first and WRITE back whatever they fetch from third parties,
 * so the same provider is never paid for twice. Members never trigger paid Apify
 * runs; they read Apify/admin-generated rows the admin pre-filled.
 *
 * Freshness: NPI + Apify facts are kept long-term (public / licensed). Google-
 * derived fields go stale after 30 days (Places terms) and are re-fetched live.
 */
import { prisma } from '@/lib/db';
import type { LeadPoolEntry } from '@prisma/client';
import {
  addPhoneObservation,
  applyWebsiteScan,
  discoverPartners,
  mergeEmails,
  nameKey,
  PARTNER_TAXONOMIES,
  taxonomyFit,
  type DiscoveredProvider,
  type DiscoverInput,
  type DiscoverySource,
} from '@/lib/referrals/discover';
import { emailEvidence } from '@/lib/lead-generation/core';
import { scanWebsiteOnServer } from '@/lib/lead-generation/server';
import { addressSimilarity, nameTokens, normalizePhone } from '@/lib/listings/nap';
import { sameStreet, streetKey } from '@/lib/enrichment/identity';
import { hideLowConfidence, scoreProviderContacts } from '@/lib/enrichment/confidence';
import { preEnrichProviders, type PreEnrichStats } from '@/lib/enrichment/pre-enrich';
import { recordCorefInBackground } from '@/lib/coref/resolve';
import { attachGraphFacts } from '@/lib/coref/read';

/** Small concurrency pool so email scans run a few at a time, not all at once. */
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

/**
 * Scan the public website of each provider that still has no email, merging any
 * public emails found. Returns how many sites were scanned and emails added.
 * This is the same web-presence mining the live engine does — needed here so
 * cache-served results also get fresh emails instead of silently skipping them.
 */
async function scanEmailsForCached(
  providers: DiscoveredProvider[],
  cap: number,
): Promise<{ sitesScanned: number; emailsFound: number; scanned: DiscoveredProvider[] }> {
  let sitesScanned = 0;
  let emailsFound = 0;
  const scanned: DiscoveredProvider[] = [];
  // Crawl any site whose provider still lacks an email, phone OR address (not refreshed in 30 days).
  const targets = providers
    .filter((p) => p.website && !recentlyEnriched(p) && (!(p.emails?.length) || !normalizePhone(p.phone) || !p.address))
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, cap);
  await pool(targets, 5, async (p) => {
    try {
      const scan = await scanWebsiteOnServer(p.website);
      sitesScanned += 1;
      const r = applyWebsiteScan(p, scan);
      emailsFound += r.emails;
      if (r.emails || r.phone || r.address) scanned.push(p);
    } catch {
      /* unreadable site — skip, no email added */
    } finally {
      p.websiteScanned = true;
    }
  });
  return { sitesScanned, emailsFound, scanned };
}

export const STALE_DAYS = 30;
const STALE_MS = STALE_DAYS * 86_400_000;
const json = (v: unknown) => JSON.parse(JSON.stringify(v));
const recentlyEnriched = (p: DiscoveredProvider) => Boolean(p.enrichedAt) && Date.now() - Date.parse(p.enrichedAt as string) < STALE_MS;
const asRecord = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const strList = (v: unknown): string[] | undefined => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined);

/** A Google-sourced row whose Google fields are older than 30 days must be re-fetched. */
export function googleStale(e: Pick<LeadPoolEntry, 'sources' | 'googleRefreshedAt'>): boolean {
  if (!e.sources.includes('google')) return false;
  return !e.googleRefreshedAt || Date.now() - new Date(e.googleRefreshedAt).getTime() > STALE_MS;
}

const baseOf = (partnerType: string) =>
  PARTNER_TAXONOMIES.find((t) => t.partnerType === partnerType);

/** Map a cached row back to the member discovery shape, recomputing fit for THIS member. */
export function toProvider(e: LeadPoolEntry, zip: string, specialties: string[]): DiscoveredProvider {
  const partner = baseOf(e.partnerType);
  const tax = partner ? taxonomyFit(partner, specialties) : 0.5;
  const dist = !e.zip ? 0.5 : e.zip === zip.slice(0, 5) ? 1 : e.zip.slice(0, 3) === zip.slice(0, 3) ? 0.8 : 0.6;
  let comp = 0;
  if (e.phone) comp += 0.4;
  if (e.website) comp += 0.3;
  if (e.address && e.city) comp += 0.3;
  const fitScore = Math.round(100 * (0.5 * tax + 0.25 * dist + 0.25 * comp));
  const extra = asRecord(e.enrichment);
  const phoneSources = strList(extra.phoneSources);
  const altPhones = strList(extra.altPhones);
  return {
    ...(phoneSources?.length ? { phoneSources } : {}),
    ...(altPhones?.length ? { altPhones } : {}),
    enrichedAt: e.enrichedAt ? e.enrichedAt.toISOString() : null,
    key: e.key,
    name: e.name,
    npi: e.npi,
    placeId: e.placeId,
    specialty: e.taxonomy || e.partnerType,
    partnerType: e.partnerType,
    address: e.address,
    city: e.city,
    state: e.state,
    zip: e.zip,
    phone: e.phone,
    website: e.website || '',
    rating: e.rating,
    reviewCount: e.reviewCount,
    emails: emailEvidence(e.emails),
    sources: (e.sources as DiscoveredProvider['sources']) || [],
    fitScore,
    fit: { taxonomy: tax, distance: dist, completeness: comp },
  };
}

/** Cached partner rows for a ZIP's area (exact ZIP first, then ZIP-3 prefix). */
export async function readAreaPartners(state: string, zip: string): Promise<LeadPoolEntry[]> {
  const zip3 = zip.slice(0, 3);
  const where = {
    partnerType: { not: '' },
    ...(state ? { state } : {}),
    OR: [{ zip }, { zip: { startsWith: zip3 } }],
  };
  return prisma.leadPoolEntry.findMany({ where, take: 400 });
}

/**
 * Apify / Psychology-Today rows in the pool for an area. These are keyed `pt:<id>`
 * (no NPI, no Google placeId) and the admin's scraper fills them with real public
 * emails, names and phones — so they are a co-reference source, not shown on their
 * own but merged into any NPI/Google/cache lead they match.
 */
export async function readAreaApifyLeads(state: string, zip: string): Promise<LeadPoolEntry[]> {
  const zip3 = zip.slice(0, 3);
  return prisma.leadPoolEntry.findMany({
    where: {
      sources: { has: 'apify' },
      ...(state ? { state } : {}),
      OR: [{ zip }, { zip: { startsWith: zip3 } }],
    },
    take: 600,
  });
}

/**
 * Cross-reference Apify/PT rows into discovered providers. For every provider that
 * matches a scraped row (same phone, or same name within the ZIP / ZIP-3 area) the
 * row's emails, phone and website fill any gap the provider has, and 'apify' is
 * recorded as a contributing source. Mutates providers in place; returns a tally.
 */
export function crossReferenceApify(
  providers: DiscoveredProvider[],
  apifyRows: LeadPoolEntry[],
): { matched: number; emailsAdded: number } {
  if (!providers.length || !apifyRows.length) return { matched: 0, emailsAdded: 0 };
  const push = (m: Map<string, LeadPoolEntry[]>, k: string, a: LeadPoolEntry) => m.set(k, [...(m.get(k) ?? []), a]);
  const byPhone = new Map<string, LeadPoolEntry[]>();
  const byName = new Map<string, LeadPoolEntry[]>();
  for (const a of apifyRows) {
    const ph = normalizePhone(a.phone);
    if (ph) push(byPhone, ph, a);
    const nk = nameKey(a.name);
    if (nk && a.zip) push(byName, `${nk}|${a.zip.slice(0, 5)}`, a);
  }
  let matched = 0;
  let emailsAdded = 0;
  for (const p of providers) {
    const ph = normalizePhone(p.phone);
    const nk = nameKey(p.name);
    // 1) Same phone — but a phone shared by several scraped profiles (group practice)
    //    only counts when the name agrees too.
    const phoneHits = ph ? byPhone.get(ph) ?? [] : [];
    let hit: LeadPoolEntry | null = phoneHits.length === 1 ? phoneHits[0] : phoneHits.find((a) => nameKey(a.name) === nk) ?? null;
    // 2) Same name in the same 5-digit ZIP AND the same street; name+ZIP alone only for full names with no street to compare.
    if (!hit && nk && p.zip) {
      const pStreet = streetKey(p.address);
      hit = (byName.get(`${nk}|${p.zip.slice(0, 5)}`) ?? []).find((a) => {
        const aStreet = streetKey(a.address);
        if (pStreet && aStreet) return sameStreet(pStreet, aStreet) || addressSimilarity(p.address, a.address) >= 0.5;
        return nameTokens(p.name).length >= 2;
      }) ?? null;
    }
    if (!hit) continue;
    matched += 1;
    const before = p.emails.length;
    p.emails = mergeEmails(p.emails, emailEvidence(hit.emails).map((e) => (e.sources?.length ? e : { ...e, sources: ['apify'] })));
    emailsAdded += p.emails.length - before;
    const hph = normalizePhone(hit.phone);
    if (hph) addPhoneObservation(p, hph, 'apify');
    if (!p.website && hit.website) p.website = hit.website;
    if (!p.address && hit.address) {
      p.address = hit.address;
      if (!p.city && hit.city) p.city = hit.city;
      if (!p.zip && hit.zip) p.zip = hit.zip;
    }
    if (!p.sources.includes('apify' as DiscoverySource)) p.sources.push('apify' as DiscoverySource);
  }
  return { matched, emailsAdded };
}

/**
 * Upsert partner rows discovered by the member engine. Per-source timestamps are
 * only bumped for the sources that actually ran, so the 30-day Google clock is honest.
 */
export async function writePartnersToPool(
  providers: DiscoveredProvider[],
  opts: { touchRefresh?: boolean } = {},
): Promise<number> {
  if (!providers.length) return 0;
  const now = new Date();
  // touchRefresh=false: a re-save of already-known rows must not reset the 30-day Google clock.
  const touch = opts.touchRefresh !== false;
  const keys = providers.map((p) => p.key);
  const existing = await prisma.leadPoolEntry.findMany({
    where: { key: { in: keys } },
    select: { key: true, sources: true, enrichment: true, emails: true, phone: true, address: true, city: true, zip: true, website: true },
  });
  const prior = new Map(existing.map((e) => [e.key, e]));
  let n = 0;
  for (let i = 0; i < providers.length; i += 20) {
    await prisma.$transaction(
      providers.slice(i, i + 20).map((p) => {
        const usedNpi = touch && p.sources.includes('npi');
        const usedGoogle = touch && p.sources.includes('google');
        const prev = prior.get(p.key);
        const mergedSources = [...new Set([...(prev?.sources ?? []), ...p.sources])];
        // Contact provenance lives in the enrichment JSON (merged, never dropped).
        const enrichment = json({
          ...asRecord(prev?.enrichment),
          ...(p.phoneSources?.length ? { phoneSources: p.phoneSources } : {}),
          ...(typeof p.phoneConfidence === 'number' ? { phoneConfidence: p.phoneConfidence } : {}),
          ...(p.altPhones?.length ? { altPhones: p.altPhones } : {}),
        });
        // Never discard: emails are unioned with what the pool already had, and a blank
        // field never overwrites a stored value.
        const base = {
          npi: p.npi,
          placeId: p.placeId,
          name: p.name,
          taxonomy: p.specialty,
          partnerType: p.partnerType,
          address: p.address || prev?.address || '',
          city: p.city || prev?.city || '',
          state: p.state,
          zip: p.zip || prev?.zip || '',
          phone: p.phone || prev?.phone || '',
          website: p.website || prev?.website || null,
          rating: p.rating,
          reviewCount: p.reviewCount,
          emails: json(mergeEmails(p.emails ?? [], prev ? emailEvidence(prev.emails) : [])),
          sources: mergedSources,
          enrichment,
          ...(p.enrichedAt ? { enrichedAt: new Date(p.enrichedAt) } : {}),
        };
        return prisma.leadPoolEntry.upsert({
          where: { key: p.key },
          create: {
            ...base,
            key: p.key,
            npiRefreshedAt: usedNpi ? now : null,
            googleRefreshedAt: usedGoogle ? now : null,
          },
          update: {
            ...base,
            ...(usedNpi ? { npiRefreshedAt: now } : {}),
            ...(usedGoogle ? { googleRefreshedAt: now } : {}),
          },
        });
      }),
    );
    n += Math.min(20, providers.length - i);
  }
  return n;
}

/** Admin-side rows (registry PMHNP targets, Apify Psychology Today leads) land in the same pool. */
export async function writeAdminLeadsToPool(
  rows: {
    key: string;
    npi: string | null;
    placeId?: string | null;
    name: string;
    entityType?: string;
    credential?: string;
    taxonomy?: string;
    partnerType?: string;
    address?: string;
    city?: string;
    state?: string;
    zip?: string;
    phone?: string;
    website?: string | null;
    rating?: number | null;
    reviewCount?: number | null;
    emails?: unknown;
    signals?: string[];
    opportunityScore?: number;
    enrichment?: unknown;
  }[],
  source: 'npi' | 'apify' | 'google',
): Promise<number> {
  if (!rows.length) return 0;
  const now = new Date();
  const existing = await prisma.leadPoolEntry.findMany({ where: { key: { in: rows.map((r) => r.key) } }, select: { key: true, sources: true } });
  const prior = new Map(existing.map((e) => [e.key, e.sources]));
  let n = 0;
  for (let i = 0; i < rows.length; i += 20) {
    await prisma.$transaction(
      rows.slice(i, i + 20).map((r) => {
        const mergedSources = [...new Set([...(prior.get(r.key) ?? []), source])];
        const base = {
          npi: r.npi,
          placeId: r.placeId ?? null,
          name: r.name,
          entityType: r.entityType ?? '',
          credential: r.credential ?? '',
          taxonomy: r.taxonomy ?? '',
          partnerType: r.partnerType ?? '',
          address: r.address ?? '',
          city: r.city ?? '',
          state: r.state ?? '',
          zip: r.zip ?? '',
          phone: r.phone ?? '',
          website: r.website ?? null,
          rating: r.rating ?? null,
          reviewCount: r.reviewCount ?? null,
          emails: json(r.emails ?? []),
          signals: r.signals ?? [],
          opportunityScore: r.opportunityScore ?? 0,
          enrichment: json(r.enrichment ?? {}),
          sources: mergedSources,
        };
        return prisma.leadPoolEntry.upsert({
          where: { key: r.key },
          create: {
            ...base,
            key: r.key,
            npiRefreshedAt: source === 'npi' ? now : null,
            googleRefreshedAt: source === 'google' ? now : null,
            enrichedAt: source === 'apify' ? now : null,
          },
          update: {
            ...base,
            ...(source === 'npi' ? { npiRefreshedAt: now } : {}),
            ...(source === 'google' ? { googleRefreshedAt: now } : {}),
            ...(source === 'apify' ? { enrichedAt: now } : {}),
          },
        });
      }),
    );
    n += Math.min(20, rows.length - i);
  }
  // Record every contact value in the identity graph (facts are kept even if a later write blanks a column).
  recordCorefInBackground(rows.map((r) => r.key));
  return n;
}

export interface PooledDiscoverResult {
  providers: DiscoveredProvider[];
  stats: {
    servedFromCache: boolean;
    cacheHits: number;
    cacheStale: number;
    liveFetched: number;
    writtenBack: number;
    sitesScanned: number;
    emailsFound: number;
    apifyMatched: number;
    providersWithEmail: number;
    providersWithPhone: number;
    providersWithAddress: number;
    preEnriched: number;
    serperSearches: number;
    phonesAdded: number;
    addressesAdded: number;
    /** Emails/phones under 60 confidence held back from the member view (kept in the pool). */
    hiddenLowConfidence: number;
    sourcesUsed: string[];
    warnings: string[];
  };
}

async function preEnrichSafely(providers: DiscoveredProvider[], input: DiscoverInput): Promise<PreEnrichStats | null> {
  if (input.scanEmails === false) return null;
  try {
    return await preEnrichProviders(providers, { max: 8 });
  } catch (e) {
    console.error('[lead-pool] pre-enrich failed', e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * Score every contact, persist changed rows to the pool BEFORE anything is hidden
 * (the pool keeps every value), then hold back sub-60 values from the member view.
 */
async function scorePersistAndHide(
  providers: DiscoveredProvider[],
  changedKeys: Set<string>,
): Promise<{ written: number; hidden: number }> {
  providers.forEach((p) => scoreProviderContacts(p));
  const changed = providers.filter((p) => changedKeys.has(p.key));
  const written = await writePartnersToPool(changed, { touchRefresh: false }).catch((e) => {
    console.error('[lead-pool] enrichment write-back failed', e instanceof Error ? e.message : e);
    return 0;
  });
  // Identity graph: contacts of coreferent rows + labeled practice lines (never blocks results).
  await attachGraphFacts(providers).catch((e) => {
    console.error('[lead-pool] graph facts failed', e instanceof Error ? e.message : e);
  });
  let hidden = 0;
  for (const p of providers) {
    const before = p.emails.length + (p.phone ? 1 : 0);
    hideLowConfidence(p);
    hidden += before - (p.emails.length + (p.phone ? 1 : 0));
  }
  return { written, hidden };
}

function coverageStats(providers: DiscoveredProvider[], pre: PreEnrichStats | null, hidden: number) {
  return {
    providersWithEmail: providers.filter((p) => p.emails.length > 0).length,
    providersWithPhone: providers.filter((p) => Boolean(normalizePhone(p.phone))).length,
    providersWithAddress: providers.filter((p) => Boolean(p.address)).length,
    preEnriched: pre?.preEnriched ?? 0,
    serperSearches: pre?.serperSearches ?? 0,
    phonesAdded: pre?.phonesAdded ?? 0,
    addressesAdded: pre?.addressesAdded ?? 0,
    hiddenLowConfidence: hidden,
  };
}

/**
 * Cache-first partner discovery (the combined engine for members).
 *   1. Read the shared pool for this area.
 *   2. If enough FRESH rows exist, serve them — no third party is called.
 *   3. Otherwise run the live NPI + Google engine, write everything back, and
 *      return cached + live merged, deduped and ranked.
 */
export async function discoverPartnersCached(
  input: DiscoverInput & { minCache?: number },
): Promise<PooledDiscoverResult> {
  const zip = (input.zipCode || '').replace(/\D/g, '').slice(0, 5);
  const specialties = input.specialties ?? [];
  const limit = input.limit ?? 30;
  const minCache = input.minCache ?? limit;
  const warnings: string[] = [];

  // Read the partner cache AND the Apify/PT scraped rows for this area in parallel.
  const [cachedRows, apifyRows] = await Promise.all([
    readAreaPartners(input.state || '', zip),
    readAreaApifyLeads(input.state || '', zip),
  ]);
  const fresh = cachedRows.filter((e) => !googleStale(e));
  const staleCount = cachedRows.length - fresh.length;

  // Enough fresh cached rows → serve from our own database, no third-party cost.
  if (fresh.length >= minCache) {
    const providers = fresh
      .map((e) => toProvider(e, zip, specialties))
      .sort((a, b) => b.fitScore - a.fitScore || a.name.localeCompare(b.name))
      .slice(0, limit);
    // Apify scraped data co-references the cached leads too (adds scraped emails).
    const apify = crossReferenceApify(providers, apifyRows);
    // Scan websites of cached providers that still have no email — the same mining
    // the live engine does, so cache-served results aren't silently email-less.
    let scanStats = { sitesScanned: 0, emailsFound: 0, scanned: [] as DiscoveredProvider[] };
    if (input.scanEmails !== false) {
      scanStats = await scanEmailsForCached(providers, input.emailScanCap ?? 25);
    }
    // Pre-enrich the top results before the member adds anyone (crawl + 1 budgeted search).
    const pre = await preEnrichSafely(providers, input);
    // Persist everything found (before hiding) so no scan or search is repeated.
    const changedKeys = new Set([...scanStats.scanned.map((p) => p.key), ...(pre?.touchedKeys ?? [])]);
    const { written: writtenBack, hidden } = await scorePersistAndHide(providers, changedKeys);
    // Coreference after the response: changed rows re-resolve, the rest only if never recorded.
    recordCorefInBackground([...changedKeys]);
    recordCorefInBackground(providers.map((p) => p.key).filter((k) => !changedKeys.has(k)), { onlyMissing: true });
    const coverage = coverageStats(providers, pre, hidden);
    console.info('[discover-stats]', JSON.stringify({ path: 'cache', zip, n: providers.length, apifyMatched: apify.matched, sitesScanned: scanStats.sitesScanned, ...coverage }));
    return {
      providers,
      stats: {
        servedFromCache: true,
        cacheHits: fresh.length,
        cacheStale: staleCount,
        liveFetched: 0,
        writtenBack,
        sitesScanned: scanStats.sitesScanned,
        emailsFound: scanStats.emailsFound + (pre?.emailsAdded ?? 0),
        apifyMatched: apify.matched,
        ...coverage,
        sourcesUsed: ['cache', ...(apify.matched ? ['apify'] : []), ...(coverage.serperSearches ? ['serper'] : [])],
        warnings,
      },
    };
  }

  // Not enough fresh cache → run the live engine and refresh the pool.
  const live = await discoverPartners(input);
  // The whole run goes to the shared pool (not just the member's top `limit`): never discard a found lead.
  const writtenBack = await writePartnersToPool(live.pool).catch((e) => {
    warnings.push('Pool write-back failed; results returned live.');
    console.error('[lead-pool] write-back failed', e instanceof Error ? e.message : e);
    return 0;
  });

  // Merge cached + live, dedupe by key. Live facts are freshest and win, but any
  // field the live row lacks (email, phone, name, website) is filled from the
  // cached row — so a provider carries the best data either source ever had.
  const byKey = new Map<string, DiscoveredProvider>();
  for (const e of fresh) byKey.set(e.key, toProvider(e, zip, specialties));
  // Stale rows are not served, but their contacts and enrichment clock still fill gaps.
  const staleByKey = new Map(cachedRows.filter((e) => googleStale(e)).map((e) => [e.key, toProvider(e, zip, specialties)]));
  for (const p of live.providers) {
    const cached = byKey.get(p.key) ?? staleByKey.get(p.key);
    if (cached) {
      p.emails = mergeEmails(p.emails ?? [], cached.emails ?? []);
      const cph = normalizePhone(cached.phone);
      if (cph) {
        if (!normalizePhone(p.phone)) {
          p.phone = cached.phone;
          p.phoneSources = cached.phoneSources;
        } else if (normalizePhone(p.phone) === cph && cached.phoneSources?.length) {
          p.phoneSources = [...new Set([...(p.phoneSources ?? []), ...cached.phoneSources])];
        } else {
          addPhoneObservation(p, cph, cached.phoneSources?.[0] ?? 'npi');
        }
      }
      for (const alt of cached.altPhones ?? []) {
        if (!(p.altPhones ?? []).includes(alt) && alt !== p.phone) p.altPhones = [...(p.altPhones ?? []), alt].slice(0, 4);
      }
      if (!p.website && cached.website) p.website = cached.website;
      if (!p.address && cached.address) p.address = cached.address;
      if (!p.city && cached.city) p.city = cached.city;
      if (!p.zip && cached.zip) p.zip = cached.zip;
      if (!p.name && cached.name) p.name = cached.name;
      if (!p.enrichedAt && cached.enrichedAt) p.enrichedAt = cached.enrichedAt;
      if (p.rating == null && cached.rating != null) { p.rating = cached.rating; p.reviewCount = cached.reviewCount; }
    }
    byKey.set(p.key, p);
  }
  const providers = [...byKey.values()]
    .sort((a, b) => b.fitScore - a.fitScore || a.name.localeCompare(b.name))
    .slice(0, limit);

  // Apify/PT scraped rows co-reference the final list, filling scraped emails/phones.
  const apify = crossReferenceApify(providers, apifyRows);
  const pre = await preEnrichSafely(providers, input);
  const { written: enrichedWritten, hidden } = await scorePersistAndHide(providers, pre?.touchedKeys ?? new Set());
  const liveChanged = new Set([...live.pool.map((p) => p.key), ...(pre?.touchedKeys ?? [])]);
  recordCorefInBackground([...liveChanged]);
  recordCorefInBackground(providers.map((p) => p.key).filter((k) => !liveChanged.has(k)), { onlyMissing: true });
  const coverage = coverageStats(providers, pre, hidden);
  console.info('[discover-stats]', JSON.stringify({ path: 'live', zip, n: providers.length, liveFetched: live.providers.length, apifyMatched: apify.matched, sitesScanned: live.stats.sitesScanned, ...coverage }));

  return {
    providers,
    stats: {
      servedFromCache: false,
      cacheHits: fresh.length,
      cacheStale: staleCount,
      liveFetched: live.providers.length,
      writtenBack: writtenBack + enrichedWritten,
      sitesScanned: live.stats.sitesScanned,
      emailsFound: live.stats.emailsFound + (pre?.emailsAdded ?? 0),
      apifyMatched: apify.matched,
      ...coverage,
      sourcesUsed: [...new Set(['cache', ...live.stats.sourcesUsed, ...(apify.matched ? ['apify'] : []), ...(coverage.serperSearches ? ['serper'] : [])])],
      warnings: [...warnings, ...live.stats.warnings],
    },
  };
}
