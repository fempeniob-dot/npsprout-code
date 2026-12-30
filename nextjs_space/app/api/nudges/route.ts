export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { agentChatOpen } from '@/lib/feature-access';
import { currentNudge } from '@/lib/task-links';
import { prisma } from '@/lib/db';

/**
 * GET /api/nudges — Fetch active nudges for the current user
 * PATCH /api/nudges — Dismiss or click a nudge
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ nudges: [] });
    }

    // Expire old nudges
    await prisma.smartNudge.updateMany({
      where: {
        userId: session.user.id,
        status: 'active',
        expiresAt: { lt: new Date() },
      },
      data: { status: 'expired' },
    });

    const nudges = await prisma.smartNudge.findMany({
      where: {
        userId: session.user.id,
        status: 'active',
      },
      orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
      take: 5,
      select: {
        id: true,
        nudgeType: true,
        triggerRule: true,
        title: true,
        message: true,
        ctaLabel: true,
        ctaUrl: true,
        priority: true,
        createdAt: true,
      },
    });

    const chat = await agentChatOpen(session.user.id);
    return NextResponse.json({ nudges: nudges.map((n) => currentNudge(n, chat)) });
  } catch (error) {
    console.error('Fetch nudges error:', error);
    return NextResponse.json({ nudges: [] });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { nudgeId, action } = await request.json();
    if (!nudgeId || !['dismiss', 'click'].includes(action)) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const nudge = await prisma.smartNudge.findFirst({
      where: { id: nudgeId, userId: session.user.id },
    });
    if (!nudge) {
      return NextResponse.json({ error: 'Nudge not found' }, { status: 404 });
    }

    await prisma.smartNudge.update({
      where: { id: nudgeId },
      data: {
        status: action === 'dismiss' ? 'dismissed' : 'clicked',
        ...(action === 'dismiss' ? { dismissedAt: new Date() } : { clickedAt: new Date() }),
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Nudge action error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
