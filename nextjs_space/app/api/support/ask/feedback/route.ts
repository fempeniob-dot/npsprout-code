export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';

/** POST /api/support/ask/feedback — thumbs up/down on an Ava answer. */
export async function POST(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const turnId = typeof body?.turnId === 'string' ? body.turnId : '';
  const feedback = body?.feedback === 'up' || body?.feedback === 'down' ? (body.feedback as 'up' | 'down') : null;
  if (!turnId || !feedback) return NextResponse.json({ error: 'Invalid feedback' }, { status: 400 });

  const turn = await prisma.supportAiTurn.findFirst({ where: { id: turnId, userId }, select: { id: true, feedback: true, articleIds: true } });
  if (!turn) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (turn.feedback === feedback) return NextResponse.json({ ok: true });

  await prisma.supportAiTurn.update({ where: { id: turn.id }, data: { feedback } });
  const top = turn.articleIds[0];
  if (top) {
    const undo = turn.feedback;
    await prisma.supportArticle.update({
      where: { id: top },
      data: {
        helpfulCount: { increment: (feedback === 'up' ? 1 : 0) - (undo === 'up' ? 1 : 0) },
        notHelpfulCount: { increment: (feedback === 'down' ? 1 : 0) - (undo === 'down' ? 1 : 0) },
      },
    }).catch(() => undefined);
  }
  return NextResponse.json({ ok: true });
}
