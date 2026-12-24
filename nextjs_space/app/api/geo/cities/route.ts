export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { citiesForState } from '@/lib/us-geo';

// Public reference data: all city names for a US state. No user data involved.
export async function GET(req: NextRequest) {
  const state = req.nextUrl.searchParams.get('state') || '';
  const cities = citiesForState(state);
  return NextResponse.json(
    { cities },
    { headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=86400' } },
  );
}
