import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { bad } from '@/lib/brand-voice/admin';

export const dynamic = 'force-dynamic';

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string; exampleId: string }> }) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id, exampleId } = await params;
  const example = await prisma.brandVoiceExample.findUnique({ where: { id: exampleId }, select: { id: true, agentId: true } });
  if (!example || example.agentId !== id) return bad('Example not found', 404);
  await prisma.brandVoiceExample.delete({ where: { id: example.id } });
  return NextResponse.json({ ok: true });
}
