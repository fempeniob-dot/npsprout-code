// Opens an agent's isolated server-side browser session (shared by the workspace launcher,
// the chat widget URL bar, and chat auto-launch).
import { prisma } from '@/lib/db';
import { saveTeamMessage } from '@/lib/ai-team/execution-ledger';
import { automaticTeamExecution, type ApprovalMode } from '@/lib/ai-team/execution-policy';
import { DEFAULT_MODEL } from '@/lib/copilot/models';
import { permittedAgent, fail, type Principal } from './server';
import { hasSensitiveRequest, redact, VISION_POLICY } from './policy';
import type { ComputerMode } from './computer-driver';
import { openRemote, closeRemote } from './remote-browser';
import { remoteEvent } from './remote-execution';

export const LAUNCH_FAILED =
  'The built-in browser could not open this destination. Check the public HTTPS address or close an existing browser session; no actions were run.';

function diagnoseLaunchError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error || '');
  if (/Five browser sessions/i.test(msg)) {
    return 'All 5 built-in browser slots are active. Stop an existing session and try again.';
  }
  if (/executable|Executable doesn't exist|shared libraries|error while loading|No Chromium|spawn |libnss|libgbm|libatk/i.test(msg)) {
    return 'Built-in Chromium could not start on this server (missing Chromium binary/system libs). Set BROWSER_CDP_WS_URL in .env or run `npx playwright install chromium`.';
  }
  if (/net::ERR_|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|Network denied|Timeout/i.test(msg)) {
    return 'Built-in browser could not reach that public HTTPS site (DNS, TLS, or server outbound network timed out). Verify the URL or server egress.';
  }
  if (/Destination requires your approval|internal route is protected|Only public HTTPS/i.test(msg)) {
    return msg;
  }
  return LAUNCH_FAILED;
}

function safeOrigin(raw: string) {
  try {
    return new URL(raw).origin;
  } catch {
    return '';
  }
}

export async function launchRemoteSession(args: {
  p: Principal;
  agentId: string;
  url: string;
  goal: string;
  origins?: unknown;
  edit?: boolean;
  page?: string;
  conversationId?: string | null;
  source?: 'launcher' | 'chat';
  mode?: ComputerMode;
  approvalMode?: ApprovalMode;
  manual?: boolean;
}) {
  const agent = permittedAgent(args.p, args.agentId);
  const goal = typeof args.goal === 'string' ? args.goal.trim() : '';
  if (!goal || goal.length > 3000 || hasSensitiveRequest(goal) || typeof args.url !== 'string') {
    fail(400, 'Approve a specific non-sensitive task and destination first');
  }
  const origins = Array.isArray(args.origins) && args.origins.length <= 10 ? args.origins : [];
  if (!origins.every((x: unknown) => typeof x === 'string')) fail(400, 'Invalid destinations');
  const page = args.page || '/workspace';
  const mode = args.mode || 'browser';
  const approvalMode: ApprovalMode = args.approvalMode || 'AUTO';
  if (!['visual', 'browser'].includes(mode)) fail(400, 'Unknown computer-use mode');
  let conversationId = args.conversationId || null;
  if (conversationId && !await prisma.copilotConversation.findFirst({ where: { id: conversationId, userId: args.p.userId, agentId: agent.id }, select: { id: true } })) fail(403, 'Conversation does not belong to this agent and account');
  if (!conversationId) {
    conversationId = (
      await prisma.copilotConversation.create({
        data: { userId: args.p.userId, agentId: agent.id, model: DEFAULT_MODEL, title: 'Built-in browser session' },
      })
    ).id;
  }
  const meta = {
    kind: 'browser_execution',
    adapter: 'headless',
    mode,
    approvalMode,
    page,
    status: 'running',
    expiresAt: Date.now() + VISION_POLICY.taskTtlMs,
    source: args.source || 'launcher',
    url: safeOrigin(args.url),
  };
  const message = await saveTeamMessage({
    data: { conversationId, role: 'system', content: 'Built-in browser session', meta },
  });
  try {
    const session = await openRemote({
      id: message.id,
      userId: args.p.userId,
      agentId: agent.id,
      url: args.url,
      origins: origins as string[],
      edit: args.edit === true && !['support', 'onboarding'].includes(agent.id),
      goal,
      autoRunRoutine: approvalMode !== 'MANUAL' && automaticTeamExecution(agent.id),
      manual: args.manual === true,
    });
    session.mode = mode;
    session.approvalMode = approvalMode;
    await remoteEvent(session, 'browser_opened');
    return { executionId: session.id, session, conversationId, origin: meta.url };
  } catch (error) {
    console.error('[browser/launch]', {
      executionId: message.id,
      name: error instanceof Error ? error.name : 'UnknownError',
      message: redact(error instanceof Error ? error.message : 'Launch failed')
        .replace(/https?:\/\/[^\s]+/g, '[destination]')
        .slice(0, 700),
    });
    await closeRemote(message.id, args.p.userId);
    await prisma.copilotMessage.update({ where: { id: message.id }, data: { meta: { ...(message.meta as object), status: 'failed' } } });
    return fail(503, diagnoseLaunchError(error));
  }
}
