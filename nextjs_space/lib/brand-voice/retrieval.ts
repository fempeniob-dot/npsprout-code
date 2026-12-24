// Knowledge retrieval for one agent. The AI gateway has no embeddings endpoint, so ranking is lexical
// (BM25 over stemmed tokens). Small knowledge bases (typical for one practice) are passed in full so
// the model can match synonyms; large ones are cut to the top-ranked chunks. Always scoped by agentId.
import { prisma } from '@/lib/db';
import { tokenize } from '@/lib/support/matcher';

export interface RetrievedChunk { id: string; sourceId: string; title: string; content: string; score: number; coverage: number }
export interface RetrievedExample { id: string; question: string; answer: string; score: number }
export interface Retrieval { chunks: RetrievedChunk[]; examples: RetrievedExample[]; totalChunks: number; lexicalHits: number; fullContext: boolean }

export const FULL_CONTEXT_CHARS = 14000;
const TOP_K = 6;
const K1 = 1.2;
const B = 0.75;

export function tokensFor(text: string): string[] {
  return Array.from(new Set(tokenize(text))).slice(0, 400);
}

/** BM25 score of each doc for the query; also returns the share of distinct query tokens each doc covers. */
export function rankBm25<T extends { tokens: string[] }>(queryTokens: string[], docs: T[], totalDocs = docs.length): { doc: T; score: number; coverage: number }[] {
  const q = Array.from(new Set(queryTokens));
  if (!q.length || !docs.length) return docs.map((doc) => ({ doc, score: 0, coverage: 0 }));
  const sets = docs.map((d) => new Set(d.tokens));
  const avgdl = docs.reduce((s, d) => s + d.tokens.length, 0) / docs.length || 1;
  const df = new Map(q.map((t) => [t, sets.filter((s) => s.has(t)).length]));
  const N = Math.max(totalDocs, docs.length);
  return docs.map((doc, i) => {
    let score = 0; let hits = 0;
    for (const t of q) {
      if (!sets[i].has(t)) continue;
      hits++;
      const n = df.get(t) || 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      const tf = doc.tokens.filter((x) => x === t).length || 1;
      score += idf * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * doc.tokens.length) / avgdl)));
    }
    return { doc, score, coverage: hits / q.length };
  }).sort((a, b) => b.score - a.score);
}

export async function retrieve(agentId: string, query: string): Promise<Retrieval> {
  const q = tokensFor(query);
  const [all, examples] = await Promise.all([
    prisma.brandVoiceChunk.findMany({
      where: { agentId, source: { status: 'ready' } },
      select: { id: true, sourceId: true, content: true, tokens: true, source: { select: { title: true } } },
      take: 3000,
    }),
    prisma.brandVoiceExample.findMany({ where: { agentId }, select: { id: true, question: true, answer: true }, take: 300 }),
  ]);
  const ranked = rankBm25(q, all.map((c) => ({ ...c, tokens: c.tokens })));
  const lexicalHits = ranked.filter((r) => r.score > 0 && r.coverage >= 0.3).length;
  const totalChars = all.reduce((s, c) => s + c.content.length, 0);
  const fullContext = totalChars <= FULL_CONTEXT_CHARS;
  const picked = fullContext ? ranked : ranked.filter((r) => r.score > 0 && r.coverage >= 0.3).slice(0, TOP_K);
  const exRanked = rankBm25(q, examples.map((e) => ({ ...e, tokens: tokensFor(e.question) })))
    .filter((r) => r.score > 0).slice(0, 3);
  return {
    chunks: picked.map((r) => ({ id: r.doc.id, sourceId: r.doc.sourceId, title: r.doc.source.title, content: r.doc.content, score: Number(r.score.toFixed(3)), coverage: Number(r.coverage.toFixed(2)) })),
    examples: exRanked.map((r) => ({ id: r.doc.id, question: r.doc.question, answer: r.doc.answer, score: Number(r.score.toFixed(3)) })),
    totalChunks: all.length,
    lexicalHits,
    fullContext,
  };
}
