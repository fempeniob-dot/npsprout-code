import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { authorizeBuilder, builderFailure, BuilderError } from '@/lib/visual-builder/server';

export const dynamic = 'force-dynamic';
const PAGE = 30;

/** The list behind "Earlier versions" on My Website, newest first. Going back is the 'restore' action of the address above this one. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await authorizeBuilder(req, id);
    const cursor = req.nextUrl.searchParams.get('cursor');
    const from = cursor ? await prisma.visualWebsiteRevision.findFirst({ where: { id: cursor, websiteId: id }, select: { id: true, createdAt: true } }) : null;
    if (cursor && !from) throw new BuilderError('That part of the list is not available any more. Open it again.', 400);
    const [site, rows] = await Promise.all([
      prisma.visualWebsite.findUnique({ where: { id }, select: { publishedVersionId: true } }),
      prisma.visualWebsiteRevision.findMany({
        where: { websiteId: id, ...(from ? { OR: [{ createdAt: { lt: from.createdAt } }, { createdAt: from.createdAt, id: { lt: from.id } }] } : {}) },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: PAGE + 1, select: { id: true, name: true, type: true, createdAt: true },
      }),
    ]);
    return NextResponse.json({ versions: rows.slice(0, PAGE), nextCursor: rows.length > PAGE ? rows[PAGE - 1].id : null, publishedVersionId: site?.publishedVersionId ?? null }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) { return builderFailure(e); }
}
