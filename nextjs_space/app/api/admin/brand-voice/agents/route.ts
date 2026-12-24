import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { bad, createAgentSchema, setupStatus } from '@/lib/brand-voice/admin';
import { DEFAULT_TEMPLATES, DEFAULT_TONE } from '@/lib/brand-voice/playbook';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  const agents = await prisma.brandVoiceAgent.findMany({
    orderBy: { createdAt: 'asc' },
    select: {
      id: true, name: true, practiceName: true, mode: true, voiceApproved: true, createdAt: true,
      _count: { select: { channels: true, sources: true, conversations: true } },
    },
  });
  const attention = await prisma.brandVoiceConversation.groupBy({
    by: ['agentId'],
    where: { status: { in: ['needs_human', 'urgent'] } },
    _count: { _all: true },
  });
  const counts = new Map(attention.map((a) => [a.agentId, a._count._all]));
  return NextResponse.json({
    agents: agents.map((a) => ({ ...a, needsAttention: counts.get(a.id) || 0 })),
    setup: setupStatus(),
  });
}

export async function POST(req: Request) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const parsed = createAgentSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || 'Invalid input');
  const agent = await prisma.brandVoiceAgent.create({
    data: {
      name: parsed.data.name,
      practiceName: parsed.data.practiceName || parsed.data.name,
      tone: { ...DEFAULT_TONE },
      templates: { ...DEFAULT_TEMPLATES },
      createdById: admin.id,
    },
    select: { id: true },
  });
  return NextResponse.json({ id: agent.id }, { status: 201 });
}
