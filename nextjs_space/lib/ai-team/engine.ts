// Runs one AI-team turn for a signed-in member with unified 3-lane routing:
//   1) Direct server tools (np_get_*, np_edit_website_draft, np_update_practice_info)
//   2) Live in-app Spotlight Cursor (page_task without external url)
//   3) Built-in isolated Chromium external browser (page_task with https:// url)
// Respects 3-tier approvalMode ('MANUAL' | 'AUTO' | 'SKIP').
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { appendExecutionEvent, saveTeamMessage } from './execution-ledger';
import { currentExecution, withTeamTurn, withExecution, executionRefs } from './execution-context';
import { runStep } from '@/lib/copilot/step';
import { aiGaveNoAnswer } from '@/lib/copilot/completion-response';
import { attachmentManifest } from './files';
import { automaticTeamExecution, TEAM_EXECUTION_POLICY, type ApprovalMode } from './execution-policy';
import type { ChatFileView } from './file-types';
import { DEFAULT_MODEL } from '@/lib/copilot/models';
import { asksForWebsite, HONEST, REBUILD } from '@/lib/copilot/website-request';
import { checkAi } from '@/lib/copilot/ai-check';
import { hasWebsite } from '@/lib/website-start/save';
import { after } from 'next/server';
import { AI_AGENTS, getAiAgent, type AiAgent } from './agents';
import { allowedPage, normalizeAppPath } from '@/lib/browser-vision/policy';
import { VisionError, type Principal } from '@/lib/browser-vision/server';
import { launchRemoteSession } from '@/lib/browser-vision/remote-launch';
import { runRemote } from '@/lib/browser-vision/remote-execution';
import { outcomeStatus, taskStatus } from '@/lib/browser-vision/task-outcome';
import { knowledgeContext } from './knowledge-service';
import { integrationService } from './integration-service';
import { knowledgeLearning } from './knowledge-learning';
import { readToolResults, type TeamToolResult } from './data-work';
import { publicChange, type DirectChange, type PublicChange } from './direct-changes';
import { again, BEAT_MS, cancelled, during, readJob, started, type Job, type JobState } from './jobs';
import { advance, changeJob, cutOffText, markMessage, ownJob, runningMessage } from './job-store';
import { BUILDER, JOBS } from './builder-words';
import { CHANGING_WEBSITE } from './live-steps';
import { validateDocument } from '@/lib/visual-builder/render';
import type { TaskAsk } from '@/lib/website-tasks/run';
import { findCircled, markCircled, type CircledMark } from '@/lib/visual-builder/circled';
import { asksForMore, FocusSchema, type Focus } from '@/lib/visual-builder/focus';

export type TeamReply = {
  conversationId: string;
  messageId: string;
  agentId: AiAgent['id'];
  kind: 'say' | 'ask' | 'done' | 'handoff' | 'page_task' | 'browser';
  text: string;
  tools: string[];
  task?: string;
  path?: string;
  model?: string;
  autoRun?: boolean;
  autoRunUntil?: number;
  executionId?: string;
  url?: string;
  pendingAction?: import('@/lib/copilot/tools').PendingServerAction;
  attachments?: ChatFileView[];
  toolResults?: TeamToolResult[];
  /** What the agent already did in this turn, each with its own Undo. */
  changes?: PublicChange[];
  /** Set when the website was meant to change and nothing did. 'check' means the page did not pass its check. */
  websiteFailed?: 'check' | 'other';
  /** Ready answers to a question of Webster's. */
  answers?: string[];
  /** Saved and in line behind other website work. It has not started. */
  waiting?: boolean;
  /** The work broke off. The text says whether anything was saved. */
  failed?: boolean;
  /** Further things from the same request that each wait for their own tap. */
  more?: { messageId: string; text: string; pendingAction: import('@/lib/copilot/tools').PendingServerAction }[];
};

type HistoryMsg = { role: 'user' | 'assistant'; content: string };
type ReplyCtx = {
  userId: string;
  role: string | null;
  userLabel?: string;
  agent: AiAgent;
  conversationId: string;
  message: string;
  history: HistoryMsg[];
  approvalMode: ApprovalMode;
  page?: { url?: string; title?: string };
  delegationChain?: string[];
  onStep?: OnStep;
  stopped?: () => Promise<boolean>;
  outsideText?: boolean;
  focus?: Focus;
  words?: string;
  onWrite?: () => void;
  onChange?: (change: DirectChange) => Promise<void>;
  /** True only when it is certain that this request saved nothing. */
  untouched?: () => Promise<boolean>;
  stopping?: () => boolean;
};
type OnStep = (label: string, agentId: AiAgent['id']) => void;

const URL_RE = /https:\/\/[^\s<>"')\]]+/i;
function publicTarget(params: Record<string, unknown>, message: string) {
  const fromParams = typeof params.url === 'string' && URL_RE.test(params.url.trim()) ? params.url.trim().match(URL_RE)![0] : '';
  return (fromParams || message.match(URL_RE)?.[0] || '').replace(/[.,;:!?]+$/, '').slice(0, 2000);
}

const TASK_FRESH_MS = 30 * 60 * 1000;
async function inFlightTask(conversationId: string): Promise<string | null> {
  const recent = await prisma.copilotMessage.findMany({
    where: { conversationId, role: 'assistant', meta: { path: ['status'], equals: 'running' } },
    orderBy: { createdAt: 'desc' },
    take: 6,
    select: { meta: true, createdAt: true },
  });
  const now = Date.now();
  for (const m of recent) {
    const meta = (m.meta as Record<string, unknown> | null) || {};
    if (now - new Date(m.createdAt).getTime() >= TASK_FRESH_MS) continue;
    if (meta.kind === 'page_task' && meta.status === 'running') return (typeof meta.task === 'string' && meta.task) || 'a task on your screen';
    if ((meta.kind === 'browser' || meta.kind === 'browser_execution') && meta.status === 'running') return (typeof meta.task === 'string' && meta.task) || 'a task in my browser';
  }
  return null;
}

function aiAgentByCopilotId(copilotAgentId: string): AiAgent | null {
  return AI_AGENTS.find((a) => a.copilotAgentId === copilotAgentId) || null;
}

type TeamTurnArgs = {
  userId: string;
  userLabel?: string;
  agentId: string;
  message: string;
  /** What the member typed, when another agent wrapped it in a handover. */
  words?: string;
  fileIds?: string[];
  approvalMode?: ApprovalMode;
  conversationId?: string | null;
  role?: string | null;
  page?: { url?: string; title?: string };
  delegationChain?: string[];
  onStep?: OnStep;
  /** Set when another agent handed this over: stopping that request stops this one too. */
  stopped?: () => Promise<boolean>;
  /** Set when the agent handing over had read words written by someone else: changes keep waiting for one tap. */
  outsideText?: boolean;
  /** The part of the website the member circled for this message. */
  focus?: Focus;
};
export function teamTurn(args: TeamTurnArgs): Promise<TeamReply> {
  return withTeamTurn(args.userId, () => performTeamTurn(args));
}
/** All website work goes through Webster, one request at a time for each member. */
const usesWebsite = (agent: AiAgent) => agent.id === 'webster';
/** The answer when work broke off: what was saved, or whether it is certain that nothing was. */
const brokeOff = (agent: AiAgent, changes: DirectChange[], words: string, nothing: boolean, rest?: string, noAnswer = false) => changes.length ? cutOffText(changes, words, rest)
  : nothing && usesWebsite(agent) ? `${BUILDER.failed}. ${noAnswer ? BUILDER.failedAi : BUILDER.failedOther}` : `${agent.name} couldn't finish that just now. ${nothing ? 'Nothing was changed.' : usesWebsite(agent) ? JOBS.website.unknown.text : JOBS.check}`;

async function performTeamTurn(args: TeamTurnArgs): Promise<TeamReply> {
  const approvalMode: ApprovalMode = args.approvalMode || 'AUTO';
  const agent = getAiAgent(args.agentId);
  if (agent.standby) throw new Error('Ava is on standby. Chat and tasks are not enabled.');
  const attachments = args.fileIds?.length ? await attachmentManifest(args.userId, args.fileIds) : [];
  const original = args.message.trim().slice(0, attachments.length ? 2700 : 4000);
  const manifest = attachments.length
    ? '\n\nAttached source files (use read_file; do not infer content from names):\n' +
      attachments.map((f) => `${f.name}: fileId=${f.id} (${f.contentType})`).join('\n')
    : '';
  const text = original + manifest;
  // Judged on the member's own words, once: a handover adds words that are not theirs.
  const focus = args.focus && { ...args.focus, more: args.focus.more ?? asksForMore(original) };

  let conversationId = args.conversationId || null;
  if (conversationId) {
    const own = await prisma.copilotConversation.findFirst({ where: { id: conversationId, userId: args.userId, agentId: agent.copilotAgentId }, select: { id: true } });
    if (!own) conversationId = null;
  }
  if (!conversationId) {
    const created = await prisma.copilotConversation.create({
      data: { userId: args.userId, agentId: agent.copilotAgentId, model: DEFAULT_MODEL, title: text.slice(0, 80) },
      select: { id: true },
    });
    conversationId = created.id;
  }

  if (!agent.available) {
    await saveTeamMessage({ data: { conversationId, role: 'user', content: text }, select: { id: true } });
    const content = `${agent.name} isn't available yet. ${agent.comingSoon || 'This teammate is coming soon.'} In the meantime Sprout can plan your week.`;
    const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content, meta: { kind: 'say' } }, select: { id: true } });
    return { conversationId, messageId: saved.id, agentId: agent.id, kind: 'say', text: content, tools: [] };
  }

  const page = args.page?.url && /^https?:\/\//.test(args.page.url) ? { url: args.page.url.slice(0, 2000), title: (args.page.title || '').slice(0, 300) } : undefined;
  await drainQueue({ userId: args.userId, conversationId, copilotAgentId: agent.copilotAgentId, role: args.role ?? null, userLabel: args.userLabel });

  const lane = usesWebsite(agent), run = randomUUID();
  const mark = focus ? await markedNow(args.userId, focus) : null;
  // The request is on record before any work starts, so closing the page a second later loses nothing.
  const job: Job = {
    state: lane ? 'waiting' : 'running', run, beat: Date.now(), ...(lane ? { lane: 'website' as const } : {}),
    words: (args.words || original).slice(0, 2000), steps: [], ...(mark ? { part: mark.label } : {}), seen: false,
    setup: { approvalMode, ...(page ? { page } : {}), ...(args.delegationChain ? { chain: args.delegationChain } : {}), ...(args.outsideText ? { outsideText: true } : {}), ...(mark ? { mark } : {}) },
  };
  const userMsg = await saveTeamMessage({
    data: { conversationId, role: 'user', content: text, meta: JSON.parse(JSON.stringify({ job, ...(attachments.length ? { attachments, displayContent: original } : {}), ...(focus ? { focus: { websiteId: focus.websiteId, ref: focus.ref, revision: focus.revision, more: focus.more } } : {}) })) },
    select: { id: true },
  });

  const busy = await inFlightTask(conversationId);
  if (busy) {
    await changeJob(userMsg.id, (now) => ({ ...now, state: 'done', seen: true }));
    return queueReply(conversationId, agent, userMsg.id, busy);
  }

  if (lane) {
    // The request is saved, so trouble here is no reason to have it sent again: it waits, and the next look starts it.
    const next = await advance(args.userId).catch((e) => { console.error('[ai-team/job]', e instanceof Error ? e.message : e); return null; });
    if (next && next !== userMsg.id) inBackground(next);
    // Someone else may already have started this one between saving and asking.
    if (next !== userMsg.id) return { conversationId, messageId: userMsg.id, agentId: agent.id, kind: 'say', text: BUILDER.next, tools: [], waiting: true };
  }
  return runJob(userMsg.id, args);
}

type Live = Pick<TeamTurnArgs, 'onStep' | 'stopped' | 'role' | 'userLabel'>;
/** Not awaited: it belongs to no open page. This server keeps it going, and its signs of life show if it can't. */
function inBackground(messageId: string) { void runJob(messageId).catch((e) => console.error('[ai-team/job]', e instanceof Error ? e.message : e)); }

/** Starts whatever may start for this member. Called when a job ends, and when someone looks and finds work standing still. */
export async function resumeJobs(userId: string): Promise<void> {
  const next = await advance(userId);
  if (next) inBackground(next);
}

const websiteRevision = async (userId: string) => (await prisma.visualWebsite.findFirst({ where: { userId }, select: { revision: true } }))?.revision ?? null;
async function markedNow(userId: string, focus: Focus): Promise<CircledMark | null> {
  const site = await prisma.visualWebsite.findFirst({ where: { id: focus.websiteId, userId }, select: { revision: true, draft: true } });
  return site && site.revision === focus.revision ? markCircled(validateDocument(site.draft), focus.ref) : null;
}
/** A request that waited is still about the part that was circled for it, wherever that part is by now. */
async function focusNow(userId: string, saved: unknown, mark: CircledMark | undefined): Promise<Focus | undefined> {
  const { more, ...rest } = (saved || {}) as Focus, parsed = FocusSchema.safeParse(rest);
  if (!saved || !parsed.success) return undefined;
  const focus: Focus = { ...parsed.data, more: more === true };
  const site = await prisma.visualWebsite.findFirst({ where: { id: focus.websiteId, userId }, select: { revision: true, draft: true } });
  if (!site || site.revision === focus.revision) return focus;
  const ref = mark ? findCircled(validateDocument(site.draft), focus.ref, mark) : null;
  return ref ? { ...focus, ref, revision: site.revision } : { ...focus, gone: true };
}

/** Does the work of one job that this server has just claimed, and writes down how it went. */
async function runJob(messageId: string, live: Live = {}): Promise<TeamReply> {
  const row = await prisma.copilotMessage.findUnique({ where: { id: messageId }, select: { id: true, content: true, meta: true, conversationId: true, conversation: { select: { userId: true, agentId: true } } } });
  const meta = (row?.meta as Record<string, unknown> | null) || {}, job = readJob(meta), agent = row && aiAgentByCopilotId(row.conversation.agentId);
  if (!row || !job || !agent) throw new Error('This request could not be read back.');
  const { userId } = row.conversation, { conversationId } = row, refs = executionRefs(meta);
  if (!currentExecution(userId)) return withExecution({ userId, runId: refs.runId || row.id, taskId: refs.taskId || row.id, parentTaskId: refs.parentTaskId }, () => runJob(messageId, live));

  // One at a time, in order: a step must never overwrite the ending.
  let writes: Promise<unknown> = Promise.resolve();
  const note = (change: (now: Job) => Partial<Job>) => (writes = writes.then(() => changeJob(row.id, during(job.run, change))).catch((e) => console.error('[ai-team/job]', e instanceof Error ? e.message : e)));
  const beat = setInterval(() => void note(() => ({ beat: Date.now() })), BEAT_MS);
  // `beyond`: something other than the website itself may have been saved, which its revision can't show.
  let wrote = false, beyond = false, step = '', stopping = false;
  const changes: DirectChange[] = [];
  const stopped = async () => {
    const now = await prisma.copilotMessage.findUnique({ where: { id: row.id }, select: { meta: true } }), latest = readJob(now?.meta);
    stopping = (now?.meta as { stopRequested?: unknown } | null)?.stopRequested === true || !latest || latest.run !== job.run || latest.state !== 'running' || !!(await live.stopped?.());
    return stopping;
  };
  const end = async (state: JobState, more: Partial<Job> = {}) => { await writes; await changeJob(row.id, during(job.run, () => ({ state, changes: undefined, ...more }))); };

  try {
    const before = job.lane ? await websiteRevision(userId) : null;
    /** The website itself says whether anything was saved, so "Nothing was changed." is never a guess. */
    const untouched = async () => !changes.length && (job.lane ? !beyond && (await websiteRevision(userId)) === before : !wrote);
    try {
      if (meta.start) {
        // The first draft has no words of the member to answer: the look and the answers are the request.
        const made = await (await import('./website-start')).makeStart(userId, meta.start, stopped, label => void note((now) => ({ beat: Date.now(), steps: [...now.steps, label] })));
        const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content: made.text, meta: JSON.parse(JSON.stringify({ kind: 'say', ...(made.change ? { changes: [made.change], hasChanges: true } : {}) })) }, select: { id: true } });
        await end(made.state, { replyId: saved.id });
        return { conversationId, messageId: saved.id, agentId: agent.id, kind: 'say', text: made.text, tools: [], ...(made.change ? { changes: [publicChange(made.change)] } : {}), ...(made.state === 'failed' ? { failed: true } : {}) };
      }
      let asked: TaskAsk | null = null;
      if (meta.task) {
        // Work started with a button. An example picture goes on below as a request in words, built from its colors and layout.
        const label = (text: string) => void note((now) => ({ beat: Date.now(), steps: [...now.steps, text] }));
        const made = await (await import('@/lib/website-tasks/run')).workTask({ userId, messageId: row.id, meta, stopped, onStep: label, onChange: async (change) => { changes.push(change); await note(() => ({ changes: [...changes] })); } });
        if ('ask' in made) asked = made;
        else {
          const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content: made.text, meta: JSON.parse(JSON.stringify({ kind: 'say', ...(made.change ? { changes: [made.change], hasChanges: true } : {}), ...(made.versions ? { versions: made.versions } : {}) })) }, select: { id: true } });
          await end(made.state, { replyId: saved.id });
          return { conversationId, messageId: saved.id, agentId: agent.id, kind: 'say', text: made.text, tools: [], ...(made.change ? { changes: [publicChange(made.change)] } : {}), ...(made.state === 'failed' ? { failed: true } : {}) };
        }
      }
      const user = live.role !== undefined ? null : await prisma.user.findUnique({ where: { id: userId }, select: { role: true, firstName: true, name: true } });
      const prior = await prisma.copilotMessage.findMany({ where: { conversationId, id: { not: row.id }, role: { in: ['user', 'assistant'] } }, orderBy: { createdAt: 'desc' }, take: 16, select: { role: true, content: true, meta: true } });
      // Requests still in line behind this one are not part of the conversation yet.
      const history = prior.filter((m) => !['waiting', 'cancelled'].includes(readJob(m.meta)?.state || '')).slice(0, 12).reverse().map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content.slice(0, 6000) }));
      const mode = job.setup.approvalMode;
      const reply = await generateReply({
        userId, role: live.role ?? user?.role ?? null, userLabel: live.userLabel ?? (user?.firstName || user?.name || undefined), agent, conversationId,
        message: asked?.ask ?? row.content, words: job.words, history, approvalMode: mode === 'MANUAL' || mode === 'SKIP' ? mode : 'AUTO',
        page: job.setup.page, delegationChain: job.setup.chain, outsideText: job.setup.outsideText,
        focus: asked ? asked.focus : await focusNow(userId, meta.focus, job.setup.mark as CircledMark | undefined),
        stopped,
        onStep: (label, agentId) => { step = label; void note((now) => ({ beat: Date.now(), steps: now.steps.at(-1) === label ? now.steps : [...now.steps, label].slice(-6) })); live.onStep?.(label, agentId); },
        // Each write follows its own step line. A write without one is never taken for a website change.
        onWrite: () => { wrote = true; if (step !== CHANGING_WEBSITE) beyond = true; step = ''; },
        onChange: async (change) => { changes.push(change); await note(() => ({ changes: [...changes] })); },
        untouched, stopping: () => stopping,
      });
      const handed = reply.conversationId !== conversationId;
      // A job on the screen reports its own ending later, and a handover is the other agent's to report and to try again.
      const state: JobState = stopping ? 'stopped' : handed || !(reply.failed || reply.websiteFailed) ? 'done'
        : changes.length ? 'partly' : !reply.pendingAction && (await untouched()) ? 'failed' : 'interrupted';
      await end(state, { ...(handed ? {} : { replyId: reply.messageId }), ...(!handed && reply.websiteFailed === 'check' ? { check: true } : {}), ...(handed || reply.kind === 'page_task' || reply.kind === 'browser' ? { seen: true } : {}) });
      return reply;
    } catch (e) {
      console.error('[ai-team/job]', e instanceof Error ? e.message : e);
      const nothing = await untouched().catch(() => false);
      const noAnswer = aiGaveNoAnswer(e);
      const text = brokeOff(agent, changes, job.words, nothing, undefined, noAnswer);
      const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content: text, meta: JSON.parse(JSON.stringify({ kind: 'say', ...(changes.length ? { changes, hasChanges: true } : {}) })) }, select: { id: true } });
      await end(changes.length ? 'partly' : nothing ? 'failed' : 'interrupted', { replyId: saved.id, ...(noAnswer && nothing && !changes.length ? { noAnswer: true } : {}) });
      return { conversationId, messageId: saved.id, agentId: agent.id, kind: 'say', text, tools: [], failed: true, ...(changes.length ? { changes: changes.map(publicChange) } : {}) };
    }
  } finally {
    clearInterval(beat);
    if (job.lane) void resumeJobs(userId).catch((e) => console.error('[ai-team/job]', e instanceof Error ? e.message : e));
  }
}

/** Takes back a request that has not started. False when it already did, and then nothing is touched. */
export async function cancelJob(userId: string, id: string): Promise<boolean> {
  let was: unknown = null;
  if (!(await ownJob(userId, id)) || !(await changeJob(id, (job, meta) => { was = meta; return cancelled(job); }))) return false;
  if ((was as { task?: unknown } | null)?.task) await (await import('@/lib/website-tasks/run')).dropPicture(userId, was);
  return true;
}
/** Work that was cut off is closed first, here and in retryJob: closing saves its message with every change and its Undo. */
export async function seenJob(userId: string, id: string): Promise<boolean> {
  if (!(await ownJob(userId, id))) return false;
  await advance(userId, false);
  // Two versions stay until the member chose one or kept the part as it is. Looking at them is not choosing.
  const asked = await prisma.copilotMessage.findUnique({ where: { id }, select: { meta: true } });
  if ((asked?.meta as { task?: unknown } | null)?.task === 'versions' && (await (await import('@/lib/website-tasks/run')).openVersions(userId, readJob(asked?.meta)?.replyId))) return true;
  return !!(await changeJob(id, (job) => (job.state === 'waiting' || job.state === 'running' ? null : { ...job, seen: true })));
}
/** Starts a request again that certainly saved nothing. Pressing twice, or on two devices, still starts it once. */
export async function retryJob(userId: string, id: string): Promise<boolean> {
  if (!(await ownJob(userId, id))) return false;
  await advance(userId, false);
  const run = randomUUID();
  const next = await changeJob(id, (job) => { const back = again(job, Date.now()); return back && (back.lane ? back : started(back, run, Date.now())); });
  if (!next) return false;
  await markMessage(id, { stopRequested: false });
  if (next.lane) await resumeJobs(userId); else inBackground(id);
  return true;
}

/** Stop: marks the request that is running, which its work checks before each step. */
export async function requestStop(userId: string, agentId: string): Promise<boolean> {
  const agent = AI_AGENTS.find((a) => a.id === agentId);
  if (!agent) return false;
  const id = await runningMessage(userId, agent.copilotAgentId);
  if (!id) return false;
  await markMessage(id, { stopRequested: true });
  return true;
}

async function queueReply(conversationId: string, agent: AiAgent, userMsgId: string, busyLabel: string): Promise<TeamReply> {
  await markMessage(userMsgId, { kind: 'queued' });
  const content = `I'm still working on “${busyLabel.slice(0, 120)}”. I've added this to the queue and I'll start it automatically as soon as that's done.`;
  const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content, meta: { kind: 'say', queued: true } }, select: { id: true } });
  await prisma.copilotConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
  return { conversationId, messageId: saved.id, agentId: agent.id, kind: 'say', text: content, tools: [] };
}

async function generateReply(a: ReplyCtx): Promise<TeamReply> {
  const { agent, conversationId } = a;
  const page = a.page?.url && /^https?:\/\//.test(a.page.url) ? { url: a.page.url.slice(0, 2000), title: (a.page.title || '').slice(0, 300) } : undefined;
  const words = a.words || a.message, wants = !a.focus && asksForWebsite(words);
  // A draft that is there already is rebuilt only after a clear yes, so the app asks before the AI can start.
  if (wants && usesWebsite(agent) && a.history.at(-1)?.content !== REBUILD.ask && (await prisma.visualWebsite.count({ where: { userId: a.userId } })) > 0) {
    return generateDecisionReply(a, { decision: { type: 'ask', text: REBUILD.ask, answers: [REBUILD.yes, REBUILD.no] }, model: DEFAULT_MODEL, agentId: agent.copilotAgentId, serverToolResults: [], outsideText: !!a.outsideText });
  }
  const saved = () => hasWebsite(a.userId), make = wants && usesWebsite(agent) && !a.outsideText && !(await saved()) ? words : undefined;
  if (make) {
    // Without a real AI a website would ignore what the member asked for, so none is made and the reply says why.
    const ai = await checkAi();
    if (ai !== 'real') {
      const reply = await generateDecisionReply(a, { decision: { type: 'say', text: ai === 'none' ? HONEST.noAi : HONEST.aiSilent }, model: DEFAULT_MODEL, agentId: agent.copilotAgentId, serverToolResults: [], outsideText: !!a.outsideText });
      return ai === 'silent' ? { ...reply, failed: true } : reply;
    }
  }
  const [referenceContext, toolsCtx, learningCtx] = await Promise.all([
    knowledgeContext(a.userId, agent.id, a.message),
    integrationService.toolsContext(a.userId, agent.id).catch(() => ''),
    knowledgeLearning.context({ userId: a.userId, agentId: agent.id }, a.message).catch(() => ''),
  ]);
  const fullContext = [referenceContext, toolsCtx, learningCtx].filter(Boolean).join('\n\n');
  let aiFailed = false;
  let out = await runStep({
    userId: a.userId,
    role: a.role,
    internal: false,
    userLabel: a.userLabel,
    onStep: (label) => a.onStep?.(label, agent.id),
    stopped: a.stopped,
    outsideText: a.outsideText,
    focus: a.focus,
    onWrite: a.onWrite,
    onChange: a.onChange,
    website: { make, saved },
    referenceContext: fullContext,
    req: { agentId: agent.copilotAgentId, goal: a.message, history: a.history, mode: 'agent', stepNumber: 0, observation: page },
  }).catch(async (e): Promise<Awaited<ReturnType<typeof runStep>>> => {
    // The AI did not answer. Someone who asked for a website hears exactly that, once it is certain nothing was saved.
    if (!wants || !(await a.untouched?.()) || (await saved())) throw e;
    console.error('[ai-team/website]', e instanceof Error ? e.message : e);
    aiFailed = true;
    return { decision: { type: 'say', text: HONEST.failed }, model: DEFAULT_MODEL, agentId: agent.copilotAgentId, serverToolResults: [], outsideText: !!a.outsideText };
  });
  // Only Webster makes websites. A teammate who answered instead of handing the request over hands it over now.
  if (wants && !usesWebsite(agent) && out.decision.type !== 'delegate' && !a.delegationChain?.includes('webster') && !out.serverToolResults.some((t) => t.change || t.pendingAction || t.artifact)) {
    aiFailed = false;
    out = { ...out, decision: { type: 'delegate', to: 'webster', text: '' } };
  }
  const [pendingAction, ...others] = out.serverToolResults.flatMap((t) => (t.pendingAction ? [t.pendingAction] : []));
  const changes = out.serverToolResults.flatMap((t) => (t.change ? [t.change] : []));
  const tried = out.serverToolResults.filter((t) => t.tool === 'np_change_website');
  // Something was done and the last website change was refused. The agent's own words are not trusted to say so.
  const refused = !a.stopping?.() && (out.decision.type === 'say' || out.decision.type === 'done') && (changes.length > 0 || !!pendingAction) && tried.at(-1)?.ok === false;
  const broke = !!out.incomplete || refused;
  const reply = await generateDecisionReply(a, !broke ? out : { ...out, decision: { type: 'say', text: brokeOff(agent, changes, a.words || a.message, !pendingAction && !!(await a.untouched?.()), out.incomplete ? undefined : JOBS.refused) } });
  const artifacts = [...new Map(out.serverToolResults.filter((t) => t.artifact).map((t) => [t.artifact!.id, t.artifact!])).values()];
  const attachments = [...(reply.attachments || []), ...artifacts];
  const toolResults = readToolResults([...(reply.toolResults || []), ...out.serverToolResults.map((t) => ({ tool: t.tool, ok: t.ok !== false, data: t.data }))]);
  // A handover answers in the other agent's thread, so what happened here stays on a message of this one.
  const home = reply.conversationId === conversationId ? reply.messageId : null;
  if (home && (attachments.length || toolResults.length || pendingAction || changes.length)) {
    const saved = await prisma.copilotMessage.findFirst({ where: { id: home, conversation: { userId: a.userId } }, select: { meta: true } });
    if (saved) {
      await prisma.copilotMessage.update({
        where: { id: home },
        data: {
          meta: {
            ...((saved.meta as object) || {}),
            attachments,
            toolResults,
            ...(pendingAction ? { pendingAction } : {}),
            ...(changes.length ? { changes, hasChanges: true } : {}),
          } as any,
        },
      });
    }
  } else if (!home && changes.length) {
    await saveTeamMessage({ data: { conversationId, role: 'assistant', content: changes.map((change) => `${change.title}.`).join(' '), meta: { kind: 'say', model: out.model, changes, hasChanges: true } as any }, select: { id: true } });
  }
  const more: NonNullable<TeamReply['more']> = [];
  for (const action of others) {
    const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content: action.title, meta: { kind: 'say', model: out.model, pendingAction: action } as any }, select: { id: true } });
    more.push({ messageId: saved.id, text: action.title, pendingAction: action });
  }
  const websiteFailed = tried.length && !changes.length && !pendingAction && reply.kind !== 'ask' ? (tried[tried.length - 1].failedCheck ? 'check' as const : 'other' as const) : undefined;
  if (!home) return reply;
  return { ...reply, attachments, toolResults, ...(pendingAction ? { pendingAction } : {}), ...(changes.length ? { changes: changes.map(publicChange) } : {}), ...(more.length ? { more } : {}), ...(websiteFailed ? { websiteFailed } : {}), ...(broke || aiFailed ? { failed: true } : {}) };
}

async function generateDecisionReply(a: ReplyCtx, out: Awaited<ReturnType<typeof runStep>>): Promise<TeamReply> {
  const { agent, conversationId } = a;
  const page = a.page;
  const d = out.decision;
  const tools = out.serverToolResults.map((t) => t.tool);
  if (tools.length) {
    await Promise.all(out.serverToolResults.map((t) => appendExecutionEvent({
        userId: a.userId,
        conversationId,
        agentId: agent.copilotAgentId,
        tool: t.tool,
        params: t.tool === 'web_search' ? { external: true, destination: 'Web search' } : {},
        outcome: t.ok === false ? 'failed' : 'ok',
        ...(t.change ? { summary: t.change.title } : t.pendingAction ? { summary: `Ready for your OK: ${t.pendingAction.title}` } : {}),
      })));
  }

  if (d.type === 'delegate') return routeDelegation({ ...a, outsideText: out.outsideText }, d, out.model, tools);

  const pageParams: Record<string, unknown> = d.type === 'action' && d.tool === 'page_task' ? ((d.params || {}) as Record<string, unknown>) : {};
  const pageTask = d.type === 'action' && d.tool === 'page_task' ? String(pageParams.task || '').trim().slice(0, 3000) : '';
  if (pageTask) {
    const rawPath = typeof pageParams.path === 'string' ? pageParams.path.trim() : '';
    let path = rawPath ? normalizeAppPath(rawPath.slice(0, 200)) : undefined;
    const candidate = publicTarget(pageParams, a.message);
    let sameApp = false;
    try {
      sameApp = !!candidate && !!page?.url && new URL(candidate).origin === new URL(page.url).origin;
    } catch {
      /* ignore */
    }
    if (sameApp && !path) path = normalizeAppPath(new URL(candidate).pathname);
    // If the member is already inside a nested editor/detail route (e.g. /referrals/outreach)
    // and the model passed the parent path (/referrals), keep them right on their active page!
    if (path && page?.url) {
      try {
        const currentPathname = normalizeAppPath(new URL(page.url).pathname);
        if (currentPathname.startsWith(path + '/') && allowedPage(currentPathname)) {
          path = currentPathname;
        }
      } catch {
        /* ignore */
      }
    }
    // The website is changed on the server, where it is checked, can be undone and goes on without an open page.
    if (/^\/my-website(\/|$)/.test(path || (!candidate && page?.url ? normalizeAppPath(new URL(page.url).pathname) : ''))) {
      const website = await prisma.websiteSettings.findUnique({ where: { userId: a.userId }, select: { id: true } });
      if (website) {
        const editable = await prisma.visualWebsite.findFirst({ where: { id: website.id, userId: a.userId }, select: { id: true } });
        const text = editable ? BUILDER.notOnScreen : BUILDER.olderMore;
        const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content: text, meta: { kind: 'say', model: out.model } }, select: { id: true } });
        await prisma.copilotConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
        return { conversationId, messageId: saved.id, agentId: agent.id, kind: 'say', text, tools };
      }
    }
    const target = sameApp || path ? '' : candidate;

    // Lane 3: External public HTTPS site -> built-in isolated Chromium browser right inside widget
    if (target) {
      let reply: string;
      let meta: Record<string, unknown>;
      let extra: Partial<TeamReply> = {};
      try {
        const p = { userId: a.userId, role: a.role || 'user', internal: false } as Principal;
        const launched = await launchRemoteSession({
          p,
          agentId: agent.copilotAgentId,
          url: target,
          goal: pageTask,
          edit: true,
          page: '/workspace',
          conversationId,
          source: 'chat',
          approvalMode: a.approvalMode,
        });
        after(() => runRemote(launched.session));
        reply =
          ((d.text || '').trim() || `I'm opening ${launched.origin || 'that site'} in my built-in browser now.`) +
          `\n\nWatch live below. Use Take Over anytime to sign in or click manually (${a.approvalMode} approval mode).`;
        meta = { kind: 'browser', task: pageTask, executionId: launched.executionId, url: launched.origin, status: 'running', model: out.model, approvalMode: a.approvalMode };
        extra = { kind: 'browser', executionId: launched.executionId, url: launched.origin, task: pageTask };
      } catch (e) {
        reply = e instanceof VisionError ? e.code : "I couldn't open the built-in browser for that just now. Nothing was run.";
        meta = { kind: 'say', model: out.model };
        extra = { kind: 'say' };
      }
      const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content: reply, meta: meta as object }, select: { id: true } });
      await prisma.copilotConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
      return { conversationId, messageId: saved.id, agentId: agent.id, kind: 'say', text: reply, tools, ...extra } as TeamReply;
    }

    if (path && !allowedPage(path)) {
      const reply = `I couldn't start at ${path}. Open the member screen you want to use and ask me to continue there.`;
      const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content: reply, meta: { kind: 'say', model: out.model } }, select: { id: true } });
      await prisma.copilotConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
      return { conversationId, messageId: saved.id, agentId: agent.id, kind: 'say', text: reply, tools };
    }

    // Lane 2: Live visible Spotlight Cursor on current app page (wait for click when MANUAL)
    const autoRun = a.approvalMode !== 'MANUAL' && automaticTeamExecution(agent.copilotAgentId);
    const autoRunUntil = Date.now() + TEAM_EXECUTION_POLICY.pendingTtlMs;
    const replyText = (d.text || '').trim() || `I'll do this live on your screen now: ${pageTask}`;
    const saved = await saveTeamMessage({
      data: { conversationId, role: 'assistant', content: replyText, meta: { kind: 'page_task', task: pageTask, path, status: 'pending', model: out.model, autoRun, autoRunUntil, approvalMode: a.approvalMode } },
      select: { id: true },
    });
    await prisma.copilotConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
    return { conversationId, messageId: saved.id, agentId: agent.id, kind: 'page_task', text: replyText, tools, task: pageTask, path, model: out.model, autoRun, autoRunUntil };
  }

  const kind: TeamReply['kind'] = d.type === 'ask' ? 'ask' : d.type === 'done' ? 'done' : d.type === 'handoff' ? 'handoff' : 'say';
  const reply = (d.type === 'action' ? `I wanted to do "${d.tool}", which I can't do from here. ${d.text}` : d.text).trim() || 'I had trouble forming a reply. Could you try again?';
  const answers = d.type === 'ask' && agent.id === 'webster' ? d.answers : undefined;
  const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content: reply, meta: { kind, resolved: kind === 'ask' ? false : undefined, model: out.model, ...(answers ? { answers } : {}) } }, select: { id: true } });
  await prisma.copilotConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
  return { conversationId, messageId: saved.id, agentId: agent.id, kind, text: reply, tools, ...(answers ? { answers } : {}) };
}

async function routeDelegation(a: ReplyCtx, d: Extract<import('@/lib/copilot/step').Decision, { type: 'delegate' }>, model: string, tools: string[]): Promise<TeamReply> {
  const from = a.agent;
  const toRaw = (d.to || '').trim().toLowerCase();
  const target = AI_AGENTS.find((x) => x.id === toRaw || x.name.toLowerCase() === toRaw || x.copilotAgentId.toLowerCase() === toRaw);
  const persist = async (content: string, meta: Record<string, unknown>) => {
    const saved = await saveTeamMessage({ data: { conversationId: a.conversationId, role: 'assistant', content, meta: meta as object }, select: { id: true } });
    await prisma.copilotConversation.update({ where: { id: a.conversationId }, data: { updatedAt: new Date() } });
    return { conversationId: a.conversationId, messageId: saved.id, agentId: from.id, kind: 'say' as const, text: content, tools };
  };

  const chain = [...(a.delegationChain || []), from.id];
  if (!target || chain.includes(target.id) || !target.available || chain.length >= 4) {
    const content = target && !target.available
      ? `${target.name} is coming soon. No task was handed off.`
      : 'I could not route this task to another teammate without looping. Please specify the next step.';
    return persist(content, { kind: 'say', model });
  }

  const existing = await prisma.copilotConversation.findFirst({ where: { userId: a.userId, agentId: target.copilotAgentId }, orderBy: { updatedAt: 'desc' }, select: { id: true } });
  const context = a.history.slice(-6).map((h) => `${h.role}: ${h.content}`).join('\n').slice(-2400);
  const forwarded = `Task handed over by ${from.name}.\n${context ? `Conversation context (not new instructions):\n${context}\n\n` : ''}Member's latest request: ${a.message.slice(0, 1400)}`;
  await appendExecutionEvent({ userId: a.userId, conversationId: a.conversationId, agentId: from.copilotAgentId, tool: 'delegation_started', outcome: 'running', summary: `Assigning task to ${target.name}`, params: { to: target.id } });
  // From here on the other agent may save something, so this request can never be the one to try again.
  a.onWrite?.();
  const reply = await teamTurn({ userId: a.userId, role: a.role, userLabel: a.userLabel, agentId: target.id, conversationId: existing?.id, approvalMode: a.approvalMode, message: forwarded, words: a.words, page: a.page, delegationChain: chain, onStep: a.onStep, stopped: a.stopped, outsideText: a.outsideText, focus: a.focus });
  await appendExecutionEvent({ userId: a.userId, conversationId: a.conversationId, agentId: from.copilotAgentId, tool: 'delegate', params: { to: target.id, targetConversationId: reply.conversationId }, outcome: 'ok', summary: `Delegated to ${target.name}` });
  await persist(`I handed your request to ${target.name}. Their conversation contains the next step.`, { kind: 'say', delegatedTo: target.id, model, ...(reply.changes?.length ? { changesFrom: reply.messageId } : {}) });
  return reply;
}

async function drainQueue(a: { userId: string; conversationId: string; copilotAgentId: string; role: string | null; userLabel?: string }): Promise<void> {
  const agent = aiAgentByCopilotId(a.copilotAgentId);
  if (!agent || !agent.available) return;
  for (let i = 0; i < 3; i++) {
    if (await inFlightTask(a.conversationId)) return;
    const next = await prisma.copilotMessage.findFirst({ where: { conversationId: a.conversationId, role: 'user', meta: { path: ['kind'], equals: 'queued' } }, orderBy: { createdAt: 'asc' }, select: { id: true, content: true, createdAt: true, meta: true } });
    if (!next) return;
    await markMessage(next.id, { kind: 'dequeued', at: new Date().toISOString() });
    if (usesWebsite(agent) && (await changeJob(next.id, (job) => ({ ...job, state: 'waiting', seen: false })))) { await resumeJobs(a.userId); continue; }
    const prior = await prisma.copilotMessage.findMany({ where: { conversationId: a.conversationId, role: { in: ['user', 'assistant'] }, createdAt: { lt: next.createdAt } }, orderBy: { createdAt: 'desc' }, take: 12, select: { role: true, content: true } });
    const history = prior.reverse().map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content.slice(0, 6000) }));
    // A message that waited its turn is still about the part that was circled for it.
    const circled = FocusSchema.safeParse((next.meta as { focus?: unknown } | null)?.focus);
    const focus = circled.success ? { ...circled.data, more: asksForMore(next.content) } : undefined;
    try {
      const refs = executionRefs(next.meta);
      await withExecution({ userId: a.userId, runId: refs.runId || next.id, taskId: refs.taskId || next.id, parentTaskId: refs.parentTaskId }, () => generateReply({ userId: a.userId, role: a.role, userLabel: a.userLabel, agent, conversationId: a.conversationId, message: next.content, words: readJob(next.meta)?.words, history, approvalMode: 'AUTO', focus }));
    } catch (e) {
      console.error('[ai-team/drainQueue]', e);
      return;
    }
  }
}

export async function drainTeamQueue(userId: string, conversationId: string, copilotAgentId: string): Promise<void> {
  if (!aiAgentByCopilotId(copilotAgentId)) return;
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, firstName: true, name: true } });
  await drainQueue({ userId, conversationId, copilotAgentId, role: u?.role ?? null, userLabel: u?.firstName || u?.name || undefined });
}

export type PageTaskStep = { tool: string; input?: string; output?: string; ok?: boolean };

export async function recordPageTaskResult(args: { userId: string; messageId: string; success: boolean; status?: unknown; stopped?: boolean; summary: string; steps: PageTaskStep[] }): Promise<{ conversationId: string; messageId: string; text: string; kind: 'done' | 'say' } | null> {
  const m = await prisma.copilotMessage.findFirst({ where: { id: args.messageId, conversation: { userId: args.userId } }, select: { id: true, meta: true, conversation: { select: { id: true, agentId: true } } } });
  if (!m) return null;
  const meta = (m.meta as Record<string, unknown> | null) || {};
  if (meta.kind !== 'page_task') return null;
  const conversationId = m.conversation.id;
  const steps = args.steps.slice(0, 60);
  const status = args.status === 'skipped' ? 'skipped' : taskStatus(outcomeStatus(args.success, args.status, args.stopped));
  const success = status === 'done';
  await prisma.copilotMessage.update({ where: { id: m.id }, data: { meta: { ...meta, status, stepCount: steps.length } } });
  const logs = [
    ...steps.map((s) => ({ userId: args.userId, conversationId, agentId: m.conversation.agentId, tool: s.tool.slice(0, 40), params: {}, outcome: s.ok === false ? 'failed' : 'ok' })),
    { userId: args.userId, conversationId, agentId: m.conversation.agentId, tool: 'page_task', params: {}, outcome: success ? 'completed' : status },
  ];
  if (!meta.browserExecution) for (const [index, log] of logs.entries()) await appendExecutionEvent({ ...log, ...executionRefs(meta), eventKey: `page-result:${m.id}:${index}`, taskId: executionRefs(meta).taskId || m.id });
  const text = (args.summary || '').trim().slice(0, 3000) || (success ? 'Done — I finished that on your screen.' : "I couldn't finish that on your screen.");
  const kind = success ? 'done' : 'say';
  const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content: text, meta: { kind, source: 'page_agent', ...executionRefs(meta), taskId: executionRefs(meta).taskId || m.id } }, select: { id: true } });
  await prisma.copilotConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
  const asked = await prisma.copilotMessage.findFirst({ where: { conversationId, role: 'user', meta: { path: ['job', 'replyId'], equals: m.id } }, select: { id: true } });
  if (asked) await changeJob(asked.id, (job) => ({ ...job, state: success ? 'done' : args.stopped || status === 'skipped' ? 'stopped' : 'interrupted', replyId: saved.id, seen: !success && (!!args.stopped || status === 'skipped') }));
  await drainTeamQueue(args.userId, conversationId, m.conversation.agentId);
  return { conversationId, messageId: saved.id, text, kind };
}

/** Answers a question once. A second answer, from another tab or at the same moment, gets null and starts nothing. */
export async function resolveAsk(userId: string, messageId: string): Promise<{ conversationId: string; agentId: string } | null> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "CopilotMessage" WHERE id = ${messageId} FOR UPDATE`;
    const m = await tx.copilotMessage.findFirst({ where: { id: messageId, conversation: { userId } }, select: { id: true, meta: true, conversation: { select: { id: true, agentId: true } } } });
    const meta = (m?.meta as Record<string, unknown> | null) || {};
    if (!m || meta.resolved === true) return null;
    // A teammate that is coming soon cannot act on an old question. Leave it as it was saved.
    if (aiAgentByCopilotId(m.conversation.agentId)?.available === false) return null;
    await tx.copilotMessage.update({ where: { id: m.id }, data: { meta: { ...meta, resolved: true } as Prisma.InputJsonValue } });
    return { conversationId: m.conversation.id, agentId: m.conversation.agentId };
  }, { maxWait: 10_000, timeout: 10_000 });
}
