export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

// GET /api/admin/mailgun/inbound/events — technical monitoring log (all events).
export async function GET(req: NextRequest) {
  const { response } = await requireAdmin();
  if (response) return response;

  const sp = req.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const pageSize = Math.min(200, Math.max(1, Number(sp.get('pageSize')) || 50));
  const eventType = (sp.get('eventType') || '').trim();
  const status = (sp.get('status') || '').trim();

  const where: Prisma.MailgunInboundEventWhereInput = {};
  if (eventType) where.eventType = eventType;
  if (status) where.status = status;

  const [total, rows] = await Promise.all([
    prisma.mailgunInboundEvent.count({ where }),
    prisma.mailgunInboundEvent.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  return NextResponse.json({ total, page, pageSize, pages: Math.ceil(total / pageSize), rows });
}
