import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { redact } from '@/lib/browser-vision/policy';
import { currentExecution, executionRefs } from './execution-context';

/** CopilotActionLog is the event store. Chat transcripts are referenced, never a second feed. */
export type ExecutionEvent = {
  userId: string; agentId: string; conversationId?: string | null;
  tool: string; outcome: string; eventKey?: string; runId?: string; taskId?: string;
  sessionId?: string; parentTaskId?: string; actor?: 'agent' | 'user' | 'system';
  messageId?: string; summary?: string; params?: Record<string, unknown>;
};
type Tx = Prisma.TransactionClient;
export function safeEventText(value: string) {
  return redact(value)
    .replace(/https?:\/\/[^\s<>]+/g, raw => { try { const u = new URL(raw); return u.origin + u.pathname; } catch { return '[URL]'; } })
    .replace(/\b(?:Bearer\s+\S+|(?:api[_-]?key|token|password|secret)\s*[:=]\s*\S+)/gi, '[redacted credential]')
    .slice(0, 500);
}
export async function appendExecutionEvent(event: ExecutionEvent, transaction?: Tx) {
  const write = async (tx: Tx) => {
    // One short transaction per owner serializes sequence assignment across app instances.
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${event.userId}))`;
    const id = event.eventKey ? `evt:${event.eventKey}` : `evt:${randomUUID()}`;
    const existing = await tx.copilotActionLog.findUnique({ where: { id } });
    if (existing) {
      if (existing.userId !== event.userId || existing.agentId !== event.agentId) throw new Error('Event ownership mismatch');
      return existing;
    }
    const context = currentExecution(event.userId);
    const runId = event.runId || context?.runId || event.sessionId || event.conversationId || id;
    const [sequence] = await tx.$queryRaw<{ runSequence: number; agentSequence: number }[]>`
      SELECT COALESCE(MAX(CASE WHEN params->'ledger'->>'runId' = ${runId} THEN (params->'ledger'->>'runSequence')::int END), 0)::int + 1 AS "runSequence",
             COALESCE(MAX(CASE WHEN "agentId" = ${event.agentId} THEN (params->'ledger'->>'agentSequence')::int END), 0)::int + 1 AS "agentSequence"
      FROM "CopilotActionLog" WHERE "userId" = ${event.userId} AND params->'ledger'->>'version' = '1'`;
    const { ledger: _ignored, ...details } = event.params || {};
    const ledger = {
      version: 1, runId, taskId: event.taskId || context?.taskId || null, parentTaskId: event.parentTaskId || context?.parentTaskId || null,
      sessionId: event.sessionId || null, messageId: event.messageId || null,
      actor: event.actor || 'agent', status: event.outcome, ...sequence,
      summary: safeEventText(event.summary || event.tool), provenance: 'runtime', visibility: 'owner',
    };
    return tx.copilotActionLog.create({ data: {
      id, userId: event.userId, agentId: event.agentId, conversationId: event.conversationId,
      tool: event.tool, outcome: event.outcome,
      params: JSON.parse(JSON.stringify({ ...details, ledger })) as Prisma.InputJsonValue,
    } });
  };
  return transaction ? write(transaction) : prisma.$transaction(write, { timeout: 5000 });
}

/** A visible chat message and its ledger reference commit together. No model reasoning is copied. */
export async function saveTeamMessage(args: { data: Prisma.CopilotMessageUncheckedCreateInput; select?: { id: true } }, transaction?: Tx) {
  const write = async (tx: Tx) => {
    const conversation = await tx.copilotConversation.findUniqueOrThrow({ where: { id: args.data.conversationId }, select: { userId: true, agentId: true } });
    const context = currentExecution(conversation.userId);
    const meta: Record<string, unknown> = { ...executionRefs(context), ...((args.data.meta as Record<string, unknown>) || {}) };
    if (meta.kind === 'browser_execution') {
      meta.runId ||= randomUUID();
      meta.taskId ||= randomUUID();
    }
    const saved = await tx.copilotMessage.create({ data: { ...args.data, meta: meta as Prisma.InputJsonValue } });
    await appendExecutionEvent({
      ...conversation, conversationId: args.data.conversationId, eventKey: `message:${saved.id}`,
      ...executionRefs(meta), sessionId: typeof meta.executionId === 'string' ? meta.executionId : meta.kind === 'browser_execution' ? saved.id : undefined,
      messageId: saved.id, tool: 'conversation_message', outcome: 'recorded',
      actor: args.data.role === 'user' ? 'user' : args.data.role === 'system' ? 'system' : 'agent',
      summary: args.data.role === 'user' ? 'You sent a message' : args.data.role === 'system' ? 'Created execution record' : meta?.kind === 'ask' ? 'Requested your input' : 'Replied in conversation',
      params: { messageKind: String(meta?.kind || args.data.role) },
    }, tx);
    return saved;
  };
  return transaction ? write(transaction) : prisma.$transaction(write, { timeout: 5000 });
}
