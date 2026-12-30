export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { pendingApprovals, teamAgentFromCopilotId } from '@/lib/ai-team/server';
import { resolveAsk, teamTurn } from '@/lib/ai-team/engine';
import { turnResponse } from '@/lib/ai-team/turn-response';

/** GET /api/ai-team/approvals — questions the team is waiting on. */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  return NextResponse.json({ approvals: await pendingApprovals(userId) }, { headers: { 'Cache-Control': 'no-store' } });
}

/** POST { messageId, action: 'approve' | 'skip' } — approve sends "Go ahead" to that agent; skip just clears it. */
export async function POST(req: Request) {
  return turnResponse(req, async (emit) => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const messageId = typeof body?.messageId === 'string' ? body.messageId : '';
  const action = body?.action === 'approve' ? 'approve' : 'skip';
  if (!messageId) return NextResponse.json({ error: 'Missing approval' }, { status: 400 });
  const resolved = await resolveAsk(userId, messageId);
  if (!resolved) return NextResponse.json({ error: 'This question is no longer open.' }, { status: 404 });
  if (action === 'skip') return NextResponse.json({ ok: true, conversationId: resolved.conversationId });
  const agent = teamAgentFromCopilotId(resolved.agentId);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { firstName: true, name: true, role: true } });
  try {
    const reply = await teamTurn({ userId, role: user?.role, userLabel: user?.firstName || user?.name || undefined, agentId: agent?.id || 'sage', message: 'Looks good. Go ahead!', onStep: (label, agentId) => emit({ type: 'step', label, agentId }), conversationId: resolved.conversationId, page: body?.page && typeof body.page === 'object' ? { url: typeof body.page.url === 'string' ? body.page.url : undefined, title: typeof body.page.title === 'string' ? body.page.title : undefined } : undefined });
    return NextResponse.json({ ok: true, reply });
  } catch (e) {
    console.error('[ai-team/approvals]', e);
    return NextResponse.json({ error: "Approved, but the agent couldn't continue just now. Open the chat to try again." }, { status: 502 });
  }
  }, 'ai-team/approvals');
}
