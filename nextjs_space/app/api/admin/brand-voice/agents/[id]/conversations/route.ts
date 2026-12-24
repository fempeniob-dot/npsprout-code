import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { bad } from '@/lib/brand-voice/admin';

export const dynamic = 'force-dynamic';

const STATUSES = ['open', 'needs_human', 'urgent', 'resolved'];

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const agent = await prisma.brandVoiceAgent.findUnique({ where: { id }, select: { id: true } });
  if (!agent) return bad('Agent not found', 404);
  const url = new URL(req.url);
  const status = url.searchParams.get('status');
  const where = {
    agentId: id,
    ...(status === 'attention' ? { status: { in: ['needs_human', 'urgent'] } } : status && STATUSES.includes(status) ? { status } : {}),
  };
  const rows = await prisma.brandVoiceConversation.findMany({
    where,
    orderBy: [{ lastMessageAt: 'desc' }],
    take: 100,
    include: {
      channel: { select: { id: true, kind: true, name: true } },
      messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { role: true, content: true, status: true, createdAt: true } },
      _count: { select: { messages: { where: { status: 'draft', role: 'bot' } } } },
    },
  });
  const conversations = rows.map(({ messages, _count, ...c }) => ({
    ...c,
    lastMessage: messages[0] ? { ...messages[0], content: messages[0].content.slice(0, 140) } : null,
    drafts: _count.messages,
  }));
  // Urgent first, then needs a person, then everything else by recency.
  const rank: Record<string, number> = { urgent: 0, needs_human: 1, open: 2, resolved: 3 };
  conversations.sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9) || +new Date(b.lastMessageAt) - +new Date(a.lastMessageAt));
  return NextResponse.json({ conversations });
}
