export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSupportAgent } from '@/lib/support/require-agent';

/** POST /api/support/agent/presence — heartbeat; also used by the Admin Hub nav badge poll. Returns waiting + unread-for-me counts. */
export async function POST() {
  const { me, response } = await requireSupportAgent();
  if (!me) return response;
  await prisma.supportPresence.upsert({ where: { userId: me.id }, create: { userId: me.id, lastSeenAt: new Date() }, update: { lastSeenAt: new Date() } });
  const [waiting, mine] = await Promise.all([
    prisma.supportConversation.count({ where: { status: 'waiting' } }),
    prisma.supportConversation.findMany({ where: { status: 'active', assigneeId: me.id }, select: { id: true, lastReadByAgentAt: true, lastMessageAt: true, messages: { where: { isInternalNote: false }, orderBy: { createdAt: 'desc' }, take: 1, select: { senderType: true, createdAt: true } } } }),
  ]);
  const unreadMine = mine.filter((c) => c.messages[0]?.senderType === 'member' && (!c.lastReadByAgentAt || c.messages[0].createdAt > c.lastReadByAgentAt)).length;
  return NextResponse.json({ waiting, unreadMine });
}
