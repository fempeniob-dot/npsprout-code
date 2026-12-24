export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getMarketData, getMarketDataBatch } from '@/lib/market-data';
import { calculateDemandScore } from '@/lib/demand-score';

/**
 * POST /api/market-intelligence/demand
 * Fetch demand score + signals for one or more ZIP codes
 * Body: { zipCodes: string[] } (max 5)
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const zipCodes: string[] = body?.zipCodes ?? [];

    if (!zipCodes.length || zipCodes.length > 5) {
      return NextResponse.json({ error: 'Provide 1-5 ZIP codes' }, { status: 400 });
    }

    // Validate ZIP format
    const validZips = zipCodes.filter(z => /^\d{5}$/.test(z?.trim()));
    if (!validZips.length) {
      return NextResponse.json({ error: 'Invalid ZIP code format' }, { status: 400 });
    }

    const marketDataList = await getMarketDataBatch(validZips);
    
    const results = marketDataList.map(md => {
      const demandScore = calculateDemandScore(md);
      return {
        zipCode: md.zipCode,
        demandScore,
        marketData: md,
      };
    });

    return NextResponse.json({ results });
  } catch (error) {
    console.error('Demand API error:', error);
    return NextResponse.json({ error: 'Failed to fetch demand data' }, { status: 500 });
  }
}
