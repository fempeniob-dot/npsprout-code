export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

// Helper to geocode ZIP code using Census Bureau geocoder (no API key needed)
async function geocodeZip(zipCode: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const res = await fetch(
      `https://geocoding.geo.census.gov/geocoder/geographies/onelineaddress?address=${zipCode}&benchmark=Public_AR_Current&vintage=Current_Current&format=json`
    );
    const data = await res.json();
    const match = data?.result?.addressMatches?.[0];
    if (match) {
      return {
        lat: parseFloat(match?.coordinates?.y ?? '0'),
        lng: parseFloat(match?.coordinates?.x ?? '0'),
      };
    }
    // Fallback - use approximate coords for common areas
    return null;
  } catch {
    return null;
  }
}

// Get Census data for ZIP
async function getCensusData(zipCode: string): Promise<{ population: number | null; medianIncome: number | null }> {
  try {
    const res = await fetch(
      `https://api.census.gov/data/2021/acs/acs5?get=B01001_001E,B19013_001E&for=zip%20code%20tabulation%20area:${zipCode}`
    );
    const data = await res.json();
    if (data && data?.length > 1) {
      return {
        population: parseInt(data?.[1]?.[0] ?? '0') || null,
        medianIncome: parseInt(data?.[1]?.[1] ?? '0') || null,
      };
    }
    return { population: null, medianIncome: null };
  } catch {
    return { population: null, medianIncome: null };
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const zipCode = body?.zipCode ?? '';

    if (!zipCode || zipCode?.length < 5) {
      return NextResponse.json({ error: 'Valid ZIP code required' }, { status: 400 });
    }

    // Get Census data
    const censusData = await getCensusData(zipCode);

    // Try Google Places if API key is available
    let providers: any[] = [];
    const googleApiKey = process.env.GOOGLE_PLACES_API_KEY;
    
    if (googleApiKey) {
      const coords = await geocodeZip(zipCode);
      if (coords) {
        try {
          const radius = (body?.radius ?? 10) * 1609; // miles to meters
          const searchUrl = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${coords.lat},${coords.lng}&radius=${radius}&keyword=therapist+psychiatrist+counselor+psychologist&type=health&key=${googleApiKey}`;
          const placesRes = await fetch(searchUrl);
          const placesData = await placesRes.json();
          providers = (placesData?.results ?? []).slice(0, 20).map((p: any) => ({
            name: p?.name ?? 'Unknown',
            address: p?.vicinity ?? p?.formatted_address ?? '',
            rating: p?.rating ?? null,
            reviewCount: p?.user_ratings_total ?? null,
            placeId: p?.place_id ?? '',
            types: p?.types ?? [],
          }));
        } catch (err) {
          console.error('Google Places error:', err);
        }
      }
    }

    // Calculate opportunity score
    const pop = censusData?.population ?? 50000;
    const income = censusData?.medianIncome ?? 50000;
    const competitorCount = providers?.length ?? 0;

    let score = 50;
    if (pop > 100000) score += 15;
    else if (pop > 50000) score += 10;
    else if (pop > 20000) score += 5;
    
    if (income > 75000) score += 15;
    else if (income > 50000) score += 10;
    else if (income > 30000) score += 5;
    
    if (competitorCount < 5) score += 20;
    else if (competitorCount < 10) score += 10;
    else if (competitorCount < 20) score += 0;
    else score -= 10;

    score = Math.max(0, Math.min(100, score));

    return NextResponse.json({
      zipCode,
      population: censusData?.population,
      medianIncome: censusData?.medianIncome,
      providers,
      competitorCount,
      opportunityScore: score,
    });
  } catch (error) {
    console.error('Market intelligence error:', error);
    return NextResponse.json({ error: 'Market analysis failed' }, { status: 500 });
  }
}
