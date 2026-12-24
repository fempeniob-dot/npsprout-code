/**
 * Pre-enrichment for My Referral Network Discover: before a member adds anyone,
 * the top results that still miss an email, phone or address get
 *   1. a crawl of their own website (up to 6 pages), then
 *   2. ONE budgeted web search (Serper, $-capped) when something is still missing:
 *      matching local-business cards give phone / website / address, snippets give
 *      emails and phones, and a likely own-site link becomes the website (crawled).
 * Every value keeps its sources so confidence can be scored; nothing is discarded.
 * A provider enriched in the last 30 days is skipped (no repeat spend).
 */
import { scanWebsiteOnServer } from '@/lib/lead-generation/server';
import type { EmailEvidence } from '@/lib/lead-generation/core';
import { addPhoneObservation, applyWebsiteScan, fillAddress, mergeEmails, type DiscoveredProvider } from '@/lib/referrals/discover';
import { formatPhone, namesMatch, nameTokens, normalizePhone } from '@/lib/listings/nap';
import { getEnrichmentSettings, serperConfigured, REENRICH_AFTER_DAYS, type EnrichmentSettings } from './config';
import { mineSnippets, serperSearch } from './serper';
import { classifyUrl } from './classify-url';
import { baseDomain } from './safe-fetch';
import { reacherConfigured, verifyEmails } from './reacher';

/** Mailbox checks per Discover run when the separate Reacher service is configured. */
const VERIFY_PER_RUN = 12;

export interface PreEnrichStats {
  preEnriched: number;
  serperSearches: number;
  emailsAdded: number;
  phonesAdded: number;
  addressesAdded: number;
  /** Emails checked by the Reacher mailbox service (0 when it is not configured). */
  emailsVerified: number;
  /** Providers changed by pre-enrichment (to write back to the pool). */
  touchedKeys: Set<string>;
}

const missing = (p: DiscoveredProvider) => !p.emails.length || !normalizePhone(p.phone) || !p.address;
const recentlyEnriched = (p: DiscoveredProvider, now: number) =>
  Boolean(p.enrichedAt) && now - Date.parse(p.enrichedAt as string) < REENRICH_AFTER_DAYS * 86_400_000;

function hostOf(url: string): string {
  try { return baseDomain(new URL(url).hostname); } catch { return ''; }
}

/** A business card / page title refers to this provider (credentials and word order ignored). */
function titleMatches(name: string, title: string): boolean {
  if (!name || !title) return false;
  if (namesMatch(name, title) === 'match') return true;
  const want = nameTokens(name);
  const got = new Set(nameTokens(title));
  return want.length > 0 && want.filter((t) => got.has(t)).length / want.length >= 0.7;
}

/** The domain looks like this provider's own (contains a distinctive name word). */
function domainHasNameWord(p: DiscoveredProvider, host: string): boolean {
  const words = [...nameTokens(p.name), ...nameTokens(p.practiceName || '')].filter((t) => t.length >= 4);
  const flat = host.replace(/[^a-z0-9]/g, '');
  return words.some((w) => flat.includes(w.replace(/[^a-z0-9]/g, '')));
}

async function crawl(p: DiscoveredProvider, stats: PreEnrichStats): Promise<boolean> {
  if (!p.website || p.websiteScanned) return false;
  try {
    const scan = await scanWebsiteOnServer(p.website);
    const r = applyWebsiteScan(p, scan);
    stats.emailsAdded += r.emails;
    if (r.phone) stats.phonesAdded++;
    if (r.address) stats.addressesAdded++;
    p.websiteScanned = true;
    return true;
  } catch {
    p.websiteScanned = true; // unreadable; do not retry in this run
    return false;
  }
}

/** One web search for the provider. 'stop' = cap reached / no key (stop searching this run). */
async function searchOnce(p: DiscoveredProvider, settings: EnrichmentSettings, stats: PreEnrichStats): Promise<'ok' | 'stop' | 'error'> {
  const who = p.name.split(',')[0].trim();
  const q = `"${who}" ${p.city} ${p.state} phone email`.replace(/\s+/g, ' ').trim();
  const out = await serperSearch(q, settings.monthlyCapUsd, settings.warnAtPct);
  if (!out.ok) return out.reason === 'error' ? 'error' : 'stop';
  stats.serperSearches++;
  if (!p.sources.includes('serper')) p.sources.push('serper');
  const ownHost = p.website ? hostOf(p.website) : '';

  // Local-business cards (places + knowledge graph) that are clearly this provider.
  const cards = [...out.places, ...(out.knowledgeGraph ? [out.knowledgeGraph] : [])]
    .filter((c) => titleMatches(p.name, c.title) || (p.practiceName ? titleMatches(p.practiceName, c.title) : false));
  for (const c of cards) {
    const e164 = normalizePhone(c.phone);
    if (e164 && addPhoneObservation(p, e164, 'serper_places') === 'filled') stats.phonesAdded++;
    if (!p.website && c.website && classifyUrl(c.website) === 'candidate') p.website = c.website;
    if (c.address && fillAddress(p, c.address)) stats.addressesAdded++;
  }

  // Organic results: a likely own-site link becomes the website when none is known.
  if (!p.website) {
    const own = out.results.find((r) => classifyUrl(r.link) === 'candidate' && domainHasNameWord(p, hostOf(r.link)));
    if (own) p.website = new URL(own.link).origin;
  }
  const siteHost = p.website ? hostOf(p.website) : ownHost;
  const isOwn = (url: string) => {
    const h = hostOf(url);
    return Boolean(h) && (h === siteHost || (classifyUrl(url) === 'candidate' && domainHasNameWord(p, h)));
  };

  // Snippet emails/phones: own-site evidence is stronger than a third-party mention.
  const mined = mineSnippets(out.results);
  if (mined.emails.length) {
    const before = p.emails.length;
    const found: EmailEvidence[] = mined.emails.map((m) => ({
      email: m.email, sourceUrl: m.url, status: 'unchecked', checkedAt: null, reason: null,
      sources: [m.ownSite && isOwn(m.url) ? 'serper_site' : 'serper_snippet'],
    }));
    p.emails = mergeEmails(p.emails, found);
    stats.emailsAdded += p.emails.length - before;
  }
  for (const ph of mined.phones) {
    const own = isOwn(ph.url);
    // A third-party snippet number never becomes the main phone; it can corroborate or be kept as an alternate.
    if (!own && !normalizePhone(p.phone)) {
      const alt = formatPhone(ph.e164);
      if (!(p.altPhones ?? []).includes(alt)) p.altPhones = [...(p.altPhones ?? []), alt].slice(0, 4);
      continue;
    }
    if (addPhoneObservation(p, ph.e164, own ? 'serper_site' : 'serper_snippet') === 'filled') stats.phonesAdded++;
  }
  return 'ok';
}

async function pool<T>(items: T[], size: number, fn: (t: T) => Promise<void>): Promise<void> {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

export async function preEnrichProviders(
  providers: DiscoveredProvider[],
  /** need: which providers still want work (default: missing an email, phone or address). */
  opts: { max?: number; now?: number; need?: (p: DiscoveredProvider) => boolean } = {},
): Promise<PreEnrichStats> {
  const now = opts.now ?? Date.now();
  const need = opts.need ?? missing;
  const stats: PreEnrichStats = { preEnriched: 0, serperSearches: 0, emailsAdded: 0, phonesAdded: 0, addressesAdded: 0, emailsVerified: 0, touchedKeys: new Set() };
  const targets = providers
    .filter((p) => need(p) && !recentlyEnriched(p, now))
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, opts.max ?? 8);
  if (!targets.length) return stats;

  let settings: EnrichmentSettings | null = null;
  let searchOk = serperConfigured();
  if (searchOk) {
    try {
      settings = await getEnrichmentSettings();
      searchOk = settings.enabled && settings.monthlyCapUsd > 0;
    } catch {
      searchOk = false;
    }
  }

  await pool(targets, 3, async (p) => {
    try {
      let attempted = Boolean(p.websiteScanned); // crawled earlier in this run
      if (await crawl(p, stats)) attempted = true;
      if (searchOk && settings && need(p)) {
        const hadSite = Boolean(p.website);
        const res = await searchOnce(p, settings, stats);
        if (res === 'stop') searchOk = false; // cap reached — stop searching for the rest of this run
        if (res === 'ok') attempted = true;
        if (!hadSite && p.website) await crawl(p, stats);
      }
      if (attempted) {
        p.enrichedAt = new Date(now).toISOString();
        stats.touchedKeys.add(p.key);
        stats.preEnriched++;
      }
    } catch (e) {
      console.error('[pre-enrich] provider failed', e instanceof Error ? e.message : e);
    }
  });

  // Separate mailbox-verification service (Phase 4): no-op unless REACHER_URL is set.
  if (reacherConfigured()) {
    let budget = VERIFY_PER_RUN;
    for (const p of targets) {
      if (budget <= 0) break;
      const n = await verifyEmails(p.emails, Math.min(3, budget)).catch(() => 0);
      if (n) { budget -= n; stats.emailsVerified += n; stats.touchedKeys.add(p.key); }
    }
  }
  return stats;
}
