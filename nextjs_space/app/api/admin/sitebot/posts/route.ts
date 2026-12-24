export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logActivity } from '@/lib/admin/sitebot/ops';

export async function GET() {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const posts = await prisma.siteBotPost.findMany({ orderBy: { createdAt: 'desc' } });
  return NextResponse.json(posts, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const { title, content, tags, status, scheduledAt, imageUrl } = (await request.json()) ?? {};
    if (!title || !String(title).trim()) return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    const post = await prisma.siteBotPost.create({
      data: {
        title: String(title).trim(), content: content ?? '', tags: Array.isArray(tags) ? tags : [], status: status ?? 'draft',
        scheduledAt: scheduledAt ? new Date(scheduledAt) : null, publishedAt: status === 'published' ? new Date() : null,
        imageUrl: imageUrl ?? null, createdById: gate.admin.id,
      },
    });
    await logActivity('post_created', `Created post: "${post.title}"`, gate.admin.name || gate.admin.email);
    return NextResponse.json(post, { status: 201 });
  } catch (err) {
    console.error('[sitebot] create post failed', err);
    return NextResponse.json({ error: 'Failed to create post' }, { status: 500 });
  }
}
