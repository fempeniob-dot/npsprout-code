export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

// Lightweight poll for the Admin Hub sidebar: how many listing requests are
// waiting, and which ones arrived after `since` (ISO) so the shell can raise a
// toast / desktop notification. Two small queries, no joins beyond the user.
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const sinceRaw = req.nextUrl.searchParams.get('since');
  const since = sinceRaw && !Number.isNaN(Date.parse(sinceRaw)) ? new Date(sinceRaw) : null;
  try {
    const [waiting, fresh] = await Promise.all([
      prisma.listingStatus.count({ where: { status: 'assist_requested' } }),
      since
        ? prisma.listingStatus.findMany({
            where: { status: 'assist_requested', assistRequestedAt: { gt: since } },
            orderBy: { assistRequestedAt: 'desc' },
            take: 5,
            select: {
              id: true,
              platform: true,
              assistRequestedAt: true,
              user: { select: { name: true, email: true, practiceProfile: { select: { practiceName: true } } } },
            },
          })
        : Promise.resolve([]),
    ]);
    return NextResponse.json({
      waiting,
      now: new Date().toISOString(),
      fresh: fresh.map((r) => ({
        id: r.id,
        platform: r.platform,
        at: r.assistRequestedAt?.toISOString() ?? null,
        practice: r.user?.practiceProfile?.practiceName || r.user?.name || r.user?.email || 'A member',
      })),
    });
  } catch (e: any) {
    console.error('[admin listings pulse]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}
