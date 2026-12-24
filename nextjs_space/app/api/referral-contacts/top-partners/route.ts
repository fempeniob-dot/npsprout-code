export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { scorePartners } from '@/lib/referrals/partner-score';

export async function GET(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const limit = Math.min(Math.max(Number(new URL(req.url).searchParams.get('limit')) || 5, 1), 50);
    const all = await scorePartners(user.id);
    const partners = all.filter((p) => p.score > 0).slice(0, limit);
    return NextResponse.json({
      partners,
      totals: {
        contacts: all.length,
        referrals: all.reduce((s, p) => s + p.referrals, 0),
        activeReferrers: all.filter((p) => p.referrals > 0).length,
      },
    });
  } catch (error) {
    console.error('[top-partners]', error);
    return NextResponse.json({ error: 'Could not load partners' }, { status: 500 });
  }
}
