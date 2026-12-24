export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

const STATUSES = new Set(['started', 'completed', 'stopped']);

// GET /api/guides/progress — all guide progress rows + the auto-guides preference
export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const [rows, user] = await Promise.all([
    prisma.guideProgress.findMany({
      where: { userId },
      select: { tourId: true, stepIndex: true, status: true, completedAt: true, updatedAt: true },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { autoGuides: true } }),
  ]);
  return NextResponse.json({ progress: rows, autoGuides: user?.autoGuides ?? false });
}

// POST /api/guides/progress — upsert { tourId, stepIndex, status }
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  let body: { tourId?: string; stepIndex?: number; status?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }
  const tourId = typeof body.tourId === 'string' ? body.tourId.slice(0, 80) : '';
  const stepIndex = Number.isInteger(body.stepIndex) ? Math.max(0, Math.min(99, body.stepIndex as number)) : 0;
  const status = STATUSES.has(body.status || '') ? (body.status as string) : 'started';
  if (!tourId) return NextResponse.json({ error: 'tourId required' }, { status: 400 });
  const completedAt = status === 'completed' ? new Date() : null;
  const row = await prisma.guideProgress.upsert({
    where: { userId_tourId: { userId, tourId } },
    create: { userId, tourId, stepIndex, status, completedAt },
    update: { stepIndex, status, completedAt },
    select: { tourId: true, stepIndex: true, status: true },
  });
  return NextResponse.json({ progress: row });
}

// PATCH /api/guides/progress — { autoGuides: boolean } (Settings → "Show guided tutorials automatically")
export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  let body: { autoGuides?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }
  if (typeof body.autoGuides !== 'boolean') {
    return NextResponse.json({ error: 'autoGuides (boolean) required' }, { status: 400 });
  }
  const user = await prisma.user.update({
    where: { id: userId },
    data: { autoGuides: body.autoGuides },
    select: { autoGuides: true },
  });
  return NextResponse.json({ autoGuides: user.autoGuides });
}
