export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { csvCell, emailEvidence } from '@/lib/lead-generation/core';
import { readAreaPartners, googleStale, STALE_DAYS } from '@/lib/lead-pool/service';

/**
 * Member download of the cached partner rows for their own area (shared Lead Pool).
 * The cache is still refreshed every 30 days by the discovery engine; this is a
 * point-in-time copy so members can work their list offline / in a spreadsheet.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, include: { practiceProfile: true } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const profile = user.practiceProfile;
    const zip = (req.nextUrl.searchParams.get('zipCode') || profile?.zipCode || '').replace(/\D/g, '').slice(0, 5);
    const state = (profile?.states?.[0] || '').toUpperCase();
    if (!zip) return NextResponse.json({ error: 'no_zip', message: 'Add your ZIP code in Settings → Practice Profile first.' }, { status: 400 });

    const rows = await readAreaPartners(state, zip);
    const header = ['Name', 'Partner type', 'Specialty', 'Address', 'City', 'State', 'ZIP', 'Phone', 'Email(s)', 'Website', 'Rating', 'Reviews', 'NPI', 'Sources', 'Cached (updated)', 'Needs refresh'];
    const csv = [header, ...rows.map((r) => [
      r.name, r.partnerType, r.taxonomy, r.address, r.city, r.state, r.zip, r.phone,
      emailEvidence(r.emails).map((e) => e.email).join('; '),
      r.website ?? '', r.rating ?? '', r.reviewCount ?? '', r.npi ?? '',
      (r.sources || []).join('; '), r.updatedAt.toISOString().slice(0, 10), googleStale(r) ? `yes (>${STALE_DAYS}d)` : 'no',
    ])].map((row) => row.map(csvCell).join(',')).join('\r\n');
    return new NextResponse(String.fromCharCode(0xfeff) + csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="referral-partners-${zip}.csv"`, 'Cache-Control': 'private, no-store' } });
  } catch (e) { console.error('[lead-pool] member export failed', e); return NextResponse.json({ error: 'Export could not be generated.' }, { status: 500 }); }
}
