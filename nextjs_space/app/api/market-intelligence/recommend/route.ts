export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getMarketDataBatch } from '@/lib/market-data';
import { calculateDemandScore, calculateOpportunityScore } from '@/lib/demand-score';

// Generate nearby ZIP candidates (simple approach: ZIP +/- offsets for adjacent areas)
// In production this would use a proper ZIP proximity database
const ADJACENT_ZIP_OFFSETS = [-3, -2, -1, 1, 2, 3, -10, 10, -11, 11, -5, 5];

function generateCandidateZips(baseZip: string, count: number = 6): string[] {
  const base = parseInt(baseZip);
  if (isNaN(base)) return [];
  const candidates = ADJACENT_ZIP_OFFSETS
    .map(offset => String(base + offset).padStart(5, '0'))
    .filter(z => z !== baseZip && parseInt(z) > 0 && parseInt(z) < 99999);
  return candidates.slice(0, count);
}

/**
 * POST /api/market-intelligence/recommend
 * Get listing area recommendations based on user profile
 * Body: { officeZip?: string } (optional override)
 */
export async function POST(request: NextRequest) {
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

    const body = await request.json().catch(() => ({}));
    const officeZip = body?.officeZip ?? user.practiceProfile?.officeZip ?? user.practiceProfile?.zipCode;

    if (!officeZip || !/^\d{5}$/.test(officeZip)) {
      return NextResponse.json({ error: 'No office ZIP configured. Update your practice profile.' }, { status: 400 });
    }

    // Generate candidate ZIPs to evaluate
    const candidates = generateCandidateZips(officeZip, 8);
    const allZips = [officeZip, ...candidates];

    // Fetch market data for all candidates
    const marketDataList = await getMarketDataBatch(allZips);

    // Score each
    const scored = marketDataList.map(md => {
      const demand = calculateDemandScore(md);
      const opportunity = calculateOpportunityScore(
        demand.total,
        null, // No filtered competition data yet (Phase 1C)
        md.census.privateInsurancePct,
        md.census.medianIncome,
        md.hpsa.hpsaScore
      );

      return {
        zipCode: md.zipCode,
        isOfficeZip: md.zipCode === officeZip,
        demandScore: demand,
        opportunityScore: opportunity,
        marketData: md,
      };
    });

    // Sort by opportunity score descending (office zip always first)
    scored.sort((a, b) => {
      if (a.isOfficeZip) return -1;
      if (b.isOfficeZip) return 1;
      return b.opportunityScore.total - a.opportunityScore.total;
    });

    // Current listing areas
    const currentAreas = {
      officeZip: user.practiceProfile?.officeZip ?? officeZip,
      listingArea1: user.practiceProfile?.listingArea1Zip,
      listingArea2: user.practiceProfile?.listingArea2Zip,
      rotationCadenceDays: user.practiceProfile?.rotationCadenceDays ?? 30,
      lastChanged: user.practiceProfile?.lastListingAreaChangedAt,
    };

    return NextResponse.json({
      currentAreas,
      recommendations: scored,
      officeZip,
    });
  } catch (error) {
    console.error('Recommend API error:', error);
    return NextResponse.json({ error: 'Failed to generate recommendations' }, { status: 500 });
  }
}
