export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getNpMessage, markNpRead, getNpMailbox } from '@/lib/np-inbox/mailbox';

// GET /api/np-inbox/:id — one message; marks it read.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const msg = await getNpMessage(userId, id);
  if (!msg) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  await markNpRead(userId, id);
  return NextResponse.json({ message: { ...msg, readAt: msg.readAt || new Date().toISOString() } });
}

// PATCH /api/np-inbox/:id { read?: boolean, archived?: boolean }
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const mailbox = await getNpMailbox(userId);
  if (!mailbox) return NextResponse.json({ error: 'No mailbox' }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const data: Record<string, unknown> = {};
  if (typeof body.read === 'boolean') data.npReadAt = body.read ? new Date() : null;
  if (typeof body.archived === 'boolean') data.npArchivedAt = body.archived ? new Date() : null;
  if (!Object.keys(data).length) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
  const res = await prisma.mailgunInboundMessage.updateMany({ where: { id, outreachMailboxId: mailbox.id }, data });
  if (!res.count) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
