import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { AI_AGENTS } from './agents';
import { browserAgentsFor } from '@/lib/copilot/agents';
import { BROWSER_EVENT_LABELS } from '@/lib/browser-vision/skill';
import { safeEventText } from './execution-ledger';
import type { FeedItem } from './server';
export type HistoryFilters = { agent?: string | null; run?: string | null; session?: string | null; task?: string | null; actor?: string | null; status?: string | null; type?: string | null; search?: string | null; before?: string | null; from?: string | null; to?: string | null; limit?: number };
export async function executionHistory(userId: string, filters: HistoryFilters = {}) {
  const registry = browserAgentsFor('admin', true);
  const agent = AI_AGENTS.find(a => a.id === filters.agent || a.copilotAgentId === filters.agent);
  const ids = filters.agent ? [agent?.copilotAgentId || filters.agent] : registry.map(a => a.id);
  const clauses: Prisma.CopilotActionLogWhereInput[] = [{ userId, agentId: { in: ids } }];
  for (const [key, value] of [['runId', filters.run], ['sessionId', filters.session], ['taskId', filters.task], ['actor', filters.actor]] as const) {
    if (value) clauses.push({ params: { path: ['ledger', key], equals: value } });
  }
  if (filters.status) clauses.push({ outcome: filters.status });
  if (filters.type) clauses.push({ tool: filters.type });
  if (filters.search) clauses.push({ OR: [{ tool: { contains: filters.search.slice(0, 100), mode: 'insensitive' } }, { params: { path: ['ledger', 'summary'], string_contains: filters.search.slice(0, 100) } }] });
  const validDate = (v?: string | null) => v && Number.isFinite(Date.parse(v)) ? new Date(v) : undefined;
  const from = validDate(filters.from), to = validDate(filters.to);
  if (from || to) clauses.push({ createdAt: { gte: from, lte: to } });
  if (filters.before) {
    // Resolve the cursor only inside this owner's ledger. Never use an unscoped cursor.
    const cursor = await prisma.copilotActionLog.findFirst({ where: { id: filters.before, userId }, select: { id: true, createdAt: true } });
    if (!cursor) return { items: [] as FeedItem[], nextCursor: null };
    clauses.push({ OR: [{ createdAt: { lt: cursor.createdAt } }, { createdAt: cursor.createdAt, id: { lt: cursor.id } }] });
  }
  const limit = Math.max(1, Math.min(100, filters.limit || 40));
  const rows = await prisma.copilotActionLog.findMany({ where: { AND: clauses }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: limit + 1 });
  const items: FeedItem[] = rows.slice(0, limit).map(row => {
    const p = (row.params || {}) as Record<string, any>;
    const event = p.ledger || {};
    const a = AI_AGENTS.find(a => a.copilotAgentId === row.agentId);
    const name = registry.find(a => a.id === row.agentId)?.name || a?.name || 'Agent';
    const label = row.tool.startsWith('browser_') ? BROWSER_EVENT_LABELS[row.tool.slice(8)] : undefined;
    const actor = event.actor || p.actor || 'unknown';
    return {
      id: row.id, at: row.createdAt.toISOString(), agentId: a?.id || 'sage', browserAgentId: row.agentId, agentName: name,
      kind: actor === 'user' ? 'you' : row.tool === 'conversation_message' ? p.messageKind === 'ask' ? 'ask' : 'reply' : 'tool',
      title: `${actor === 'user' ? 'You' : name} · ${safeEventText(event.summary || label || row.tool)}`,
      detail: event.version ? undefined : 'Legacy record — detailed execution evidence was not recorded.',
      conversationId: row.conversationId, runId: event.runId || p.executionId || null,
      sessionId: event.sessionId || p.executionId || null, taskId: event.taskId || null,
      actor, status: event.status || row.outcome, eventType: row.tool,
      runSequence: event.runSequence, agentSequence: event.agentSequence,
      provenance: event.provenance || 'legacy', messageId: event.messageId || null,
    };
  });
  return { items, nextCursor: rows.length > limit ? items[items.length - 1].id : null };
}
