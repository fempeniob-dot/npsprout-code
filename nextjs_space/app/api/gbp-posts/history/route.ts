export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const posts = await prisma.generatedContent.findMany({
      where: { userId: user.id, platform: 'gbp_post' },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    const formatted = posts.map((p) => {
      let parsed: { text?: string; cta?: string; angle?: string; charCount?: number; copied?: boolean } = {};
      try { parsed = JSON.parse(p.content); } catch { parsed = { text: p.content }; }
      return {
        id: p.id,
        text: parsed.text || p.content,
        cta: parsed.cta || 'Learn More',
        category: p.contentType,
        angle: parsed.angle || '',
        charCount: parsed.charCount || (parsed.text || p.content).length,
        copied: parsed.copied || false,
        createdAt: p.createdAt,
      };
    });

    return NextResponse.json({ posts: formatted });
  } catch (error) {
    console.error('GBP history error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
