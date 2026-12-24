export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logActivity } from '@/lib/admin/sitebot/ops';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await params;
  try {
    const { title, content, tags, status, scheduledAt, imageUrl } = (await request.json()) ?? {};
    const post = await prisma.siteBotPost.update({
      where: { id },
      data: {
        ...(title !== undefined && { title }),
        ...(content !== undefined && { content }),
        ...(tags !== undefined && { tags }),
        ...(status !== undefined && { status }),
        ...(scheduledAt !== undefined && { scheduledAt: scheduledAt ? new Date(scheduledAt) : null }),
        ...(status === 'published' && { publishedAt: new Date() }),
        ...(imageUrl !== undefined && { imageUrl }),
      },
    });
    if (status === 'published') await logActivity('post_published', `Published post: "${post.title}"`, gate.admin.name || gate.admin.email);
    return NextResponse.json(post);
  } catch (err) {
    console.error('[sitebot] update post failed', err);
    return NextResponse.json({ error: 'Failed to update post' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await params;
  try {
    await prisma.siteBotPost.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete post' }, { status: 500 });
  }
}
