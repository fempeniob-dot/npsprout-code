export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

// GET /api/admin/outreach/provisioning?eventType=&page=&pageSize=
// Recent provisioning event trail + a by-type summary.
export async function GET(request: Request) {
  const { response } = await requireAdmin();
  if (response) return response;

  const url = new URL(request.url);
  const eventType = url.searchParams.get('eventType') || '';
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(url.searchParams.get('pageSize') || '50', 10) || 50));

  const where: any = {};
  if (eventType) where.eventType = eventType;

  const [total, events, grouped] = await Promise.all([
    prisma.outreachProvisioningEvent.count({ where }),
    prisma.outreachProvisioningEvent.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.outreachProvisioningEvent.groupBy({ by: ['eventType'], _count: { _all: true } }),
  ]);

  return NextResponse.json({
    total,
    page,
    pageSize,
    events,
    summary: grouped.map((g) => ({ eventType: g.eventType, count: g._count._all })),
  });
}
