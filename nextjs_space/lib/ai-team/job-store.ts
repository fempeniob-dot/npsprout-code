import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { DEFAULT_MODEL } from '@/lib/copilot/models';
import { validateDocument } from '@/lib/visual-builder/render';
import { readVersions, showVersions } from '@/lib/website-tasks/versions';
import type { JobTask, Versions } from '@/lib/website-workspace/contract';
import { AI_AGENTS, getAiAgent } from './agents';
import { JOBS } from './builder-words';
import { publicChanges, type DirectChange } from './direct-changes';
import { saveTeamMessage } from './execution-ledger';
import { inOrder, isActive, nextUp, readJob, started, stateNow, type Job, type JobView } from './jobs';

/** Reads and writes jobs on the member's messages. Every write locks its row first, so two servers can't both win. */
type Tx = Prisma.TransactionClient;
type Meta = Record<string, unknown>;
const TEAM = AI_AGENTS.map(agent => agent.copilotAgentId);
const whose = (copilotId: string) => AI_AGENTS.find(agent => agent.copilotAgentId === copilotId) || AI_AGENTS[0];
const inState = (state: string): Prisma.CopilotMessageWhereInput => ({ meta: { path: ['job', 'state'], equals: state } });

/** `change` returns the new job, or null to leave it alone. Nothing else on the message is lost. */
export async function changeJob(id: string, change: (job: Job, meta: Meta) => Job | null, transaction?: Tx): Promise<Job | null> {
  const write = async (tx: Tx) => {
    await tx.$queryRaw`SELECT id FROM "CopilotMessage" WHERE id = ${id} FOR UPDATE`;
    const meta = ((await tx.copilotMessage.findUnique({ where: { id }, select: { meta: true } }))?.meta as Meta | null) || {};
    const job = readJob(meta), next = job && change(job, meta);
    if (!next) return null;
    await tx.copilotMessage.update({ where: { id }, data: { meta: JSON.parse(JSON.stringify({ ...meta, job: next })) as Prisma.InputJsonValue } });
    return next;
  };
  return transaction ? write(transaction) : prisma.$transaction(write, { maxWait: 10_000, timeout: 10_000 });
}
/** Marks something on a message without touching its job. */
export async function markMessage(id: string, marks: Meta): Promise<void> {
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "CopilotMessage" WHERE id = ${id} FOR UPDATE`;
    const meta = ((await tx.copilotMessage.findUnique({ where: { id }, select: { meta: true } }))?.meta as Meta | null) || {};
    await tx.copilotMessage.update({ where: { id }, data: { meta: { ...meta, ...marks } as Prisma.InputJsonValue } });
  }, { maxWait: 10_000, timeout: 10_000 });
}
export const ownJob = async (userId: string, id: string) => (await prisma.copilotMessage.count({ where: { id, role: 'user', conversation: { userId } } })) > 0;

/** Puts work a button asked Webster for in line, on his newest conversation. `extra` is kept beside the job. */
export async function addWebsiteJob(tx: Tx, userId: string, words: string, extra: Meta, part?: string): Promise<void> {
  const agentId = getAiAgent('webster').copilotAgentId;
  const talk = await tx.copilotConversation.findFirst({ where: { userId, agentId }, orderBy: { updatedAt: 'desc' }, select: { id: true } })
    || await tx.copilotConversation.create({ data: { userId, agentId, model: DEFAULT_MODEL, title: words.slice(0, 80) }, select: { id: true } });
  const job: Job = { state: 'waiting', run: '', lane: 'website', beat: Date.now(), words, steps: [], ...(part ? { part } : {}), seen: false, setup: {} };
  await saveTeamMessage({ data: { conversationId: talk.id, role: 'user', content: words, meta: JSON.parse(JSON.stringify({ job, ...extra })) }, select: { id: true } }, tx);
}

/** The versions waiting on these replies, drawn once for each saved draft: the list of jobs is asked for every few seconds. */
const drawn = new Map<string, Versions | null>();
async function openVersionsOf(userId: string, replies: { id: string; meta: unknown }[]): Promise<Map<string, Versions>> {
  const found = new Map<string, Versions>(), waiting = replies.flatMap(reply => { const stored = readVersions(reply.meta); return stored ? [{ id: reply.id, stored }] : []; });
  if (!waiting.length) return found;
  const website = await prisma.websiteSettings.findUnique({ where: { userId }, select: { id: true, slug: true } });
  const now = website && (await prisma.visualWebsite.findFirst({ where: { id: website.id, userId }, select: { revision: true } }));
  for (const { id, stored } of waiting) {
    if (!website || !now || stored.websiteId !== website.id || stored.revision !== now.revision) continue;
    const key = `${userId}:${id}:${now.revision}:${website.slug}`;
    if (!drawn.has(key)) {
      const site = await prisma.visualWebsite.findFirst({ where: { id: website.id, userId }, select: { revision: true, draft: true } });
      if (!site || site.revision !== now.revision) continue;
      if (drawn.size >= 20) drawn.delete(drawn.keys().next().value!);
      drawn.set(key, showVersions(stored, { draft: validateDocument(site.draft), revision: site.revision, slug: website.slug }));
    }
    const versions = drawn.get(key);
    if (versions) found.set(id, versions);
  }
  return found;
}

/** What was saved before the work broke off gets its own message, with its Undo and what the member had asked. */
export const cutOffText = (changes: DirectChange[], words: string, rest: string = JOBS.cutOff) => `${changes.map(change => change.title.replace(/[.\s]+$/, '')).join('. ')}. ${rest}\n\n${JOBS.asked(words)}`;

/**
 * Closes jobs whose server went away and hands the website to the next one waiting. The lock is per member
 * and held only while deciding, so two servers looking at the same moment start the request once.
 * With `startNext` off it only closes. Never call this inside a transaction: there is one connection.
 */
export async function advance(userId: string, startNext = true): Promise<string | null> {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`website-lane:${userId}`}))`;
    const rows = await tx.copilotMessage.findMany({
      where: { role: 'user', conversation: { userId, agentId: { in: TEAM } }, OR: [inState('waiting'), inState('running')] },
      orderBy: { createdAt: 'asc' }, select: { id: true, meta: true, createdAt: true, conversationId: true },
    });
    const now = Date.now(), all = rows.flatMap(row => { const job = readJob(row.meta); return job ? [{ id: row.id, at: row.createdAt.getTime(), job, conversationId: row.conversationId }] : []; });
    for (const row of all) {
      if (row.job.state !== 'running' || stateNow(row.job, now) !== 'interrupted') continue;
      const saved = row.job.changes?.length ? await saveTeamMessage({ data: { conversationId: row.conversationId, role: 'assistant', content: cutOffText(row.job.changes, row.job.words), meta: JSON.parse(JSON.stringify({ kind: 'say', changes: row.job.changes, hasChanges: true })) }, select: { id: true } }, tx) : null;
      await changeJob(row.id, job => (stateNow(job, now) === 'interrupted' ? { ...job, state: saved ? 'partly' : 'interrupted', seen: false, ...(saved ? { replyId: saved.id, changes: undefined } : {}) } : null), tx);
    }
    if (!startNext) return null;
    const { start } = nextUp(all.filter(row => row.job.lane === 'website'), now);
    return start && (await changeJob(start, job => started(job, randomUUID(), now), tx)) ? start : null;
  }, { maxWait: 10_000, timeout: 15_000 });
}

/**
 * Everything still going on, and everything that ended without the member having seen it. Work that was cut off
 * is closed first, so what it saved is in the list the first time a screen hears that it ended.
 */
export async function jobViews(userId: string): Promise<JobView[]> {
  const read = () => prisma.copilotMessage.findMany({
    where: { role: 'user', createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) }, conversation: { userId, agentId: { in: TEAM } }, OR: [inState('waiting'), inState('running'), { meta: { path: ['job', 'seen'], equals: false } }] },
    orderBy: { createdAt: 'desc' }, take: 40, select: { id: true, meta: true, createdAt: true, conversation: { select: { agentId: true } } },
  });
  let rows = await read();
  if (rows.some(row => { const job = readJob(row.meta); return job?.state === 'running' && stateNow(job, Date.now()) === 'interrupted'; })) {
    try { await advance(userId, false); rows = await read(); } catch (e) { console.error('[ai-team/job]', e instanceof Error ? e.message : e); }
  }
  const now = Date.now();
  const list = inOrder(rows.flatMap(row => { const job = readJob(row.meta); return job ? [{ id: row.id, at: row.createdAt.getTime(), job, start: !!(row.meta as Meta | null)?.start, task: (row.meta as Meta | null)?.task as JobTask | undefined, state: stateNow(job, now), agent: whose(row.conversation.agentId) }] : []; }));
  const replies = await prisma.copilotMessage.findMany({ where: { id: { in: list.flatMap(item => item.job.replyId || []) }, conversation: { userId } }, select: { id: true, content: true, meta: true } });
  const versions = await openVersionsOf(userId, replies);
  const lane = list.filter(item => item.job.lane && isActive(item));
  return list.map(({ id, at, job, start, task, state, agent }) => {
    const reply = replies.find(item => item.id === job.replyId), meta = reply?.meta as { kind?: string; answers?: string[]; resolved?: boolean } | null | undefined, choose = reply && versions.get(reply.id), changes = publicChanges(reply?.meta);
    return {
      id, agentId: agent.id, at, state: state === 'partly' ? 'interrupted' as const : state, words: job.words, steps: job.steps, ...(job.part ? { part: job.part } : {}), ...(job.check ? { check: true } : {}), ...(job.noAnswer ? { noAnswer: true } : {}), ...(start ? { start } : {}), ...(task ? { task } : {}),
      ahead: Math.max(0, lane.findIndex(item => item.id === id)), seen: job.seen,
      ...(reply ? { reply: { id: reply.id, kind: meta?.kind || 'say', text: reply.content, ...(changes.length ? { change: changes.at(-1), changes } : {}), ...(meta?.answers?.length && !meta.resolved ? { answers: meta.answers } : {}), ...(choose ? { versions: choose } : {}) } } : {}),
    };
  });
}

/** Agents with work going on right now, from signs of life and not from how old a message is. */
export async function busyAgents(userId: string): Promise<Set<string>> {
  const rows = await prisma.copilotMessage.findMany({ where: { role: 'user', conversation: { userId, agentId: { in: TEAM } }, ...inState('running') }, orderBy: { createdAt: 'desc' }, take: 40, select: { meta: true, conversation: { select: { agentId: true } } } });
  const now = Date.now();
  return new Set(rows.flatMap(row => { const job = readJob(row.meta); return job && stateNow(job, now) === 'running' ? [row.conversation.agentId] : []; }));
}

/** The message a Stop is meant for: the work that is running, not a request still waiting behind it. */
export async function runningMessage(userId: string, copilotAgentId: string): Promise<string | null> {
  const row = await prisma.copilotMessage.findFirst({ where: { role: 'user', conversation: { userId, agentId: copilotAgentId }, ...inState('running') }, orderBy: { createdAt: 'desc' }, select: { id: true } });
  return row?.id ?? null;
}
