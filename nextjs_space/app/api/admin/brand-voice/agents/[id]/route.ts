import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { bad, normalizeAgentPatch, serializeChannel, setupStatus, updateAgentSchema } from '@/lib/brand-voice/admin';
import { mergeTemplates, mergeTone } from '@/lib/brand-voice/playbook';
import { monthlyBotReplies } from '@/lib/brand-voice/pipeline';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const agent = await prisma.brandVoiceAgent.findUnique({
    where: { id },
    include: {
      channels: { orderBy: { createdAt: 'asc' } },
      sources: { orderBy: { createdAt: 'desc' }, select: { id: true, kind: true, title: true, origin: true, status: true, error: true, chunkCount: true, createdAt: true, updatedAt: true } },
      examples: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!agent) return bad('Agent not found', 404);
  const [events, monthlyUsed, statusCounts] = await Promise.all([
    prisma.brandVoiceEvent.findMany({ where: { agentId: id }, orderBy: { createdAt: 'desc' }, take: 40 }),
    monthlyBotReplies(id),
    prisma.brandVoiceConversation.groupBy({ by: ['status'], where: { agentId: id }, _count: { _all: true } }),
  ]);
  return NextResponse.json({
    agent: {
      ...agent,
      tone: mergeTone(agent.tone),
      templates: mergeTemplates(agent.templates),
      channels: agent.channels.map(serializeChannel),
    },
    events,
    stats: { monthlyUsed, byStatus: Object.fromEntries(statusCounts.map((s) => [s.status, s._count._all])) },
    setup: setupStatus(),
  });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const parsed = updateAgentSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || 'Invalid input');
  const current = await prisma.brandVoiceAgent.findUnique({ where: { id }, select: { voiceApproved: true, mode: true } });
  if (!current) return bad('Agent not found', 404);
  const voiceApproved = parsed.data.voiceApproved ?? current.voiceApproved;
  const mode = parsed.data.mode ?? current.mode;
  // Auto-send is only allowed after the practice has approved the voice (BUILD_PROMPT Phase 2 gate).
  if (mode === 'auto' && !voiceApproved) return bad('Approve the voice first (Settings → "Voice approved") before switching to Auto.');
  const data = normalizeAgentPatch(parsed.data);
  // Withdrawing voice approval drops an auto agent back to drafts.
  if (parsed.data.voiceApproved === false && current.mode === 'auto' && !parsed.data.mode) Object.assign(data, { mode: 'draft' });
  await prisma.brandVoiceAgent.update({ where: { id }, data });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const exists = await prisma.brandVoiceAgent.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return bad('Agent not found', 404);
  await prisma.$transaction([
    prisma.brandVoiceEvent.deleteMany({ where: { agentId: id } }),
    prisma.brandVoiceChunk.deleteMany({ where: { agentId: id } }),
    prisma.brandVoiceAgent.delete({ where: { id } }),
  ]);
  return NextResponse.json({ ok: true });
}
