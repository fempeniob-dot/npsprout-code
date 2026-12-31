export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getAiAgent } from '@/lib/ai-team/agents';
import { taskStatus } from '@/lib/browser-vision/task-outcome';
import { readResearchEvidence } from '@/lib/browser-vision/research-evidence';
import { readToolResults } from '@/lib/ai-team/data-work';
import { publicChanges } from '@/lib/ai-team/direct-changes';
import { readJob, stateNow } from '@/lib/ai-team/jobs';

/** GET /api/ai-team/conversation?agent=sage — the member's latest thread with that agent (including pendingAction cards). */
export async function GET(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const agent = getAiAgent(new URL(req.url).searchParams.get('agent'));
  if (agent.standby) return NextResponse.json({ error: 'Ava is on standby. Chat is not enabled.' }, { status: 403 });
  const conv = await prisma.copilotConversation.findFirst({
    where: { userId, agentId: agent.copilotAgentId },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      messages: {
        // The newest 60. A result that arrived while the page was closed is the last message, so it must be among them.
        orderBy: { createdAt: 'desc' },
        take: 60,
        select: { id: true, role: true, content: true, meta: true, createdAt: true },
      },
    },
  });
  conv?.messages.reverse();
  if (!conv) return NextResponse.json({ conversationId: null, messages: [] }, { headers: { 'Cache-Control': 'no-store' } });
  // What another agent changed after a handover stays on that agent's message, so there is one saved change with one Undo.
  const elsewhere = conv.messages.flatMap((m) => { const id = (m.meta as { changesFrom?: unknown } | null)?.changesFrom; return typeof id === 'string' ? [id] : []; });
  const handed = new Map(elsewhere.length ? (await prisma.copilotMessage.findMany({ where: { id: { in: elsewhere }, conversation: { userId } }, select: { id: true, meta: true } })).map((m) => [m.id, publicChanges(m.meta)] as const) : []);
  return NextResponse.json(
    {
      conversationId: conv.id,
      messages: conv.messages
        .filter((m) => (m.role === 'user' && !(m.meta as { start?: unknown } | null)?.start) || m.role === 'assistant')
        .map((m) => {
          const meta =
            (m.meta as {
              kind?: string;
              resolved?: boolean;
              task?: string;
              path?: string;
              status?: string;
              autoRun?: boolean;
              autoRunUntil?: number;
              executionId?: string;
              url?: string;
              attachments?: unknown[];
              displayContent?: string;
              toolResults?: unknown[];
              pendingAction?: unknown;
              research?: unknown;
              source?: string;
              answers?: string[];
              changesFrom?: string;
            } | null) || {};
          const execution = meta.kind === 'browser' && meta.executionId ? conv.messages.find(row => row.id === meta.executionId && row.role === 'system')?.meta as Record<string, unknown> | undefined : undefined;
          const research = readResearchEvidence(execution?.research, meta.executionId, agent.copilotAgentId);
          const browserStatus = research && execution?.researchState ? (execution.researchState === 'finished' && research.sources.some(source => source.status === 'incomplete') ? 'unverified' : execution.researchState) : meta.status;
          return {
            id: m.id,
            role: m.role,
            content: meta.displayContent ?? m.content,
            attachments: meta.attachments || [],
            toolResults: readToolResults(meta.toolResults),
            ...(meta.source === 'remote_browser' && meta.executionId ? { executionId: meta.executionId, research: readResearchEvidence(meta.research, meta.executionId, agent.copilotAgentId) } : {}),
            ...(publicChanges(meta).length ? { changes: publicChanges(meta) } : meta.changesFrom && handed.get(meta.changesFrom)?.length ? { changes: handed.get(meta.changesFrom), changesFrom: meta.changesFrom } : {}),
            ...(meta.pendingAction ? { pendingAction: meta.pendingAction } : {}),
            ...(readJob(meta) ? { jobState: stateNow(readJob(meta)!, Date.now()) } : {}),
            ...(meta.answers?.length && !meta.resolved && m.id === conv.messages.at(-1)?.id ? { answers: meta.answers } : {}),
            kind: meta.kind ?? 'say',
            resolved: !!meta.resolved,
            createdAt: m.createdAt.toISOString(),
            ...(meta.kind === 'page_task'
              ? { task: meta.task, path: meta.path, taskStatus: taskStatus(meta.status), autoRun: meta.autoRun === true, autoRunUntil: meta.autoRunUntil }
              : {}),
            ...(meta.kind === 'browser'
              ? { task: meta.task, executionId: meta.executionId, url: meta.url, taskStatus: taskStatus(browserStatus) }
              : {}),
          };
        }),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
