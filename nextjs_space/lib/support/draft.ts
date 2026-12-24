import { prisma } from '@/lib/db';
import { confidenceFor, matchArticles, type MatchedArticle } from './matcher';
import { matchSourceChunks, sourceConfidence, type SourceMatch } from './source-matcher';
import { getPlanLimits, isUnlimited } from '@/lib/plan-limits';

const ENDPOINT = 'https://apps.abacus.ai/v1/chat/completions';

export interface DraftBasis {
  type: 'article' | 'source';
  title: string;
  url: string | null;
  kind?: string;
}

export interface DraftResult {
  draft: string;
  basis: DraftBasis[];
  /** 'high' = grounded in a strong match; 'low' = weak matches; 'none' = nothing matched (draft asks for details instead). */
  coverage: 'high' | 'low' | 'none';
  question: string;
}

function fmt(n: number, unit = ''): string {
  return isUnlimited(n) ? 'unlimited' : `${n}${unit}`;
}

function buildPrompt(agentName: string, memberFirst: string, plan: string, pageUrl: string | null, articles: MatchedArticle[], sources: SourceMatch[]): string {
  const limits = getPlanLimits(plan);
  const planText = `Member's plan: ${plan}. Limits — contacts ${fmt(limits.contacts)}, searches/day ${fmt(limits.dailySearches)}, AI-drafted intros and follow-ups/month ${fmt(limits.introDraftsPerMonth)}, AI photo generations/month ${fmt(limits.imageGenerationsPerMonth)}, outreach emails/day ${fmt(limits.emailsPerDay)}, contacts enriched/day ${fmt(limits.enrichmentsPerDay)}, sequence enrollments ${fmt(limits.activeSequenceEnrollments)}, cards per quarter ${fmt(limits.cardsPerQuarter)}, branded HTML email ${limits.brandedEmail ? 'yes' : 'no (Pro only)'}.`;
  const articleText = articles.length
    ? articles.map((a, i) => `### Article ${i + 1}: ${a.title}${a.relatedPath ? ` (page: ${a.relatedPath})` : ''}\n${a.body}`).join('\n\n')
    : '(no matching articles)';
  const sourceText = sources.length
    ? sources.map((s, i) => `### Source ${i + 1}: ${s.title}${s.url ? ` (page: ${s.url})` : ' (internal document)'}\n${s.text}`).join('\n\n')
    : '(no matching knowledge sources)';
  return `You write reply drafts for ${agentName}, a human support teammate at NP Collaborator (a practice-growth platform for psychiatric nurse practitioners). The teammate will review and edit the draft before sending it to the member, ${memberFirst || 'the member'}.${pageUrl ? ` The member opened the chat from the page ${pageUrl}.` : ''}

${planText}

RULES
- Write the reply in the teammate's voice (first person, warm, plain language, no corporate filler). 2–5 short sentences. Use the member's first name at most once. No greeting line like "Hi X," — start with the answer.
- Use ONLY the help articles, knowledge sources and plan facts below. Never invent features, prices, timelines, policies or promises.
- If nothing below answers the question, write a short reply that acknowledges the question and asks the one or two details the teammate would need to help (do not guess an answer).
- Address the member's LATEST message; use earlier messages only for context.
- When a page address from an article or source would help, include it once on its own line at the end.
- No selling, no demo calls, no clinical or medical advice.
- Output only the reply text — no labels, no quotes, no markdown headings.

HELP ARTICLES
${articleText}

KNOWLEDGE SOURCES
${sourceText}`;
}

async function callDraft(system: string, history: { role: 'user' | 'assistant'; content: string }[]): Promise<string> {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}` },
    body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 450, temperature: 0.2, messages: [{ role: 'system', content: system }, ...history] }),
  });
  if (!res.ok) throw new Error(`AI request failed (${res.status})`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Empty AI reply');
  return text.trim().replace(/^["“”']+|["“”']+$/g, '').trim();
}

/** Draft a reply for the member's latest message in a support conversation, grounded in help articles + knowledge sources. */
export async function draftAgentReply(conversationId: string, agentName: string): Promise<DraftResult> {
  const conv = await prisma.supportConversation.findUnique({
    where: { id: conversationId },
    select: {
      subject: true,
      pageUrl: true,
      avaTranscript: true,
      user: { select: { firstName: true, name: true, plan: true } },
      messages: { where: { isInternalNote: false, senderType: { in: ['member', 'agent'] } }, orderBy: { createdAt: 'desc' }, take: 12, select: { senderType: true, body: true } },
    },
  });
  if (!conv) throw new Error('Conversation not found');
  const msgs = conv.messages.slice().reverse();
  const history: { role: 'user' | 'assistant'; content: string }[] = msgs.map((m) => ({ role: m.senderType === 'agent' ? 'assistant' : 'user', content: m.body }));
  // Fall back to what the member asked Ava (or the subject) when the human thread has no member message yet.
  const lastMember = [...msgs].reverse().find((m) => m.senderType === 'member')?.body;
  const avaUser = ((conv.avaTranscript as { role: string; content: string }[] | null) ?? []).filter((t) => t.role === 'user').map((t) => t.content);
  const question = (lastMember || avaUser[avaUser.length - 1] || conv.subject || '').trim();
  if (!question) throw new Error('Nothing to reply to yet');
  if (!history.length || history[history.length - 1].role !== 'user') history.push({ role: 'user', content: question });

  const [articles, sources] = await Promise.all([matchArticles(question, conv.user.plan), matchSourceChunks(question, 4)]);
  const memberFirst = conv.user.firstName || conv.user.name?.split(' ')[0] || '';
  const system = buildPrompt(agentName, memberFirst, conv.user.plan, conv.pageUrl, articles, sources);
  const draft = await callDraft(system, history);

  const basis: DraftBasis[] = [
    ...articles.map((a) => ({ type: 'article' as const, title: a.title, url: a.relatedPath })),
    ...Array.from(new Map(sources.map((s) => [s.sourceId, s])).values()).map((s) => ({ type: 'source' as const, title: s.title, url: s.url, kind: s.kind })),
  ].slice(0, 5);
  const ca = confidenceFor(articles);
  const cs = sourceConfidence(sources);
  const coverage: DraftResult['coverage'] = ca === 'high' || cs === 'high' ? 'high' : ca === 'none' && cs === 'none' ? 'none' : 'low';
  return { draft, basis, coverage, question };
}
