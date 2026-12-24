import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { bad } from '@/lib/brand-voice/admin';

export const dynamic = 'force-dynamic';

const schema = z.object({
  question: z.string().trim().min(2, 'Write the customer question').max(1000),
  answer: z.string().trim().min(2, 'Write how the practice would answer').max(4000),
});

/** Approved question → answer pairs: used for grounding and as voice examples for the AI. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const agent = await prisma.brandVoiceAgent.findUnique({ where: { id }, select: { id: true } });
  if (!agent) return bad('Agent not found', 404);
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || 'Invalid input');
  const example = await prisma.brandVoiceExample.create({ data: { agentId: id, ...parsed.data } });
  return NextResponse.json({ example }, { status: 201 });
}
