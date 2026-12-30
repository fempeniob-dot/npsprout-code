export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { allowMessage } from '@/lib/support/shared';
import { teamTurn } from '@/lib/ai-team/engine';
import { turnResponse } from '@/lib/ai-team/turn-response';
import { getAiAgent } from '@/lib/ai-team/agents';
import { FocusSchema } from '@/lib/visual-builder/focus';
import type { ApprovalMode } from '@/lib/ai-team/execution-policy';

function parseApprovalMode(raw: unknown): ApprovalMode {
  if (raw === 'MANUAL' || raw === 'AUTO' || raw === 'SKIP') return raw;
  return 'AUTO';
}

/** POST /api/ai-team/step { agentId, message, conversationId?, approvalMode? } — one turn with an AI-team agent. */
export async function POST(req: Request) {
  return turnResponse(req, async (emit) => {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
    if (!allowMessage(`ai-team:${userId}`)) return NextResponse.json({ error: 'Too many requests at once — give me a moment.' }, { status: 429 });
    const body = await req.json().catch(() => ({}));
    if (getAiAgent(typeof body?.agentId === 'string' ? body.agentId : null).standby) {
      return NextResponse.json({ error: 'Ava is on standby. Chat and tasks are not enabled.' }, { status: 403 });
    }
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message) return NextResponse.json({ error: 'Tell me what you need first' }, { status: 400 });
    if (body.fileIds !== undefined && (!Array.isArray(body.fileIds) || body.fileIds.length > 6 || body.fileIds.some((id: unknown) => typeof id !== 'string'))) {
      return NextResponse.json({ error: 'Attach up to six files per message.' }, { status: 400 });
    }
    const focus = body.focus === undefined || body.focus === null ? undefined : FocusSchema.safeParse(body.focus);
    // Refused, not ignored: without it the change could land anywhere on the website.
    if (focus && !focus.success) return NextResponse.json({ error: 'Circle the part again, then send your message.' }, { status: 400 });
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { firstName: true, name: true, role: true } });
    if (!user) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
    try {
      const reply = await teamTurn({
        userId,
        role: user.role,
        userLabel: user.firstName || user.name || undefined,
        agentId: typeof body?.agentId === 'string' ? body.agentId : 'sage',
        message,
        fileIds: body.fileIds,
        focus: focus?.data,
        onStep: (label, agentId) => emit({ type: 'step', label, agentId }),
        approvalMode: parseApprovalMode(body?.approvalMode),
        conversationId: typeof body?.conversationId === 'string' ? body.conversationId : null,
        page:
          body?.page && typeof body.page === 'object'
            ? {
                url: typeof body.page.url === 'string' ? body.page.url : undefined,
                title: typeof body.page.title === 'string' ? body.page.title : undefined,
              }
            : undefined,
      });
      return NextResponse.json(reply, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
      console.error('[ai-team/step]', e);
      return NextResponse.json({ error: "I couldn't reach the AI team just now. Please try again in a moment." }, { status: 502 });
    }
  }, 'ai-team/step');
}
