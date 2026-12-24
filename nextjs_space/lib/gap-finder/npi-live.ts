// Server-only: live pull from the public CMS NPPES NPI Registry API (free, no key).
// The registry returns matches alphabetically by last name and cannot filter by
// date, so we page through a town's matches and sort newest-enumerated first.
import type { LiveFeed, LiveKind, LiveProvider } from './model';

const NPI_API = 'https://npiregistry.cms.hhs.gov/api/';
const PAGE = 200;
const MAX_PAGES = 4; // 800 matches per taxonomy query
const TTL_MS = 45_000;

const QUERIES: Record<LiveKind, string[]> = {
  rx: ['Psych/Mental Health', 'Psychiatry'],
  tx: ['Social Worker', 'Counselor', 'Psychologist', 'Marriage & Family Therapist'],
};

const COUNSELOR_CODES = new Set(['101YM0800X', '101YP2500X', '101Y00000X', '101YA0400X']);

function roleFor(code: string, kind: LiveKind): string | null {
  if (kind === 'rx') {
    if (code === '363LP0808X') return 'PMHNP';
    if (code.startsWith('364SP08')) return 'Psych CNS';
    if (code.startsWith('2084P08')) return 'Psychiatrist';
    return null;
  }
  if (code === '1041C0700X') return 'LCSW';
  if (code.startsWith('103T')) return 'Psychologist';
  if (code === '106H00000X') return 'MFT';
  if (COUNSELOR_CODES.has(code)) return 'Counselor';
  return null;
}

type NpiAddress = { address_purpose?: string; city?: string; state?: string; postal_code?: string; telephone_number?: string };
type NpiTaxonomy = { code?: string; desc?: string; primary?: boolean };
type NpiResult = {
  number?: number | string;
  basic?: { first_name?: string; last_name?: string; credential?: string; enumeration_date?: string; last_updated?: string };
  addresses?: NpiAddress[];
  taxonomies?: NpiTaxonomy[];
};

const norm = (s: string) => s.toUpperCase().replace(/[.']/g, '').replace(/\bSAINT\b/g, 'ST').replace(/\s+/g, ' ').trim();
const title = (s: string) => s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());

async function fetchPage(taxonomy: string, state: string, city: string, skip: number): Promise<NpiResult[]> {
  const url = new URL(NPI_API);
  url.searchParams.set('version', '2.1');
  url.searchParams.set('enumeration_type', 'NPI-1');
  url.searchParams.set('taxonomy_description', taxonomy);
  url.searchParams.set('state', state);
  url.searchParams.set('city', city);
  url.searchParams.set('limit', String(PAGE));
  if (skip) url.searchParams.set('skip', String(skip));
  // The registry occasionally answers with a gateway HTML page; retry that once.
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8_000) });
      if (!res.ok) throw new Error(`NPI registry ${res.status}`);
      if (!(res.headers.get('content-type') || '').includes('json')) throw new Error('NPI registry returned a non-JSON page');
      const body = (await res.json()) as { results?: NpiResult[]; Errors?: { description?: string }[] };
      if (body.Errors?.length) throw new Error(body.Errors[0]?.description || 'NPI registry error');
      return body.results ?? [];
    } catch (err) {
      if (attempt >= 1) throw err;
      await new Promise((r) => setTimeout(r, 400));
    }
  }
}

async function fetchTaxonomy(taxonomy: string, state: string, city: string): Promise<{ rows: NpiResult[]; truncated: boolean }> {
  const rows: NpiResult[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const batch = await fetchPage(taxonomy, state, city, page * PAGE);
    rows.push(...batch);
    if (batch.length < PAGE) return { rows, truncated: false };
  }
  return { rows, truncated: true };
}

function toProvider(r: NpiResult, kind: LiveKind, state: string, city: string): LiveProvider | null {
  const loc = (r.addresses ?? []).find((a) => a.address_purpose === 'LOCATION');
  if (!loc || (loc.state || '').toUpperCase() !== state || norm(loc.city || '') !== norm(city)) return null;
  const taxes = (r.taxonomies ?? []).filter((t) => t.code && roleFor(t.code, kind));
  if (!taxes.length) return null;
  const tax = taxes.find((t) => t.primary) ?? taxes[0];
  const b = r.basic ?? {};
  const name = [b.first_name, b.last_name].filter(Boolean).map((s) => title(String(s))).join(' ');
  return {
    npi: String(r.number ?? ''),
    name: name || 'Unnamed provider',
    credential: (b.credential || '').replace(/\s+/g, ' ').trim(),
    role: roleFor(tax.code as string, kind) as string,
    taxonomy: tax.desc || '',
    city: title(loc.city || city),
    zip: (loc.postal_code || '').slice(0, 5),
    phone: loc.telephone_number || '',
    enumeratedAt: b.enumeration_date || '',
    updatedAt: b.last_updated || '',
  };
}

const cache = new Map<string, { at: number; feed: LiveFeed }>();
const inflight = new Map<string, Promise<LiveFeed>>();

async function load(state: string, city: string, kind: LiveKind): Promise<LiveFeed> {
  const settled = await Promise.allSettled(QUERIES[kind].map((t) => fetchTaxonomy(t, state, city)));
  const ok = settled.filter((s): s is PromiseFulfilledResult<{ rows: NpiResult[]; truncated: boolean }> => s.status === 'fulfilled');
  if (!ok.length) {
    const first = settled[0];
    throw new Error(first.status === 'rejected' ? String((first.reason as Error)?.message || first.reason) : 'NPI registry unavailable');
  }
  const byNpi = new Map<string, LiveProvider>();
  for (const s of ok) {
    for (const r of s.value.rows) {
      const p = toProvider(r, kind, state, city);
      if (p && p.npi && !byNpi.has(p.npi)) byNpi.set(p.npi, p);
    }
  }
  const providers = [...byNpi.values()].sort((a, b) => (b.enumeratedAt.localeCompare(a.enumeratedAt)) || a.name.localeCompare(b.name));
  return {
    state, city, kind,
    fetchedAt: new Date().toISOString(),
    providers,
    truncated: ok.some((s) => s.value.truncated),
    partial: ok.length < settled.length,
    cached: false,
  };
}

/** Newest-first live feed for one town. Cached ~45s per town+kind and de-duplicated in flight. */
export async function getLiveFeed(state: string, city: string, kind: LiveKind, force = false): Promise<LiveFeed> {
  const key = `${kind}|${state}|${norm(city)}`;
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < TTL_MS) return { ...hit.feed, cached: true };
  const running = inflight.get(key);
  if (running) return running;
  const p = load(state, city, kind)
    .then((feed) => {
      if (feed.partial) return feed; // retry the missing queries on the next poll
      cache.set(key, { at: Date.now(), feed });
      if (cache.size > 200) cache.delete(cache.keys().next().value as string);
      return feed;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
