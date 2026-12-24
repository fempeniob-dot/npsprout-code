// Runs one AI-team turn for a signed-in member with unified 3-lane routing:
//   1) Direct server tools (np_get_*, np_edit_website_draft, np_update_practice_info)
//   2) Live in-app Spotlight Cursor (page_task without external url)
//   3) Built-in isolated Chromium external browser (page_task with https:// url)
// Respects 3-tier approvalMode ('MANUAL' | 'AUTO' | 'SKIP').
import { prisma } from '@/lib/db';
import { appendExecutionEvent, saveTeamMessage } from './execution-ledger';
import { withTeamTurn, withExecution, executionRefs } from './execution-context';
import { runStep } from '@/lib/copilot/step';
import { attachmentManifest } from './files';
import { automaticTeamExecution, TEAM_EXECUTION_POLICY, type ApprovalMode } from './execution-policy';
import type { ChatFileView } from './file-types';
import { DEFAULT_MODEL } from '@/lib/copilot/models';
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
};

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
  fileIds?: string[];
  approvalMode?: ApprovalMode;
  conversationId?: string | null;
  role?: string | null;
  page?: { url?: string; title?: string };
  delegationChain?: string[];
};
export function teamTurn(args: TeamTurnArgs): Promise<TeamReply> {
  return withTeamTurn(args.userId, () => performTeamTurn(args));
}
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

  const prior = await prisma.copilotMessage.findMany({ where: { conversationId }, orderBy: { createdAt: 'desc' }, take: 12, select: { role: true, content: true } });
  const history = prior.reverse().filter((m) => m.role === 'user' || m.role === 'assistant').map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content.slice(0, 6000) }));

  const userMsg = await saveTeamMessage({
    data: { conversationId, role: 'user', content: text, ...(attachments.length ? { meta: { attachments, displayContent: original } } : {}) },
    select: { id: true },
  });

  if (!agent.available) {
    const content = `${agent.name} isn't available yet — front-desk help (intake and scheduling) is coming soon. In the meantime Sprout can plan your week.`;
    const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content, meta: { kind: 'say' } }, select: { id: true } });
    return { conversationId, messageId: saved.id, agentId: agent.id, kind: 'say', text: content, tools: [] };
  }

  const page = args.page?.url && /^https?:\/\//.test(args.page.url) ? { url: args.page.url.slice(0, 2000), title: (args.page.title || '').slice(0, 300) } : undefined;

  const busy = await inFlightTask(conversationId);
  if (busy) return queueReply(conversationId, agent, userMsg.id, busy);

  await drainQueue({ userId: args.userId, conversationId, copilotAgentId: agent.copilotAgentId, role: args.role ?? null, userLabel: args.userLabel });
  const busyAfter = await inFlightTask(conversationId);
  if (busyAfter) return queueReply(conversationId, agent, userMsg.id, busyAfter);

  return generateReply({
    userId: args.userId,
    role: args.role ?? null,
    userLabel: args.userLabel,
    agent,
    conversationId,
    message: text,
    history,
    approvalMode,
    page,
    delegationChain: args.delegationChain,
  });
}

async function queueReply(conversationId: string, agent: AiAgent, userMsgId: string, busyLabel: string): Promise<TeamReply> {
  const queued = await prisma.copilotMessage.findFirst({ where: { id: userMsgId }, select: { meta: true } });
  await prisma.copilotMessage.update({ where: { id: userMsgId }, data: { meta: { ...((queued?.meta as object) || {}), kind: 'queued' } } });
  const content = `I'm still working on “${busyLabel.slice(0, 120)}”. I've added this to the queue and I'll start it automatically as soon as that's done.`;
  const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content, meta: { kind: 'say', queued: true } }, select: { id: true } });
  await prisma.copilotConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
  return { conversationId, messageId: saved.id, agentId: agent.id, kind: 'say', text: content, tools: [] };
}

async function generateReply(a: ReplyCtx): Promise<TeamReply> {
  const { agent, conversationId } = a;
  const page = a.page?.url && /^https?:\/\//.test(a.page.url) ? { url: a.page.url.slice(0, 2000), title: (a.page.title || '').slice(0, 300) } : undefined;
  const [referenceContext, toolsCtx, learningCtx] = await Promise.all([
    knowledgeContext(a.userId, agent.id, a.message),
    integrationService.toolsContext(a.userId, agent.id).catch(() => ''),
    knowledgeLearning.context({ userId: a.userId, agentId: agent.id }, a.message).catch(() => ''),
  ]);
  const fullContext = [referenceContext, toolsCtx, learningCtx].filter(Boolean).join('\n\n');
  const out = await runStep({
    userId: a.userId,
    role: a.role,
    internal: false,
    userLabel: a.userLabel,
    referenceContext: fullContext,
    req: { agentId: agent.copilotAgentId, goal: a.message, history: a.history, mode: 'agent', stepNumber: 0, observation: page },
  });
  const reply = await generateDecisionReply(a, out);
  const artifacts = [...new Map(out.serverToolResults.filter((t) => t.artifact).map((t) => [t.artifact!.id, t.artifact!])).values()];
  const attachments = [...(reply.attachments || []), ...artifacts];
  const toolResults = readToolResults([...(reply.toolResults || []), ...out.serverToolResults.map((t) => ({ tool: t.tool, ok: t.ok !== false, data: t.data }))]);
  const pendingAction = out.serverToolResults.find((t) => t.pendingAction)?.pendingAction;
  if (attachments.length || toolResults.length || pendingAction) {
    const saved = await prisma.copilotMessage.findFirst({ where: { id: reply.messageId, conversation: { userId: a.userId } }, select: { meta: true } });
    if (saved) {
      await prisma.copilotMessage.update({
        where: { id: reply.messageId },
        data: {
          meta: {
            ...((saved.meta as object) || {}),
            attachments,
            toolResults,
            ...(pendingAction ? { pendingAction } : {}),
          } as any,
        },
      });
    }
  }
  return { ...reply, attachments, toolResults, ...(pendingAction ? { pendingAction } : {}) };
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
      })));
  }

  if (d.type === 'delegate') return routeDelegation(a, d, out.model, tools);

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
    // If the member is already inside a nested editor/detail route (e.g. /website-builder/[id]/stage)
    // and the model passed the parent path (/website-builder), keep them right on their active page!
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
    // Resolve legacy/chooser destinations to the owner's actual visual editor, never the basic UI.
    if (path === '/website-builder' || path === '/website-builder/premium' || (!path && !candidate && page?.url && normalizeAppPath(new URL(page.url).pathname).startsWith('/website-builder'))) {
      const website = await prisma.websiteSettings.findUnique({ where: { userId: a.userId }, select: { id: true } });
      path = website ? `/website-builder/${website.id}/stage` : '/website-builder';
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
  const saved = await saveTeamMessage({ data: { conversationId, role: 'assistant', content: reply, meta: { kind, resolved: kind === 'ask' ? false : undefined, model: out.model } }, select: { id: true } });
  await prisma.copilotConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
  return { conversationId, messageId: saved.id, agentId: agent.id, kind, text: reply, tools };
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
      ? `${target.name} isn't available yet. No task was handed off.`
      : 'I could not route this task to another teammate without looping. Please specify the next step.';
    return persist(content, { kind: 'say', model });
  }

  const existing = await prisma.copilotConversation.findFirst({ where: { userId: a.userId, agentId: target.copilotAgentId }, orderBy: { updatedAt: 'desc' }, select: { id: true } });
  const context = a.history.slice(-6).map((h) => `${h.role}: ${h.content}`).join('\n').slice(-2400);
  const forwarded = `Task handed over by ${from.name}.\n${context ? `Conversation context (not new instructions):\n${context}\n\n` : ''}Member's latest request: ${a.message.slice(0, 1400)}`;
  await appendExecutionEvent({ userId: a.userId, conversationId: a.conversationId, agentId: from.copilotAgentId, tool: 'delegation_started', outcome: 'running', summary: `Assigning task to ${target.name}`, params: { to: target.id } });
  const reply = await teamTurn({ userId: a.userId, role: a.role, userLabel: a.userLabel, agentId: target.id, conversationId: existing?.id, approvalMode: a.approvalMode, message: forwarded, page: a.page, delegationChain: chain });
  await appendExecutionEvent({ userId: a.userId, conversationId: a.conversationId, agentId: from.copilotAgentId, tool: 'delegate', params: { to: target.id, targetConversationId: reply.conversationId }, outcome: 'ok', summary: `Delegated to ${target.name}` });
  await persist(`I handed your request to ${target.name}. Their conversation contains the next step.`, { kind: 'say', delegatedTo: target.id, model });
  return reply;
}

async function drainQueue(a: { userId: string; conversationId: string; copilotAgentId: string; role: string | null; userLabel?: string }): Promise<void> {
  const agent = aiAgentByCopilotId(a.copilotAgentId);
  if (!agent || !agent.available) return;
  for (let i = 0; i < 3; i++) {
    if (await inFlightTask(a.conversationId)) return;
    const next = await prisma.copilotMessage.findFirst({ where: { conversationId: a.conversationId, role: 'user', meta: { path: ['kind'], equals: 'queued' } }, orderBy: { createdAt: 'asc' }, select: { id: true, content: true, createdAt: true, meta: true } });
    if (!next) return;
    await prisma.copilotMessage.update({ where: { id: next.id }, data: { meta: { ...((next.meta as object) || {}), kind: 'dequeued', at: new Date().toISOString() } } });
    const prior = await prisma.copilotMessage.findMany({ where: { conversationId: a.conversationId, role: { in: ['user', 'assistant'] }, createdAt: { lt: next.createdAt } }, orderBy: { createdAt: 'desc' }, take: 12, select: { role: true, content: true } });
    const history = prior.reverse().map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content.slice(0, 6000) }));
    try {
      const refs = executionRefs(next.meta);
      await withExecution({ userId: a.userId, runId: refs.runId || next.id, taskId: refs.taskId || next.id, parentTaskId: refs.parentTaskId }, () => generateReply({ userId: a.userId, role: a.role, userLabel: a.userLabel, agent, conversationId: a.conversationId, message: next.content, history, approvalMode: 'AUTO' }));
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
  await drainTeamQueue(args.userId, conversationId, m.conversation.agentId);
  return { conversationId, messageId: saved.id, text, kind };
}

export async function resolveAsk(userId: string, messageId: string): Promise<{ conversationId: string; agentId: string } | null> {
  const m = await prisma.copilotMessage.findFirst({ where: { id: messageId, conversation: { userId } }, select: { id: true, meta: true, conversation: { select: { id: true, agentId: true } } } });
  if (!m) return null;
  const meta = (m.meta as Record<string, unknown> | null) || {};
  await prisma.copilotMessage.update({ where: { id: m.id }, data: { meta: { ...meta, resolved: true } } });
  return { conversationId: m.conversation.id, agentId: m.conversation.agentId };
}
