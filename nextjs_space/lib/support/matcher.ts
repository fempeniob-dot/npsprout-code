import { prisma } from '@/lib/db';
import { articlePath } from '@/lib/task-links';
import { expandedTokens, relatedPhrases, EXPANDED_WEIGHT } from './semantic';

export interface MatchedArticle {
  id: string;
  slug: string;
  title: string;
  category: string;
  body: string;
  relatedPath: string | null;
  score: number;
}

const STOP = new Set(['the', 'a', 'an', 'to', 'of', 'in', 'on', 'for', 'and', 'or', 'is', 'are', 'it', 'my', 'me', 'i', 'can', 'how', 'do', 'does', 'what', 'why', 'where', 'when', 'with', 'this', 'that', 'be', 'not', 'was', 'have', 'has', 'you', 'your', 'we', 'about', 'from', 'at', 'by', 'as', 'if', 'but', 'so', 'am', 'will', 'would', 'could', 'should', 'get', 'got', 'want', 'need', 'please', 'help', 'there', 'any', 'some', 'still', 'just', 'into', 'up']);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^-+|-+$/g, ''))
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map(stem);
}

function stem(t: string): string {
  if (t.length <= 4) return t;
  return t.replace(/(ings?|ies|ed|es|s|ly)$/, (m) => (m === 'ies' ? 'y' : ''));
}

function scoreArticle(
  qTokens: string[],
  qText: string,
  a: { title: string; keywords: string[]; body: string; category: string },
  extraTokens: string[] = [],
  extraPhrases: string[] = [],
): number {
  if (!qTokens.length && !extraTokens.length) return 0;
  const titleTokens = new Set(tokenize(a.title));
  const keywordPhrases = a.keywords.map((k) => k.toLowerCase());
  const keywordTokens = new Set(a.keywords.flatMap((k) => tokenize(k)));
  const bodyTokens = new Set(tokenize(a.body));
  let score = 0;
  // whole keyword phrase present in the question is the strongest signal
  for (const phrase of keywordPhrases) if (phrase.length > 2 && qText.includes(phrase)) score += 4;
  for (const t of qTokens) {
    if (titleTokens.has(t)) score += 3;
    if (keywordTokens.has(t)) score += 2;
    if (bodyTokens.has(t)) score += 0.5;
  }
  // meaning-based hits: words the question did not use but a related phrasing would
  for (const phrase of extraPhrases) if (phrase.length > 2 && keywordPhrases.includes(phrase)) score += 4 * EXPANDED_WEIGHT;
  for (const t of extraTokens) {
    if (titleTokens.has(t)) score += 3 * EXPANDED_WEIGHT;
    if (keywordTokens.has(t)) score += 2 * EXPANDED_WEIGHT;
    if (bodyTokens.has(t)) score += 0.5 * EXPANDED_WEIGHT;
  }
  if (qText.includes(a.category.replace('-', ' '))) score += 1;
  return score;
}

/** Top matching published articles for a question, filtered by the member's plan. */
export async function matchArticles(question: string, plan: string | null | undefined, limit = 4): Promise<MatchedArticle[]> {
  const audienceOk = ['all', plan || 'free'];
  const articles = await prisma.supportArticle.findMany({
    where: { published: true, audience: { in: audienceOk } },
    select: { id: true, slug: true, title: true, category: true, body: true, relatedPath: true, keywords: true },
  });
  const qTokens = tokenize(question);
  const qText = question.toLowerCase();
  const [extraTokens, extraPhrases] = await Promise.all([expandedTokens(question, qTokens), relatedPhrases(question)]);
  return articles
    .map((a) => ({ ...a, score: scoreArticle(qTokens, qText, a, extraTokens, extraPhrases) }))
    .filter((a) => a.score >= 3)
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map(({ keywords: _k, ...rest }) => ({ ...rest, relatedPath: articlePath(rest.relatedPath) }));
}

export type Confidence = 'high' | 'low' | 'none';

export function confidenceFor(matches: MatchedArticle[]): Confidence {
  if (!matches.length) return 'none';
  return matches[0].score >= 6 ? 'high' : 'low';
}

/** Topics that staff must handle regardless of how good the article match is. */
const HUMAN_TOPICS = /\b(refund|invoice|receipt|charged|charge|billing|payment|declined|cancel my|delete my account|close my account|locked out|can'?t (log|sign) ?in|cannot (log|sign) ?in|bug|broken|crash|error|not working|doesn'?t work|wrong (name|address|phone)|listing (is|was) (wrong|rejected|removed)|change my email)\b/i;

export function needsHuman(question: string): boolean {
  return HUMAN_TOPICS.test(question);
}
