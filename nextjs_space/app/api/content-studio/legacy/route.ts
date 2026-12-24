import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireStudio, studioFailure } from '@/lib/content-studio/server';
export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  try {
    const userId = await requireStudio();
    const cursor = req.nextUrl.searchParams.get('cursor');
    const items = await prisma.contentCalendarItem.findMany({ where: { userId }, orderBy: { id: 'asc' }, take: 26, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), select: { id: true, content: true, platform: true, status: true } });
    return NextResponse.json({ items: items.slice(0,25), nextCursor: items.length > 25 ? items[24].id : null });
  } catch(error) { return studioFailure(error); }
}
