export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { cleanCampaignName, ownedCampaign, resultsPatch, toFull, toSummary } from '@/lib/lead-search/campaigns';

type Ctx = { params: Promise<{ id: string }> };

async function owner(id: string) {
  const session = await auth();
  if (!session?.user?.email) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
  if (!user) return { error: NextResponse.json({ error: 'User not found' }, { status: 404 }) };
  const row = await ownedCampaign(user.id, id);
  if (!row) return { error: NextResponse.json({ error: 'Not found' }, { status: 404 }) };
  return { row, session };
}

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const r = await owner(id);
  if ('error' in r) return r.error;
  return NextResponse.json({ campaign: toFull(r.row) });
}

/** Rename, or store results for one or more sources. `refresh: true` resets the search date. */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const r = await owner(id);
  if ('error' in r) return r.error;
  if (freeUserPreviewActive(r.session)) return NextResponse.json({ error: 'preview_read_only' }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const data: Record<string, any> = resultsPatch(body);
  if (body?.name !== undefined) {
    const name = cleanCampaignName(body.name);
    if (!name) return NextResponse.json({ error: 'Name cannot be empty.' }, { status: 400 });
    data.name = name;
  }
  if (body?.refresh === true) data.searchedAt = new Date();
  if (Object.keys(data).length === 0) return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
  const row = await prisma.discoveryCampaign.update({ where: { id: r.row.id }, data });
  return NextResponse.json({ campaign: toSummary(row) });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const r = await owner(id);
  if ('error' in r) return r.error;
  if (freeUserPreviewActive(r.session)) return NextResponse.json({ error: 'preview_read_only' }, { status: 403 });
  await prisma.discoveryCampaign.delete({ where: { id: r.row.id } });
  return NextResponse.json({ ok: true });
}
