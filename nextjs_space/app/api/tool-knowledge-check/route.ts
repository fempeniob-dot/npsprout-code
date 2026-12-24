export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getKnowledgeCheck } from '@/lib/tool-knowledge-checks';
import { getToolBySlug } from '@/lib/tool-marketing-data';

/**
 * Phase 2 — Learn in the flow of work.
 *
 * Records that a user answered a tool's inline knowledge check correctly.
 * Awards a small one-time point reward per tool so the retrieval-practice loop
 * is measurable and reinforced, without any schema change (uses the generic
 * ActionLog). Idempotent: points are only granted the first time.
 */
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { slug, correct, refresher } = await req.json();
    if (!slug || typeof correct !== 'boolean') {
      return NextResponse.json({ error: 'slug and correct are required' }, { status: 400 });
    }

    const check = getKnowledgeCheck(slug);
    if (!check) return NextResponse.json({ error: 'Unknown knowledge check' }, { status: 404 });

    // Only reward a correct answer.
    if (!correct) {
      return NextResponse.json({ recorded: true, pointsAwarded: 0, alreadyEarned: false });
    }

    // Phase 4 — Spaced-repetition refresher. Repeatable weekly (NOT idempotent):
    // each successful refresher logs a fresh `tool_refresher` action and awards
    // a small reward so the retrieval loop stays warm over time.
    if (refresher) {
      const tool = getToolBySlug(slug);
      const points = 5;
      await prisma.actionLog.create({
        data: {
          userId: session.user.id,
          actionType: 'tool_refresher',
          category: 'Learning',
          title: `Refresher: ${tool?.name || slug}`,
          description: 'Completed a spaced-repetition refresher',
          metadata: { slug },
          completed: true,
          completedAt: new Date(),
          points,
        },
      });
      return NextResponse.json({ recorded: true, pointsAwarded: points, alreadyEarned: false, refresher: true });
    }

    const existing = await prisma.actionLog.findFirst({
      where: {
        userId: session.user.id,
        actionType: 'tool_knowledge_check',
        metadata: { path: ['slug'], equals: slug } as any,
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json({ recorded: true, pointsAwarded: 0, alreadyEarned: true });
    }

    const tool = getToolBySlug(slug);
    const points = 10;
    await prisma.actionLog.create({
      data: {
        userId: session.user.id,
        actionType: 'tool_knowledge_check',
        category: 'Learning',
        title: `Knowledge check: ${tool?.name || slug}`,
        description: 'Answered the in-tool knowledge check correctly',
        metadata: { slug },
        completed: true,
        completedAt: new Date(),
        points,
      },
    });

    return NextResponse.json({ recorded: true, pointsAwarded: points, alreadyEarned: false });
  } catch (error) {
    console.error('Error recording knowledge check:', error);
    return NextResponse.json({ error: 'Failed to record knowledge check' }, { status: 500 });
  }
}
