export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { calculateDemandScore } from '@/lib/demand-score';
import { getMarketData } from '@/lib/market-data';

/**
 * POST /api/location-explorer — Search for hotspot locations
 * GET  /api/location-explorer — Get saved explorations
 * DELETE /api/location-explorer?id=xxx — Delete a saved exploration
 */

// Simple ZIP-to-approximate-coordinates for distance calculation
// In production you'd use a geocoding service, but for MVP we use Census geocoder
async function geocodeZip(zip: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const res = await fetch(
      `https://geocoding.geo.census.gov/geocoder/geographies/onelineaddress?address=${zip}&benchmark=Public_AR_Current&vintage=Current_Current&format=json`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const match = data?.result?.addressMatches?.[0];
    if (!match) return null;
    return { lat: parseFloat(match.coordinates.y), lng: parseFloat(match.coordinates.x) };
  } catch {
    return null;
  }
}

function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3959; // miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Generate candidate ZIPs within radius using a grid approach
function generateCandidateZips(centerLat: number, centerLng: number, radiusMiles: number): string[] {
  // We'll use a predefined set of metro ZIPs for the region
  // In a real system, we'd query a ZIP database. For now, we generate nearby ZIPs
  // by offsetting and rounding to common ZIP patterns.
  const candidates: string[] = [];
  const stepDeg = 0.05; // ~3.5 miles per step
  const steps = Math.ceil(radiusMiles / 3.5);

  for (let latOff = -steps; latOff <= steps; latOff++) {
    for (let lngOff = -steps; lngOff <= steps; lngOff++) {
      const lat = centerLat + latOff * stepDeg;
      const lng = centerLng + lngOff * stepDeg;
      const dist = haversineDistance(centerLat, centerLng, lat, lng);
      if (dist <= radiusMiles) {
        // Generate a plausible ZIP from coordinates (this is approximate)
        // We use the first 3 digits of nearby ZIPs
        candidates.push(`${Math.round(lat * 100) % 100000}`);
      }
    }
  }
  return candidates;
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const {
      homeBaseZip,
      maxDistanceMiles = 30,
      visitFrequency = '2-3x_week',
      licenseStates = [],
      serviceMix = 'both',
      feeModel = 'insurance',
      zipCodes = [], // Manual ZIP lookup: provide specific ZIPs to analyze
      save = false,
      name = '',
    } = body;

    if (!homeBaseZip && zipCodes.length === 0) {
      return NextResponse.json({ error: 'homeBaseZip or zipCodes required' }, { status: 400 });
    }

    // Get user's practice profile for context
    const profile = await prisma.practiceProfile.findUnique({
      where: { userId: session.user.id },
    });

    // Single source of truth: if the caller didn't pass licensed states, fall
    // back to the canonical `states` field on the practice profile (captured
    // just-in-time by the LicensedStatesUnlock card across the app).
    const resolvedLicenseStates: string[] =
      Array.isArray(licenseStates) && licenseStates.length > 0
        ? licenseStates
        : (profile?.states ?? []);

    // If specific ZIPs provided (manual lookup), analyze those
    const zipsToAnalyze = zipCodes.length > 0 ? zipCodes.slice(0, 10) : [];

    // If homeBaseZip provided, we fetch recommendations for nearby areas
    if (homeBaseZip && zipsToAnalyze.length === 0) {
      // Use the recommend endpoint logic to get nearby recommendations
      const recRes = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/market-intelligence/recommend`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': request.headers.get('cookie') || '',
        },
        body: JSON.stringify({ zipCode: homeBaseZip, radius: Math.min(maxDistanceMiles, 50) }),
      });

      if (recRes.ok) {
        const recData = await recRes.json();
        const results = (recData?.recommendations || []).map((r: any) => ({
          ...r,
          launchScore: calculateLaunchScore(r, visitFrequency, serviceMix, feeModel),
        }));

        // Save exploration if requested
        if (save && name) {
          await prisma.locationExploration.create({
            data: {
              userId: session.user.id,
              name,
              homeBaseZip,
              maxDistanceMiles: Math.min(maxDistanceMiles, 50),
              visitFrequency,
              licenseStates: resolvedLicenseStates,
              serviceMix,
              feeModel,
              results: results as any,
            },
          });
        }

        return NextResponse.json({ results, homeBaseZip });
      }
    }

    // Manual ZIP lookup: analyze specific ZIPs
    const results = [];
    for (const zip of zipsToAnalyze) {
      try {
        const marketData = await getMarketData(zip);
        const demandScore = calculateDemandScore(marketData);

        results.push({
          zipCode: zip,
          demandScore,
          marketData,
          launchScore: calculateLaunchScore(
            { demandScore, marketData },
            visitFrequency,
            serviceMix,
            feeModel
          ),
        });
      } catch (e) {
        console.error(`Failed to analyze ZIP ${zip}:`, e);
      }
    }

    return NextResponse.json({ results, homeBaseZip: homeBaseZip || null });
  } catch (error: any) {
    console.error('Location explorer error:', error);
    return NextResponse.json({ error: error?.message || 'Search failed' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const explorations = await prisma.locationExploration.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return NextResponse.json({ explorations });
  } catch (error) {
    console.error('Location explorer GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    await prisma.locationExploration.deleteMany({
      where: { id, userId: session.user.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Location explorer DELETE error:', error);
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}

// ===== Launch Score =====
function calculateLaunchScore(
  rec: any,
  visitFrequency: string,
  serviceMix: string,
  feeModel: string
): { total: number; breakdown: Record<string, number> } {
  const demandTotal = rec?.demandScore?.total || rec?.demandScore?.demandScore?.total || 0;

  // Base: demand score (0-100) × 40%
  const demandComponent = demandTotal * 0.4;

  // Competition factor (lower = better) × 25%
  const nppesCount = rec?.marketData?.nppes?.psychiatricNPs || rec?.marketData?.nppesCount || 10;
  const competitionComponent = Math.max(0, 25 - Math.min(nppesCount, 25));

  // Service mix alignment × 20%
  let serviceComponent = 15; // default
  if (serviceMix === 'telehealth') serviceComponent = 20; // telehealth is everywhere
  if (serviceMix === 'in_person') {
    // Penalize if far commute
    if (visitFrequency === 'daily') serviceComponent = 18;
    else if (visitFrequency === '1x_week') serviceComponent = 12;
  }

  // Fee model fit × 15%
  const privateInsRate = rec?.marketData?.census?.privateInsuranceRate || 60;
  let feeComponent = 10;
  if (feeModel === 'insurance') feeComponent = Math.min(15, privateInsRate / 100 * 15);
  if (feeModel === 'private_pay') {
    const income = rec?.marketData?.census?.medianIncome || 50000;
    feeComponent = Math.min(15, (income / 100000) * 15);
  }
  if (feeModel === 'both') feeComponent = 12;

  const total = Math.round(demandComponent + competitionComponent + serviceComponent + feeComponent);

  return {
    total: Math.min(100, total),
    breakdown: {
      demand: Math.round(demandComponent),
      competition: Math.round(competitionComponent),
      serviceFit: Math.round(serviceComponent),
      feeFit: Math.round(feeComponent),
    },
  };
}
