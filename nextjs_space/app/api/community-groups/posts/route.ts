export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

async function getUser(email: string) {
  return prisma.user.findUnique({ where: { email } });
}

// GET /api/community-groups/posts?status=scheduled|library|posted|draft
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await getUser(session.user.email);
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const status = req.nextUrl.searchParams.get('status');
    const where: any = { userId: user.id };
    if (status) where.status = status;

    const posts = await prisma.groupPost.findMany({
      where,
      orderBy: [{ scheduledFor: 'asc' }, { createdAt: 'desc' }],
      take: 200,
    });
    return NextResponse.json({ posts });
  } catch (e) {
    console.error('GET /api/community-groups/posts error:', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/community-groups/posts  -> create a scheduled post, library item, or draft
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await getUser(session.user.email);
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await req.json();
    const content = (body?.content || '').trim();
    if (!content) return NextResponse.json({ error: 'Content is required' }, { status: 400 });

    const status = body?.status || 'draft';
    const scheduledFor = body?.scheduledFor ? new Date(body.scheduledFor) : null;

    const post = await prisma.groupPost.create({
      data: {
        userId: user.id,
        groupId: body?.groupId || null,
        groupName: body?.groupName || null,
        platform: body?.platform || 'facebook',
        title: body?.title || null,
        content,
        postType: body?.postType || null,
        status,
        scheduledFor,
      },
    });
    return NextResponse.json({ post });
  } catch (e) {
    console.error('POST /api/community-groups/posts error:', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
