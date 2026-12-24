export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await req.json();
    const group = await prisma.communityGroup.updateMany({
      where: { id: (await params).id, userId: user.id },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.platform !== undefined && { platform: body.platform }),
        ...(body.url !== undefined && { url: body.url }),
        ...(body.memberCount !== undefined && { memberCount: body.memberCount }),
        ...(body.category !== undefined && { category: body.category }),
        ...(body.posted !== undefined && { posted: body.posted }),
        ...(body.notes !== undefined && { notes: body.notes }),
      },
    });
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error('PUT /api/community-groups/[id] error:', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    await prisma.communityGroup.deleteMany({ where: { id: (await params).id, userId: user.id } });
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error('DELETE /api/community-groups/[id] error:', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
