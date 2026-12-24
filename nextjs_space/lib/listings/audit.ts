/**
 * Visibility audit — does a provider already show up on each directory in
 * the registry?
 *
 * Two engines, same output shape:
 *  - `serper`: Google results via the Serper API when SERPER_API_KEY is set
 *    (~6 searches per audit at 1 credit each).
 *  - `direct`: key-less. Reads the public search pages of Psychology Today and
 *    Healthgrades, asks Google Places for the Business Profile, and pulls the
 *    NPI registry baseline. Directories that block automated requests are
 *    reported as "not checked" rather than "not found".
 *
 * Every publisher gets an EvidenceRow (found URL, snapshot time, NAP matches)
 * so staff and members can see exactly what was verified.
 */
import { PUBLISHERS, type Publisher } from './registry';
import { runDirectAudit, type EvidenceRow, type NpiRecord } from './direct-audit';
import { namesMatch } from './nap';

export interface AuditInput {
  name: string;
  credential?: string | null;
  city?: string | null;
  state?: string | null;
  practiceName?: string | null;
  website?: string | null;
  phone?: string | null;
  address?: string | null;
  zip?: string | null;
  knownUrls?: Record<string, string>;
  publishers?: string[];
}

export interface AuditHit {
  publisher: string;
  found: boolean;
  checked: boolean;       // false when no engine could look at this directory
  url?: string;
  title?: string;
  napScore?: number;
  note?: string;
}

export interface AuditResult {
  hits: AuditHit[];
  score: number;          // 0–100, traffic-weighted share of Wave-1 directories found
  maxScore: number;
  queries: number;
  ownSiteFound: boolean;
  ownSiteUrl?: string;
  otherMentions: { title: string; link: string }[];
  configured: boolean;    // true when at least one engine can run (always true now that the direct engine exists)
  method: 'serper' | 'direct';
  evidence: EvidenceRow[];
  npi: NpiRecord | null;
  checkedCount: number;
}

export type { EvidenceRow, NpiRecord };

interface SerpOrganic { title?: string; link?: string; snippet?: string }

async function serper(q: string, num = 10): Promise<SerpOrganic[]> {
  const key = process.env.SERPER_API_KEY;
  if (!key) return [];
  const res = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ q, gl: 'us', hl: 'en', num }),
  });
  if (!res.ok) throw new Error(`Search API error ${res.status}`);
  const data = await res.json();
  return Array.isArray(data?.organic) ? data.organic : [];
}

async function serperPlaces(q: string): Promise<{ title?: string; address?: string; website?: string; cid?: string }[]> {
  const key = process.env.SERPER_API_KEY;
  if (!key) return [];
  const res = await fetch('https://google.serper.dev/places', {
    method: 'POST',
    headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ q, gl: 'us', hl: 'en' }),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data?.places) ? data.places : [];
}

function host(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, '') + new URL(url).pathname; } catch { return url; }
}

function matchesPublisher(url: string, pub: Publisher): boolean {
  const h = host(url).toLowerCase();
  return pub.domains.some((d) => h.startsWith(d.toLowerCase()) || h.includes(d.toLowerCase()));
}

function nameTokens(name: string): string[] {
  return name.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((t) => t.length > 1);
}

/** A result counts for a person only if their last name appears in title/snippet/url. */
function mentionsPerson(r: SerpOrganic, name: string): boolean {
  const toks = nameTokens(name);
  const last = toks[toks.length - 1];
  if (!last) return true;
  const hay = `${r.title || ''} ${r.snippet || ''} ${r.link || ''}`.toLowerCase();
  return hay.includes(last);
}

function scoreHits(hits: Record<string, AuditHit>): { score: number; maxScore: number } {
  const wave1 = PUBLISHERS.filter((p) => p.wave === 1);
  const maxScore = wave1.reduce((s, p) => s + p.trafficWeight, 0);
  const found = wave1.filter((p) => hits[p.slug]?.found).reduce((s, p) => s + p.trafficWeight, 0);
  return { score: maxScore ? Math.round((found / maxScore) * 100) : 0, maxScore };
}

/** Key-less engine: public directory pages + Google Places + NPI registry. */
async function runDirect(input: AuditInput): Promise<AuditResult> {
  const { evidence, npi, queries } = await runDirectAudit({
    name: input.name, phone: input.phone, address: input.address, city: input.city, state: input.state, zip: input.zip,
    practiceName: input.practiceName, knownUrls: input.knownUrls, publishers: input.publishers,
  });
  const hits: Record<string, AuditHit> = Object.fromEntries(PUBLISHERS.map((p) => [p.slug, { publisher: p.slug, found: false, checked: false }]));
  for (const row of evidence) {
    hits[row.publisher] = { publisher: row.publisher, found: row.found, checked: row.checked, url: row.foundUrl, title: row.foundName, napScore: row.napScore, note: row.note || row.error };
  }
  const { score, maxScore } = scoreHits(hits);
  return {
    hits: Object.values(hits), score, maxScore, queries, ownSiteFound: false, otherMentions: [], configured: true,
    method: 'direct', evidence, npi, checkedCount: evidence.filter((e) => e.checked).length,
  };
}

export async function runVisibilityAudit(input: AuditInput): Promise<AuditResult> {
  if (!process.env.SERPER_API_KEY) return runDirect(input);

  const hits: Record<string, AuditHit> = Object.fromEntries(PUBLISHERS.map((p) => [p.slug, { publisher: p.slug, found: false, checked: true }]));
  const where = [input.city, input.state].filter(Boolean).join(' ');
  const person = `"${input.name.trim()}"`;
  const cred = input.credential ? ` ${input.credential}` : '';
  let queries = 0;
  let ownSiteFound = false;
  let ownSiteUrl: string | undefined;
  const otherMentions: { title: string; link: string }[] = [];

  const ownHost = input.website ? host(input.website).split('/')[0] : null;

  const consume = (results: SerpOrganic[]) => {
    for (const r of results) {
      if (!r.link) continue;
      if (ownHost && host(r.link).startsWith(ownHost)) { ownSiteFound = true; ownSiteUrl = ownSiteUrl || r.link; continue; }
      let matched = false;
      for (const pub of PUBLISHERS) {
        if (matchesPublisher(r.link, pub) && mentionsPerson(r, input.name)) {
          matched = true;
          if (!hits[pub.slug].found) hits[pub.slug] = { publisher: pub.slug, found: true, checked: true, url: r.link, title: r.title };
        }
      }
      if (!matched && mentionsPerson(r, input.name) && otherMentions.length < 6) otherMentions.push({ title: r.title || r.link, link: r.link });
    }
  };

  // 1. Broad name search — catches most directories in one shot.
  const broad = await serper(`${person}${cred} ${where}`.trim(), 10); queries++;
  consume(broad);

  // 2–4. Targeted site searches for the three highest-traffic directories.
  const targeted: [string, string][] = [
    ['psychologytoday', 'site:psychologytoday.com'],
    ['healthgrades', 'site:healthgrades.com'],
    ['webmd', 'site:doctor.webmd.com OR site:vitals.com'],
  ];
  for (const [slug, op] of targeted) {
    if (hits[slug].found) continue;
    const rs = await serper(`${op} ${person}`, 5); queries++;
    consume(rs);
  }

  // 5. Google Maps / Business Profile via Places.
  const placeQ = `${input.practiceName || input.name} ${where}`.trim();
  const places = await serperPlaces(placeQ); queries++;
  const toks = nameTokens(input.name);
  const last = toks[toks.length - 1];
  const pn = (input.practiceName || '').toLowerCase();
  const place = places.find((p) => {
    const t = (p.title || '').toLowerCase();
    return (last && t.includes(last)) || (pn && pn.length > 3 && t.includes(pn.slice(0, Math.min(pn.length, 18))));
  });
  if (place) hits.google = { publisher: 'google', found: true, checked: true, title: place.title, url: place.cid ? `https://maps.google.com/?cid=${place.cid}` : place.website };

  // Evidence rows for the Serper engine: search-result title is the only NAP
  // signal we get, so phone/address stay 'unknown' until a URL verification runs.
  const snapshotAt = new Date().toISOString();
  const evidence: EvidenceRow[] = Object.values(hits).map((h) => ({
    publisher: h.publisher, checked: true, found: h.found, foundUrl: h.url, foundName: h.title, snapshotAt, method: 'serper',
    nameMatch: h.found ? namesMatch(input.name, h.title) : 'unknown', phoneMatch: 'unknown', addressMatch: 'unknown',
  }));

  const { score, maxScore } = scoreHits(hits);
  return { hits: Object.values(hits), score, maxScore, queries, ownSiteFound, ownSiteUrl, otherMentions, configured: true, method: 'serper', evidence, npi: null, checkedCount: evidence.length };
}

export const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY','DC'];
