export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { getStats } from '@/lib/admin/sitebot/ops';

export async function GET() {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const now = new Date();
  const [stats, nextPost, recentActivity] = await Promise.all([
    getStats(),
    prisma.siteBotPost.findFirst({ where: { status: 'scheduled', scheduledAt: { gte: now } }, orderBy: { scheduledAt: 'asc' }, select: { scheduledAt: true } }),
    prisma.siteBotActivity.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
  ]);
  return NextResponse.json({ ...stats, nextScheduledPost: nextPost?.scheduledAt?.toISOString() ?? null, recentActivity }, { headers: { 'Cache-Control': 'no-store' } });
}
