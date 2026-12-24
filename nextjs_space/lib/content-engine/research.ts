// Research brief (Prompt A). Two Serper queries per topic, metered on a
// separate `serper_content_brief` meter with a daily budget so lead
// enrichment keeps its own cap. Results are cached per topic per day.
import { z } from 'zod';
import { serperSearch } from '@/lib/enrichment/serper';
import { chatJson } from './llm';
import { BRIEF_SYSTEM, briefUser } from './prompts';
import { ENGINE_MODELS, type Brief, type EngineMode } from './types';

export const CONTENT_BRIEF_PROVIDER = 'serper_content_brief';
const TIER1_SITES = ['cdc.gov', 'nih.gov', 'nimh.nih.gov', 'pubmed.ncbi.nlm.nih.gov', 'samhsa.gov', 'who.int'];

const briefSchema = z.object({
  template: z.string().max(40).default('how-to-guide'),
  search_intent: z.string().max(400).default(''),
  must_cover: z.array(z.string().max(300)).max(20).default([]),
  gaps: z.array(z.string().max(300)).max(20).default([]),
  reader_questions: z.array(z.string().max(300)).max(20).default([]),
  evidence: z.array(z.object({ claim: z.string().max(500), url: z.string().url(), year: z.string().max(12).optional(), tier: z.number().int().min(1).max(3).default(1) })).max(20).default([]),
  risks: z.array(z.string().max(300)).max(20).default([]),
  rejected_sources: z.array(z.string().max(300)).max(40).default([]),
  fallbacks_and_skips: z.array(z.string().max(300)).max(20).default([]),
});

type Cached = { brief: Brief; at: number };
const cache = new Map<string, Cached>();
const dailySpend = new Map<string, number>(); // in-process day counter (per server instance)

const dayKey = () => new Date().toISOString().slice(0, 10);
const dailyBudgetUsd = () => { const n = Number(process.env.CONTENT_BRIEF_DAILY_USD); return Number.isFinite(n) && n >= 0 ? n : 1.0; };
const daysInMonth = () => { const d = new Date(); return new Date(d.getUTCFullYear(), d.getUTCMonth() + 1, 0).getDate(); };

export function emptyBrief(mode: EngineMode, skipped: string): Brief {
  return { template: mode === 'repurpose' ? 'repurpose' : mode === 'short_form' ? 'short-form' : 'how-to-guide', search_intent: '', must_cover: [], gaps: [], reader_questions: [], evidence: [], risks: [], rejected_sources: [], fallbacks_and_skips: [skipped], research: { queries: 0, results: 0, cached: false, skipped } };
}

function formatResults(label: string, out: Awaited<ReturnType<typeof serperSearch>>) {
  if (!out.ok) return `${label}: unavailable (${out.reason})`;
  const lines = out.results.map((r, i) => `${i + 1}. ${r.title}\n   URL: ${r.link}\n   ${r.snippet}`);
  if (out.peopleAlsoAsk.length) lines.push(`People Also Ask:\n- ${out.peopleAlsoAsk.join('\n- ')}`);
  return `${label}:\n${lines.join('\n') || '(no results)'}`;
}

// Serper queries are allowed only within the daily budget; model calls are not metered here.
async function search(q: string): Promise<Awaited<ReturnType<typeof serperSearch>>> {
  const key = dayKey();
  const spent = dailySpend.get(key) || 0;
  const perSearch = 0.001;
  if (spent + perSearch > dailyBudgetUsd() + 1e-9) return { ok: false, reason: 'cap_reached' };
  for (const k of [...dailySpend.keys()]) if (k !== key) dailySpend.delete(k);
  const out = await serperSearch(q, dailyBudgetUsd() * daysInMonth(), 80, CONTENT_BRIEF_PROVIDER);
  if (out.ok || out.reason === 'error') dailySpend.set(key, spent + perSearch);
  return out;
}

export async function buildBrief(args: { topic: string; mode: EngineMode; signal?: AbortSignal; deps?: { search?: (q: string) => Promise<Awaited<ReturnType<typeof serperSearch>>>; chat?: typeof chatJson } }): Promise<{ brief: Brief; model?: string }> {
  const topic = args.topic.trim();
  const cacheKey = `${dayKey()}:${args.mode}:${topic.toLowerCase()}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < 24 * 3600 * 1000) return { brief: { ...hit.brief, research: { ...(hit.brief.research || { queries: 0, results: 0 }), cached: true } } };
  if (cache.size > 200) cache.clear();
  const doSearch = args.deps?.search || search;
  const chat = args.deps?.chat || chatJson;
  const site = `(${TIER1_SITES.map(s => `site:${s}`).join(' OR ')})`;
  const [general, tier1] = await Promise.all([doSearch(topic), doSearch(`${topic} ${site}`)]);
  const total = (general.ok ? general.results.length : 0) + (tier1.ok ? tier1.results.length : 0);
  if (total === 0) {
    const reason = !general.ok ? (general.reason === 'no_key' ? 'web research is not configured' : general.reason === 'cap_reached' ? 'daily research budget reached' : 'web research failed') : 'no search results';
    const brief = emptyBrief(args.mode, `No research brief: ${reason}. The draft must carry no statistics or citations.`);
    cache.set(cacheKey, { brief, at: Date.now() });
    return { brief };
  }
  const user = briefUser(topic, args.mode, `${formatResults('GENERAL_RESULTS', general)}\n\n${formatResults('TIER1_RESULTS', tier1)}`);
  const { value, model } = await chat<unknown>({ model: ENGINE_MODELS.brief(), system: BRIEF_SYSTEM, user, maxTokens: 2500, temperature: 0.1, signal: args.signal });
  const parsed = briefSchema.safeParse(value);
  const inputUrls = new Set<string>([...(general.ok ? general.results : []), ...(tier1.ok ? tier1.results : [])].map(r => r.link));
  let brief: Brief;
  if (!parsed.success) brief = emptyBrief(args.mode, 'The research brief could not be parsed; writing without statistics or citations.');
  else {
    // Evidence must map to a URL that was actually in the search results (no model-invented links).
    const evidence = parsed.data.evidence.filter(e => inputUrls.has(e.url));
    const dropped = parsed.data.evidence.length - evidence.length;
    brief = { ...parsed.data, evidence, fallbacks_and_skips: dropped ? [...parsed.data.fallbacks_and_skips, `${dropped} evidence item(s) dropped: URL not in search results`] : parsed.data.fallbacks_and_skips };
  }
  brief.research = { queries: 2, results: total, cached: false };
  cache.set(cacheKey, { brief, at: Date.now() });
  return { brief, model };
}

export const _researchInternals = { cache, dailySpend };
