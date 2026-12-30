'use client';

import ShareMessage from './share-message';
import SkillCards from './skill-cards';
import { appendSuggestion } from '@/lib/ai-team/skill-suggestions';
import { appendSharedDraft, type SharedDraft } from '@/lib/ai-team/shared-draft';
import StandbyCard from './standby-card';

// Every team message stays in the tool-capable conversation engine, including
// questions and short follow-ups. Product support is a separate explicit surface.
// Never route approvals to a stateless help answerer based on keyword matching.

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  ArrowRight, Check, ExternalLink, FileText, Globe, Headset, Loader2, Monitor,
  MousePointerClick, Pause, Play, Plus, RotateCcw, Send, ShieldAlert,
  Square, ThumbsDown, ThumbsUp, Upload, X,
} from 'lucide-react';
import {
  canAutoStartTask,
  readApprovalMode,
  writeApprovalMode,
  type ApprovalMode,
} from '@/lib/ai-team/execution-policy';
import { readApiResponse } from '@/lib/api-response';
import { markChatBusy } from '@/lib/ai-team/chat-presence';
import { AttachmentCard, ChatAttachmentPanel, uploadChatFiles, type AttachmentPanel } from './chat-attachments';
import type { ChatFileView } from '@/lib/ai-team/file-types';
import { AI_AGENTS, type AiAgent } from '@/lib/ai-team/agents';
import { type PageTaskHandle } from '@/lib/ai-team/page-agent-client';
import type { ActionApprovalDecision, ActionApprovalRequest } from '@/lib/browser-vision/runtime';
import { useAgentJobs, useInterfaceControl } from './interface-control';
import { acknowledgeLine, doneLine, workingLine } from '@/lib/ai-team/personality';
import { AgentAvatar } from './primitives';
import { useVisualSessions } from './embedded-live-feed';
import ChatWorkView from './chat-work-view';
import ResearchSources from './research-sources';
import DataWorkResults from './data-work-results';
import { readToolResults, type TeamToolResult } from '@/lib/ai-team/data-work';
import type { ResearchEvidence } from '@/lib/browser-vision/research-evidence';
import { allowedPage, normalizeAppPath } from '@/lib/browser-vision/policy';
import { outcomeStatus, taskStatus, TASK_STATUS_LABEL, type TaskStatus } from '@/lib/browser-vision/task-outcome';

export type ChatMsg = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  kind?: 'say' | 'ask' | 'done' | 'handoff' | 'question' | 'page_task' | 'browser';
  resolved?: boolean;
  /** kind 'page_task': the approved in-app task the page agent runs visibly on this screen. */
  task?: string;
  path?: string;
  /** kind 'browser': the agent's isolated server-side browser session shown in the embedded live feed. */
  executionId?: string;
  url?: string;
  taskStatus?: TaskStatus;
  autoRun?: boolean;
  autoRunUntil?: number;
  activity?: string[];
  messageId?: string;
  turnId?: string;
  link?: { path: string; label: string } | null;
  offerHuman?: boolean;
  feedback?: 'up' | 'down' | null;
  citations?: { title: string; url: string | null }[];
  research?: ResearchEvidence;
  tools?: string[];
  attachments?: ChatFileView[];
  toolResults?: TeamToolResult[];
  pendingAction?: {
    id: string;
    tool: string;
    risk: 'HIGH' | 'CRITICAL';
    title: string;
    summary: string;
    preview: Record<string, unknown>;
    status: 'pending' | 'executing' | 'executed' | 'cancelled' | 'failed';
  };
  at: string;
};

const KEY = 'np-ai-team-v1';
const automaticStarts = new Set<string>();

function readLocal(userId: string, agent: string): { messages: ChatMsg[]; conversationId: string | null } {
  if (typeof window === 'undefined') return { messages: [], conversationId: null };
  try {
    const raw = window.localStorage.getItem(`${KEY}:${userId}:${agent}`);
    return raw ? JSON.parse(raw) : { messages: [], conversationId: null };
  } catch {
    return { messages: [], conversationId: null };
  }
}

function writeLocal(userId: string, agent: string, data: { messages: ChatMsg[]; conversationId: string | null }) {
  try {
    window.localStorage.setItem(`${KEY}:${userId}:${agent}`, JSON.stringify({ ...data, messages: data.messages.slice(-60) }));
  } catch {
    /* storage unavailable */
  }
}

function uid() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function pageInfo() {
  if (typeof window === 'undefined') return undefined;
  return { url: window.location.href, title: document.title };
}

const TOOL_LABEL: Record<string, string> = {
  look_at_screen: 'Inspecting screen',
  verify_action: 'Verifying result',
  get_page_errors: 'Checking page errors',
  click_element_by_index: 'Clicking',
  input_text: 'Typing',
  select_dropdown_option: 'Choosing',
  scroll: 'Scrolling',
  scroll_horizontally: 'Scrolling',
  wait: 'Waiting',
  ask_user: 'Asking you',
  done: 'Finishing',
  read_builder: 'Reading the page',
  list_photos: 'Looking through your photos',
  list_designs: 'Choosing a design',
  design_guide: 'Reading the design guide',
  build_page: 'Building the page',
  review_page: 'Looking at the page like a visitor',
  check_site: 'Checking for loose ends',
  set_text: 'Changing words',
  set_link: 'Changing a link',
  set_photo: 'Changing a photo',
  set_style: 'Changing one item',
  set_style_direction: 'Changing the look',
  set_design: 'Changing colors and fonts',
  set_page_seo: 'Writing the search title',
  move_section: 'Moving a section',
  insert_section: 'Adding a section',
  remove_item: 'Removing an item',
  add_page: 'Adding a page',
  open_page: 'Opening a page',
  undo_last: 'Undoing the last change',
};

function activityLine(tool: string, input: string, past = false) {
  if (tool === 'look_at_screen') return past ? 'Visual check returned' : 'Checking the screen visually';
  if (tool === 'get_page_errors') return past ? 'Error check returned' : 'Checking page/API errors';
  if (tool === 'done' || tool === 'finish_task') return past ? 'Completion check returned' : 'Checking task completion';
  if (tool === 'verify_action') return past ? 'Result check returned' : 'Verifying result';
  const base = TOOL_LABEL[tool] || tool;
  const verb = past ? base.replace(/ing$/, 'ed').replace('Choosed', 'Chose').replace('Typeed', 'Typed').replace('Finished', 'Finished') : base;
  return input ? `${verb} ${input}` : verb;
}

export function handleChatKeyDown(event: KeyboardEvent<HTMLTextAreaElement>, send: () => void) {
  if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
  event.preventDefault();
  if (!event.repeat) send();
}

interface Props {
  userId: string;
  firstName: string;
  agent: AiAgent;
  pathname: string;
  onOpenLink: (path: string) => void;
  onTalkToHuman: () => void;
  onSwitchAgent?: (id: AiAgent['id']) => void;
  onTurn?: () => void;
  draft?: string | null;
  sharedDraft?: SharedDraft;
  onShareMessage?: (target: AiAgent['id'], text: string) => void;
  className?: string;
  visible?: boolean;
  showLiveFeed?: boolean;
  controlsOnly?: boolean;
}

export default function AgentChat(props: Props) {
  if (props.agent.standby) return <StandbyCard onSwitchAgent={props.onSwitchAgent} className={props.className} />;
  return <ActiveAgentChat {...props} />;
}

function ActiveAgentChat({
  userId,
  firstName,
  agent,
  pathname,
  onOpenLink,
  onTalkToHuman,
  onSwitchAgent,
  onTurn,
  draft,
  sharedDraft,
  onShareMessage,
  className = '',
  visible = true,
  showLiveFeed = true,
  controlsOnly = false,
}: Props) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const appliedShare = useRef<number | null>(null);
  const [attachments, setAttachments] = useState<ChatFileView[]>([]);
  const [attachmentPanel, setAttachmentPanel] = useState<AttachmentPanel>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [dropActive, setDropActive] = useState(false);
  const dragDepth = useRef(0);
  const [busy, setBusy] = useState<null | 'thinking' | 'reading' | 'acting'>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const isChatBusy = busy !== null || sending;
  useEffect(() => {
    if (isChatBusy) return markChatBusy(userId, agent.id);
  }, [isChatBusy, userId, agent.id]);
  const [approvalMode, setApprovalMode] = useState<ApprovalMode>('AUTO');
  const [browserBarOpen, setBrowserBarOpen] = useState(false);
  const [chatOptions, setChatOptions] = useState(false);
  const [browserUrl, setBrowserUrl] = useState('https://');
  const [browserBusy, setBrowserBusy] = useState(false);
  const [pendingAsk, setPendingAsk] = useState<{ question: string; resolve: (a: string) => void } | null>(null);
  const [pendingApproval, setPendingApproval] = useState<{
    req: ActionApprovalRequest;
    resolve: (d: ActionApprovalDecision) => void;
  } | null>(null);
  const runRef = useRef<PageTaskHandle | null>(null);
  const autoStarted = useRef(automaticStarts);
  const [serverLoaded, setServerLoaded] = useState(false);
  const [liveExecution, setLiveExecution] = useState<string | null>(null);
  const sessions = useVisualSessions();
  const activeExternalSession = sessions.find(
    (s) =>
      s.agentId === agent.copilotAgentId &&
      s.adapter === 'headless' &&
      ['running', 'paused', 'waiting_for_user', 'waiting_for_approval'].includes(s.state)
  );

  useEffect(() => {
    setApprovalMode(readApprovalMode());
  }, []);

  const runPageTask = useInterfaceControl();
  const { jobs, pause: pauseJob, resume: resumeJob } = useAgentJobs();
  const activeJob = jobs.find((j) => j.running && j.agentId === agent.copilotAgentId);
  const latestReply = messages.filter(m => m.role === 'assistant').at(-1);
  const dataOnly = !activeJob && !activeExternalSession && latestReply?.kind !== 'browser' && latestReply?.kind !== 'page_task' && readToolResults(latestReply?.toolResults).some(t => t.data);
  const browserTask = messages.find(m => m.executionId === (liveExecution || activeExternalSession?.executionId) && m.kind === 'browser')?.task;

  const [menu, setMenu] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const loadedFor = useRef<string | null>(null);

  useEffect(() => {
    setServerLoaded(false);
    setAttachments([]);
    setAttachmentPanel(null);
    setUploading(false);
    setUploadError('');
    setDropActive(false);
    dragDepth.current = 0;
    const local = readLocal(userId, agent.id);
    setMessages(local.messages);
    setConversationId(local.conversationId);
    setLiveExecution(local.messages.find((m) => m.kind === 'browser' && m.taskStatus === 'running' && m.executionId)?.executionId ?? null);
    loadedFor.current = agent.id;
    let cancelled = false;
    const loadConversation = () =>
      fetch(`/api/ai-team/conversation?agent=${agent.id}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (cancelled || !d) return;
          setServerLoaded(true);
          setConversationId(d.conversationId ?? null);
          if (Array.isArray(d.messages) && d.messages.length) {
            const loaded: ChatMsg[] = d.messages.map((m: any) => ({
              attachments: m.attachments,
              toolResults: m.toolResults,
              pendingAction: m.pendingAction,
              research: m.research,
              id: m.id,
              messageId: m.id,
              role: m.role,
              content: m.content,
              kind: m.kind,
              resolved: m.resolved,
              at: m.createdAt,
              task: m.task,
              path: m.path,
              taskStatus: m.taskStatus,
              autoRun: m.autoRun && Number(m.autoRunUntil) > Date.now(),
              autoRunUntil: m.autoRunUntil,
              executionId: m.executionId,
              url: m.url,
            }));
            setMessages(loaded);
            const live = loaded.find((m) => m.kind === 'browser' && m.taskStatus === 'running' && m.executionId);
            if (live?.executionId) setLiveExecution(live.executionId);
          }
        })
        .catch((e) => console.error('[ai-team/conversation]', e));
    void loadConversation();
    const refreshed = (event: Event) => {
      if ((event as CustomEvent).detail?.agentId === agent.id) void loadConversation();
    };
    window.addEventListener('np:team-conversation-updated', refreshed);
    return () => {
      cancelled = true;
      window.removeEventListener('np:team-conversation-updated', refreshed);
    };
  }, [userId, agent.id]);

  useEffect(() => {
    if (loadedFor.current === agent.id) writeLocal(userId, agent.id, { messages, conversationId });
  }, [userId, agent.id, messages, conversationId]);

  useEffect(() => {
    if (draft) {
      setInput(draft);
      inputRef.current?.focus();
    }
  }, [draft]);

  useEffect(() => {
    if (!sharedDraft || appliedShare.current === sharedDraft.id) return;
    appliedShare.current = sharedDraft.id;
    setInput(value => appendSharedDraft(value, sharedDraft.text));
    inputRef.current?.focus();
  }, [sharedDraft]);


  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, busy, pendingApproval]);

  const push = useCallback(
    (m: Omit<ChatMsg, 'id' | 'at'>) => setMessages((p) => [...p, { ...m, id: uid(), at: new Date().toISOString() }]),
    []
  );

  async function send(raw: string) {
    if (uploading || !agent.available || sendingRef.current) return;
    const text = raw.trim() || (attachments.length ? 'Read these attachments and tell me what they contain.' : '');
    if (!text) return;
    if (pendingAsk) {
      setInput('');
      push({ role: 'user', content: text });
      pendingAsk.resolve(text);
      setPendingAsk(null);
      return;
    }
    if (busy && busy !== 'acting') return;
    if (activeJob || activeExternalSession) {
      if (pendingApproval || attachments.length) {
        push({ role: 'assistant', kind: 'say', content: 'Resolve the pending approval first. Task corrections are text-only; attachments stay in your draft.' });
        return;
      }
      sendingRef.current = true; setSending(true);
      try {
        if (activeJob) {
          if (!runRef.current?.redirect) throw new Error('This task cannot accept a correction right now. Pause or Stop it first.');
          await runRef.current.redirect(text);
        } else if (activeExternalSession) {
          const response = await fetch('/api/agent/browser', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'redirect', executionId: activeExternalSession.executionId, agentId: agent.copilotAgentId, viewerPage: location.pathname, text }) });
          const result = await readApiResponse(response);
          if (!response.ok) throw new Error(result?.error?.message || result?.error || 'Correction was not confirmed.');
          window.dispatchEvent(new Event('np:browser-activity'));
        }
        setInput(''); push({ role: 'user', content: text });
        push({ role: 'assistant', kind: 'say', content: 'Correction saved for this task. It is paused; choose Resume when ready. This does not approve any pending action.' });
      } catch (error) {
        console.error('[agent/correction]', error);
        push({ role: 'assistant', kind: 'say', content: error instanceof Error ? error.message : 'Correction was not confirmed. Your draft was kept; no retry was sent.' });
      } finally { sendingRef.current = false; setSending(false); }
      return;
    }
    setInput('');
    setMenu(false);
    const sentAttachments = attachments;
    setAttachments([]);
    setAttachmentPanel(null);
    push({ role: 'user', content: text, attachments: sentAttachments });
    const lastReply = [...messages].reverse().find((m) => m.role === 'assistant');
    if (
      !sentAttachments.length &&
      lastReply?.kind === 'page_task' &&
      lastReply.taskStatus === 'pending' &&
      /^(?:yes(?:[, ]+(?:please|do that|go ahead))?|go ahead|do it|run (?:it|the task)|looks good[,.! ]*go ahead)[.! ]*$/i.test(text)
    ) {
      await runTask(lastReply);
      return;
    }
    sendingRef.current = true;
    setSending(true);
    try {
      const r = await fetch('/api/ai-team/step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({
          agentId: agent.id,
          message: text,
          approvalMode,
          fileIds: sentAttachments.map((f) => f.id),
          conversationId,
          page: pageInfo(),
        }),
      });
      const d = await readApiResponse(r);
      if (!r.ok) throw new Error(d?.error || 'failed');
      receiveReply(d);
      onTurn?.();
    } catch (e) {
      console.error('[ai-team/chat]', e);
      setAttachments(sentAttachments);
      push({
        role: 'assistant',
        kind: 'say',
        content: e instanceof Error && e.message !== 'failed' ? e.message : `${agent.name} couldn't finish that just now. Please try again.`,
        offerHuman: true,
      });
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  function receiveReply(d: any) {
    if (d.agentId && d.agentId !== agent.id) {
      const target = AI_AGENTS.find((a) => a.id === d.agentId);
      if (target) {
        push({ role: 'assistant', kind: 'say', content: `I've passed your request to ${target.name}. Opening their conversation with the next step.` });
        window.dispatchEvent(new CustomEvent('np:team-conversation-updated', { detail: { agentId: target.id } }));
        onSwitchAgent?.(target.id);
        return;
      }
    }
    setConversationId(d.conversationId);
    pushReply(d);
  }

  function pushReply(d: any) {
    if (d.kind === 'browser' && d.executionId) {
      push({
        role: 'assistant',
        kind: 'browser',
        content: d.text,
        messageId: d.messageId,
        task: d.task,
        executionId: d.executionId,
        url: d.url,
        taskStatus: 'running',
        tools: d.tools,
        attachments: d.attachments,
        toolResults: d.toolResults,
      });
      setLiveExecution(d.executionId);
      window.dispatchEvent(new CustomEvent('np:browser-activity'));
      return;
    }
    if (d.kind === 'page_task' && d.task) {
      push({
        role: 'assistant',
        kind: 'page_task',
        content: d.text,
        messageId: d.messageId,
        task: d.task,
        path: d.path,
        taskStatus: 'pending',
        autoRun: d.autoRun,
        autoRunUntil: d.autoRunUntil,
        tools: d.tools,
        attachments: d.attachments,
        toolResults: d.toolResults,
      });
    } else {
      push({
        role: 'assistant',
        kind: d.kind,
        content: d.text,
        messageId: d.messageId,
        resolved: false,
        tools: d.tools,
        attachments: d.attachments,
        toolResults: d.toolResults,
        pendingAction: d.pendingAction,
      });
    }
  }

  const patchMsg = useCallback((id: string, patch: Partial<ChatMsg> | ((x: ChatMsg) => Partial<ChatMsg>)) => {
    setMessages((p) => p.map((x) => (x.id === id ? { ...x, ...(typeof patch === 'function' ? patch(x) : patch) } : x)));
  }, []);

  useEffect(() => {
    if (!serverLoaded || !agent.available || busy || sending || runRef.current) return;
    if (approvalMode === 'MANUAL') return; // Wait for explicit click in Manual mode.
    const task = messages.find(
      (m) => m.messageId && !autoStarted.current.has(`${userId}:${m.messageId}`) && canAutoStartTask(m, Date.now())
    );
    if (!task?.messageId) return;
    autoStarted.current.add(`${userId}:${task.messageId}`);
    void runTask(task);
  }, [messages, busy, sending, serverLoaded, agent.available, approvalMode]);

  async function runTask(m: ChatMsg) {
    if (!m.task || !m.messageId || busy || runRef.current) return;
    setMenu(false);
    const path = m.path ? normalizeAppPath(m.path) : undefined;
    if (path && !allowedPage(path)) {
      patchMsg(m.id, { taskStatus: 'failed' });
      push({
        role: 'assistant',
        kind: 'say',
        content: `I couldn't start at ${path}. Open the member screen you want to use and ask me to continue there. Login, payment and administrator actions still require you.`,
      });
      return;
    }
    patchMsg(m.id, { taskStatus: 'running', activity: [] });
    setBusy('acting');
    const seed = Math.floor(Date.now() / 1000);
    push({ role: 'assistant', kind: 'say', content: acknowledgeLine(agent.copilotAgentId, seed) });
    try {
      const handle = runPageTask({
        task: m.task,
        initialPath: path,
        agentId: agent.copilotAgentId,
        messageId: m.messageId,
        approvalMode,
        spotlight: true,
        onActivity: (a) => {
          if (a.type === 'executing') patchMsg(m.id, (x) => ({ activity: [...(x.activity || []).slice(-7), activityLine(a.tool, a.input)] }));
          else if (a.type === 'executed')
            patchMsg(m.id, (x) => ({
              activity: [...(x.activity || []).slice(0, -1), `${a.ok ? '✓' : '!'} ${activityLine(a.tool, a.input, true)}`].slice(-8),
            }));
          else if (a.type === 'error') patchMsg(m.id, (x) => ({ activity: [...(x.activity || []).slice(-7), `! ${a.message}`] }));
        },
        onAskUser: (question) =>
          new Promise<string>((resolve) => {
            push({ role: 'assistant', kind: 'ask', content: question, resolved: true });
            setPendingAsk({ question, resolve });
            inputRef.current?.focus();
          }),
        onApproveAction: (req) =>
          new Promise<ActionApprovalDecision>((resolve) => {
            setPendingApproval({ req, resolve });
          }),
      });
      runRef.current = handle;
      const out = await handle.done;
      runRef.current = null;
      setPendingAsk(null);
      setPendingApproval(null);
      const status = outcomeStatus(out.success, out.status, out.stopped);
      patchMsg(m.id, (x) => ({
        taskStatus: taskStatus(status),
        activity: [...(x.activity || []).filter((line) => !/Checking task completion$/.test(line)), TASK_STATUS_LABEL[taskStatus(status)]].slice(-8),
      }));
      let saved: { text?: string; messageId?: string } | null = null;
      let recordWarning = '';
      try {
        const r = await fetch('/api/ai-team/page-agent/result', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messageId: m.messageId, success: out.success, status, stopped: out.stopped, summary: out.summary, steps: out.steps }),
        });
        saved = await readApiResponse(r);
        if (!r.ok) {
          saved = null;
          throw new Error('Task history could not be saved.');
        }
      } catch (error) {
        console.error('[ai-team/result-recording]', error);
        recordWarning = '\n\nThe task outcome could not be saved to chat history. The action was not run again.';
      }
      const text = (saved?.text || out.summary) + recordWarning;
      push({
        role: 'assistant',
        kind: status === 'completed' ? 'done' : 'say',
        content: status === 'completed' ? `${doneLine(agent.copilotAgentId, seed)}\n\n${text}` : text,
        messageId: saved?.messageId,
      });
    } catch (e) {
      runRef.current = null;
      setPendingApproval(null);
      patchMsg(m.id, { taskStatus: 'failed' });
      push({ role: 'assistant', kind: 'say', content: e instanceof Error ? e.message : `${agent.name} couldn't finish that on this page.` });
    } finally {
      setBusy(null);
      window.dispatchEvent(new CustomEvent('np:team-conversation-updated', { detail: { agentId: agent.id } }));
      onTurn?.();
    }
  }

  function resolveApproval(decision: ActionApprovalDecision) {
    if (!pendingApproval) return;
    const { resolve } = pendingApproval;
    setPendingApproval(null);
    if (decision === 'stop') stopTask();
    else resolve(decision);
  }

  function stopTask() {
    runRef.current?.stop();
    if (pendingApproval) {
      pendingApproval.resolve('stop');
      setPendingApproval(null);
    }
    if (pendingAsk) {
      pendingAsk.resolve('Stop. The member cancelled this task.');
      setPendingAsk(null);
    }
  }

  async function skipTask(m: ChatMsg) {
    patchMsg(m.id, { taskStatus: 'skipped' });
    push({ role: 'user', content: 'Not now.' });
    if (m.messageId) {
      await fetch('/api/ai-team/page-agent/result', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId: m.messageId, success: false, status: 'skipped', summary: 'You chose not to run this on your screen.', steps: [] }),
      }).catch(() => {});
    }
    onTurn?.();
  }

  async function answerAsk(m: ChatMsg, approve: boolean) {
    if (!m.messageId || busy) return;
    setMessages((p) => p.map((x) => (x.id === m.id ? { ...x, resolved: true } : x)));
    push({ role: 'user', content: approve ? 'Looks good. Go ahead!' : 'Not now.' });
    if (!approve) {
      await fetch('/api/ai-team/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId: m.messageId, action: 'skip' }),
      }).catch(() => {});
      onTurn?.();
      return;
    }
    setBusy('reading');
    try {
      const r = await fetch('/api/ai-team/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({ messageId: m.messageId, action: 'approve', page: pageInfo() }),
      });
      const d = await readApiResponse(r);
      if (!r.ok) throw new Error(d?.error || 'failed');
      if (d.reply) receiveReply(d.reply);
    } catch (e) {
      console.error('[ai-team/approval]', e);
      push({
        role: 'assistant',
        kind: 'say',
        content: e instanceof Error && e.message !== 'failed' ? e.message : `${agent.name} couldn't continue just now. Please try again.`,
      });
    } finally {
      setBusy(null);
      onTurn?.();
    }
  }

  async function feedback(m: ChatMsg, f: 'up' | 'down') {
    if (!m.turnId) return;
    setMessages((p) => p.map((x) => (x.id === m.id ? { ...x, feedback: f, offerHuman: x.offerHuman || f === 'down' } : x)));
    await fetch('/api/support/ask/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turnId: m.turnId, feedback: f }),
    }).catch(() => {});
  }

  async function confirmServerAction(m: ChatMsg, decision: 'APPROVE' | 'CANCEL') {
    if (!m.messageId || !m.pendingAction || m.pendingAction.status !== 'pending') return;
    patchMsg(m.id, { pendingAction: { ...m.pendingAction, status: decision === 'CANCEL' ? 'cancelled' : 'executing' } });
    try {
      const r = await fetch('/api/ai-team/actions/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId: m.messageId, decision }),
      });
      const d = await readApiResponse(r);
      const nextStatus = d?.status || (r.ok ? (decision === 'CANCEL' ? 'cancelled' : 'executed') : 'failed');
      patchMsg(m.id, { pendingAction: { ...m.pendingAction, status: nextStatus } });
      push({ role: 'assistant', kind: d?.ok && decision === 'APPROVE' ? 'done' : 'say', content: d?.summary || d?.error || 'Action processed.' });
      onTurn?.();
    } catch (e) {
      patchMsg(m.id, { pendingAction: { ...m.pendingAction, status: 'failed' } });
      push({ role: 'assistant', kind: 'say', content: e instanceof Error ? e.message : 'Action confirmation failed.' });
    }
  }

  async function openExternalBrowser(rawUrl: string) {
    const trimmed = rawUrl.trim();
    const target = /^https:\/\//i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^http:\/\//i, '')}`;
    try {
      const parsed = new URL(target);
      if (parsed.protocol !== 'https:' || !parsed.hostname.includes('.')) throw new Error('Enter a valid public https:// URL');
    } catch {
      push({ role: 'assistant', kind: 'say', content: 'Please enter a valid public https:// website address (for example https://example.com).' });
      return;
    }
    setBrowserBusy(true);
    try {
      const openPayload = {
        action: 'open',
        agentId: agent.copilotAgentId,
        viewerPage: pathname,
        url: target,
        goal: 'Manual browsing session',
        approved: true,
        edit: true,
        manual: true,
        approvalMode,
      };
      const existingId = activeExternalSession?.executionId || liveExecution;
      let r = await fetch('/api/agent/browser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          existingId
            ? { action: 'navigate', executionId: existingId, agentId: agent.copilotAgentId, viewerPage: pathname, url: target }
            : openPayload
        ),
      });
      let d = await readApiResponse(r);
      // If a remembered executionId ended on the server, open a clean fresh session automatically.
      if (!r.ok && existingId) {
        setLiveExecution(null);
        r = await fetch('/api/agent/browser', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(openPayload),
        });
        d = await readApiResponse(r);
      }
      if (!r.ok) throw new Error(d?.error?.message || d?.error || 'Could not open browser');
      if (d?.executionId) {
        setLiveExecution(d.executionId);
        window.dispatchEvent(new CustomEvent('np:open-browser-feed', { detail: { agentId: agent.id } }));
        push({
          role: 'assistant',
          kind: 'browser',
          content: `Opened ${target} in the built-in browser. Use Take Over / Hand Back anytime.`,
          executionId: d.executionId,
          url: d.url || target,
          task: 'Manual browsing session',
          taskStatus: 'running',
        });
      }
      setBrowserBarOpen(false);
      window.dispatchEvent(new Event('np:browser-activity'));
    } catch (e) {
      push({ role: 'assistant', kind: 'say', content: e instanceof Error ? e.message : 'Could not open built-in browser.' });
    } finally {
      setBrowserBusy(false);
    }
  }

  function newChat() {
    setMessages([]);
    setConversationId(null);
    setLiveExecution(null);
    setMenu(false);
    setAttachments([]);
    setAttachmentPanel(null);
  }

  const greeting = agent.available
    ? agent.id === 'sage'
      ? `Hi${firstName ? ` ${firstName}` : ''}! I'm Sprout, your team leader and growth coach. Start with me — I’ll help you find your way or bring in the right teammate.`
      : `Hi${firstName ? ` ${firstName}` : ''}! I'm ${agent.name}, ${agent.role}. ${agent.tagline} What would you like to work on?`
    : `Hi${firstName ? ` ${firstName}` : ''}! I'm ${agent.name}. Front-desk help is coming soon — Sprout can plan your week in the meantime.`;

  async function handleDroppedFiles(files: File[]) {
    if (!files.length || uploading) return;
    const ownerAtStart = loadedFor.current;
    setUploadError('');
    setUploading(true);
    try {
      const added = await uploadChatFiles(files, attachments.length);
      if (loadedFor.current === ownerAtStart && added.length) {
        setAttachments((prev) => [...prev, ...added].slice(0, 6));
      }
    } catch (e) {
      if (loadedFor.current === ownerAtStart) {
        setUploadError(e instanceof Error ? e.message : 'File upload failed.');
      }
    } finally {
      if (loadedFor.current === ownerAtStart) setUploading(false);
    }
  }

  return (
    <div
      data-agent-private
      onDragEnter={(e) => {
        if (!e.dataTransfer?.types?.includes('Files')) return;
        e.preventDefault();
        dragDepth.current += 1;
        setDropActive(true);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer?.types?.includes('Files')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer?.types?.includes('Files')) return;
        e.preventDefault();
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDropActive(false);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer?.files?.length) {
          dragDepth.current = 0;
          setDropActive(false);
          return;
        }
        e.preventDefault();
        dragDepth.current = 0;
        setDropActive(false);
        void handleDroppedFiles(Array.from(e.dataTransfer.files));
      }}
      className={`relative flex min-h-0 flex-1 flex-col ${className}`}
    >
      {dropActive && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-2 z-30 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#23864f] bg-[#eef6f0]/95 px-5 text-center shadow-sm"
        >
          <Upload className="mb-2 h-7 w-7 text-[#23864f]" />
          <p className="text-sm font-semibold text-[#14362a]">Drop file to upload to chat</p>
          <p className="mt-1 text-xs text-[#4a5a52]">
            PDF, DOCX, XLSX, CSV, TXT, MD, JSON &amp; images (up to 6 files)
          </p>
        </div>
      )}
      <div ref={scrollRef} data-agent-messages className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
        <AgentBubble agent={agent}>{greeting}</AgentBubble>
        <SkillCards key={`${userId}:${agent.id}`} agent={agent} disabled={isChatBusy || !!activeJob || uploading} onDraft={text => { setInput(value => appendSuggestion(value, text)); inputRef.current?.focus(); }} />
        {messages.length === 0 && !agent.available && onSwitchAgent && (
          <div className="pl-10">
            <button
              type="button"
              onClick={() => onSwitchAgent('sage')}
              className="min-h-[36px] rounded-full bg-[#14362a] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1d4636]"
            >
              Talk to Sprout instead
            </button>
          </div>
        )}
        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[82%] rounded-[18px] rounded-br-md bg-[#14362a] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-white">
                <p className="whitespace-pre-wrap">{m.content}</p>
              <ShareMessage source={agent.id} text={m.content} onShare={onShareMessage} />
                {m.attachments?.map((f) => (
                  <AttachmentCard key={f.id} file={f} onPlace={(text) => void send(text)} disabled={!!busy || uploading} />
                ))}
              </div>
            </div>
          ) : (
            <AgentBubble key={m.id} agent={agent} tone={m.kind === 'ask' || m.kind === 'page_task' ? 'ask' : m.kind === 'done' ? 'done' : 'default'}>
              <p className="whitespace-pre-wrap">{m.content}</p>
              {m.research && <ResearchSources evidence={m.research} executionId={m.executionId} agentId={agent.copilotAgentId} />}
              <ShareMessage source={agent.id} text={m.content} onShare={onShareMessage} />
              {m.attachments?.map((f) => (
                <AttachmentCard key={f.id} file={f} onPlace={(text) => void send(text)} disabled={!!busy || uploading} />
              ))}
              {m.kind === 'browser' && (
                <div className="mt-2 rounded-xl border border-[#cfe3d6] bg-white/70 px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#23864f]">
                    Separate browser{m.url ? ` · ${m.url.replace(/^https:\/\//, '')}` : ''}
                  </p>
                  {m.task && <p className="mt-1 whitespace-pre-wrap text-[12.5px] text-[#14362a]">{m.task}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {m.executionId && (
                      <button
                        type="button"
                        onClick={() => { setLiveExecution(m.executionId!); window.dispatchEvent(new CustomEvent('np:open-browser-feed', { detail: { agentId: agent.id } })); }}
                        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#cfe3d6] bg-white px-3 py-1 text-[11px] font-semibold text-[#14362a] hover:bg-[#eef6f0]"
                      >
                        <Monitor className="h-3.5 w-3.5" /> Show work
                      </button>
                    )}
                    {m.taskStatus === 'running' && (
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#23864f]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Browsing in an isolated session
                      </span>
                    )}
                    {m.taskStatus && !['pending', 'running'].includes(m.taskStatus) && (
                      <span
                        data-task-outcome={m.taskStatus}
                        className={`text-[11px] font-medium ${m.taskStatus === 'done' ? 'text-[#23864f]' : 'text-[#a35a3b]'}`}
                      >
                        {TASK_STATUS_LABEL[m.taskStatus]}
                      </span>
                    )}
                  </div>
                </div>
              )}
              {m.kind === 'page_task' && m.task && (
                <div className="mt-2 rounded-xl border border-[#e9d9cf] bg-white/80 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#a35a3b]">
                      Assigned work area{m.path ? ` · ${m.path}` : ''}
                    </p>
                    {m.taskStatus === 'running' && activeJob && (
                      <span className="text-[10.5px] font-semibold text-[#4a5a52]">
                        Step {activeJob.step}/{activeJob.maxSteps}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-[12.5px] text-[#14362a]">{m.task}</p>
                  {!!m.activity?.length && (
                    <ul className="mt-2 space-y-0.5 border-t border-[#e9d9cf] pt-2 text-[11.5px] text-[#4a5a52]">
                      {m.activity.map((line, i) => (
                        <li key={i} className="truncate">
                          {line}
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.taskStatus === 'pending' && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {(!m.autoRun || approvalMode === 'MANUAL') && (
                        <button
                          type="button"
                          disabled={!!busy}
                          onClick={() => runTask(m)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#14362a] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1d4636] disabled:opacity-50"
                        >
                          <MousePointerClick className="h-3.5 w-3.5" /> Run on this page
                        </button>
                      )}
                      {m.autoRun && approvalMode !== 'MANUAL' && (
                        <span className="self-center text-xs text-[#4a5a52]">Starts automatically when ready</span>
                      )}
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() => skipTask(m)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#e7e1d6] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#14362a] hover:bg-[#f2f6f2] disabled:opacity-50"
                      >
                        Not now
                      </button>
                    </div>
                  )}
                  {m.taskStatus === 'running' && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#23864f]">
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                        <span className="min-w-0">
                          {pendingApproval
                            ? 'Waiting for your approval below'
                            : pendingAsk
                            ? 'Waiting for your answer below'
                            : activeJob?.control === 'paused'
                            ? activeJob.line || 'Paused by you'
                            : activeJob?.control === 'user_control'
                            ? 'Yielded — you are editing'
                            : workingLine(agent.copilotAgentId, m.activity?.length || 0)}
                        </span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        {activeJob && activeJob.control === 'running' && (
                          <button
                            type="button"
                            onClick={() => pauseJob(activeJob.id)}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-[#cfe3d6] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#14362a] hover:bg-[#f2f6f2]"
                          >
                            <Pause className="h-3 w-3" /> Pause
                          </button>
                        )}
                        {activeJob && activeJob.control !== 'running' && (
                          <button
                            type="button"
                            onClick={() => resumeJob(activeJob.id, activeJob.control === 'user_control' ? 'reassess' : 'plain')}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-[#23864f] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1c6d41]"
                          >
                            <Play className="h-3 w-3" /> Resume
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={stopTask}
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-[#c2714f] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#a35a3b] hover:bg-[#fbf3ee]"
                        >
                          <Square className="h-3 w-3" /> Stop
                        </button>
                      </div>
                    </div>
                  )}
                  {m.taskStatus && !['pending', 'running'].includes(m.taskStatus) && (
                    <p data-task-outcome={m.taskStatus} className={`mt-2 text-[11px] font-medium ${m.taskStatus === 'done' ? 'text-[#23864f]' : 'text-[#a35a3b]'}`}>
                      {TASK_STATUS_LABEL[m.taskStatus]}
                    </p>
                  )}
                </div>
              )}
              <DataWorkResults results={m.toolResults} />
              {(!!m.tools?.length || !!m.toolResults?.length) && (
                <p className="mt-2 text-[11px] text-[#6b7194]">
                  Tools:{' '}
                  {m.toolResults?.length
                    ? m.toolResults.map((t, i) => (
                        <span key={i}>
                          {i ? ', ' : ''}
                          {t.ok ? '✓' : '!'} {t.tool.replace('np_get_', '').replace(/_/g, ' ')}
                        </span>
                      ))
                    : Array.from(new Set(m.tools || [])).map((t) => t.replace('np_get_', '').replace(/_/g, ' ')).join(', ')}
                </p>
              )}
              {m.kind === 'ask' && !m.resolved && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => answerAsk(m, true)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#14362a] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1d4636]"
                  >
                    <Check className="h-3.5 w-3.5" /> Go ahead
                  </button>
                  <button
                    type="button"
                    onClick={() => answerAsk(m, false)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#e7e1d6] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#14362a] hover:bg-[#f2f6f2]"
                  >
                    Not now
                  </button>
                </div>
              )}
              {m.kind === 'ask' && m.resolved && <p className="mt-2 text-[11px] font-medium text-[#23864f]">Answered</p>}
              {m.pendingAction && (
                <div className="mt-2 rounded-xl border-2 border-[#c2714f] bg-[#fffaf5] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide text-[#a35a3b]">
                      <ShieldAlert className="h-3.5 w-3.5" /> {m.pendingAction.title}
                    </span>
                    <span className="text-[10px] font-semibold uppercase text-[#6b7194]">{m.pendingAction.status}</span>
                  </div>
                  <p className="mt-1 text-[12px] text-[#14362a]">{m.pendingAction.summary}</p>
                  {m.pendingAction.preview && (
                    <pre className="mt-1.5 max-h-36 overflow-auto whitespace-pre-wrap rounded-lg border border-[#e9d9cf] bg-white p-2 text-[11px] text-[#4a5a52]">
                      {Object.entries(m.pendingAction.preview)
                        .filter(([, v]) => v !== undefined && v !== null && v !== '')
                        .map(([k, v]) => `${k}: ${String(v)}`)
                        .join('\n')}
                    </pre>
                  )}
                  {m.pendingAction.status === 'pending' && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void confirmServerAction(m, 'APPROVE')}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#14362a] px-3.5 py-1 text-xs font-semibold text-white hover:bg-[#1d4636]"
                      >
                        <Check className="h-3.5 w-3.5" /> Approve &amp; Execute
                      </button>
                      <button
                        type="button"
                        onClick={() => void confirmServerAction(m, 'CANCEL')}
                        className="inline-flex min-h-[34px] items-center rounded-full border border-[#e7e1d6] bg-white px-3.5 py-1 text-xs font-semibold text-[#14362a] hover:bg-[#f2f6f2]"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}
              {m.link && (
                <button
                  type="button"
                  onClick={() => onOpenLink(m.link!.path)}
                  className="mt-2 inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#23864f] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                >
                  {m.link.label} <ArrowRight className="h-3 w-3" />
                </button>
              )}
              {!!m.citations?.length && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#6b7194]">Sources:</span>
                  {m.citations.map((c, ci) =>
                    c.url ? (
                      <a
                        key={ci}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={c.url}
                        className="inline-flex max-w-[200px] items-center gap-1 rounded-full bg-[#dce5dc] px-2 py-0.5 text-[11px] font-medium text-[#14362a] hover:bg-[#cfdccf]"
                      >
                        <span className="truncate">{c.title}</span> <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : (
                      <span
                        key={ci}
                        className="inline-flex max-w-[200px] items-center gap-1 rounded-full bg-[#f2f6f2] px-2 py-0.5 text-[11px] text-[#4a5a52]"
                      >
                        <FileText className="h-3 w-3 shrink-0" /> <span className="truncate">{c.title}</span>
                      </span>
                    )
                  )}
                </div>
              )}
              {(m.turnId || m.offerHuman) && (
                <div className="mt-2 flex items-center gap-1 border-t border-[#e7e1d6] pt-2">
                  {m.turnId && (
                    <>
                      <span className="mr-1 text-[11px] text-[#6b7194]">Helpful?</span>
                      <button
                        type="button"
                        aria-label="Helpful"
                        onClick={() => feedback(m, 'up')}
                        className={`rounded-full p-1.5 ${m.feedback === 'up' ? 'bg-[#dce5dc] text-[#14362a]' : 'text-[#6b7194] hover:bg-[#f2f6f2]'}`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Not helpful"
                        onClick={() => feedback(m, 'down')}
                        className={`rounded-full p-1.5 ${m.feedback === 'down' ? 'bg-[#f6eae2] text-[#a35a3b]' : 'text-[#6b7194] hover:bg-[#f2f6f2]'}`}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  {m.offerHuman && (
                    <button
                      type="button"
                      onClick={onTalkToHuman}
                      className="ml-auto inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#e7e1d6] px-2.5 py-1 text-[11px] font-semibold text-[#14362a] hover:bg-[#f2f6f2]"
                    >
                      <Headset className="h-3 w-3" /> Talk to a teammate
                    </button>
                  )}
                </div>
              )}
            </AgentBubble>
          )
        )}

        {/* Inline Approval / Consequential-Action HITL Card */}
        {pendingApproval && (
          <div className="rounded-2xl border-2 border-[#c2714f] bg-[#fffaf5] p-3 shadow-sm">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#a35a3b]">
              <ShieldAlert className="h-3.5 w-3.5" />
              {pendingApproval.req.consequential ? 'Confirm consequential action' : 'Approval required'}
            </div>
            <p className="mt-1 text-[13px] font-semibold text-[#14362a]">{pendingApproval.req.label}</p>
            <p className="mt-0.5 text-[12px] text-[#4a5a52]">{pendingApproval.req.reason}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => resolveApproval('approve')}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#14362a] px-3.5 py-1 text-xs font-semibold text-white hover:bg-[#1d4636]"
              >
                <Check className="h-3.5 w-3.5" /> Approve once
              </button>
              <button
                type="button"
                onClick={() => resolveApproval('skip')}
                className="inline-flex min-h-[34px] items-center rounded-full border border-[#e7e1d6] bg-white px-3.5 py-1 text-xs font-semibold text-[#14362a] hover:bg-[#f2f6f2]"
              >
                Skip step
              </button>
              <button
                type="button"
                onClick={() => resolveApproval('stop')}
                className="inline-flex min-h-[34px] items-center rounded-full border border-[#c2714f] bg-white px-3.5 py-1 text-xs font-semibold text-[#a35a3b] hover:bg-[#fbf3ee]"
              >
                Stop
              </button>
            </div>
          </div>
        )}

        {(sending || busy && busy !== 'acting') && (
          <AgentBubble agent={agent}>
            <span className="inline-flex items-center gap-2 text-[#23864f]">
              <Loader2 className="h-4 w-4 animate-spin" /> {`${agent.name} is working on your request…`}
            </span>
          </AgentBubble>
        )}
      </div>

      {showLiveFeed && <ChatWorkView visible={visible} agent={agent} userId={userId} sessions={sessions} executionId={liveExecution || activeExternalSession?.executionId} job={activeJob || jobs.find(j => j.agentId === agent.copilotAgentId)} controlsOnly={controlsOnly} task={browserTask} dataResultId={dataOnly ? latestReply?.messageId || latestReply?.id : undefined} />}

      <div data-agent-composer className="relative shrink-0 border-t border-[#e7e1d6] bg-white px-3 py-2.5">
        {menu && (
          <div
            role="menu"
            className="absolute bottom-full left-3 mb-2 w-60 overflow-hidden rounded-2xl border border-[#e7e1d6] bg-white p-1.5 shadow-[0_16px_40px_-16px_rgba(20,54,42,0.4)]"
          >
            <MenuItem onClick={() => { setMenu(false); setAttachmentPanel('files'); }}>
              <FileText className="h-4 w-4" /> Upload files & photos
            </MenuItem>
            <MenuItem onClick={() => { setMenu(false); setAttachmentPanel('link'); }}>
              <ExternalLink className="h-4 w-4" /> Add link or embed
            </MenuItem>
            <MenuItem onClick={() => { setMenu(false); setAttachmentPanel('tools'); }}>Agent tools & image generation</MenuItem>
            {agent.id !== 'sage' && onSwitchAgent && (
              <MenuItem onClick={() => { setMenu(false); onSwitchAgent('sage'); }}>
                <AgentAvatar agent={AI_AGENTS[0]} size={22} /> Ask Sprout to plan my week
              </MenuItem>
            )}
            <MenuItem onClick={() => { setMenu(false); onTalkToHuman(); }}>
              <Headset className="h-4 w-4 text-[#4a5a52]" /> Talk to a teammate (human)
            </MenuItem>
            <MenuItem onClick={newChat}>
              <RotateCcw className="h-4 w-4 text-[#4a5a52]" /> Start a new chat with {agent.name}
            </MenuItem>
          </div>
        )}
        <ChatAttachmentPanel
          key={agent.id}
          mode={attachmentPanel}
          onClose={() => setAttachmentPanel(null)}
          selected={attachments}
          onSelect={(files) => { if (loadedFor.current === agent.id) setAttachments(files); }}
          onLink={(text) => setInput((v) => [v, text].filter(Boolean).join('\n'))}
          onGenerate={() => { setInput('Generate an image for my website: '); inputRef.current?.focus(); }}
          onUploading={(value) => { if (loadedFor.current === agent.id) setUploading(value); }}
        />
        {uploading && (
          <p role="status" className="mb-2 flex items-center gap-1.5 px-1 text-xs font-medium text-[#23864f]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Uploading file to chat…
          </p>
        )}
        {uploadError && (
          <div role="alert" className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#e9d9cf] bg-[#fbf3ee] px-3 py-1.5 text-xs text-[#a35a3b]">
            <span className="min-w-0 truncate">{uploadError}</span>
            <button type="button" aria-label="Dismiss upload error" onClick={() => setUploadError('')} className="shrink-0">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {!!attachments.length && (
          <div className="mb-2 flex flex-wrap gap-1">
            {attachments.map((f) => (
              <span key={f.id} className="flex max-w-full items-center gap-1 rounded-lg bg-[#f2f6f2] px-2 py-1 text-xs text-[#14362a]">
                <FileText className="h-3 w-3 shrink-0" />
                <span className="truncate">{f.name}</span>
                <button
                  type="button"
                  disabled={uploading}
                  aria-label={`Remove ${f.name} from message`}
                  onClick={() => setAttachments((p) => p.filter((x) => x.id !== f.id))}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* 3-Tier Approval Policy Selector + Built-In External Browser Bar */}
        <button type="button" className="mb-1 min-h-11 px-2 text-xs text-[#4a5a52] md:hidden" aria-expanded={chatOptions} onClick={() => setChatOptions(value => !value)}>Chat options</button>
        <div className={`${chatOptions ? 'flex' : 'hidden'} md:flex mb-2 items-center justify-between gap-2 px-1`}>
          <button
            type="button"
            onClick={() => setBrowserBarOpen((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold transition ${
              browserBarOpen
                ? 'border-[#14362a] bg-[#eef6f0] text-[#14362a]'
                : 'border-[#e7e1d6] bg-[#faf8f4] text-[#4a5a52] hover:border-[#14362a]'
            }`}
            title="Open built-in external browser"
          >
            <Globe className="h-3 w-3" /> Browser
          </button>
          <span className="truncate text-[10.5px] font-semibold uppercase tracking-wide text-[#6b7194]">
            {approvalMode === 'MANUAL' ? 'Ask every action' : approvalMode === 'SKIP' ? 'Fast (hard gates on)' : 'Auto routine'}
          </span>
          <select
            aria-label="Approval mode"
            value={approvalMode}
            onChange={(e) => {
              const next = e.target.value as ApprovalMode;
              setApprovalMode(next);
              writeApprovalMode(next);
            }}
            className="rounded-full border border-[#e7e1d6] bg-[#faf8f4] px-2.5 py-0.5 text-[11px] font-semibold text-[#14362a] outline-none focus:border-[#14362a]"
          >
            <option value="MANUAL">Manual approve</option>
            <option value="AUTO">Auto approve</option>
            <option value="SKIP">Skip routine</option>
          </select>
        </div>

        {browserBarOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void openExternalBrowser(browserUrl);
            }}
            className="mb-2 flex items-center gap-1.5"
          >
            <input
              type="text"
              value={browserUrl}
              onChange={(e) => setBrowserUrl(e.target.value)}
              placeholder="https://example.com"
              className="min-w-0 flex-1 rounded-full border border-[#cfe3d6] bg-[#faf8f4] px-3 py-1.5 text-xs text-[#14362a] outline-none focus:border-[#14362a]"
            />
            <button
              type="submit"
              disabled={browserBusy || !browserUrl.trim()}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-[#14362a] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#1d4636] disabled:opacity-50"
            >
              {browserBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Open'}
            </button>
          </form>
        )}

        <p className="mb-2 text-[11px] text-[#4a5a52]">To {agent.name} only<span className="hidden md:inline"> · Other chats do not receive this message.</span></p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
          className="flex items-end gap-2"
        >
          <button
            type="button"
            aria-label={menu ? 'Close options' : 'More options'}
            aria-expanded={menu}
            onClick={() => setMenu((m) => !m)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#e7e1d6] bg-white text-[#14362a] transition hover:bg-[#f2f6f2]"
          >
            {menu ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </button>
          <textarea
            ref={inputRef}
            aria-label={`Message ${agent.name}`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => handleChatKeyDown(e, () => void send(input))}
            onPaste={(e) => {
              const files = Array.from(e.clipboardData?.files || []);
              if (files.length) {
                e.preventDefault();
                void handleDroppedFiles(files);
              }
            }}
            rows={1}
            placeholder={
              pendingAsk
                ? `Answer ${agent.name}…`
                : agent.available
                ? `Message ${agent.name}…`
                : `${agent.name} is coming soon`
            }
            disabled={!agent.available && messages.length > 0}
            className="max-h-28 min-h-[44px] flex-1 resize-none rounded-[20px] border border-[#e7e1d6] bg-[#faf8f4] px-4 py-2.5 text-base md:text-sm text-[#14362a] outline-none placeholder:text-[#8a948d] focus:border-[#14362a] focus:ring-1 focus:ring-[#14362a] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!agent.available || uploading || sending || (!!busy && busy !== 'acting' && !pendingAsk) || (!input.trim() && !attachments.length)}
            aria-label={`Send to ${agent.name}`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#23864f] text-white transition hover:bg-[#1c6d41] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

function MenuItem({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-[#14362a] hover:bg-[#f2f6f2]"
    >
      {children}
    </button>
  );
}

export function AgentBubble({
  agent,
  children,
  tone = 'default',
}: {
  agent: AiAgent;
  children: React.ReactNode;
  tone?: 'default' | 'ask' | 'done';
}) {
  const bg =
    tone === 'ask'
      ? 'border-[#e9d9cf] bg-[#fbf3ee]'
      : tone === 'done'
      ? 'border-[#cfe3d6] bg-[#eef6f0]'
      : 'border-transparent bg-[#f2f6f2]';
  return (
    <div className="flex items-end gap-2">
      <AgentAvatar agent={agent} size={30} />
      <div className={`max-w-[85%] rounded-[18px] rounded-bl-md border px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#14362a] ${bg}`}>
        {children}
      </div>
    </div>
  );
}
