export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';
import { auth } from '@/auth';
import { freeUserPreviewActive } from '@/lib/preview-actor';

/**
 * GET /api/outreach/emails?status=&contactId=&q=&limit=
 * Member's email history, newest first.
 */
export async function GET(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const sp = new URL(req.url).searchParams;
  const status = sp.get('status');
  const contactId = sp.get('contactId');
  const q = sp.get('q')?.trim();
  const limit = Math.min(200, Math.max(1, parseInt(sp.get('limit') || '100', 10) || 100));
  const where: Record<string, unknown> = { userId: user.id };
  if (status && status !== 'all') where.status = status === 'engaged' ? { in: ['opened', 'clicked', 'replied'] } : status;
  if (contactId) where.contactId = contactId;
  if (q) where.OR = [{ subject: { contains: q, mode: 'insensitive' } }, { recipientEmail: { contains: q.toLowerCase() } }, { contact: { name: { contains: q, mode: 'insensitive' } } }];
  if (freeUserPreviewActive(await auth())) return NextResponse.json({ emails: [] });
  const rows = await prisma.outreachEmail.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true, contactId: true, subject: true, format: true, layout: true, status: true, recipientEmail: true, requestedFormat: true, downgradeReason: true,
      scheduledFor: true, sentAt: true, openedAt: true, openCount: true, firstClickAt: true, clickCount: true, repliedAt: true, unsubscribedAt: true, bouncedAt: true, bounceReason: true,
      isTest: true, sequenceRunId: true, stepIndex: true, createdAt: true,
      contact: { select: { name: true, practiceName: true, stage: true } },
      replies: { select: { id: true }, orderBy: { receivedAt: 'asc' }, take: 1 },
    },
  });
  return NextResponse.json({ emails: rows });
}

/** DELETE /api/outreach/emails?id= — cancels a scheduled email (only while still scheduled). */
export async function DELETE(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
  const row = await prisma.outreachEmail.findFirst({ where: { id, userId: user.id } });
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (row.status !== 'scheduled') return NextResponse.json({ error: 'Only scheduled emails can be cancelled.' }, { status: 409 });
  // Only while it is still waiting: if the sending job took it a moment ago, say so instead of claiming it was cancelled.
  const cancelled = await prisma.outreachEmail.updateMany({ where: { id, status: 'scheduled' }, data: { status: 'cancelled', scheduledFor: null } });
  if (!cancelled.count) return NextResponse.json({ error: 'This email is already being sent.' }, { status: 409 });
  return NextResponse.json({ ok: true });
}
