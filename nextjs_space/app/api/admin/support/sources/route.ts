export const dynamic = 'force-dynamic';
export const maxDuration = 300;

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { generatePresignedUploadUrl, deleteFile } from '@/lib/s3';
import { MAX_SOURCE_BYTES, MAX_VIDEO_BYTES, clearStaleCrawls, isBackgroundKind, processSource, sourceKindFor, staleMsFor, startBackgroundCrawl } from '@/lib/support/sources';
import { MAX_CRAWL_PAGES, assertPublicHost, normalizeExcludePaths, normalizeStartUrl } from '@/lib/support/crawl';
import { matchSourceChunks, sourceConfidence } from '@/lib/support/source-matcher';

const listSelect = {
  id: true,
  title: true,
  fileName: true,
  contentType: true,
  kind: true,
  sizeBytes: true,
  status: true,
  error: true,
  summary: true,
  chunkCount: true,
  sourceUrl: true,
  crawlMode: true,
  maxPages: true,
  pageCount: true,
  lastCrawledAt: true,
  excludePaths: true,
  crawlStartedAt: true,
  crawlProgress: true,
  avaEnabled: true,
  autoRecrawl: true,
  createdAt: true,
  updatedAt: true,
} as const;

const USAGE_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_GAP_MATCHES = 40;

type GapCoverage = {
  coverage: 'high' | 'low' | 'none';
  passage: { sourceId: string; title: string; url: string | null; kind: string; snippet: string } | null;
};

/** Closest source passage for an unanswered member question, and how well it covers it. */
async function coverageFor(question: string): Promise<GapCoverage> {
  const [top] = await matchSourceChunks(question, 1);
  if (!top) return { coverage: 'none', passage: null };
  const lines = top.text.split('\n');
  const body = (top.kind === 'web' && lines.length > 1 ? lines.slice(1).join(' ') : top.text).replace(/\s+/g, ' ').trim();
  return {
    coverage: sourceConfidence([top]),
    passage: { sourceId: top.sourceId, title: top.title, url: top.url, kind: top.kind, snippet: body.slice(0, 280) },
  };
}

export async function GET(req: NextRequest) {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const previewId = req.nextUrl.searchParams.get('preview');
  if (previewId) {
    const src = await prisma.supportSource.findUnique({ where: { id: previewId }, select: { id: true, extractedText: true } });
    if (!src) return NextResponse.json({ error: 'Source not found' }, { status: 404 });
    return NextResponse.json({ id: src.id, text: (src.extractedText || '').slice(0, 20_000) });
  }
  await clearStaleCrawls().catch((e) => console.error('[support/sources] stale check failed', e));
  const [sources, turns] = await Promise.all([
    prisma.supportSource.findMany({ orderBy: { createdAt: 'desc' }, select: listSelect }),
    prisma.supportAiTurn.findMany({
      where: { sourceIds: { isEmpty: false }, createdAt: { gte: new Date(Date.now() - USAGE_WINDOW_MS) } },
      select: { sourceIds: true, feedback: true },
      orderBy: { createdAt: 'desc' },
      take: 5000,
    }),
  ]);
  const usage = new Map<string, { answers: number; up: number; down: number }>();
  for (const t of turns) {
    for (const id of new Set(t.sourceIds)) {
      const u = usage.get(id) ?? { answers: 0, up: 0, down: 0 };
      u.answers += 1;
      if (t.feedback === 'up') u.up += 1;
      if (t.feedback === 'down') u.down += 1;
      usage.set(id, u);
    }
  }
  return NextResponse.json({ sources: sources.map((s) => ({ ...s, usage: usage.get(s.id) ?? { answers: 0, up: 0, down: 0 } })) });
}

export async function POST(req: NextRequest) {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || '');

  if (action === 'presign') {
    const fileName = String(body?.fileName || 'source');
    const contentType = String(body?.contentType || 'application/octet-stream');
    const size = Number(body?.size || 0);
    const kind = sourceKindFor(contentType, fileName);
    if (!kind) return NextResponse.json({ error: 'Unsupported file type. Upload a PDF, text, Word, Excel/CSV, image or video file.' }, { status: 400 });
    if (kind === 'video' ? size > MAX_VIDEO_BYTES : size > MAX_SOURCE_BYTES) {
      return NextResponse.json({ error: kind === 'video' ? 'Videos must be 100 MB or smaller (about 30 minutes).' : 'Files must be 25 MB or smaller.' }, { status: 400 });
    }
    const { uploadUrl, cloud_storage_path } = await generatePresignedUploadUrl(`kb-${fileName}`, contentType, false);
    return NextResponse.json({ uploadUrl, cloud_storage_path, kind });
  }

  if (action === 'complete') {
    const cloud_storage_path = String(body?.cloud_storage_path || '');
    const fileName = String(body?.fileName || 'source');
    const contentType = String(body?.contentType || 'application/octet-stream');
    const size = Number(body?.size || 0);
    const kind = sourceKindFor(contentType, fileName);
    if (!cloud_storage_path || !kind) return NextResponse.json({ error: 'Missing file reference' }, { status: 400 });
    const title = String(body?.title || fileName.replace(/\.[^.]+$/, '')).trim().slice(0, 160) || fileName;
    const src = await prisma.supportSource.create({
      data: { title, fileName, contentType, kind, cloud_storage_path, isPublic: false, sizeBytes: size, uploadedById: admin.id },
      select: listSelect,
    });
    await logAdminAction(admin, { action: 'support.source_upload', targetType: 'SupportSource', targetId: src.id, summary: `Uploaded knowledge source "${title}" (${kind})` });
    if (kind === 'video') {
      // Audio extraction + transcription takes minutes; run it in the background and let the panel poll the row.
      await prisma.supportSource.update({ where: { id: src.id }, data: { crawlStartedAt: new Date(), crawlProgress: 1 } });
      startBackgroundCrawl(src.id);
      const started = await prisma.supportSource.findUnique({ where: { id: src.id }, select: listSelect });
      return NextResponse.json({ source: started, started: true });
    }
    await processSource(src.id);
    const fresh = await prisma.supportSource.findUnique({ where: { id: src.id }, select: listSelect });
    return NextResponse.json({ source: fresh });
  }

  if (action === 'crawl') {
    const mode = body?.mode === 'site' ? 'site' : 'page';
    const maxPages = mode === 'site' ? Math.min(MAX_CRAWL_PAGES, Math.max(1, Math.round(Number(body?.maxPages) || 25))) : 1;
    const excludePaths = mode === 'site' ? normalizeExcludePaths(body?.excludePaths) : [];
    let url: URL;
    try {
      url = normalizeStartUrl(String(body?.url || ''));
      await assertPublicHost(url.hostname);
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : 'That address cannot be crawled.' }, { status: 400 });
    }
    const href = url.toString();
    const alt = href.endsWith('/') ? href.slice(0, -1) : `${href}/`;
    const existing = await prisma.supportSource.findFirst({ where: { kind: 'web', sourceUrl: { in: [href, alt] } }, select: { id: true } });
    if (existing) return NextResponse.json({ error: 'This website is already in your sources — use Re-crawl on it instead.', existingId: existing.id }, { status: 409 });
    const title = `${url.host}${url.pathname === '/' ? '' : url.pathname}`.slice(0, 160);
    const src = await prisma.supportSource.create({
      data: {
        title, fileName: href, contentType: 'text/html', kind: 'web', cloud_storage_path: null, isPublic: false, sizeBytes: 0,
        sourceUrl: href, crawlMode: mode, maxPages, excludePaths, uploadedById: admin.id, crawlStartedAt: new Date(), crawlProgress: 0,
      },
      select: listSelect,
    });
    await logAdminAction(admin, {
      action: 'support.source_crawl', targetType: 'SupportSource', targetId: src.id,
      summary: `Added website source ${href} (${mode === 'site' ? `whole site, up to ${maxPages} pages${excludePaths.length ? `, skipping ${excludePaths.join(', ')}` : ''}` : 'single page'})`,
    });
    // The crawl runs in the background; the panel polls the list for progress until the row is ready or failed.
    startBackgroundCrawl(src.id);
    return NextResponse.json({ source: src, started: true });
  }

  if (action === 'crawl_settings') {
    const id = String(body?.id || '');
    const existing = await prisma.supportSource.findUnique({ where: { id }, select: { kind: true, title: true, crawlMode: true } });
    if (!existing) return NextResponse.json({ error: 'Source not found' }, { status: 404 });
    if (existing.kind !== 'web') return NextResponse.json({ error: 'Only website sources have crawl settings.' }, { status: 400 });
    const maxPages = existing.crawlMode === 'site' ? Math.min(MAX_CRAWL_PAGES, Math.max(1, Math.round(Number(body?.maxPages) || 25))) : 1;
    const excludePaths = existing.crawlMode === 'site' ? normalizeExcludePaths(body?.excludePaths) : [];
    const src = await prisma.supportSource.update({ where: { id }, data: { maxPages, excludePaths }, select: listSelect });
    await logAdminAction(admin, { action: 'support.source_crawl_settings', targetType: 'SupportSource', targetId: id, summary: `Crawl settings for "${existing.title}": up to ${maxPages} pages${excludePaths.length ? `, skipping ${excludePaths.join(', ')}` : ''}` });
    return NextResponse.json({ source: src });
  }

  if (action === 'match_gaps') {
    const raw: unknown[] = Array.isArray(body?.items) ? body.items : [];
    const items = raw
      .map((i) => ({ id: String((i as { id?: unknown })?.id || ''), question: String((i as { question?: unknown })?.question || '').slice(0, 500) }))
      .filter((i) => i.id && i.question.trim())
      .slice(0, MAX_GAP_MATCHES);
    const unique = Array.from(new Set(items.map((i) => i.question.trim().toLowerCase())));
    const byQuestion = new Map<string, GapCoverage>();
    for (let i = 0; i < unique.length; i += 4) {
      const batch = unique.slice(i, i + 4);
      const results = await Promise.all(batch.map((q) => coverageFor(q).catch(() => ({ coverage: 'none', passage: null }) as GapCoverage)));
      batch.forEach((q, k) => byQuestion.set(q, results[k]));
    }
    const matches: Record<string, GapCoverage> = {};
    for (const i of items) matches[i.id] = byQuestion.get(i.question.trim().toLowerCase()) ?? { coverage: 'none', passage: null };
    return NextResponse.json({ matches });
  }

  if (action === 'reprocess') {
    const id = String(body?.id || '');
    const src = await prisma.supportSource.findUnique({ where: { id }, select: { id: true, kind: true, crawlStartedAt: true } });
    if (!src) return NextResponse.json({ error: 'Source not found' }, { status: 404 });
    if (isBackgroundKind(src.kind)) {
      if (src.crawlStartedAt && Date.now() - src.crawlStartedAt.getTime() < staleMsFor(src.kind)) {
        return NextResponse.json({ error: src.kind === 'video' ? 'This video is being transcribed right now — wait for it to finish.' : 'This website is being crawled right now — wait for it to finish.' }, { status: 409 });
      }
      await prisma.supportSource.update({ where: { id }, data: { crawlStartedAt: new Date(), crawlProgress: src.kind === 'video' ? 1 : 0 } });
      startBackgroundCrawl(id);
      const fresh = await prisma.supportSource.findUnique({ where: { id }, select: listSelect });
      return NextResponse.json({ source: fresh, started: true });
    }
    await processSource(id);
    const fresh = await prisma.supportSource.findUnique({ where: { id }, select: listSelect });
    return NextResponse.json({ source: fresh });
  }

  if (action === 'set_ava' || action === 'set_auto') {
    const id = String(body?.id || '');
    const enabled = !!body?.enabled;
    const existing = await prisma.supportSource.findUnique({ where: { id }, select: { kind: true, title: true } });
    if (!existing) return NextResponse.json({ error: 'Source not found' }, { status: 404 });
    if (action === 'set_auto' && existing.kind !== 'web') return NextResponse.json({ error: 'Only website sources can re-crawl automatically.' }, { status: 400 });
    const src = await prisma.supportSource.update({
      where: { id },
      data: action === 'set_ava' ? { avaEnabled: enabled } : { autoRecrawl: enabled },
      select: listSelect,
    });
    await logAdminAction(admin, {
      action: action === 'set_ava' ? 'support.source_ava' : 'support.source_auto',
      targetType: 'SupportSource',
      targetId: id,
      summary: action === 'set_ava' ? `${enabled ? 'Enabled' : 'Disabled'} Ava answers from "${existing.title}"` : `${enabled ? 'Turned on' : 'Turned off'} weekly re-crawl for "${existing.title}"`,
    });
    return NextResponse.json({ source: src });
  }

  if (action === 'rename') {
    const id = String(body?.id || '');
    const title = String(body?.title || '').trim().slice(0, 160);
    if (!id || !title) return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    const src = await prisma.supportSource.update({ where: { id }, data: { title }, select: listSelect });
    return NextResponse.json({ source: src });
  }

  if (action === 'delete') {
    const id = String(body?.id || '');
    const src = await prisma.supportSource.findUnique({ where: { id } });
    if (!src) return NextResponse.json({ error: 'Source not found' }, { status: 404 });
    if (src.cloud_storage_path) {
      try {
        await deleteFile(src.cloud_storage_path);
      } catch (e) {
        console.error('[support/sources] storage delete failed', e);
      }
    }
    await prisma.supportSource.delete({ where: { id } });
    await logAdminAction(admin, { action: 'support.source_delete', targetType: 'SupportSource', targetId: id, summary: `Deleted knowledge source "${src.title}"` });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
