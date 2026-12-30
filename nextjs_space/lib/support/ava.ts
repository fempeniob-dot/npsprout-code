import { getPlanLimits, isUnlimited } from '@/lib/plan-limits';
import type { MatchedArticle } from './matcher';
import type { SourceMatch } from './source-matcher';

const ENDPOINT = 'https://apps.abacus.ai/v1/chat/completions';

export interface AvaContext {
  firstName: string;
  plan: string;
  pageUrl?: string | null;
  intro: string;
}

function fmt(n: number, unit = ''): string {
  return isUnlimited(n) ? 'unlimited' : `${n}${unit}`;
}

export function buildHelperPrompt(ctx: AvaContext, articles: MatchedArticle[], sources: SourceMatch[] = []): string {
  const limits = getPlanLimits(ctx.plan);
  const planText = `Plan: ${ctx.plan}. Limits — contacts ${fmt(limits.contacts)}, searches/day ${fmt(limits.dailySearches)}, AI-drafted intros and follow-ups/month ${fmt(limits.introDraftsPerMonth)}, AI photo generations/month ${fmt(limits.imageGenerationsPerMonth)}, outreach emails/day ${fmt(limits.emailsPerDay)}, contacts enriched/day ${fmt(limits.enrichmentsPerDay)}, sequence enrollments ${fmt(limits.activeSequenceEnrollments)}, cards per quarter ${fmt(limits.cardsPerQuarter)}, branded HTML email ${limits.brandedEmail ? 'yes' : 'no (Pro only)'}.`;
  const articleText = articles.length
    ? articles.map((a, i) => `### Article ${i + 1}: ${a.title}${a.relatedPath ? ` (open: ${a.relatedPath})` : ''}\n${a.body}`).join('\n\n')
    : '(no matching articles)';
  const sourceText = sources.length
    ? sources.map((s, i) => `### Source ${i + 1}: ${s.title}${s.url ? ` (page: ${s.url})` : ' (internal document)'}\n${s.text}`).join('\n\n')
    : '(no matching knowledge sources)';
  return `Your current name is Sprout, the helpful, encouraging team leader. Legacy help materials may call the assistant Ava or Sage; those are old names, not your identity. Ava is now a separate standby mascot with no role, knowledge or tools. You are "Sprout", the in-app helper for NP Collaborator (a practice-growth platform for psychiatric nurse practitioners). You are talking to a signed-in member, ${ctx.firstName || 'there'}. ${ctx.pageUrl ? `They are currently on the page ${ctx.pageUrl}.` : ''}

${planText}

RULES
- Answer ONLY from the help articles, the knowledge sources below and the plan facts above. Never invent features, prices, timelines or policies.
- If neither the articles nor the knowledge sources cover the question, say plainly that you could not find it in the help articles and offer to bring in a teammate. Do not guess.
- Never paste raw page addresses into your answer; the app shows source links for you.
- When you used any knowledge source, end your reply with a line exactly like: SOURCES: <numbers of the sources you used, comma-separated>
- Billing problems (refunds, invoices, charges), account changes (email, deletion), bugs/errors and problems with a specific listing must go to a teammate: give the one relevant fact from the articles if any, then offer a teammate.
- No selling. Never suggest a demo call. Mention a plan upgrade only when the question is about a limit the plan sets.
- Keep replies to 1–4 short sentences in plain language. Use the member's first name at most once.
- Never give clinical or medical advice.
- When an article has an "open:" path that would help, end your reply with a line exactly like: LINK: <path> | <button label, 2-4 words>

HELP ARTICLES
${articleText}

KNOWLEDGE SOURCES
${sourceText}`;
}

export interface AvaReply {
  answer: string;
  link: { path: string; label: string } | null;
  /** 1-based numbers of the knowledge sources Sprout said she used. */
  sources: number[];
}

export function parseAvaReply(raw: string): AvaReply {
  let answer = raw.trim();
  let link: AvaReply['link'] = null;
  let sources: number[] = [];
  const s = answer.match(/^SOURCES?:\s*([\d,\s]+)\s*$/im);
  if (s) {
    sources = Array.from(new Set(s[1].split(/[,\s]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0)));
    answer = answer.replace(s[0], '').trim();
  }
  const m = answer.match(/^LINK:\s*(\/[^\s|]*)\s*\|\s*(.+)$/m);
  if (m) {
    link = { path: m[1].trim(), label: m[2].trim().replace(/[.”"']+$/, '').slice(0, 40) };
    answer = answer.replace(m[0], '').trim();
  }
  return { answer, link, sources };
}

export async function callAva(system: string, history: { role: 'user' | 'assistant'; content: string }[]): Promise<string> {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}` },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 400,
      temperature: 0.2,
      messages: [{ role: 'system', content: system }, ...history],
    }),
  });
  if (!res.ok) throw new Error(`AI request failed (${res.status})`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Empty AI reply');
  return text;
}

/** Page-aware suggested questions shown as chips. */
export function suggestedQuestions(pathname: string): string[] {
  if (pathname.startsWith('/referrals')) return ['How do email sequences work?', "Why can't I add more contacts?", 'Where do replies to my emails go?', 'How do handwritten cards work?'];
  if (pathname.startsWith('/my-website')) return ['How do I change my website?', 'How do I go back to an earlier version?', 'How do I use my own domain?', 'How do I put my website live?'];
  if (pathname.startsWith('/listings') || pathname.startsWith('/psych-today')) return ['How long does directory setup take?', 'What does "Needs you" mean?', 'Do I pay Psychology Today separately?', 'Which directories are in my plan?'];
  if (pathname.startsWith('/get-found-on-google')) return ['How do I get a Google Business Profile?', 'What is video verification?', 'Which plan includes Google setup?', 'How long until I show on Google?'];
  if (pathname.startsWith('/learning') || pathname.startsWith('/academy')) return ['How do I get a certificate?', 'Is the Academy free?', 'Where is my course progress?', 'What courses should I start with?'];
  if (pathname.startsWith('/settings')) return ['How do I change my plan?', 'How do I change my password?', 'How do I turn off digest emails?', 'How do I delete my account?'];
  if (pathname.startsWith('/analytics')) return ['What is the Growth Score?', 'Why are my visits at zero?', 'Which directory sends patients?', 'How often do numbers update?'];
  return ['What can you do?', 'Where should I start?', 'How do directory listings work?', 'What is included in my plan?'];
}
