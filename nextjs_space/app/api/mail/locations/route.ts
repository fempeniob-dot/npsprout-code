export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { MAIL_STATES, type MailLocation } from '@/lib/mail/locations';
import postalData from '@/data/mail/us-postal-locations.json';

const postalIndex = postalData as Record<string, Record<string, string[]>>;

export async function GET(req: NextRequest) {
  if (!(await auth())?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const zip = (req.nextUrl.searchParams.get('zip') || '').trim();
  const city = (req.nextUrl.searchParams.get('city') || '').trim();
  const state = (req.nextUrl.searchParams.get('state') || '').toUpperCase();
  const byZip = /^\d{5}$/.test(zip);
  if (req.nextUrl.searchParams.get('mode') === 'cities') {
    if (!MAIL_STATES[state]) return NextResponse.json({ error: 'Choose a valid state.' }, { status: 400 });
    return NextResponse.json({ cities: Object.keys(postalIndex[state] || {}).sort((a, b) => a.localeCompare(b, 'en-US')), source: 'GeoNames' });
  }
  if (!byZip && (!MAIL_STATES[state] || city.length < 2 || city.length > 80)) {
    return NextResponse.json({ error: 'Enter a five-digit ZIP, or a city and state.' }, { status: 400 });
  }
  const local: MailLocation[] = [];
  if (byZip) {
    for (const [code, cities] of Object.entries(postalIndex)) {
      if (!MAIL_STATES[code]) continue;
      for (const [name, zips] of Object.entries(cities)) {
        if (zips.includes(zip)) local.push({ city: name, state: code, zipCode: zip });
      }
    }
  } else {
    const name = Object.keys(postalIndex[state] || {}).find(name => name.toLowerCase() === city.toLowerCase());
    if (name) for (const zipCode of postalIndex[state][name]) local.push({ city: name, state, zipCode });
  }
  if (local.length) return NextResponse.json({ suggestions: local, source: 'GeoNames' });
  try {
    const path = byZip ? zip : `${state.toLowerCase()}/${encodeURIComponent(city.toLowerCase())}`;
    const response = await fetch(`https://api.zippopotam.us/us/${path}`, { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
    if (response.status === 404) return NextResponse.json({ suggestions: [], message: 'No suggestions found. You can enter the address manually.' });
    if (!response.ok) throw new Error(`Location provider returned ${response.status}`);
    const data = await response.json();
    const suggestions: MailLocation[] = (data.places || []).map((p: Record<string, string>) => ({
      zipCode: byZip ? zip : p['post code'],
      city: p['place name'] || city,
      state: p['state abbreviation'] || data['state abbreviation'] || state,
    })).filter((p: MailLocation) => /^\d{5}$/.test(p.zipCode) && !!MAIL_STATES[p.state]);
    return NextResponse.json({ suggestions, source: 'Zippopotam.us' });
  } catch (error) {
    console.error('[Mail locations] lookup failed', error);
    return NextResponse.json({ error: 'Address suggestions are unavailable. You can still enter city, state and ZIP manually.' }, { status: 503 });
  }
}
