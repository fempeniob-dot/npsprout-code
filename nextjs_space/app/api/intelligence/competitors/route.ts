export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

/**
 * GET /api/intelligence/competitors
 * Get stored competitor data for the user's market area.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const zipCode = req.nextUrl.searchParams.get('zipCode') || user.practiceProfile?.zipCode;

    const competitors = await prisma.competitorProfile.findMany({
      where: {
        userId: user.id,
        ...(zipCode ? { zipCode } : {}),
      },
      orderBy: { lastScrapedAt: 'desc' },
    });

    // Basic competitive analysis
    const analysis = {
      totalCompetitors: competitors.length,
      commonSpecialties: getTopValues(competitors.flatMap((c: any) => c.specialties)),
      commonInsurances: getTopValues(competitors.flatMap((c: any) => c.insurances)),
      avgRating: competitors.length > 0
        ? competitors.reduce((sum: number, c: any) => sum + (c.rating || 0), 0) / competitors.filter((c: any) => c.rating).length
        : null,
      avgReviewCount: competitors.length > 0
        ? Math.round(competitors.reduce((sum: number, c: any) => sum + (c.reviewCount || 0), 0) / competitors.filter((c: any) => c.reviewCount).length)
        : null,
    };

    return NextResponse.json({ competitors, analysis });
  } catch (error) {
    console.error('[Competitors] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

function getTopValues(arr: string[], limit: number = 10): { value: string; count: number }[] {
  const counts: Record<string, number> = {};
  for (const item of arr) {
    if (item) counts[item] = (counts[item] || 0) + 1;
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([value, count]) => ({ value, count }));
}
