export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

/**
 * GET /api/mail/history
 * Get user's mailing history with status tracking.
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const campaigns = await prisma.mailCampaign.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        contact: { select: { name: true, practiceName: true } },
      },
    });

    const stats = {
      total: campaigns.length,
      mailed: campaigns.filter((c: any) => ['mailed', 'delivered'].includes(c.status)).length,
      delivered: campaigns.filter((c: any) => c.status === 'delivered').length,
      totalCost: campaigns.reduce((sum: number, c: any) => sum + (c.cost || 0), 0),
    };

    return NextResponse.json({ campaigns, stats });
  } catch (error) {
    console.error('[Mail History] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
