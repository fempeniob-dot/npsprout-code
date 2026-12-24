export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { teamName } from '@/lib/listings/auto-assign';

/** GET /api/support/me/unread — unread agent/system messages for the bubble badge (polled every 30s). */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const c = await prisma.supportConversation.findFirst({
    where: { userId },
    orderBy: { lastMessageAt: 'desc' },
    select: { id: true, status: true, lastReadByUserAt: true, assignee: { select: { name: true, firstName: true, lastName: true, email: true } } },
  });
  if (!c) return NextResponse.json({ unread: 0, status: null, agentName: null, latest: null });
  const unread = await prisma.supportMessage.count({
    where: { conversationId: c.id, senderType: { in: ['agent', 'system'] }, isInternalNote: false, ...(c.lastReadByUserAt ? { createdAt: { gt: c.lastReadByUserAt } } : {}) },
  });
  const latest = unread
    ? await prisma.supportMessage.findFirst({
        where: { conversationId: c.id, senderType: { in: ['agent', 'system'] }, isInternalNote: false },
        orderBy: { createdAt: 'desc' },
        select: { id: true, body: true, senderType: true },
      })
    : null;
  return NextResponse.json({
    unread,
    status: c.status,
    agentName: c.assignee ? teamName(c.assignee) : null,
    latest: latest ? { id: latest.id, body: latest.body.slice(0, 120), senderType: latest.senderType } : null,
  });
}
