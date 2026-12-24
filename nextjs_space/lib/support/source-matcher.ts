import { prisma } from '@/lib/db';
import { tokenize } from './matcher';
import { expandedTokens, EXPANDED_WEIGHT } from './semantic';

export interface SourceMatch {
  id: string;
  sourceId: string;
  /** Page title for website passages, document title for uploaded files. */
  title: string;
  kind: string;
  /** Public page address for website passages; null for private uploaded files. */
  url: string | null;
  text: string;
  score: number;
}

export interface Citation {
  title: string;
  url: string | null;
  kind: string;
}

/** Best passages from ready, Ava-enabled knowledge sources (uploaded files + crawled websites) for a question. */
export async function matchSourceChunks(question: string, limit = 4): Promise<SourceMatch[]> {
  const qTokens = Array.from(new Set(tokenize(question)));
  if (!qTokens.length) return [];
  const extra = await expandedTokens(question, qTokens);
  const chunks = await prisma.supportSourceChunk.findMany({
    where: { keywords: { hasSome: [...qTokens, ...extra] }, source: { status: 'ready', avaEnabled: true } },
    select: { id: true, text: true, url: true, keywords: true, sourceId: true, source: { select: { title: true, kind: true, sourceUrl: true } } },
    take: 400,
  });
  if (!chunks.length) return [];

  const words = question.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
  const bigrams = words.slice(1).map((w, i) => `${words[i]} ${w}`);
  const minHits = Math.min(2, qTokens.length);

  const scored = chunks
    .map((c) => {
      const kw = new Set(c.keywords);
      const own = qTokens.filter((t) => kw.has(t)).length;
      const related = extra.filter((t) => kw.has(t)).length;
      const hits = own + related * EXPANDED_WEIGHT;
      const lower = c.text.toLowerCase();
      const phrase = bigrams.filter((b) => lower.includes(b)).length;
      return { c, hits, score: hits + phrase * 1.5 + (hits / qTokens.length) * 2 };
    })
    .filter((s) => s.hits >= minHits)
    .sort((a, b) => b.score - a.score);

  const perSource = new Map<string, number>();
  const out: SourceMatch[] = [];
  for (const { c, score } of scored) {
    const n = perSource.get(c.sourceId) ?? 0;
    if (n >= 2) continue;
    perSource.set(c.sourceId, n + 1);
    const isWeb = c.source.kind === 'web';
    const firstLine = c.text.split('\n')[0]?.trim() ?? '';
    out.push({
      id: c.id,
      sourceId: c.sourceId,
      title: (isWeb && firstLine && firstLine.length <= 160 ? firstLine : c.source.title).slice(0, 160),
      kind: c.source.kind,
      url: isWeb ? c.url || c.source.sourceUrl || null : null,
      text: c.text.slice(0, 1500),
      score: Math.round(score * 10) / 10,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** A strong passage match counts like a good article match. */
export function sourceConfidence(sources: SourceMatch[]): 'high' | 'low' | 'none' {
  if (!sources.length) return 'none';
  return sources[0].score >= 5 ? 'high' : 'low';
}

/** Distinct knowledge-source ids behind the passage numbers Ava cited. */
export function citedSourceIds(sources: SourceMatch[], cited: number[]): string[] {
  return Array.from(new Set(cited.map((n) => sources[n - 1]?.sourceId).filter((id): id is string => !!id)));
}

/** Turn the passage numbers Ava cited into de-duplicated citations (max 3). */
export function citationsFor(sources: SourceMatch[], cited: number[]): Citation[] {
  const seen = new Set<string>();
  const out: Citation[] = [];
  for (const n of cited) {
    const s = sources[n - 1];
    if (!s) continue;
    const key = s.url || `file:${s.sourceId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ title: s.title, url: s.url, kind: s.kind });
    if (out.length >= 3) break;
  }
  return out;
}
