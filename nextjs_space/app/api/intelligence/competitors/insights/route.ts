export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

/**
 * GET /api/intelligence/competitors/insights
 * Returns AI-generated competitive insights for the user.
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

    const insights = await prisma.competitorInsight.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return NextResponse.json({ insights });
  } catch (error) {
    console.error('Competitor insights error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
