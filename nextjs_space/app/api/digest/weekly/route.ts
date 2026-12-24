export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { buildAndStoreDigest, lastWeekBounds } from '@/lib/digest/build';

async function currentUserId(): Promise<string | null> {
  const session = await auth();
  if (!session?.user?.email) return null;
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
  return user?.id ?? null;
}

/** Latest cross-pillar digest (the same one the Sunday email sends); built on demand if missing. */
export async function GET() {
  try {
    const userId = await currentUserId();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { weekStart } = lastWeekBounds();
    let digest = await prisma.weeklyDigest.findUnique({ where: { userId_weekStart: { userId, weekStart } } });
    if (!digest || digest.aiModel !== 'rules-v1') digest = (await buildAndStoreDigest(userId)).row;
    return NextResponse.json({ digest });
  } catch (error) {
    console.error('[digest/weekly GET]', error);
    return NextResponse.json({ error: 'Could not load digest' }, { status: 500 });
  }
}

export async function POST() {
  try {
    const userId = await currentUserId();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { row } = await buildAndStoreDigest(userId);
    return NextResponse.json({ digest: row });
  } catch (error) {
    console.error('[digest/weekly POST]', error);
    return NextResponse.json({ error: 'Could not refresh digest' }, { status: 500 });
  }
}
