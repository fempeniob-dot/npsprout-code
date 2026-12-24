export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

// GET /api/admin/outreach/mailboxes?status=&q=&page=&pageSize=
export async function GET(request: Request) {
  const { response } = await requireAdmin();
  if (response) return response;

  const url = new URL(request.url);
  const status = url.searchParams.get('status') || '';
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(url.searchParams.get('pageSize') || '25', 10) || 25));

  const where: any = {};
  if (status && ['active', 'pending_domain', 'disabled', 'failed'].includes(status)) where.status = status;
  if (q) {
    where.OR = [
      { emailAddress: { contains: q } },
      { normalizedLocalPart: { contains: q } },
      { user: { email: { contains: q } } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.outreachProvisionedMailbox.count({ where }),
    prisma.outreachProvisionedMailbox.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        emailAddress: true,
        normalizedLocalPart: true,
        status: true,
        provisionedAt: true,
        provisioningError: true,
        createdAt: true,
        user: { select: { id: true, email: true, name: true } },
        domain: { select: { id: true, domainName: true } },
      },
    }),
  ]);

  return NextResponse.json({ total, page, pageSize, mailboxes: rows });
}
