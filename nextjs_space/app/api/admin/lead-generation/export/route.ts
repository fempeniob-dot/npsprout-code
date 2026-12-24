export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { csvCell, emailEvidence, STATES } from '@/lib/lead-generation/core';
import { maskSuppressed } from '@/lib/lead-generation/store';
import { Prisma } from '@prisma/client';

function endatoCells(r: { appendStatus: string | null; enrichment: unknown }) {
  const e = r.appendStatus === 'matched' && r.enrichment && typeof r.enrichment === 'object' ? (r.enrichment as { endato?: Record<string, unknown> }).endato : undefined;
  if (!e) return ['', '', '', ''];
  return [e.mobile ?? '', e.email ?? '', e.address ?? '', typeof e.identityScore === 'number' ? e.identityScore.toFixed(2) : ''];
}

export async function GET(req: NextRequest) {
  const gate = await requireAdmin(); if (gate.response) return gate.response;
  try {
    const q = req.nextUrl.searchParams;
    const state = q.get('state') ?? ''; const status = q.get('status') ?? '';
    const where: Prisma.LeadGenProspectWhereInput = {};
    if (STATES.includes(state)) where.state = state;
    if (['new', 'qualified', 'contacted'].includes(status)) where.status = status;
    if (status === 'do_not_contact') return NextResponse.json({ error: 'Do-not-contact prospects cannot be exported.' }, { status: 409 });
    if (q.get('opportunities') === '1') where.opportunityScore = { gt: 0 };
    // Same visible page as the table; never silently truncate a national export.
    const page = Math.max(1, Math.min(10000, Number(q.get('page')) || 1));
    const rows = await maskSuppressed(await prisma.leadGenProspect.findMany({ where, orderBy: [{ opportunityScore: 'desc' }, { id: 'asc' }], skip: (page - 1) * 50, take: 50 }));
    const header = ['NPI', 'Name', 'Entity type', 'City', 'State', 'ZIP', 'Phone', 'Website', 'Rating', 'Reviews', 'Verified emails', 'Signals', 'Registry source', 'Maps source', 'Status', 'Endato mobile', 'Endato email', 'Endato address', 'Endato identity score'];
    const csv = [header, ...rows.filter(r => r.status !== 'do_not_contact').map(r => [r.npi, r.name, r.entityType, r.city, r.state, r.postalCode, r.phone, r.website, r.rating, r.reviewCount,
      emailEvidence(r.emails).filter(e => e.status === 'safe' && e.checkedAt && Date.now() - Date.parse(e.checkedAt) < 30 * 86400000).map(e => e.email).join('; '),
      r.signals.join('; '), r.registryUrl, r.mapsUrl, r.status, ...endatoCells(r)])].map(row => row.map(csvCell).join(',')).join('\r\n');
    return new NextResponse(String.fromCharCode(0xfeff) + csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="npsprout-prospects-page-${page}.csv"`, 'Cache-Control': 'private, no-store' } });
  } catch (e) { console.error('[lead-generation] export failed', e); return NextResponse.json({ error: 'Export could not be generated.' }, { status: 500 }); }
}
