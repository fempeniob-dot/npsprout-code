import { tokenize } from './matcher';

/**
 * Meaning-based matching without a vector index: a small, fast model rewrites the
 * question into the words a help article or knowledge passage would actually use
 * (synonyms, product names, related phrasing). Those extra terms are matched at a
 * lower weight than the member's own words, and everything falls back to plain
 * keyword matching when the model is slow or unavailable.
 */

const ENDPOINT = 'https://apps.abacus.ai/v1/chat/completions';
const MODEL = 'gemini-3.1-flash-lite';
const TIMEOUT_MS = 4000;
const CACHE_MAX = 300;
const CACHE_TTL_MS = 60 * 60 * 1000;

/** Weight of a hit on an expanded term, relative to a hit on the member's own words (1). */
export const EXPANDED_WEIGHT = 0.5;

interface CacheEntry {
  at: number;
  terms: Promise<string[]>;
}

const cache = new Map<string, CacheEntry>();

function cacheKey(question: string): string {
  return question.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 300);
}

const SYSTEM =
  'You help a support assistant for NP Collaborator, a marketing platform for healthcare practices (directory listings, Google Business Profile, reviews, referral relationships, citations, website audits, enrichment, outreach emails, Pro and free plans). ' +
  'Given a member question, list up to 12 alternative words or short phrases (1-3 words each) that a help article or documentation page about the same topic would likely use: synonyms, the product feature name, related steps. ' +
  'Do not repeat the question\'s own words. Reply with a JSON array of lowercase strings only, no commentary.';

async function fetchTerms(question: string): Promise<string[]> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) return [];
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0,
        max_tokens: 200,
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: question.slice(0, 600) },
        ],
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) return [];
    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content;
    if (typeof raw !== 'string') return [];
    const start = raw.indexOf('[');
    const end = raw.lastIndexOf(']');
    if (start < 0 || end <= start) return [];
    const parsed = JSON.parse(raw.slice(start, end + 1));
    if (!Array.isArray(parsed)) return [];
    return parsed.map((p) => String(p).toLowerCase().trim()).filter((p) => p.length > 1 && p.length <= 40).slice(0, 12);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/** Related phrases for a question (lowercase). Cached for an hour; empty when the model is unavailable. */
export async function relatedPhrases(question: string): Promise<string[]> {
  const key = cacheKey(question);
  if (!key) return [];
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && now - hit.at < CACHE_TTL_MS) return hit.terms;
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  const terms = fetchTerms(question).catch(() => [] as string[]);
  cache.set(key, { at: now, terms });
  return terms;
}

/** Stemmed tokens from the related phrases that are not already in the question. */
export async function expandedTokens(question: string, ownTokens: string[]): Promise<string[]> {
  const phrases = await relatedPhrases(question);
  if (!phrases.length) return [];
  const own = new Set(ownTokens);
  return Array.from(new Set(phrases.flatMap((p) => tokenize(p)))).filter((t) => !own.has(t));
}
