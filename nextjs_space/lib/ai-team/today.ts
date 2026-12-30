import { prisma } from '@/lib/db';
import { AI_AGENTS, type AiAgent } from './agents';
import { publicChanges, type PublicChange } from './direct-changes';
import { pendingApprovals, teamAgentFromCopilotId, type Approval } from './server';

export type DoneItem = { messageId: string; agentId: AiAgent['id']; at: number; text: string; change?: PublicChange };
export type Today = { needs: Approval[]; done: DoneItem[]; stats: { label: string; value: number }[] };

const TEAM_IDS = AI_AGENTS.map(agent => agent.copilotAgentId);
const SENT = new Set(['np_send_outreach', 'np_reply_inbox', 'np_start_followups']);

/** The Standard home: what waits for one tap, what the team did, and this month's real numbers. */
export async function today(userId: string, now = new Date()): Promise<Today> {
  const month = new Date(now.getFullYear(), now.getMonth(), 1);
  const [needs, rows, contacted, newPartners, reviews] = await Promise.all([
    pendingApprovals(userId),
    prisma.copilotMessage.findMany({
      where: { role: 'assistant', createdAt: { gte: month }, conversation: { userId, agentId: { in: TEAM_IDS } }, OR: [{ meta: { path: ['hasChanges'], equals: true } }, { meta: { path: ['pendingAction', 'status'], equals: 'executed' } }] },
      orderBy: { createdAt: 'desc' }, take: 300,
      select: { id: true, createdAt: true, meta: true, conversation: { select: { agentId: true } } },
    }),
    prisma.referralContact.count({ where: { userId, isSample: false, lastContactedAt: { gte: month } } }),
    prisma.referralContact.count({ where: { userId, isSample: false, createdAt: { gte: month } } }),
    prisma.practiceReview.count({ where: { userId, publishedAt: { gte: month } } }),
  ]);
  const all = rows.flatMap((row): DoneItem[] => {
    const agentId = (teamAgentFromCopilotId(row.conversation.agentId) || AI_AGENTS[0]).id;
    const changes = publicChanges(row.meta);
    if (changes.length) return changes.map(change => ({ messageId: row.id, agentId, at: change.at, text: change.title, change }));
    const action = (row.meta as { pendingAction?: { tool?: string; summary?: string; title?: string } } | null)?.pendingAction;
    const text = (SENT.has(action?.tool || '') && action?.summary) || action?.title || '';
    return text ? [{ messageId: row.id, agentId, at: row.createdAt.getTime(), text: text.replace(/[.\s]+$/, '') }] : [];
  }).sort((a, b) => b.at - a.at);
  return {
    needs, done: all.slice(0, 12),
    stats: [
      { label: 'Jobs your team did', value: all.filter(item => item.change?.status !== 'undone').length },
      { label: 'Partners contacted', value: contacted },
      { label: 'New partners added', value: newPartners },
      { label: 'New reviews', value: reviews },
    ],
  };
}
