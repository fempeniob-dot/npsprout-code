import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { sproutBuilderStageEnabled } from '@/lib/sprout-builder-stage';
import { sanitizeBuilderHtml } from '@/lib/sprout-builder-html';

export const dynamic = 'force-dynamic';
const MAX_BYTES = 1_000_000;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!sproutBuilderStageEnabled(req.headers)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (freeUserPreviewActive(session)) return NextResponse.json({ error: 'Saving is unavailable in account preview.' }, { status: 403 });
    const origin = req.headers.get('origin');
    if (origin && new URL(origin).host !== (req.headers.get('x-forwarded-host') || req.headers.get('host'))) {
      return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
    }
    const { id } = await params;
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const site = await prisma.websiteSettings.findUnique({ where: { id, userId: user.id }, select: { id: true } });
    if (!site) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (Number(req.headers.get('content-length')) > MAX_BYTES) return NextResponse.json({ error: 'Page is too large.' }, { status: 413 });
    let body;
    try {
      const raw = await req.text();
      if (Buffer.byteLength(raw, 'utf8') > MAX_BYTES) return NextResponse.json({ error: 'Page is too large.' }, { status: 413 });
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    if (typeof body?.html !== 'string') return NextResponse.json({ error: 'html must be a string' }, { status: 400 });
    const html = sanitizeBuilderHtml(body.html);
    // Empty HTML is valid: deleting the final section must also persist.
    await prisma.websiteSettings.update({ where: { id, userId: user.id }, data: { builderHtml: html } });
    return NextResponse.json({ ok: true, id, length: html.length });
  } catch (error) {
    console.error('[SproutBuilder] Save failed:', error);
    return NextResponse.json({ error: 'Unable to save. Your changes are still on the canvas.' }, { status: 500 });
  }
}
