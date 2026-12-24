export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { LIST_SELECT, serializeListRow } from '@/lib/support/agent-query';

/** GET /api/admin/support/history?q=&format=csv — closed conversations (newest first). */
export async function GET(req: Request) {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const url = new URL(req.url);
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, 80);
  const format = url.searchParams.get('format');
  const where = {
    status: 'closed',
    ...(q
      ? {
          OR: [
            { subject: { contains: q, mode: 'insensitive' as const } },
            { user: { email: { contains: q, mode: 'insensitive' as const } } },
            { user: { name: { contains: q, mode: 'insensitive' as const } } },
            { user: { firstName: { contains: q, mode: 'insensitive' as const } } },
            { user: { lastName: { contains: q, mode: 'insensitive' as const } } },
          ],
        }
      : {}),
  };
  const rows = await prisma.supportConversation.findMany({ where, select: { ...LIST_SELECT, ratingNote: true }, orderBy: { closedAt: 'desc' }, take: format === 'csv' ? 2000 : 200 });
  const items = rows.map((r) => ({ ...serializeListRow(r), ratingNote: r.ratingNote }));
  if (format === 'csv') {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      ['Opened', 'Closed', 'Member', 'Email', 'Plan', 'Subject', 'Teammate', 'First reply (min)', 'Rating', 'Rating note'].join(','),
      ...items.map((i) =>
        [
          i.createdAt,
          i.closedAt ?? '',
          i.member.name,
          i.member.email,
          i.member.plan,
          i.subject,
          i.agentName ?? '',
          i.firstReplyAt ? Math.round((new Date(i.firstReplyAt).getTime() - new Date(i.createdAt).getTime()) / 60_000) : '',
          i.rating ?? '',
          i.ratingNote ?? '',
        ]
          .map(esc)
          .join(','),
      ),
    ];
    return new NextResponse(lines.join('\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="support-history.csv"' } });
  }
  return NextResponse.json({ items });
}
