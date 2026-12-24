export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { csvCell } from '@/lib/lead-generation/core';
import { VERIFIED_MIN } from '@/lib/enrichment/confidence';
import { campaignRows, toFull } from '@/lib/lead-search/campaigns';

function bestConfidence(p: any): number {
  const vals: number[] = [];
  if (typeof p?.phoneConfidence === 'number') vals.push(p.phoneConfidence);
  for (const e of Array.isArray(p?.emails) ? p.emails : []) if (typeof e?.confidence === 'number') vals.push(e.confidence);
  for (const f of Array.isArray(p?.phoneFacts) ? p.phoneFacts : []) if (typeof f?.confidence === 'number') vals.push(f.confidence);
  return vals.length ? Math.max(...vals) : 0;
}

/**
 * CSV download of saved lead-search campaigns: `?id=<campaign>` for one,
 * `?all=1` for every campaign; add `&verified=1` for source-verified contacts only.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const q = req.nextUrl.searchParams;
    const id = q.get('id');
    const all = q.get('all') === '1';
    const verified = q.get('verified') === '1';
    const rows = all
      ? await prisma.discoveryCampaign.findMany({ where: { userId: user.id }, orderBy: { searchedAt: 'desc' } })
      : id ? await prisma.discoveryCampaign.findMany({ where: { id, userId: user.id } }) : [];
    if (rows.length === 0) return NextResponse.json({ error: 'No saved search found.' }, { status: 404 });

    const filter = verified ? (p: any) => bestConfidence(p) >= VERIFIED_MIN : () => true;
    const leads = rows.flatMap((r) => campaignRows(toFull(r), filter));
    const header = ['Campaign', 'Date searched', 'Source', 'Name', 'Specialty / Partner type', 'Practice', 'Address', 'City', 'State', 'ZIP', 'Phone', 'Email(s)', 'Website', 'Rating', 'Reviews', 'NPI'];
    const csv = [header, ...leads.map((p) => [
      p._campaign, p._searchedAt, p._source, p.name ?? '', p.specialty ?? p.partnerType ?? p.type ?? '', p.practiceName ?? '',
      p.address ?? '', p.city ?? '', p.state ?? '', p.zip ?? p.zipCode ?? '', p.phone ?? '',
      [p.email, ...(Array.isArray(p.emails) ? p.emails.map((e: any) => e?.email) : [])].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join('; '),
      p.website ?? '', p.rating ?? '', p.reviewCount ?? '', p.npi ?? '',
    ])].map((row) => row.map(csvCell).join(',')).join('\r\n');
    const base = all ? 'all-campaigns' : rows[0].name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'campaign';
    return new NextResponse(String.fromCharCode(0xfeff) + csv, {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="referral-leads-${base}${verified ? '-verified' : ''}.csv"`, 'Cache-Control': 'private, no-store' },
    });
  } catch (e) {
    console.error('[campaigns] export failed', e);
    return NextResponse.json({ error: 'Export could not be generated.' }, { status: 500 });
  }
}
