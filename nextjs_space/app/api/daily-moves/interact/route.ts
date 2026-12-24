export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

const VALID_EVENTS = new Set(['do_now', 'later', 'not_relevant']);

// Records a member's interaction with a Daily Move for the analytics pipeline.
// - do_now:       member opened the move to work on it (no points; completion is separate)
// - later:        snooze this move for the rest of today
// - not_relevant: dismiss this move (suppressed for 30 days)
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await req.json().catch(() => ({}));
    const { moveId, actionType, event } = body ?? {};
    if (!event || !VALID_EVENTS.has(event)) {
      return NextResponse.json({ error: 'Invalid event' }, { status: 400 });
    }

    // Resolve actionType from the template if only moveId was supplied.
    let resolvedActionType: string | null = typeof actionType === 'string' ? actionType : null;
    let resolvedTemplateId: string | null = typeof moveId === 'string' ? moveId : null;
    if (!resolvedActionType && resolvedTemplateId) {
      const tpl = await prisma.moveTemplate.findUnique({ where: { id: resolvedTemplateId }, select: { actionType: true } });
      resolvedActionType = tpl?.actionType ?? null;
    }
    if (!resolvedActionType) {
      return NextResponse.json({ error: 'actionType or moveId required' }, { status: 400 });
    }

    const moveDate = new Date().toISOString().slice(0, 10);
    await prisma.moveInteraction.create({
      data: {
        userId: user.id,
        templateId: resolvedTemplateId,
        actionType: resolvedActionType,
        event,
        moveDate,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Daily move interaction error:', error);
    return NextResponse.json({ error: 'Failed to record interaction' }, { status: 500 });
  }
}
