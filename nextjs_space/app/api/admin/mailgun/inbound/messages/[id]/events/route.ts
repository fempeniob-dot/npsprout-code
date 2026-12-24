export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

// GET /api/admin/mailgun/inbound/messages/[id]/events — processing timeline for one message.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const message = await prisma.mailgunInboundMessage.findUnique({ where: { id }, select: { correlationId: true } });
  if (!message) return NextResponse.json({ error: 'Message not found' }, { status: 404 });

  // Include events linked by messageId OR by the shared correlationId (pre-persist events).
  const events = await prisma.mailgunInboundEvent.findMany({
    where: { OR: [{ messageId: id }, { correlationId: message.correlationId }] },
    orderBy: { createdAt: 'asc' },
  });
  return NextResponse.json({ events });
}
