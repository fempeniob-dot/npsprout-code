export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { materializeBatchContacts, type BatchRow } from '@/lib/mail/batches';

async function currentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;
  return prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true, plan: true } });
}

/** GET /api/mail/batches — the member's quarterly runs that need or had their attention. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const batches = await prisma.mailBatch.findMany({
    where: { userId: user.id, status: { in: ['admin_approved', 'member_approved', 'sent'] } },
    orderBy: { createdAt: 'desc' },
    take: 8,
  });
  return NextResponse.json({
    batches: batches.map((b) => ({ id: b.id, quarter: b.quarter, status: b.status, list: b.listSnapshot, approvedByMemberAt: b.approvedByMemberAt, sentAt: b.sentAt })),
  });
}

/**
 * PATCH /api/mail/batches  { id, action: 'approve'|'decline', removeKeys?: string[] }
 * approve → creates contacts for discovered rows and returns contactIds; the client then submits
 * them through /api/mail/send with `mailBatchId` so the batch is marked sent.
 */
export async function PATCH(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const batch = await prisma.mailBatch.findFirst({ where: { id: String(body.id || ''), userId: user.id } });
  if (!batch) return NextResponse.json({ error: 'Batch not found' }, { status: 404 });

  if (body.action === 'decline') {
    await prisma.mailBatch.update({ where: { id: batch.id }, data: { status: 'declined' } });
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'approve') {
    if (batch.status !== 'admin_approved') return NextResponse.json({ error: `This run is ${batch.status.replace('_', ' ')}.` }, { status: 400 });
    const remove = new Set<string>(Array.isArray(body.removeKeys) ? body.removeKeys.map(String) : []);
    const rows = (batch.listSnapshot as unknown as BatchRow[]).filter((r) => !remove.has(r.key));
    if (rows.length === 0) return NextResponse.json({ error: 'Keep at least one recipient.' }, { status: 400 });
    const { contactIds, rows: materialized } = await materializeBatchContacts(user.id, rows);
    await prisma.mailBatch.update({
      where: { id: batch.id },
      data: { status: 'member_approved', approvedByMemberAt: new Date(), listSnapshot: materialized as unknown as object[] },
    });
    return NextResponse.json({ ok: true, contactIds });
  }
  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
