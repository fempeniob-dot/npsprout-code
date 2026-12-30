'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  runBrowserTask,
  type BrowserTaskArgs,
  type PageTaskHandle,
  type PageTaskOutcome,
  type PageTaskActivity,
} from '@/lib/browser-vision/runtime';
import { attachExecutionFrame, FRAME_PROTOCOL, type FrameTask } from './execution-frame';
import { executionPlacement, isolatedTeamTask } from '@/lib/ai-team/execution-placement';
import { frameReadiness } from '@/lib/ai-team/execution-frame-protocol';
import { AI_AGENTS } from '@/lib/ai-team/agents';
import { normalizeAppPath } from '@/lib/browser-vision/policy';
import { phaseForTool, type Phase } from '@/lib/ai-team/personality';
import { HumanIdleResume } from '@/lib/browser-vision/human-idle-resume';
import { outcomeStatus, taskStatus, TASK_STATUS_LABEL, type TaskOutcomeStatus } from '@/lib/browser-vision/task-outcome';

const ControlContext = createContext<((args: BrowserTaskArgs) => PageTaskHandle) | null>(null);
export function useInterfaceControl() {
  const start = useContext(ControlContext);
  if (!start) throw new Error('Interface control provider is missing');
  return start;
}

export type JobControl = 'running' | 'user_control' | 'paused';
export type AgentJob = {
  id: string;
  executionId?: string;
  agentId: string;
  line: string;
  question: string;
  running: boolean;
  /** Team work must not trigger the legacy main-page dock. */
  isolatedWorkArea?: boolean;
  summary: string;
  /** Presentation of the existing completion result; never controls execution. */
  outcome?: TaskOutcomeStatus;
  step: number;
  maxSteps: number;
  startedAt: number;
  seed: number;
  phase: Phase;
  phaseSeed: number;
  lastAt: number;
  lastTool: string;
  page: string;
  control: JobControl;
  takingControl?: boolean;
  autoResumeTakeover?: boolean;
  userActions: number;
  userLastAt: number;
};
type Job = AgentJob;
export type ResumeMode = 'continue' | 'reassess' | 'plain';

const JobsContext = createContext<{
  jobs: AgentJob[];
  stop: (id: string) => void;
  answer: (id: string, value: string) => void;
  pause: (id: string) => void;
  resume: (id: string, mode?: ResumeMode) => void;
  takeover: (id: string) => void;
}>({ jobs: [], stop: () => {}, answer: () => {}, pause: () => {}, resume: () => {}, takeover: () => {} });

export function useAgentJobs() {
  return useContext(JobsContext);
}

let seedCounter = 0;

type Runtime = {
  mode: 'inline' | 'iframe';
  inlineHandle?: PageTaskHandle;
  frame: HTMLIFrameElement | null;
  args: BrowserTaskArgs;
  resolve: (out: PageTaskOutcome) => void;
  ready: boolean;
  documentId?: string;
  frameVisible?: boolean;
  autoResumeTakeover?: boolean;
  idleResume: HumanIdleResume;
  timer?: ReturnType<typeof setTimeout>;
  stopTimer?: ReturnType<typeof setTimeout>;
  correction?: { requestId: string; resolve: () => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> };
};

const failed = (summary: string, stopped = false): PageTaskOutcome => ({
  success: false,
  summary,
  steps: [],
  stopped,
});

const labels: Record<string, string> = {
  navigate_app: 'Opening a page',
  click_element_by_index: 'Clicking a control',
  input_text: 'Entering text',
  select_dropdown_option: 'Choosing an option',
  verify_action: 'Checking the result',
  get_page_errors: 'Checking page errors',
  look_at_screen: 'Checking the screen',
  wait: 'Waiting for the page',
  scroll: 'Scrolling',
};

/** Active team tasks run in assigned signed-in documents; non-team behavior is preserved. */
export function InterfaceControlProvider({
  children,
  executionMode = 'inline',
}: {
  children: React.ReactNode;
  executionMode?: 'inline' | 'iframe';
}) {
  const router = useRouter();
  const { data: session, status } = useSession() || {};
  const owner = useRef<string | undefined>(undefined);
  const runtimes = useRef(new Map<string, Runtime>());
  const [child, setChild] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  // Work on the member's own screen ends with the page. Everything else goes on without it and needs no warning.
  const onScreen = jobs.some((job) => job.running);
  useEffect(() => {
    if (!onScreen) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [onScreen]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);

  useEffect(() => {
    const syncDock = () => setDockOpen(document.documentElement.dataset.agentDock === 'open');
    syncDock();
    window.addEventListener('np:agent-dock', syncDock);
    return () => window.removeEventListener('np:agent-dock', syncDock);
  }, []);

  const patch = (id: string, value: Partial<Job>) =>
    setJobs((items) => items.map((j) => (j.id === id ? { ...j, ...value } : j)));

  const setPhase = (id: string, phase: Phase, extra: Partial<Job> = {}) =>
    setJobs((items) =>
      items.map((j) =>
        j.id !== id
          ? j
          : {
              ...j,
              ...extra,
              lastAt: Date.now(),
              phase,
              phaseSeed: j.phase === phase ? j.phaseSeed : j.phaseSeed + 1,
            }
      )
    );

  const sendFrame = (id: string, type: string, data?: unknown) =>
    runtimes.current
      .get(id)
      ?.frame?.contentWindow?.postMessage({ protocol: FRAME_PROTOCOL, id, type, data }, location.origin);

  const finish = (id: string, out: PageTaskOutcome) => {
    const job = runtimes.current.get(id);
    if (!job) return;
    job.idleResume.disarm();
    if (job.correction) { clearTimeout(job.correction.timer); job.correction.reject(new Error('The task ended before the correction was confirmed.')); }
    if (job.timer) clearTimeout(job.timer);
    if (job.stopTimer) clearTimeout(job.stopTimer);
    runtimes.current.delete(id);
    patch(id, {
      running: false,
      question: '',
      summary: TASK_STATUS_LABEL[taskStatus(outcomeStatus(out.success, out.status, out.stopped))] + ': ' + out.summary,
      outcome: outcomeStatus(out.success, out.status, out.stopped),
    });
    job.resolve(out);
    window.dispatchEvent(new Event('np:browser-activity'));
  };

  const applyActivity = (id: string, runtime: Runtime, a: PageTaskActivity) => {
    if (a.type === 'session') patch(id, { executionId: a.executionId });
    if (a.type === 'executing') {
      setJobs((items) =>
        items.map((j) =>
          j.id !== id
            ? j
            : {
                ...j,
                line: labels[a.tool] || 'Working on your task',
                step: j.step + 1,
                lastTool: a.tool,
                lastAt: Date.now(),
                ...(() => {
                  const phase = phaseForTool(a.tool, j.phase);
                  return { phase, phaseSeed: phase === j.phase ? j.phaseSeed : j.phaseSeed + 1 };
                })(),
              }
        )
      );
    }
    if (a.type === 'thinking') setPhase(id, 'inspecting', { line: 'Inspecting the current page' });
    if (a.type === 'retrying') setPhase(id, 'recovering', { line: 'Retrying after a failed step' });
    if (a.type === 'error') setPhase(id, 'recovering', { line: a.message });
    if (a.type === 'page') patch(id, { page: normalizeAppPath(a.page), lastAt: Date.now() });
    if (a.type === 'paused') {
      if (a.by === 'member_control' && !runtime.stopTimer && runtime.autoResumeTakeover) runtime.idleResume.arm();
      else runtime.idleResume.disarm();
      setPhase(id, a.by === 'member_control' ? 'intervention' : 'waiting', {
        takingControl: false,
        autoResumeTakeover: runtime.autoResumeTakeover,
        control: a.by === 'member_control' ? 'user_control' : 'paused',
        line: a.reason || (a.by === 'member_control' ? 'Yielded — you are in control' : 'Paused by you'),
      });
    }
    if (a.type === 'resumed') {
      runtime.idleResume.disarm();
      setPhase(id, a.mode === 'plain' ? 'resuming' : 'reassessing', {
        takingControl: false,
        control: 'running',
        userActions: 0,
        line: a.mode === 'plain' ? 'Resuming on the current page' : 'Reviewing your changes before continuing',
      });
    }
    runtime.args.onActivity?.(a);
  };

  const stop = (id: string) => {
    const job = runtimes.current.get(id);
    if (!job) return;
    job.idleResume.disarm();
    patch(id, { control: 'paused', takingControl: false });
    if (job.frame) job.frame.style.pointerEvents = 'none';
    if (job.mode === 'inline') {
      job.inlineHandle?.stop();
      patch(id, { line: 'Stopping…' });
      return;
    }
    if (!job.ready) {
      finish(id, failed('Stopped before the work area started.', true));
      return;
    }
    sendFrame(id, 'stop');
    patch(id, { line: 'Stopping…' });
    job.stopTimer = setTimeout(
      () => finish(id, failed('The work area was closed. Check saved changes before retrying.', true)),
      8000
    );
  };

  useEffect(() => {
    const cleanup = attachExecutionFrame((path) => router.push(path));
    if (cleanup) {
      setChild(true);
      return cleanup;
    }
    const receive = (event: MessageEvent) => {
      const packet = event.data;
      if (event.origin !== location.origin || packet?.protocol !== FRAME_PROTOCOL) return;
      const runtime = runtimes.current.get(packet.id);
      if (!runtime || runtime.mode !== 'iframe' || event.source !== runtime.frame?.contentWindow) return;
      if (packet.type === 'ready') {
        const readiness = frameReadiness(runtime.documentId, packet.data?.documentId);
        if (readiness === 'invalid' || readiness === 'duplicate') return;
        if (readiness === 'interrupted') {
          finish(packet.id, { ...failed('The work area reloaded or was interrupted. Saved changes were not replayed. Review the draft before continuing.'), status: 'unverified' });
          return;
        }
        runtime.documentId = packet.data.documentId;
        runtime.ready = true;
        if (runtime.timer) clearTimeout(runtime.timer);
        const { task, agentId, messageId, model, maxSteps, initialPath, approvalMode } = runtime.args;
        sendFrame(packet.id, 'start', { task, agentId, messageId, model, maxSteps, initialPath, approvalMode } satisfies FrameTask);
      }
      if (packet.type === 'activity') applyActivity(packet.id, runtime, packet.data as PageTaskActivity);
      if (packet.type === 'question') {
        runtime.idleResume.disarm();
        setPhase(packet.id, 'waiting', { question: String(packet.data), line: 'Waiting for your answer' });
        setExpanded(true);
        if (runtime.args.onAskUser) void runtime.args.onAskUser(String(packet.data)).then(value => {
          if (runtimes.current.get(packet.id) !== runtime) return;
          sendFrame(packet.id, 'answer', value); patch(packet.id, { question: '' });
        }).catch(error => { console.error('[agent/question]', error); stop(packet.id); });
      }
      if (packet.type === 'approval-request') {
        runtime.idleResume.disarm();
        setPhase(packet.id, 'waiting', { question: 'Review the action in this agent’s chat', line: 'Waiting for approval' });
        if (runtime.args.onApproveAction) void runtime.args.onApproveAction(packet.data).then(decision => {
          if (runtimes.current.get(packet.id) !== runtime) return;
          sendFrame(packet.id, 'approval', decision); patch(packet.id, { question: '' });
        }).catch(error => { console.error('[agent/approval]', error); stop(packet.id); });
        else sendFrame(packet.id, 'approval', 'stop');
      }
      if (packet.type === 'human-input' && jobsRef.current.find(j => j.id === packet.id)?.control === 'user_control') {
        const idle = runtime.idleResume;
        if (packet.data?.kind === 'hold' && typeof packet.data.key === 'string') idle.hold(packet.data.key.slice(0, 80));
        if (packet.data?.kind === 'release' && typeof packet.data.key === 'string') idle.release(packet.data.key.slice(0, 80));
        idle.touch();
      }
      if (packet.type === 'redirect-result' && runtime.correction && runtime.correction.requestId === packet.data?.requestId) {
        const pending = runtime.correction; runtime.correction = undefined; clearTimeout(pending.timer);
        if (packet.data.ok) pending.resolve(); else pending.reject(new Error(packet.data.error || 'Correction was not confirmed.'));
      }
      if (packet.type === 'done') finish(packet.id, packet.data as PageTaskOutcome);
    };
    window.addEventListener('message', receive);
    return () => {
      window.removeEventListener('message', receive);
      for (const [id, runtime] of runtimes.current) {
        runtime.idleResume.disarm();
        if (runtime.mode === 'inline') runtime.inlineHandle?.stop();
        else sendFrame(id, 'stop');
        if (runtime.timer) clearTimeout(runtime.timer);
        if (runtime.stopTimer) clearTimeout(runtime.stopTimer);
        runtime.resolve(failed('Work area closed.', true));
      }
      runtimes.current.clear();
    };
  }, [router]);

  useEffect(() => {
    if (status === 'unauthenticated' || (owner.current && session?.user?.id && session.user.id !== owner.current)) {
      for (const id of runtimes.current.keys()) stop(id);
    }
  }, [status, session?.user?.id]);

  const pause = (id: string, by: 'user' | 'member_control' = 'user') => {
    const r = runtimes.current.get(id);
    if (!r?.ready || r.stopTimer) return;
    if (by === 'member_control') {
      const current = jobsRef.current.find(j => j.id === id);
      if (current?.question || r.correction) return;
      r.autoResumeTakeover = current?.control === 'running';
      patch(id, { takingControl: true, line: 'Waiting for the current action to finish…' });
    }
    if (by !== 'member_control') { r.idleResume.disarm(); if (r.frame) r.frame.style.pointerEvents = 'none'; }
    if (r.mode === 'inline') {
      r.inlineHandle?.pause(by);
    } else {
      sendFrame(id, 'pause', by);
    }
    if (by === 'user') patch(id, { control: 'paused', takingControl: false, line: 'Paused by you — automatic resume is off' });
  };

  const resume = (id: string, mode: ResumeMode = 'plain') => {
    const r = runtimes.current.get(id);
    if (!r?.ready || r.stopTimer || r.correction || jobsRef.current.find(j => j.id === id)?.question) return;
    r.idleResume.disarm();
    // Disable human input immediately; resumption must never race another human event.
    if (r.frame) r.frame.style.pointerEvents = 'none';
    patch(id, { control: 'paused', takingControl: false });
    if (r.mode === 'inline') {
      r.inlineHandle?.resume(mode);
    } else {
      sendFrame(id, 'resume', mode);
    }
  };

  const navigateInline = async (path: string, signal: AbortSignal, agentId?: string) => {
    const from = normalizeAppPath(location.pathname);
    const target = normalizeAppPath(path);
    if (from === target) return;
    router.push(target);
    // Wait until Next.js commits the new route pathname (bounded).
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      signal.throwIfAborted();
      const now = normalizeAppPath(location.pathname);
      if (now === target || now.startsWith(target + '/')) {
        await new Promise((r) => setTimeout(r, 400));
        if (from.startsWith('/workspace') && !normalizeAppPath(location.pathname).startsWith('/workspace')) {
          const teamId = (agentId || 'sage').replace(/^team-/, '');
          window.dispatchEvent(new CustomEvent('np:open-ai-team', { detail: { agent: teamId } }));
        }
        return;
      }
      await new Promise((r) => setTimeout(r, 120));
    }
  };

  const start = (args: BrowserTaskArgs): PageTaskHandle => {
    if (child) throw new Error('Start tasks from the main chat, not an agent work area.');
    if ([...runtimes.current.values()].some((r) => r.args.agentId === args.agentId)) {
      throw new Error('This agent already has an active task. Choose another agent or stop this task first.');
    }
    if (status !== 'authenticated' || !session?.user?.id) throw new Error('Sign in before opening an agent work area.');
    const destination = { agentId: args.agentId, initialPath: args.initialPath || location.pathname };
    const isolatedWorkArea = isolatedTeamTask(destination);
    // A task without a destination keeps its requested context inside its own frame.
    if (isolatedWorkArea && !args.initialPath) args = { ...args, initialPath: destination.initialPath };
    const mode = executionPlacement(executionMode, [...runtimes.current.values()].map(r => r.mode), destination);
    if (runtimes.current.size >= 4) {
      throw new Error('Four agents are already working. Stop one before starting another.');
    }

    owner.current = session?.user?.id;
    const id = crypto.randomUUID();
    const idleResume = new HumanIdleResume(() => {
      const current = jobsRef.current.find((job) => job.id === id);
      const runtime = runtimes.current.get(id);
      if (!runtime?.ready || runtime.stopTimer || !current?.running || current.question || current.control !== 'user_control') return;
      resume(id, 'reassess');
    });
    idleResume.setVisible(document.visibilityState === 'visible' && document.hasFocus());

    let resolveOut!: (out: PageTaskOutcome) => void;
    const done = new Promise<PageTaskOutcome>((resolve) => {
      resolveOut = resolve;
    });

    setJobs((items) => [
      ...items.filter((j) => j.running || j.agentId !== args.agentId),
      {
        id,
        agentId: args.agentId,
        line: mode === 'inline' ? 'Navigating directly on this page' : 'Opening a separate work area',
        question: '',
        running: true,
        isolatedWorkArea,
        summary: '',
        step: 0,
        maxSteps: args.maxSteps ?? 35,
        startedAt: Date.now(),
        seed: seedCounter++,
        phase: 'starting',
        phaseSeed: 0,
        lastAt: Date.now(),
        lastTool: '',
        page: normalizeAppPath(args.initialPath || location.pathname),
        control: 'running',
        userActions: 0,
        userLastAt: 0,
      },
    ]);

    if (mode === 'inline') {
      const runtime: Runtime = {
        mode: 'inline',
        frame: null,
        args,
        resolve: resolveOut,
        ready: true,
        idleResume,
      };
      runtimes.current.set(id, runtime);

      const handle = runBrowserTask({
        ...args,
        spotlight: true,
        navigate: (path, signal) => navigateInline(path, signal, args.agentId),
        onActivity: (a) => applyActivity(id, runtime, a),
      });
      runtime.inlineHandle = handle;
      void handle.done.then((out) => finish(id, out));
      // Do NOT dispatch 'np:open-browser-feed' in inline mode — that popped open
      // the legacy "Opening {name}'s work area" screenshot panel!
      window.dispatchEvent(new Event('np:browser-activity'));
    } else {
      const timer = setTimeout(
        () => finish(id, failed('The signed-in work area did not load. Refresh and sign in again if needed.')),
        30000
      );
      runtimes.current.set(id, {
        mode: 'iframe',
        frame: null,
        args,
        resolve: resolveOut,
        ready: false,
        timer,
        idleResume,
      });
      // Team work must not select/rearrange/open the parent chat on startup.
      if (!isolatedWorkArea) window.dispatchEvent(new CustomEvent('np:open-browser-feed', { detail: { agentId: args.agentId } }));
      window.dispatchEvent(new Event('np:browser-activity'));
    }
    return {
      done,
      stop: () => stop(id),
      pause: (by) => pause(id, by || 'user'),
      resume: (mode) => resume(id, mode || 'plain'),
      redirect: (text) => {
        const r = runtimes.current.get(id);
        if (!r?.ready || r.stopTimer || r.correction || jobsRef.current.find(j => j.id === id)?.question) return Promise.reject(new Error('Resolve the pending question or approval before correcting this task.'));
        r.idleResume.disarm();
        if (r.mode === 'inline') return r.inlineHandle?.redirect?.(text) || Promise.reject(new Error('Correction is unavailable.'));
        return new Promise<void>((resolve, reject) => {
          const requestId = crypto.randomUUID();
          const timer = setTimeout(() => { r.correction = undefined; reject(new Error('Correction acknowledgement timed out. No retry was sent; check this task before resuming.')); }, 30000);
          r.correction = { requestId, resolve, reject, timer };
          patch(id, { control: 'paused', takingControl: false });
          sendFrame(id, 'redirect', { text, requestId });
        });
      },
    };
  };

  const answer = (id: string, value: string) => {
    const v = value.trim();
    if (!v) return;
    sendFrame(id, 'answer', v);
    patch(id, { question: '' });
  };

  const jobsRef = useRef<Job[]>([]);
  jobsRef.current = jobs;

  useEffect(() => {
    if (child) return;
    const ignore =
      '[data-agent-private], [data-concierge-widget], [data-agent-dock-preview], [data-agent-monitor], [data-live-feed], [data-agent-execution-frame], [data-agent-chat-panel], [data-sensitive]';
    const onUser = (event: Event) => {
      // Never pause on synthetic events dispatched by the agent's own clicks/inputs!
      if (!event.isTrusted) return;
      const target = event.target as Element | null;
      if (!target || !(target instanceof Element) || target.closest(ignore)) return;
      const editable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target as HTMLElement).isContentEditable;
      if (event.type === 'keydown' && !editable) return;
      if (
        event.type === 'pointerdown' &&
        !target.closest(
          'button, a[href], input, textarea, select, label, summary, [contenteditable="true"], [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"], [role="checkbox"], [role="slider"], [draggable="true"]'
        )
      ) {
        return;
      }
      if (event.type === 'focusin' && !editable) return;
      const here = normalizeAppPath(location.pathname);
      for (const job of jobsRef.current) {
        const rt = runtimes.current.get(job.id);
        if (!job.running || job.page !== here || !rt?.ready || rt.mode !== 'inline') continue;
        // In AUTO / SKIP continuous mode, do not interrupt/yield unless the user clicks Pause or Stop.
        if ((rt.args.approvalMode || 'AUTO') !== 'MANUAL') continue;
        const idle = rt.idleResume;
        if (event instanceof PointerEvent && event.type === 'pointerdown') idle.hold(`pointer:${event.pointerId}`);
        if (event instanceof KeyboardEvent && event.type === 'keydown') idle.hold(`key:${event.code}`);
        idle.touch();
        if (job.control === 'user_control') {
          patch(job.id, { userActions: job.userActions + 1, userLastAt: Date.now() });
          continue;
        }
        if (job.control === 'paused') continue;
        pause(job.id, 'member_control');
        setPhase(job.id, 'intervention', {
          control: 'user_control',
          userActions: 1,
          userLastAt: Date.now(),
          line: 'You stepped in — yielding at the next safe point',
        });
      }
    };
    const release = (event: Event) => {
      if (!event.isTrusted) return;
      const key =
        event instanceof PointerEvent
          ? `pointer:${event.pointerId}`
          : event instanceof KeyboardEvent
          ? `key:${event.code}`
          : '';
      for (const runtime of runtimes.current.values()) runtime.idleResume.release(key);
    };
    const visibility = () => {
      for (const runtime of runtimes.current.values()) {
        runtime.idleResume.setVisible(document.visibilityState === 'visible' && document.hasFocus() && (runtime.mode === 'inline' || runtime.frameVisible === true));
      }
    };
    const types = ['pointerdown', 'input', 'change', 'keydown', 'focusin', 'wheel'] as const;
    const releases = ['pointerup', 'pointercancel', 'keyup'] as const;
    for (const t of types) document.addEventListener(t, onUser, true);
    for (const t of releases) document.addEventListener(t, release, true);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', visibility);
    window.addEventListener('focus', visibility);
    return () => {
      for (const t of types) document.removeEventListener(t, onUser, true);
      for (const t of releases) document.removeEventListener(t, release, true);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('blur', visibility);
      window.removeEventListener('focus', visibility);
    };
  }, [child]);

  // Position the SAME live iframe over its in-chat slot. Never reparent/remount it:
  // doing so reloads the execution document and can lose or replay work.
  useEffect(() => {
    if (child) return;
    const place = () => {
      for (const [id, runtime] of runtimes.current) {
        const frame = runtime.frame;
        if (!frame) continue;
        const job = jobsRef.current.find(j => j.id === id);
        const slot = document.querySelector<HTMLElement>(`[data-takeover-slot="${id}"]`);
        const rect = slot?.getBoundingClientRect();
        const shown = !!(job?.control === 'user_control' && !runtime.stopTimer && slot?.getClientRects().length && rect && rect.width > 0 && rect.height > 0);
        if (shown && rect) {
          let top = Math.max(0, rect.top), bottom = Math.min(innerHeight, rect.bottom), left = Math.max(0, rect.left), right = Math.min(innerWidth, rect.right);
          for (let parent = slot!.parentElement; parent; parent = parent.parentElement) {
            if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(parent).overflow)) {
              const r = parent.getBoundingClientRect(); top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom); left = Math.max(left, r.left); right = Math.min(right, r.right);
            }
          }
          const visible = bottom > top && right > left;
          Object.assign(frame.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, zIndex: '60', pointerEvents: visible ? 'auto' : 'none', clipPath: `inset(${Math.max(0, top-rect.top)}px ${Math.max(0, rect.right-right)}px ${Math.max(0, rect.bottom-bottom)}px ${Math.max(0, left-rect.left)}px)` });
          frame.tabIndex = visible ? 0 : -1; frame.setAttribute('aria-hidden', String(!visible));
          if (!visible && document.activeElement === frame) (frame.contentDocument?.activeElement as HTMLElement | null)?.blur?.();
          const allowed = visible && !document.hidden && document.hasFocus();
          if (runtime.frameVisible !== allowed) { runtime.frameVisible = allowed; runtime.idleResume.setVisible(allowed); }
        } else {
          Object.assign(frame.style, { left: '-10000px', top: '0', width: '1280px', height: '800px', zIndex: '', pointerEvents: 'none', clipPath: '' });
          frame.tabIndex = -1; frame.setAttribute('aria-hidden', 'true');
          if (document.activeElement === frame) (frame.contentDocument?.activeElement as HTMLElement | null)?.blur?.();
          if (runtime.frameVisible !== false) { runtime.frameVisible = false; runtime.idleResume.setVisible(false); }
        }
      }
    };
    place(); const timer = setInterval(place, 100);
    return () => clearInterval(timer);
  }, [child, jobs]);

  const showFloatingFallback = !child && !dockOpen && jobs.length > 0;

  return (
    <ControlContext.Provider value={start}>
      <JobsContext.Provider value={{ jobs, stop, answer, pause: (id) => pause(id, 'user'), resume, takeover: (id) => pause(id, 'member_control') }}>
        {children}
        {!child &&
          jobs
            .filter((j) => j.running && runtimes.current.get(j.id)?.mode === 'iframe')
            .map((job) => (
              <iframe
                key={job.id}
                data-agent-execution-frame
                sandbox="allow-scripts allow-same-origin allow-forms allow-downloads"
                data-sensitive
                aria-hidden
                tabIndex={-1}
                title={`${job.agentId} execution work area`}
                src={`/workspace/agent?agent-execution=${job.id}`}
                ref={(frame) => {
                  const r = runtimes.current.get(job.id);
                  if (r) r.frame = frame;
                }}
                className="pointer-events-none fixed left-[-10000px] top-0 h-[800px] w-[1280px] border-0"
              />
            ))}
        {showFloatingFallback && (
          <section
            data-agent-private
            data-testid="interface-control"
            className="fixed bottom-20 left-4 z-[65] max-h-[60dvh] w-[min(360px,calc(100vw-32px))] overflow-y-auto rounded-2xl border border-[#cfe3d6] bg-white p-3 text-[#14362a] shadow-xl sm:bottom-4 sm:top-auto"
            aria-label="Agent controls"
          >
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="flex min-h-10 w-full items-center justify-between gap-2 text-left text-sm font-semibold"
            >
              <span>
                {jobs.some((j) => j.running)
                  ? `${jobs.filter((j) => j.running).length} active agent task(s)`
                  : 'Agent task result'}
              </span>
              <span>{expanded ? 'Hide' : 'Controls'}</span>
            </button>
            {expanded &&
              jobs.map((job) => (
                <div key={job.id} className="border-t border-[#e7e1d6] py-2">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm">
                      {AI_AGENTS.find((a) => a.copilotAgentId === job.agentId)?.name || job.agentId}
                    </strong>
                    {job.running ? (
                      <button
                        type="button"
                        onClick={() => stop(job.id)}
                        className="min-h-10 rounded-full border border-red-200 px-3 text-sm text-red-700"
                      >
                        Stop
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setJobs((items) => items.filter((j) => j.id !== job.id))}
                        className="min-h-10 text-sm underline"
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                  <p className="text-xs" role="status">
                    {job.running ? job.line : job.summary}
                  </p>
                  {job.question && (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        answer(job.id, answers[job.id] || '');
                      }}
                    >
                      <label className="text-sm">
                        {job.question}
                        <input
                          aria-label={`Answer ${job.agentId}`}
                          value={answers[job.id] || ''}
                          onChange={(event) => setAnswers((a) => ({ ...a, [job.id]: event.target.value }))}
                          className="mt-2 w-full rounded border p-2"
                        />
                      </label>
                      <button className="mt-2 rounded-full bg-[#14362a] px-3 py-2 text-white">Continue</button>
                    </form>
                  )}
                </div>
              ))}
          </section>
        )}
      </JobsContext.Provider>
    </ControlContext.Provider>
  );
}
