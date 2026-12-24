import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireStudio, studioFailure } from '@/lib/content-studio/server';
import { StudioError } from '@/lib/content-studio/contracts';
export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  try {
    const userId = await requireStudio();
    const id = req.nextUrl.searchParams.get('id') || '';
    const row = await prisma.studioDraft.findFirst({ where: { id, userId }, select: { id: true } });
    if (!row) throw new StudioError(404, 'Draft not found.');
    const before = Number(req.nextUrl.searchParams.get('before') || 2147483647);
    if (!Number.isInteger(before) || before < 1) throw new StudioError(400, 'Invalid history cursor.');
    const revisions = await prisma.studioRevision.findMany({ where: { draftId: id, version: { lt: before } }, orderBy: { version: 'desc' }, take: 21, select: { version: true, payload: true, createdAt: true } });
    return NextResponse.json({ revisions: revisions.slice(0, 20), nextBefore: revisions.length > 20 ? revisions[19].version : null }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return studioFailure(error); }
}
