export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { SUPPORT_CATEGORIES } from '@/lib/support/articles-seed';
import { ensureSeedArticles } from '@/lib/support/seed';
import { matchArticles, confidenceFor, needsHuman } from '@/lib/support/matcher';
import { buildHelperPrompt, callAva, parseAvaReply } from '@/lib/support/ava';
import { matchSourceChunks, sourceConfidence, citationsFor, type Citation } from '@/lib/support/source-matcher';
import { getSupportSettings } from '@/lib/support/settings';
import { cleanBody } from '@/lib/support/shared';
import { teamName } from '@/lib/listings/auto-assign';

const ARTICLE_SELECT = { id: true, slug: true, title: true, category: true, body: true, keywords: true, relatedPath: true, audience: true, published: true, source: true, helpfulCount: true, notHelpfulCount: true, updatedAt: true } as const;

function slugify(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'article';
}

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  let slug = base;
  for (let i = 2; ; i += 1) {
    const hit = await prisma.supportArticle.findUnique({ where: { slug }, select: { id: true } });
    if (!hit || hit.id === excludeId) return slug;
    slug = `${base}-${i}`;
  }
}

/** GET /api/admin/support/articles — every article (drafts included) + categories + counts. */
export async function GET() {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const [articles, turns] = await Promise.all([
    prisma.supportArticle.findMany({ select: ARTICLE_SELECT, orderBy: [{ category: 'asc' }, { title: 'asc' }] }),
    prisma.supportAiTurn.findMany({
      where: { OR: [{ feedback: 'down' }, { confidence: 'none' }] },
      select: { id: true, question: true, answer: true, confidence: true, feedback: true, pageUrl: true, createdAt: true, user: { select: { name: true, firstName: true, lastName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ]);
  return NextResponse.json({
    categories: SUPPORT_CATEGORIES,
    articles: articles.map((a) => ({ ...a, updatedAt: a.updatedAt.toISOString() })),
    gaps: turns.map((t) => ({ id: t.id, question: t.question, answer: t.answer, confidence: t.confidence, feedback: t.feedback, pageUrl: t.pageUrl, createdAt: t.createdAt.toISOString(), member: teamName(t.user) })),
  });
}

/** POST /api/admin/support/articles — create | update | publish | delete | generate_drafts | test */
export async function POST(req: Request) {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action ?? '');

  if (action === 'generate_drafts') {
    const created = await ensureSeedArticles({ asDrafts: true });
    await logAdminAction(admin, { action: 'support.article', targetType: 'support_article', summary: `generated ${created} starter article draft(s)` });
    return NextResponse.json({ ok: true, created });
  }

  if (action === 'test') {
    const question = cleanBody(body?.question, 500);
    if (!question) return NextResponse.json({ error: 'Type a question first' }, { status: 400 });
    const plan = typeof body?.plan === 'string' ? body.plan : 'free';
    const [matches, sources, settings] = await Promise.all([matchArticles(question, plan), matchSourceChunks(question).catch(() => []), getSupportSettings()]);
    const articleConf = confidenceFor(matches);
    const srcConf = sourceConfidence(sources);
    const rank = { none: 0, low: 1, high: 2 } as const;
    const confidence = rank[srcConf] > rank[articleConf] ? srcConf : articleConf;
    let answer = '';
    let link: { path: string; label: string } | null = null;
    let citations: Citation[] = [];
    try {
      const raw = await callAva(buildHelperPrompt({ firstName: 'Test', plan, intro: settings.avaIntro }, matches, sources), [{ role: 'user', content: question }]);
      const parsed = parseAvaReply(raw);
      answer = parsed.answer;
      link = parsed.link;
      citations = citationsFor(sources, parsed.sources);
      if (!citations.length && !matches.length && srcConf === 'high' && !/could(?: not|n'?t) find/i.test(answer)) citations = citationsFor(sources, [1]);
    } catch (e) {
      answer = `AI request failed: ${e instanceof Error ? e.message : 'unknown error'}`;
    }
    return NextResponse.json({
      answer, link, confidence, needsHuman: needsHuman(question), citations,
      matches: matches.map((m) => ({ id: m.id, title: m.title, score: m.score })),
      sourceMatches: sources.map((s) => ({ title: s.title, url: s.url, score: s.score })),
    });
  }

  if (action === 'create' || action === 'update') {
    const title = cleanBody(body?.title, 120);
    const text = cleanBody(body?.body, 6000);
    const category = SUPPORT_CATEGORIES.some((c) => c.id === body?.category) ? String(body.category) : 'troubleshooting';
    const keywords = Array.isArray(body?.keywords) ? body.keywords.map((k: unknown) => String(k).trim().toLowerCase()).filter(Boolean).slice(0, 20) : typeof body?.keywords === 'string' ? body.keywords.split(',').map((k: string) => k.trim().toLowerCase()).filter(Boolean).slice(0, 20) : [];
    const relatedPath = typeof body?.relatedPath === 'string' && body.relatedPath.startsWith('/') ? body.relatedPath.slice(0, 120) : null;
    const audience = ['all', 'free', 'starter', 'pro'].includes(body?.audience) ? String(body.audience) : 'all';
    const published = body?.published === undefined ? undefined : !!body.published;
    if (!title || !text) return NextResponse.json({ error: 'Title and body are required' }, { status: 400 });
    if (action === 'create') {
      const a = await prisma.supportArticle.create({ data: { slug: await uniqueSlug(slugify(title)), title, body: text, category, keywords, relatedPath, audience, published: published ?? true, source: 'manual' }, select: ARTICLE_SELECT });
      await logAdminAction(admin, { action: 'support.article', targetType: 'support_article', targetId: a.id, summary: `created help article "${title}"` });
      return NextResponse.json({ ok: true, article: { ...a, updatedAt: a.updatedAt.toISOString() } });
    }
    const id = String(body?.id ?? '');
    const a = await prisma.supportArticle.update({ where: { id }, data: { title, body: text, category, keywords, relatedPath, audience, ...(published === undefined ? {} : { published }) }, select: ARTICLE_SELECT }).catch(() => null);
    if (!a) return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    await logAdminAction(admin, { action: 'support.article', targetType: 'support_article', targetId: a.id, summary: `updated help article "${title}"` });
    return NextResponse.json({ ok: true, article: { ...a, updatedAt: a.updatedAt.toISOString() } });
  }

  if (action === 'publish') {
    const id = String(body?.id ?? '');
    const published = !!body?.published;
    const a = await prisma.supportArticle.update({ where: { id }, data: { published }, select: { id: true, title: true } }).catch(() => null);
    if (!a) return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    await logAdminAction(admin, { action: 'support.article', targetType: 'support_article', targetId: a.id, summary: `${published ? 'published' : 'unpublished'} help article "${a.title}"` });
    return NextResponse.json({ ok: true });
  }

  if (action === 'delete') {
    const id = String(body?.id ?? '');
    const a = await prisma.supportArticle.delete({ where: { id }, select: { id: true, title: true } }).catch(() => null);
    if (!a) return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    await logAdminAction(admin, { action: 'support.article', targetType: 'support_article', targetId: a.id, summary: `deleted help article "${a.title}"` });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
