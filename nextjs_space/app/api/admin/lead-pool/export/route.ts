export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { csvCell, emailEvidence, STATES } from '@/lib/lead-generation/core';
import { googleStale, STALE_DAYS } from '@/lib/lead-pool/service';
import { Prisma } from '@prisma/client';

/**
 * Download the SHARED Lead Pool (the cached “database”) as CSV. Rows keep being
 * refreshed on the 30-day policy; this export is a point-in-time copy of the cache.
 */
export async function GET(req: NextRequest) {
  const gate = await requireAdmin(); if (gate.response) return gate.response;
  try {
    const q = req.nextUrl.searchParams;
    const state = q.get('state') ?? '';
    const where: Prisma.LeadPoolEntryWhereInput = {};
    if (STATES.includes(state)) where.state = state;
    const rows = await prisma.leadPoolEntry.findMany({ where, orderBy: [{ state: 'asc' }, { city: 'asc' }, { name: 'asc' }], take: 5000 });
    const header = ['Key', 'NPI', 'Place ID', 'Name', 'Partner type', 'Taxonomy', 'Address', 'City', 'State', 'ZIP', 'Phone', 'Website', 'Rating', 'Reviews', 'Emails', 'Sources', 'Google refreshed', 'Google stale', 'NPI refreshed', 'Updated'];
    const csv = [header, ...rows.map((r) => [
      r.key, r.npi ?? '', r.placeId ?? '', r.name, r.partnerType, r.taxonomy, r.address, r.city, r.state, r.zip, r.phone, r.website ?? '',
      r.rating ?? '', r.reviewCount ?? '',
      emailEvidence(r.emails).map((e) => e.email).join('; '),
      (r.sources || []).join('; '),
      r.googleRefreshedAt ? r.googleRefreshedAt.toISOString().slice(0, 10) : '',
      googleStale(r) ? `yes (>${STALE_DAYS}d)` : 'no',
      r.npiRefreshedAt ? r.npiRefreshedAt.toISOString().slice(0, 10) : '',
      r.updatedAt.toISOString().slice(0, 10),
    ])].map((row) => row.map(csvCell).join(',')).join('\r\n');
    return new NextResponse(String.fromCharCode(0xfeff) + csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="lead-pool${state ? '-' + state : ''}.csv"`, 'Cache-Control': 'private, no-store' } });
  } catch (e) { console.error('[lead-pool] admin export failed', e); return NextResponse.json({ error: 'Export could not be generated.' }, { status: 500 }); }
}
