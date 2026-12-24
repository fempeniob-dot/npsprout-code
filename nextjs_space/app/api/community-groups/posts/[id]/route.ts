export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

async function getUser(email: string) {
  return prisma.user.findUnique({ where: { email } });
}

// PATCH /api/community-groups/posts/[id] -> update status/content/schedule (mark posted, reschedule, edit)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await getUser(session.user.email);
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const existing = await prisma.groupPost.findUnique({ where: { id: (await params).id } });
    if (!existing || existing.userId !== user.id) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await req.json();
    const data: any = {};
    if (typeof body?.content === 'string') data.content = body.content;
    if (typeof body?.title === 'string') data.title = body.title;
    if (typeof body?.status === 'string') {
      data.status = body.status;
      if (body.status === 'posted') data.postedAt = new Date();
    }
    if (body?.scheduledFor !== undefined) {
      data.scheduledFor = body.scheduledFor ? new Date(body.scheduledFor) : null;
    }

    const post = await prisma.groupPost.update({ where: { id: (await params).id }, data });
    return NextResponse.json({ post });
  } catch (e) {
    console.error('PATCH /api/community-groups/posts/[id] error:', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/community-groups/posts/[id]
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await getUser(session.user.email);
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const existing = await prisma.groupPost.findUnique({ where: { id: (await params).id } });
    if (!existing || existing.userId !== user.id) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    await prisma.groupPost.delete({ where: { id: (await params).id } });
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error('DELETE /api/community-groups/posts/[id] error:', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
