export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logActivity } from '@/lib/admin/sitebot/ops';

export async function GET() {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const listings = await prisma.siteBotListing.findMany({ include: { client: true }, orderBy: { createdAt: 'desc' } });
  return NextResponse.json(listings, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const { directory, profileUrl, status, content, specialties, clientId } = (await request.json()) ?? {};
    if (!directory || !clientId) return NextResponse.json({ error: 'Directory and client are required' }, { status: 400 });
    const listing = await prisma.siteBotListing.create({
      data: { directory, profileUrl: profileUrl || null, status: status ?? 'draft', content: content ?? '', specialties: Array.isArray(specialties) ? specialties : [], clientId, createdById: gate.admin.id },
      include: { client: true },
    });
    await logActivity('listing_created', `Created ${directory} listing for ${listing.client?.name ?? 'client'}`, gate.admin.name || gate.admin.email);
    return NextResponse.json(listing, { status: 201 });
  } catch (err) {
    console.error('[sitebot] create listing failed', err);
    return NextResponse.json({ error: 'Failed to create listing' }, { status: 500 });
  }
}
