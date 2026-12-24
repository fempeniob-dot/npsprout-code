/**
 * Serper (Google results API) client for enrichment. Separate from the listing
 * audit client on purpose: this one is metered, capped, paced and retried.
 * Always num=10 (num > 10 costs 2 credits). With no key it does nothing.
 */
import { SERPER_COST_PER_SEARCH } from './config';
import { reserveSpend } from './spend';
import { cleanEmail } from './extract';
import { baseDomain } from './safe-fetch';
import { normalizePhone } from '@/lib/listings/nap';

export interface SerperResult {
  title: string;
  link: string;
  snippet: string;
  position: number;
}

/** Local-business card Serper returns alongside organic results (same credit). */
export interface SerperPlace {
  title: string;
  address: string;
  phone: string;
  website: string;
  cid: string;
  rating: number | null;
  ratingCount: number | null;
}

export interface SerperKnowledgeGraph {
  title: string;
  phone: string;
  website: string;
  address: string;
}

export type SerperOutcome =
  | { ok: true; results: SerperResult[]; places: SerperPlace[]; knowledgeGraph: SerperKnowledgeGraph | null; peopleAlsoAsk: string[] }
  | { ok: false; reason: 'no_key' | 'cap_reached' | 'error'; error?: string };

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const numOrNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function parsePlaces(data: any): SerperPlace[] {
  const raw: any[] = Array.isArray(data?.places) ? data.places : [];
  return raw.slice(0, 5).map((p) => ({
    title: str(p?.title), address: str(p?.address), phone: str(p?.phoneNumber || p?.phone), website: str(p?.website),
    cid: str(p?.cid), rating: numOrNull(p?.rating), ratingCount: numOrNull(p?.ratingCount),
  })).filter((p) => p.title);
}

function parseKnowledgeGraph(data: any): SerperKnowledgeGraph | null {
  const kg = data?.knowledgeGraph;
  if (!kg || typeof kg !== 'object') return null;
  const attrs = kg.attributes && typeof kg.attributes === 'object' ? kg.attributes : {};
  const out = {
    title: str(kg.title),
    phone: str(kg.phoneNumber || attrs.Phone || attrs.phone),
    website: str(kg.website),
    address: str(kg.address || attrs.Address || attrs.address),
  };
  return out.title ? out : null;
}

const SNIPPET_EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const SNIPPET_PHONE = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;

export interface MinedEmail { email: string; url: string; ownSite: boolean }
export interface MinedPhone { e164: string; url: string }

/**
 * Pull emails and phones out of result titles/snippets. An email whose domain is
 * the same site as the result page is treated as "own site" (stronger evidence)
 * than one quoted on a third-party page.
 */
export function mineSnippets(results: SerperResult[]): { emails: MinedEmail[]; phones: MinedPhone[] } {
  const emails = new Map<string, MinedEmail>();
  const phones = new Map<string, MinedPhone>();
  for (const r of results) {
    const text = `${r.title} ${r.snippet}`;
    let host = '';
    try { host = baseDomain(new URL(r.link).hostname); } catch { /* bad link */ }
    for (const raw of text.match(SNIPPET_EMAIL) || []) {
      const email = cleanEmail(raw);
      if (!email) continue;
      const ownSite = Boolean(host) && baseDomain(email.split('@')[1]) === host;
      const prior = emails.get(email);
      if (!prior || (ownSite && !prior.ownSite)) emails.set(email, { email, url: r.link, ownSite });
    }
    for (const raw of text.match(SNIPPET_PHONE) || []) {
      const e164 = normalizePhone(raw);
      if (e164 && !phones.has(e164)) phones.set(e164, { e164, url: r.link });
    }
  }
  return { emails: [...emails.values()].slice(0, 10), phones: [...phones.values()].slice(0, 6) };
}

const ENDPOINTS = {
  search: 'https://google.serper.dev/search',
  maps: 'https://google.serper.dev/maps',
  places: 'https://google.serper.dev/places',
} as const;

/** Serper credits charged per request (tested Nov 5, 2026). The meter reserves credits × unit cost. */
export const SERPER_CREDITS = { search: 1, maps: 3, places: 1 } as const;

const TIMEOUT_MS = 12_000;
const PACE_MS = 300;
const RETRIES = 2;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let nextSlot = 0;

/** Process-wide pacing so parallel workers never burst the API. */
async function pace() {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + PACE_MS;
  if (slot > now) await sleep(slot - now);
}

type PostOutcome = { ok: true; data: any } | { ok: false; reason: 'no_key' | 'cap_reached' | 'error'; error?: string };

/** Metered, capped, paced and retried POST shared by every Serper endpoint. */
async function serperPost(kind: keyof typeof ENDPOINTS, body: Record<string, unknown>, capUsd: number, warnAtPct: number, provider = 'serper'): Promise<PostOutcome> {
  const key = process.env.SERPER_API_KEY?.trim();
  if (!key) return { ok: false, reason: 'no_key' };
  // `provider` selects the spend meter; the content engine uses its own meter so lead enrichment keeps its full budget.
  const reserved = await reserveSpend(provider, SERPER_COST_PER_SEARCH * SERPER_CREDITS[kind], capUsd, warnAtPct);
  if (!reserved.ok) return { ok: false, reason: 'cap_reached' };

  let lastError = 'unknown';
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    await pace();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(ENDPOINTS[kind], {
        method: 'POST',
        headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ gl: 'us', hl: 'en', ...body }),
        signal: ctrl.signal,
      });
      if (res.status === 429 || res.status >= 500) {
        lastError = `HTTP ${res.status}`;
        await sleep(1000 * 2 ** attempt + Math.floor(Math.random() * 300));
        continue;
      }
      if (!res.ok) return { ok: false, reason: 'error', error: `HTTP ${res.status}` };
      return { ok: true, data: await res.json() };
    } catch (e) {
      lastError = e instanceof Error ? e.message : 'request failed';
      if (attempt < RETRIES) await sleep(1000 * 2 ** attempt);
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, reason: 'error', error: lastError };
}

export async function serperSearch(q: string, capUsd: number, warnAtPct = 80, provider = 'serper'): Promise<SerperOutcome> {
  const out = await serperPost('search', { q, num: 10 }, capUsd, warnAtPct, provider);
  if (!out.ok) return out;
  const data = out.data;
  const organic: any[] = Array.isArray(data?.organic) ? data.organic : [];
  const paa: any[] = Array.isArray(data?.peopleAlsoAsk) ? data.peopleAlsoAsk : [];
  return {
    ok: true,
    peopleAlsoAsk: paa.map((p) => str(p?.question)).filter(Boolean).slice(0, 8),
    results: organic
      .filter((o) => typeof o?.link === 'string')
      .map((o, i) => ({ title: String(o.title || ''), link: String(o.link), snippet: String(o.snippet || ''), position: Number(o.position) || i + 1 })),
    places: parsePlaces(data),
    knowledgeGraph: parseKnowledgeGraph(data),
  };
}

/** A business listing from Serper /maps (area sweep) or /places (entity lookup). */
export interface SerperLocalPlace {
  title: string;
  address: string;
  phone: string;
  website: string;
  /** Google place id: /maps only. Links straight to existing `place:` rows. */
  placeId: string;
  cid: string;
  rating: number | null;
  ratingCount: number | null;
  /** /maps `types` (or `type`), /places `category`, lower-cased. */
  categories: string[];
  lat: number | null;
  lng: number | null;
}

export type SerperLocalOutcome =
  | { ok: true; places: SerperLocalPlace[] }
  | { ok: false; reason: 'no_key' | 'cap_reached' | 'error'; error?: string };

function parseLocalPlaces(data: any): SerperLocalPlace[] {
  const raw: any[] = Array.isArray(data?.places) ? data.places : [];
  return raw.map((p) => {
    const cats = [
      ...(Array.isArray(p?.types) ? p.types : []),
      p?.type,
      p?.category,
    ].map(str).filter(Boolean).map((c) => c.toLowerCase());
    return {
      title: str(p?.title), address: str(p?.address), phone: str(p?.phoneNumber || p?.phone), website: str(p?.website),
      placeId: str(p?.placeId), cid: str(p?.cid), rating: numOrNull(p?.rating), ratingCount: numOrNull(p?.ratingCount),
      categories: [...new Set(cats)], lat: numOrNull(p?.latitude), lng: numOrNull(p?.longitude),
    };
  }).filter((p) => p.title);
}

/**
 * Serper /maps: up to 20 local listings for a query (3 credits). Pass `ll`
 * ("@lat,lng,14z") to pin the search to an area.
 */
export async function serperMaps(q: string, capUsd: number, warnAtPct = 80, opts: { ll?: string } = {}): Promise<SerperLocalOutcome> {
  const out = await serperPost('maps', opts.ll ? { q, ll: opts.ll } : { q }, capUsd, warnAtPct);
  return out.ok ? { ok: true, places: parseLocalPlaces(out.data) } : out;
}

/** Serper /places: up to 10 listings for a name + address lookup (1 credit). */
export async function serperPlaces(q: string, capUsd: number, warnAtPct = 80): Promise<SerperLocalOutcome> {
  const out = await serperPost('places', { q }, capUsd, warnAtPct);
  return out.ok ? { ok: true, places: parseLocalPlaces(out.data) } : out;
}
