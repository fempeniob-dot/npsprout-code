export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const groups = await prisma.communityGroup.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ groups });
  } catch (e) {
    console.error('GET /api/community-groups error:', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await req.json();
    const group = await prisma.communityGroup.create({
      data: {
        userId: user.id,
        name: body.name,
        platform: body.platform || 'facebook',
        url: body.url || null,
        memberCount: body.memberCount || null,
        category: body.category || null,
      },
    });
    // Track milestone
    try {
      await prisma.userMilestone.upsert({
        where: { userId_milestone: { userId: user.id, milestone: 'first_group_joined' } },
        create: { userId: user.id, milestone: 'first_group_joined' },
        update: {},
      });
    } catch {}

    return NextResponse.json({ group });
  } catch (e) {
    console.error('POST /api/community-groups error:', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
