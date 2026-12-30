// NP Sprout AI team — server helpers behind /api/ai-team/*. Everything here is
// derived from real rows (PracticeTask, Copilot conversations/logs, listings,
// website, referrals, reviews); nothing is invented for the feed or Results.
import { prisma } from '@/lib/db';
import { BROWSER_EVENT_LABELS } from '@/lib/browser-vision/skill';
import { browserAgentsFor } from '@/lib/copilot/agents';
import { AI_AGENTS, getAiAgent, type AiAgent, type AiAgentStatus } from './agents';
import { busyAgents } from './job-store';

const TEAM_IDS = AI_AGENTS.map((a) => a.copilotAgentId);
/** Teammates that can take work today. Questions saved by the others stay in their chat, but wait for nobody. */
const ACTIVE_IDS = AI_AGENTS.filter((a) => a.available).map((a) => a.copilotAgentId);

export function teamAgentFromCopilotId(copilotAgentId: string): AiAgent | null {
  return AI_AGENTS.find((a) => a.copilotAgentId === copilotAgentId) || null;
}

/** Monday 00:00 → next Monday, in the server's clock (good enough for a weekly progress ring). */
export function currentWeek(now = new Date()) {
  const start = new Date(now);
  const day = (start.getDay() + 6) % 7; // Monday = 0
  start.setDate(start.getDate() - day);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start, end };
}

export type PlanItem = { id: string; title: string; done: boolean; category: string | null; dueAt: string | null; agentId: AiAgent['id'] };
export type WeeklyPlan = { items: PlanItem[]; done: number; total: number };

function agentForCategory(category: string | null): AiAgent['id'] {
  const owner = categoryOwner(category);
  return getAiAgent(owner).available ? owner : 'sage';
}

function categoryOwner(category: string | null): AiAgent['id'] {
  const c = (category || '').toLowerCase();
  if (/web|seo|site|google|content/.test(c)) return 'webster';
  if (/referr|outreach|email|mail/.test(c)) return 'maildred';
  if (/review|reput/.test(c)) return 'revi';
  if (/intake|front|sched/.test(c)) return 'desi';
  return 'sage';
}

/** This week's plan: up to 3 open tasks plus whatever was completed this week ("2 of 3 done"). */
export async function weeklyPlan(userId: string): Promise<WeeklyPlan> {
  const { start, end } = currentWeek();
  const [doneRows, openRows] = await Promise.all([
    prisma.practiceTask.findMany({ where: { userId, archivedAt: null, lastCompletedAt: { gte: start, lt: end } }, orderBy: { lastCompletedAt: 'desc' }, take: 3, select: { id: true, title: true, category: true, dueAt: true } }),
    prisma.practiceTask.findMany({ where: { userId, archivedAt: null, done: false }, orderBy: [{ priority: 'desc' }, { dueAt: 'asc' }, { sortOrder: 'asc' }], take: 3, select: { id: true, title: true, category: true, dueAt: true } }),
  ]);
  const done = doneRows.map((t) => ({ id: t.id, title: t.title, done: true, category: t.category, dueAt: t.dueAt?.toISOString() ?? null, agentId: agentForCategory(t.category) }));
  const open = openRows.slice(0, Math.max(0, 3 - done.length)).map((t) => ({ id: t.id, title: t.title, done: false, category: t.category, dueAt: t.dueAt?.toISOString() ?? null, agentId: agentForCategory(t.category) }));
  const items = [...done, ...open];
  return { items, done: done.length, total: items.length };
}

export type Approval = {
  messageId: string; conversationId: string; agentId: AiAgent['id']; text: string; createdAt: string;
  /** Set when one tap carries something out (send, put live...). Without it, the agent asked a question. */
  action?: { tool: string; title: string; summary: string; preview: Record<string, unknown> };
};

/** Everything only the member can settle: unanswered questions, and work that is ready but waits for one tap. */
export async function pendingApprovals(userId: string): Promise<Approval[]> {
  const rows = await prisma.copilotMessage.findMany({
    where: { role: 'assistant', conversation: { userId, agentId: { in: ACTIVE_IDS } }, OR: [{ meta: { path: ['kind'], equals: 'ask' } }, { meta: { path: ['pendingAction', 'status'], equals: 'pending' } }] },
    orderBy: { createdAt: 'desc' },
    take: 40,
    select: { id: true, content: true, createdAt: true, meta: true, conversation: { select: { id: true, agentId: true } } },
  });
  return rows
    .filter((r) => { const meta = r.meta as { resolved?: boolean; pendingAction?: { status?: string } } | null; return meta?.pendingAction?.status === 'pending' || !meta?.resolved; })
    .map((r) => ({ ...waitingAction(r.meta), messageId: r.id, conversationId: r.conversation.id, agentId: (teamAgentFromCopilotId(r.conversation.agentId) || AI_AGENTS[0]).id, text: r.content, createdAt: r.createdAt.toISOString() }));
}

function waitingAction(meta: unknown): Pick<Approval, 'action'> {
  const action = (meta as { pendingAction?: Record<string, unknown> } | null)?.pendingAction;
  if (!action || action.status !== 'pending') return {};
  return { action: { tool: String(action.tool), title: String(action.title || ''), summary: String(action.summary || ''), preview: (action.preview && typeof action.preview === 'object' ? action.preview : {}) as Record<string, unknown> } };
}

export async function agentStatuses(userId: string, approvals?: Approval[]): Promise<Record<AiAgent['id'], AiAgentStatus>> {
  const pending = approvals ?? (await pendingApprovals(userId));
  // Working means a job that still shows signs of life, or one on screen or in a browser that hasn't reported back.
  const [working, recent] = await Promise.all([busyAgents(userId), prisma.copilotConversation.findMany({
    where: { userId, agentId: { in: TEAM_IDS }, updatedAt: { gte: new Date(Date.now() - 5 * 60_000) } },
    select: { agentId: true, messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { meta: true } } },
  })]);
  for (const { agentId, messages: [last] } of recent) {
    const meta = last?.meta as { kind?: string; status?: string } | null;
    if (['page_task', 'browser'].includes(meta?.kind || '') && ['pending', 'running'].includes(meta?.status || '')) working.add(agentId);
  }
  const out = {} as Record<AiAgent['id'], AiAgentStatus>;
  for (const a of AI_AGENTS) {
    if (a.standby) out[a.id] = 'standby';
    else if (!a.available) out[a.id] = 'unavailable';
    else if (working.has(a.copilotAgentId)) out[a.id] = 'working';
    else if (pending.some((p) => p.agentId === a.id)) out[a.id] = 'needs_approval';
    else out[a.id] = 'ready';
  }
  return out;
}

export type FeedItem = { id: string; at: string; agentId: AiAgent['id']; browserAgentId?: string; agentName?: string; kind: 'tool' | 'reply' | 'ask' | 'done' | 'you'; title: string; detail?: string; conversationId?: string | null; runId?: string | null; sessionId?: string | null; taskId?: string | null; actor?: string; status?: string; eventType?: string; runSequence?: number; agentSequence?: number; provenance?: string; messageId?: string | null };

/** Compatibility facade: all history now comes from the existing action ledger. */
export async function activityFeed(userId: string, agentId?: string | null, limit = 30): Promise<FeedItem[]> {
  const { executionHistory } = await import('./history');
  return (await executionHistory(userId, { agent: agentId, limit })).items;
}

export type ResultCard = { agentId: AiAgent['id']; title: string; value: string; note: string; href: string; connected: boolean };

/** Results: only real numbers. Anything without data says "Not connected yet". */
export async function results(userId: string): Promise<ResultCard[]> {
  const { start, end } = currentWeek();
  const [website, listings, referrals, dueFollowUps, reviews, requests, tasksDone] = await Promise.all([
    prisma.websiteSettings.findUnique({ where: { userId }, select: { published: true, updatedAt: true } }),
    prisma.listingStatus.findMany({ where: { userId }, select: { status: true } }),
    prisma.referralContact.count({ where: { userId, isSample: false } }),
    prisma.referralContact.count({ where: { userId, isSample: false, nextFollowUpAt: { lte: end } } }),
    prisma.practiceReview.count({ where: { userId } }),
    prisma.reviewRequest.count({ where: { userId, sentAt: { gte: start, lt: end } } }),
    prisma.practiceTask.count({ where: { userId, archivedAt: null, lastCompletedAt: { gte: start, lt: end } } }),
  ]);
  const liveListings = listings.filter((l) => /live|verified|claimed|complete/.test(l.status)).length;
  return [
    { agentId: 'sage', title: 'Actions done this week', value: String(tasksDone), note: tasksDone ? 'Completed from your plan' : 'Nothing checked off yet this week', href: '/dashboard#daily-moves', connected: true },
    { agentId: 'webster', title: 'Website', value: website ? (website.published ? 'Live' : 'Draft') : '—', note: website ? `Last edited ${website.updatedAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}` : 'Not connected yet', href: '/my-website', connected: !!website },
    { agentId: 'webster', title: 'Directory listings', value: listings.length ? `${liveListings} of ${listings.length}` : '—', note: listings.length ? 'Listings live or verified' : 'Not connected yet', href: '/listings', connected: listings.length > 0 },
    { agentId: 'maildred', title: 'Referral contacts', value: referrals ? String(referrals) : '—', note: referrals ? `${dueFollowUps} follow-up${dueFollowUps === 1 ? '' : 's'} due this week` : 'Not connected yet', href: '/referrals', connected: referrals > 0 },
    { agentId: getAiAgent('revi').available ? 'revi' : 'sage', title: 'Reviews', value: reviews ? String(reviews) : '—', note: reviews || requests ? `${requests} request${requests === 1 ? '' : 's'} sent this week` : 'Not connected yet', href: '/reviews', connected: reviews > 0 || requests > 0 },
  ];
}
