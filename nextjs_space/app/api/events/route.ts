export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

// POST /api/events — batch event ingestion
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id || null;
    const body = await req.json();
    const { events } = body as { events: Array<{
      eventType: string;
      eventName: string;
      metadata?: string | Record<string, unknown>;
      page?: string;
      sessionId?: string;
      duration?: number;
    }> };

    if (!events || !Array.isArray(events) || events.length === 0) {
      return NextResponse.json({ error: 'No events provided' }, { status: 400 });
    }

    // Limit batch size to prevent abuse
    const batch = events.slice(0, 50);

    await prisma.userEvent.createMany({
      data: batch.map(e => ({
        userId,
        eventType: e.eventType || 'unknown',
        eventName: e.eventName || 'unknown',
        metadata: e.metadata ? (typeof e.metadata === 'string' ? e.metadata : JSON.stringify(e.metadata)) : null,
        page: e.page || null,
        sessionId: e.sessionId || null,
        duration: e.duration || null,
      })),
    });

    return NextResponse.json({ ok: true, count: batch.length });
  } catch (error) {
    console.error('[Events API] Error:', error);
    return NextResponse.json({ ok: true }); // fail silently — never block the UI
  }
}
