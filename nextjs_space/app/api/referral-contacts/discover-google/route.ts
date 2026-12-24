export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { serperMaps } from '@/lib/enrichment/serper';
import { getEnrichmentSettings, serperConfigured } from '@/lib/enrichment/config';

// Geocode a ZIP to lat/lng using the free Census Bureau geocoder (no key needed)
async function geocodeZip(zipCode: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const res = await fetch(
      `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(zipCode)}&benchmark=Public_AR_Current&format=json`
    );
    const data = await res.json();
    const match = data?.result?.addressMatches?.[0];
    if (match?.coordinates) {
      return { lat: parseFloat(match.coordinates.y), lng: parseFloat(match.coordinates.x) };
    }
    return null;
  } catch {
    return null;
  }
}

interface GoogleProvider {
  name: string;
  specialty: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  website: string;
  rating: number | null;
  reviewCount: number | null;
  placeId: string;
}

// Pull phone + website for a single place (Place Details call)
async function getPlaceDetails(placeId: string, apiKey: string): Promise<{ phone: string; website: string }> {
  try {
    const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=formatted_phone_number,website&key=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    return {
      phone: data?.result?.formatted_phone_number || '',
      website: data?.result?.website || '',
    };
  } catch {
    return { phone: '', website: '' };
  }
}

function parseCityState(address: string): { city: string; state: string; zip: string } {
  // Google vicinity/formatted_address like "123 Main St, Springfield, IL 62704, USA"
  const parts = (address || '').split(',').map((p) => p.trim());
  let city = '';
  let state = '';
  let zip = '';
  if (parts.length >= 2) {
    city = parts[parts.length - 3] || parts[0] || '';
    const stateZip = (parts[parts.length - 2] || '').match(/([A-Z]{2})\s*(\d{5})?/);
    if (stateZip) {
      state = stateZip[1] || '';
      zip = stateZip[2] || '';
    }
  }
  return { city, state, zip };
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const profile = user.practiceProfile;
    const body = await request.json().catch(() => ({} as any));
    const zipCode = (typeof body?.zipCode === 'string' && body.zipCode.trim()) || profile?.zipCode || '';
    const keyword = (typeof body?.keyword === 'string' && body.keyword.trim())
      || 'therapist counselor psychologist primary care';
    const radiusMiles = Number(body?.radius) > 0 ? Number(body.radius) : 10;

    if (!zipCode) {
      return NextResponse.json({
        error: 'no_zip',
        message: 'Add your ZIP code in Settings → Practice Profile so we can find nearby practices.',
      }, { status: 400 });
    }

    // Existing contacts (dedupe by placeId and name)
    const existingContacts = await prisma.referralContact.findMany({
      where: { userId: user.id },
      select: { name: true, placeId: true },
    });
    const existingNames = new Set(existingContacts.map((c) => (c.name || '').toLowerCase()));
    const existingPlaceIds = new Set(existingContacts.map((c) => c.placeId).filter(Boolean));

    // --- Serper first: Google Maps data via search credits, metered against the
    // shared monthly enrichment cap. Google Places (below) stays as the automatic
    // fallback when Serper is unconfigured, disabled, capped, or returns nothing.
    if (serperConfigured()) {
      try {
        const settings = await getEnrichmentSettings();
        if (settings.enabled && settings.monthlyCapUsd > 0) {
          const out = await serperMaps(`${keyword} near ${zipCode}`, settings.monthlyCapUsd, settings.warnAtPct);
          if (out.ok && out.places.length) {
            const providers = out.places
              .filter((p) => (p.placeId || p.cid) && !existingPlaceIds.has(p.placeId))
              .filter((p) => !existingNames.has((p.title || '').toLowerCase()))
              .slice(0, 30)
              .map((p) => {
                const loc = parseCityState(p.address);
                return {
                  name: p.title || 'Unknown practice',
                  specialty: (p.categories?.[0] || 'Healthcare practice').replace(/_/g, ' '),
                  address: p.address || '',
                  city: loc.city,
                  state: loc.state,
                  zip: loc.zip || zipCode.substring(0, 5),
                  phone: p.phone || '',
                  website: p.website || '',
                  rating: p.rating,
                  reviewCount: p.ratingCount,
                  placeId: p.placeId || p.cid || '',
                };
              })
              .filter((p) => p.name && p.name !== 'Unknown practice');
            if (providers.length) {
              return NextResponse.json({ providers, zipCode, source: 'serper' });
            }
          }
        }
      } catch (e) {
        console.error('[discover-google] Serper maps failed; falling back to Google Places', e instanceof Error ? e.message : e);
      }
    }

    // Fallback: Google Places nearby search (requires the Google Places key).
    const apiKey = process.env.GOOGLE_PLACES_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        error: 'not_configured',
        message: 'Google Maps search is not configured yet. Contact support to enable it.',
      }, { status: 400 });
    }

    const coords = await geocodeZip(zipCode);
    if (!coords) {
      return NextResponse.json({
        error: 'geocode_failed',
        message: 'Could not locate that ZIP code. Double-check it in Settings.',
      }, { status: 400 });
    }

    const radius = Math.round(radiusMiles * 1609);
    const searchUrl = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${coords.lat},${coords.lng}&radius=${radius}&keyword=${encodeURIComponent(keyword)}&type=health&key=${apiKey}`;
    const placesRes = await fetch(searchUrl);
    const placesData = await placesRes.json();

    if (placesData?.status && placesData.status !== 'OK' && placesData.status !== 'ZERO_RESULTS') {
      console.error('Google Places error:', placesData.status, placesData.error_message);
      return NextResponse.json({
        error: 'places_failed',
        message: 'Google Maps search is temporarily unavailable. Try again in a moment.',
      }, { status: 502 });
    }

    const rawResults: any[] = (placesData?.results ?? [])
      .filter((p: any) => p?.place_id && !existingPlaceIds.has(p.place_id))
      .filter((p: any) => !existingNames.has((p?.name || '').toLowerCase()))
      .slice(0, 12);

    // Enrich top results with phone + website (Place Details, parallel)
    const detailResults = await Promise.all(
      rawResults.map((p) => getPlaceDetails(p.place_id, apiKey))
    );

    const providers: GoogleProvider[] = rawResults.map((p, i) => {
      const addr = p?.vicinity || p?.formatted_address || '';
      const loc = parseCityState(addr);
      return {
        name: p?.name ?? 'Unknown practice',
        specialty: Array.isArray(p?.types)
          ? (p.types.find((t: string) => !['point_of_interest', 'establishment', 'health'].includes(t)) || 'Healthcare practice')
              .replace(/_/g, ' ')
          : 'Healthcare practice',
        address: addr,
        city: loc.city,
        state: loc.state,
        zip: loc.zip || zipCode.substring(0, 5),
        phone: detailResults[i]?.phone || '',
        website: detailResults[i]?.website || '',
        rating: typeof p?.rating === 'number' ? p.rating : null,
        reviewCount: typeof p?.user_ratings_total === 'number' ? p.user_ratings_total : null,
        placeId: p?.place_id ?? '',
      };
    }).filter((p) => p.name && p.name !== 'Unknown practice');

    return NextResponse.json({
      providers,
      zipCode,
      source: 'google_places',
    });
  } catch (error) {
    console.error('Google discovery error:', error);
    return NextResponse.json({ error: 'Discovery failed' }, { status: 500 });
  }
}
