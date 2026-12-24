import { NextResponse, after } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { bad } from '@/lib/brand-voice/admin';
import { processSource } from '@/lib/brand-voice/ingest';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

type Ctx = { params: Promise<{ id: string; sourceId: string }> };

async function load(id: string, sourceId: string) {
  const source = await prisma.brandVoiceSource.findUnique({ where: { id: sourceId }, select: { id: true, agentId: true, kind: true, title: true, origin: true, content: true, status: true } });
  return source && source.agentId === id ? source : null;
}

/** Returns the stored text so an admin can check what the agent learned. */
export async function GET(_req: Request, { params }: Ctx) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id, sourceId } = await params;
  const source = await load(id, sourceId);
  if (!source) return bad('Source not found', 404);
  return NextResponse.json({ source: { ...source, content: source.content.slice(0, 50000) } });
}

/** Re-reads the source (re-crawls web pages, re-chunks text). */
export async function POST(_req: Request, { params }: Ctx) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id, sourceId } = await params;
  const source = await load(id, sourceId);
  if (!source) return bad('Source not found', 404);
  await prisma.brandVoiceSource.update({ where: { id: source.id }, data: { status: 'processing', error: null } });
  if (source.kind === 'url' || source.kind === 'site') {
    after(() => processSource(source.id));
    return NextResponse.json({ status: 'processing' }, { status: 202 });
  }
  const result = await processSource(source.id);
  return NextResponse.json(result, { status: result.ok ? 200 : 422 });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id, sourceId } = await params;
  const source = await load(id, sourceId);
  if (!source) return bad('Source not found', 404);
  await prisma.brandVoiceSource.delete({ where: { id: source.id } }); // chunks cascade
  return NextResponse.json({ ok: true });
}
