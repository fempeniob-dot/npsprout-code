export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { cleanCampaignName, defaultCampaignName, resultsPatch, toFull, toSummary } from '@/lib/lead-search/campaigns';

async function currentUser() {
  const session = await auth();
  if (!session?.user?.email) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
  if (!user) return { error: NextResponse.json({ error: 'User not found' }, { status: 404 }) };
  return { user, session };
}

/** List the member's saved lead-search campaigns (newest first). `?full=1` includes results. */
export async function GET(req: NextRequest) {
  const r = await currentUser();
  if ('error' in r) return r.error;
  if (freeUserPreviewActive(r.session)) return NextResponse.json({ campaigns: [] });
  const full = req.nextUrl.searchParams.get('full') === '1';
  const rows = await prisma.discoveryCampaign.findMany({ where: { userId: r.user.id }, orderBy: { searchedAt: 'desc' }, take: 200 });
  return NextResponse.json({ campaigns: rows.map(full ? toFull : toSummary) });
}

/** Create a campaign for a search that is about to run (results arrive via PATCH). */
export async function POST(req: NextRequest) {
  const r = await currentUser();
  if ('error' in r) return r.error;
  if (freeUserPreviewActive(r.session)) return NextResponse.json({ error: 'preview_read_only' }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const loc = {
    zip: String(body?.zip ?? '').replace(/\D/g, '').slice(0, 5),
    city: String(body?.city ?? '').trim().slice(0, 80),
    state: String(body?.state ?? '').trim().toUpperCase().slice(0, 2),
  };
  const name = cleanCampaignName(body?.name) || defaultCampaignName(loc);
  const row = await prisma.discoveryCampaign.create({ data: { userId: r.user.id, name, ...loc, ...resultsPatch(body) } });
  return NextResponse.json({ campaign: toSummary(row) });
}
