import { Resolver } from 'node:dns/promises';
import { z } from 'zod';
import { extractPage } from '@/lib/enrichment/extract';
import { baseDomain, fetchPageOnce } from '@/lib/enrichment/safe-fetch';
import { getEnrichmentSettings, serperConfigured } from '@/lib/enrichment/config';
import { serperPlaces, SerperLocalPlace } from '@/lib/enrichment/serper';
import { ownWebsite } from '@/lib/enrichment/classify-url';
import { EmailEvidence, MapCandidate, normalizeMapCandidate, safePublicUrl } from './core';
import { LeadGenerationError } from './worker';

const googleMapsConfigured = () => Boolean(process.env.GOOGLE_PLACES_API_KEY?.trim());

// Built-in implementation, not execution of the R/Ruby/Go/Rust repositories.
export function serverCapabilities() {
  const serper = serperConfigured();
  const google = googleMapsConfigured();
  return {
    mode: 'same_server', registry: true, websites: true, emailDomain: true,
    maps: serper || google,
    /** Serper first (metered against the monthly search cap), Google Places as fallback. */
    mapsProvider: (serper ? 'serper' : google ? 'google' : null) as 'serper' | 'google' | null,
    mailboxVerification: false, nationalSnapshot: false,
  };
}

/** Google Maps link for a Serper listing (normalizeMapCandidate only accepts google.* hosts). */
function serperMapsUrl(p: SerperLocalPlace): string {
  if (p.placeId) return `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(p.placeId)}`;
  if (p.cid) return `https://maps.google.com/?cid=${encodeURIComponent(p.cid)}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.title} ${p.address}`)}`;
}

/** Serper /places lookup (1 search credit), capped by the admin enrichment budget. */
export async function searchMapsViaSerper(keyword: string): Promise<MapCandidate[]> {
  if (!serperConfigured()) throw new LeadGenerationError('Search credits are not configured for Maps lookups.', 503);
  const settings = await getEnrichmentSettings();
  if (!settings.enabled) throw new LeadGenerationError('Contact enrichment is turned off in admin settings, so no search credits were used.', 409);
  const out = await serperPlaces(keyword, settings.monthlyCapUsd, settings.warnAtPct);
  if (!out.ok) {
    if (out.reason === 'cap_reached') throw new LeadGenerationError('This month’s search spend cap has been reached. Raise it in admin enrichment settings or wait for next month.', 429);
    throw new LeadGenerationError('Maps search did not respond. No automatic retry was made.');
  }
  return out.places.slice(0, 5).map((p) => normalizeMapCandidate({
    name: p.title, url: serperMapsUrl(p), placeId: p.placeId || p.cid, website: ownWebsite(p.website) || null,
    address: p.address, phone: p.phone, rating: p.rating, reviewCount: p.ratingCount, emails: [],
  })).filter((p): p is MapCandidate => p !== null);
}

/**
 * Admin "Find website & reviews": Serper first, Google Places when Serper is
 * not configured or cannot run (cap reached / error) and a Google key exists.
 */
export async function findMapsCandidates(keyword: string): Promise<{ candidates: MapCandidate[]; provider: 'serper' | 'google' }> {
  if (serperConfigured()) {
    try {
      return { candidates: await searchMapsViaSerper(keyword), provider: 'serper' };
    } catch (e) {
      if (!googleMapsConfigured()) throw e;
      console.warn('[lead-generation] Serper maps lookup failed; falling back to Google Places', e instanceof Error ? e.message : e);
    }
  }
  return { candidates: await searchMapsOnServer(keyword), provider: 'google' };
}

export async function searchMapsOnServer(keyword: string, fetchImpl: typeof fetch = fetch): Promise<MapCandidate[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!key) throw new LeadGenerationError('The existing Maps connection is not configured. You can still confirm a practice website and extract its public emails on this server.', 503);
  let response: Response;
  try {
    response = await fetchImpl('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.googleMapsUri,places.rating,places.userRatingCount' },
      body: JSON.stringify({ textQuery: keyword, pageSize: 5, languageCode: 'en', regionCode: 'US' }),
    });
  } catch {
    throw new LeadGenerationError('Maps lookup did not respond. No automatic retry was made.');
  }
  if (!response.ok) throw new LeadGenerationError(`Maps lookup returned ${response.status}. Check the existing connection’s Places API access. No automatic retry was made.`, response.status === 429 ? 429 : 502);
  const data = await response.json();
  if (data.error || (data.places !== undefined && !Array.isArray(data.places))) throw new LeadGenerationError('Maps returned an unexpected response; no result was saved.');
  return (data.places ?? []).slice(0, 5).map((p: any) => normalizeMapCandidate({
    name: p.displayName?.text, url: p.googleMapsUri, placeId: p.id, website: p.websiteUri,
    address: p.formattedAddress, phone: p.nationalPhoneNumber, rating: p.rating, reviewCount: p.userRatingCount, emails: [],
  })).filter((p: MapCandidate | null): p is MapCandidate => p !== null);
}

export type WebsitePhone = { e164: string; via: 'tel' | 'jsonld' | 'text'; sourceUrl: string };
export type WebsiteScan = { emails: EmailEvidence[]; phones: WebsitePhone[]; addresses: string[]; pagesRead: number; warning: string | null };
const siteKey = (url: URL) => baseDomain(url.hostname);
const pageKey = (url: URL) => `${url.hostname.toLowerCase().replace(/^www\./, '')}${url.pathname.replace(/\/$/, '')}`;
/** Same-site crawl: home page first, then contact/about/team pages it links to (max 6 pages). */
export async function scanWebsiteOnServer(website: string, read = fetchPageOnce, maxPages = 6): Promise<WebsiteScan> {
  const safe = safePublicUrl(website);
  if (!safe) throw new LeadGenerationError('Enter a public practice website URL.', 400);
  const origin = new URL(safe);
  const emails = new Map<string, EmailEvidence>();
  const phones = new Map<string, WebsitePhone>();
  const addresses = new Set<string>();
  let pagesRead = 0;
  let warning: string | null = null;
  const queue = [origin];
  const seen = new Set([pageKey(origin)]);
  for (let i = 0; i < queue.length && i < maxPages; i++) {
    try {
      const fetched = await read(queue[i]);
      // Redirects inside the same registrable domain (www, https, a sub-site) are fine.
      if (siteKey(fetched.url) !== siteKey(origin)) throw new Error('Website redirected to a different domain; confirm that domain separately.');
      seen.add(pageKey(fetched.url));
      const page = extractPage(fetched.html, fetched.url);
      pagesRead++;
      for (const item of page.emails.slice(0, 20)) {
        if (emails.size >= 20) break;
        if (!emails.has(item.email)) emails.set(item.email, { email: item.email, sourceUrl: fetched.url.href, status: 'unchecked', checkedAt: null, reason: null, via: item.via });
      }
      for (const ph of page.phones) {
        if (phones.size >= 6) break;
        if (!phones.has(ph.e164)) phones.set(ph.e164, { e164: ph.e164, via: ph.via, sourceUrl: fetched.url.href });
      }
      for (const a of page.addresses) if (addresses.size < 3) addresses.add(a);
      for (const link of page.links) {
        if (queue.length >= maxPages) break;
        const k = pageKey(link);
        if (siteKey(link) === siteKey(origin) && !seen.has(k)) { seen.add(k); queue.push(link); }
      }
    } catch (error) {
      console.error('[lead-generation] website read stopped', error instanceof Error ? error.message : 'unknown');
      if (!pagesRead) throw new LeadGenerationError('The practice website could not be read safely. No emails were saved and no automatic retry was made.');
      warning = 'The next website page was unavailable; only emails observed on the pages read are included. No retry was made.';
      break;
    }
  }
  return { emails: [...emails.values()], phones: [...phones.values()], addresses: [...addresses], pagesRead, warning };
}

export async function checkEmailDomainOnServer(email: string, resolver = new Resolver({ timeout: 3000, tries: 1 })): Promise<Pick<EmailEvidence, 'status' | 'reason'>> {
  if (!z.string().email().max(254).safeParse(email).success) return { status: 'invalid', reason: 'Invalid email syntax.' };
  const domain = email.split('@')[1].toLowerCase();
  try {
    const mx = await resolver.resolveMx(domain);
    if (mx.length && mx.every(r => !r.exchange || r.exchange === '.')) return { status: 'invalid', reason: 'The domain explicitly does not accept email (null MX).' };
    if (mx.some(r => r.exchange && r.exchange !== '.')) return { status: 'unknown', reason: 'Mail routing exists. This is a domain check only; mailbox existence, catch-all status and deliverability are unverified.' };
  } catch (error: any) {
    if (error?.code === 'ENOTFOUND') return { status: 'invalid', reason: 'The email domain does not exist.' };
    if (error?.code !== 'ENODATA') return { status: 'unknown', reason: 'DNS could not be checked reliably. No mailbox verification was performed.' };
  }
  const fallback = await Promise.allSettled([resolver.resolve4(domain), resolver.resolve6(domain)]);
  if (fallback.some(r => r.status === 'fulfilled' && r.value.length)) return { status: 'unknown', reason: 'The domain has fallback mail routing. Mailbox existence and deliverability remain unverified.' };
  if (fallback.every(r => r.status === 'fulfilled' || ['ENODATA', 'ENOTFOUND'].includes(r.reason?.code))) return { status: 'invalid', reason: 'The domain has no mail route.' };
  return { status: 'unknown', reason: 'DNS could not establish mail routing. No mailbox verification was performed.' };
}

export function mergeWebsiteEmails(existing: EmailEvidence[], found: EmailEvidence[]) {
  const byEmail = new Map(existing.map(e => [e.email, e]));
  for (const email of found) if (!byEmail.has(email.email)) byEmail.set(email.email, email);
  return [...byEmail.values()];
}
