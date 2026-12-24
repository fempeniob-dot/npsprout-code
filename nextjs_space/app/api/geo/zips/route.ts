export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { zipsForCity, lookupZip, searchZips } from '@/lib/us-geo';
import { toStateCode } from '@/lib/us-states';

// Public reference data: all ZIP codes within a city of a state. No user data involved.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const state = sp.get('state') || '';
  const city = sp.get('city') || '';
  const zip = sp.get('zip') || '';
  if (sp.has('q')) return NextResponse.json({ suggestions: searchZips((sp.get('q') || '').slice(0, 80), state) }, { headers: { 'Cache-Control': 'public, max-age=86400' } });

  // Reverse mode: ?zip=90001 -> { city, state } (used to auto-fill from a known ZIP).
  if (zip) {
    return NextResponse.json(
      { lookup: lookupZip(zip) },
      { headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=86400' } },
    );
  }

  const zips = zipsForCity(state, city);
  return NextResponse.json(
    { zips, state: toStateCode(state) || null },
    { headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=86400' } },
  );
}
