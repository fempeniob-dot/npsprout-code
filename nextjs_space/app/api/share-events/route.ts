export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

// Log a share event
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { type, platform, entityId, entityTitle, metadata } = await req.json();

    if (!type || !platform) {
      return NextResponse.json({ error: 'type and platform required' }, { status: 400 });
    }

    const event = await prisma.shareEvent.create({
      data: {
        userId: session.user.id,
        type,
        platform,
        entityId: entityId || null,
        entityTitle: entityTitle || null,
        metadata: metadata || null,
      },
    });

    return NextResponse.json({ success: true, id: event.id });
  } catch (error) {
    console.error('Error logging share event:', error);
    return NextResponse.json({ error: 'Failed to log share event' }, { status: 500 });
  }
}
