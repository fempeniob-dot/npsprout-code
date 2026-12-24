export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { getLiveFeed } from '@/lib/gap-finder/npi-live';

/** GET /api/admin/gap-finder/live?state=UT&city=Ogden&kind=rx|tx[&force=1] — live NPI registry feed, newest first. */
export async function GET(req: NextRequest) {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;

  const sp = req.nextUrl.searchParams;
  const state = (sp.get('state') || '').toUpperCase();
  const city = (sp.get('city') || '').trim();
  const kind = sp.get('kind') === 'tx' ? 'tx' : 'rx';
  if (!/^[A-Z]{2}$/.test(state)) return NextResponse.json({ error: 'A two-letter state is required.' }, { status: 400 });
  if (!city || city.length > 60 || !/^[\p{L} .'\-]+$/u.test(city)) {
    return NextResponse.json({ error: 'Enter a town or city name (letters only).' }, { status: 400 });
  }

  try {
    const feed = await getLiveFeed(state, city, kind, sp.get('force') === '1');
    return NextResponse.json(feed, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[gap-finder/live] NPI registry fetch failed:', err);
    return NextResponse.json({ error: 'The NPI registry did not respond. Retrying automatically.' }, { status: 502 });
  }
}
