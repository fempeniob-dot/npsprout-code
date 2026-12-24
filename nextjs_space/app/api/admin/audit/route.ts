export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

/**
 * GET /api/admin/audit?action=<prefix>&q=<text>&limit=200
 * Latest admin actions (who did what, when). Read-only; feeds Settings → Audit log.
 */
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const url = new URL(req.url);
  const action = (url.searchParams.get('action') || '').trim();
  const q = (url.searchParams.get('q') || '').trim();
  const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 200));

  const where: any = {};
  if (action) where.action = { startsWith: action };
  if (q) {
    where.OR = [
      { summary: { contains: q, mode: 'insensitive' } },
      { adminEmail: { contains: q, mode: 'insensitive' } },
      { targetId: { contains: q } },
    ];
  }

  const [rows, total] = await Promise.all([
    prisma.adminAuditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { id: true, adminEmail: true, action: true, targetType: true, targetId: true, summary: true, createdAt: true },
    }),
    prisma.adminAuditLog.count({ where }),
  ]);

  const actions = await prisma.adminAuditLog.groupBy({ by: ['action'], _count: { _all: true }, orderBy: { action: 'asc' } });

  return NextResponse.json({
    rows,
    total,
    actions: actions.map((a) => ({ action: a.action, count: a._count._all })),
  });
}
