export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { matchArticles, confidenceFor, needsHuman } from '@/lib/support/matcher';
import { buildHelperPrompt, callAva, parseAvaReply } from '@/lib/support/ava';
import { matchSourceChunks, sourceConfidence, citationsFor, citedSourceIds, type Citation } from '@/lib/support/source-matcher';
import { getSupportSettings } from '@/lib/support/settings';
import { allowMessage, cleanBody } from '@/lib/support/shared';
import { askChatnode, chatnodeSession, chatnodeStatus, maySendToChatnode, CHATNODE_SENSITIVE_NOTICE } from '@/lib/support/chatnode';

/** POST /api/support/ask — Ava (helper mode) for signed-in members. */
export async function POST(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  if (!allowMessage(`ask:${userId}`)) return NextResponse.json({ error: 'Too many questions at once — give me a moment.' }, { status: 429 });

  const body = await req.json().catch(() => ({}));
  const question = cleanBody(body?.question, 1000);
  if (!question) return NextResponse.json({ error: 'Ask me something first' }, { status: 400 });
  const pageUrl = typeof body?.pageUrl === 'string' ? body.pageUrl.slice(0, 200) : null;
  const history: { role: 'user' | 'assistant'; content: string }[] = Array.isArray(body?.history)
    ? body.history
        .filter((h: { role?: string; content?: string }) => (h?.role === 'user' || h?.role === 'assistant') && typeof h?.content === 'string')
        .slice(-6)
        .map((h: { role: 'user' | 'assistant'; content: string }) => ({ role: h.role, content: h.content.slice(0, 1200) }))
    : [];

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { firstName: true, name: true, plan: true } });
  if (!user) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const firstName = user.firstName || user.name?.split(' ')[0] || '';

  // Last thumbs-down from this member makes Ava offer a human on the next reply.
  const lastTurn = await prisma.supportAiTurn.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' }, select: { feedback: true, createdAt: true } });
  const recentThumbsDown = !!lastTurn && lastTurn.feedback === 'down' && Date.now() - lastTurn.createdAt.getTime() < 30 * 60_000;

  let providerNotice: string | undefined;
  if (chatnodeStatus().provider === 'chatnode') {
    if (body.chatnodeConsent !== true) return NextResponse.json({ error: 'Please agree to the ChatNode product-help notice before sending.' }, { status: 400 });
    if (!maySendToChatnode(question)) return NextResponse.json({ error: CHATNODE_SENSITIVE_NOTICE }, { status: 400 });
    try {
      const chatSession = chatnodeSession(req, userId);
      // No profile fields, old transcripts, local knowledge or client-supplied session IDs leave the app.
      const result = await askChatnode(question, chatSession.id);
      const turn = await prisma.supportAiTurn.create({
        data: { userId, question, answer: result.answer, articleIds: [], sourceIds: [], confidence: 'low', pageUrl },
        select: { id: true },
      });
      const response = NextResponse.json({ turnId: turn.id, answer: result.answer, link: null, confidence: 'low', offerHuman: true, articles: [], citations: result.citations, provider: 'chatnode' });
      response.cookies.set(chatSession.cookie);
      return response;
    } catch {
      console.error('[support/ask] ChatNode unavailable; using built-in support');
      providerNotice = 'ChatNode is unavailable. This answer uses our existing help system; Talk to a human is still available.';
    }
  }

  const [matches, sources, settings] = await Promise.all([
    matchArticles(question, user.plan),
    matchSourceChunks(question).catch((e) => {
      console.error('[support/ask] source match failed', e);
      return [];
    }),
    getSupportSettings(),
  ]);
  const articleConf = confidenceFor(matches);
  const srcConf = sourceConfidence(sources);
  const rank = { none: 0, low: 1, high: 2 } as const;
  const confidence = rank[srcConf] > rank[articleConf] ? srcConf : articleConf;
  const human = needsHuman(question);

  let answer = '';
  let link: { path: string; label: string } | null = null;
  let citations: Citation[] = [];
  let cited: number[] = [];
  try {
    const system = buildHelperPrompt({ firstName, plan: user.plan, pageUrl, intro: settings.avaIntro }, matches, sources);
    const raw = await callAva(system, [...history, { role: 'user', content: question }]);
    const parsed = parseAvaReply(raw);
    answer = parsed.answer;
    link = parsed.link;
    cited = parsed.sources;
    citations = citationsFor(sources, cited);
    if (!citations.length && !matches.length && srcConf === 'high' && !/could(?: not|n'?t) find/i.test(answer)) {
      cited = [1];
      citations = citationsFor(sources, cited);
    }
  } catch (e) {
    console.error('[support/ask]', e);
    answer = "I couldn't reach my help articles just now. Tap Talk to a human and a teammate will pick this up.";
  }
  if (!link && matches[0]?.relatedPath && confidence === 'high') {
    link = { path: matches[0].relatedPath, label: `Open ${matches[0].title.split(' ').slice(0, 3).join(' ')}` };
  }

  const turn = await prisma.supportAiTurn.create({
    data: { userId, question, answer, articleIds: matches.map((m) => m.id), sourceIds: citedSourceIds(sources, cited), confidence, pageUrl },
    select: { id: true },
  });

  return NextResponse.json({
    turnId: turn.id,
    answer,
    link,
    confidence,
    offerHuman: !!providerNotice || confidence === 'none' || human || recentThumbsDown,
    provider: providerNotice ? 'builtin-fallback' : 'builtin',
    providerNotice,
    articles: matches.map((m) => ({ id: m.id, title: m.title })),
    citations,
  });
}
