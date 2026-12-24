'use client';
// Agent Execution Monitor: shows the live external browser when `session.adapter === 'headless'`,
// and shows a clean direct-navigation status card (no "Opening work area" spinner!) when an
// agent is acting directly on the member's visible current page with the Spotlight Cursor.
import { useEffect, useState } from 'react';
import { selectFeedSession } from '@/lib/browser-vision/session-selection';
import { MousePointerClick, Monitor, Pause, Play, Square, UserRound } from 'lucide-react';
import { AI_AGENTS, type AiAgent } from '@/lib/ai-team/agents';
import { acknowledgeLine, hereLine, phaseLine, statusForPhase, type MonitorStatus } from '@/lib/ai-team/personality';
import type { FeedSession } from '@/lib/browser-vision/live-feed-types';
import EmbeddedLiveFeed from './embedded-live-feed';
import { useAgentJobs, type AgentJob } from './interface-control';
import { AgentAvatar } from './primitives';

const ACTIVE = new Set(['running', 'paused', 'waiting_for_user', 'waiting_for_approval']);

export function runningJobFor(jobs: AgentJob[], agentId: string) {
  const copilotId = AI_AGENTS.find((a) => a.id === agentId || a.copilotAgentId === agentId)?.copilotAgentId || agentId;
  return jobs.find((j) => j.running && j.agentId === copilotId);
}

export function workingAgents(jobs: AgentJob[], sessions: FeedSession[]): AiAgent['id'][] {
  return AI_AGENTS.filter(
    (a) =>
      jobs.some((j) => j.running && j.agentId === a.copilotAgentId) ||
      sessions.some((s) => s.agentId === a.copilotAgentId && ACTIVE.has(s.state))
  ).map((a) => a.id);
}

function ago(at: number, now: number) {
  if (!at || !now) return '—';
  const s = Math.max(0, Math.floor((now - at) / 1000));
  return s < 8 ? 'Just now' : s < 60 ? `${s}s ago` : `${Math.floor(s / 60)}m ago`;
}

function statusOf(job: AgentJob | undefined, session: FeedSession | undefined): MonitorStatus {
  if (job) {
    if (job.control === 'user_control') return 'USER IN CONTROL';
    if (job.control === 'paused') return 'PAUSED BY USER';
    if (job.question) return 'WAITING FOR USER';
    return statusForPhase(job.phase);
  }
  if (session) {
    if (session.userControl) return 'USER IN CONTROL';
    if (session.state === 'paused') return 'PAUSED BY USER';
    if (session.state === 'waiting_for_approval') return 'WAITING FOR APPROVAL';
    if (session.state === 'waiting_for_user') return 'WAITING FOR USER';
    if (session.state === 'finished') return 'COMPLETED';
    return 'WORKING';
  }
  return 'IDLE';
}

export default function AgentMonitor({
  userId,
  agentId,
  sessions,
  onAgent,
  onClose,
  executionId = null,
}: {
  userId: string;
  agentId: string;
  sessions: FeedSession[];
  onAgent: (id: string) => void;
  onClose: () => void;
  executionId?: string | null;
}) {
  const { jobs, stop, pause, resume } = useAgentJobs();
  const team = AI_AGENTS.find((a) => a.id === agentId || a.copilotAgentId === agentId);
  const copilotId = team?.copilotAgentId || agentId;
  const job = runningJobFor(jobs, agentId);
  const session = selectFeedSession(sessions.filter(s => executionId || ACTIVE.has(s.state)), copilotId, executionId);
  const isExternalBrowser = session?.adapter === 'headless';
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const name = team?.name || agentId;
  const status = statusOf(job, session);
  const userControl = status === 'USER IN CONTROL';
  const line = job
    ? job.phase === 'starting' && job.step === 0
      ? acknowledgeLine(copilotId, job.seed)
      : phaseLine(copilotId, job.phase, job.phaseSeed + job.seed)
    : '';
  const working = !!job || !!session;
  const others = workingAgents(jobs, sessions).filter((id) => id !== team?.id);
  const pillClass = userControl
    ? 'bg-[#a35a3b] text-white'
    : status === 'PAUSED BY USER' || status.startsWith('WAITING')
    ? 'bg-[#14362a] text-white'
    : status === 'COMPLETED'
    ? 'bg-[#e3f4ea] text-[#14362a]'
    : 'bg-[#23864f] text-white';

  return (
    <div data-agent-monitor data-sensitive className="flex min-h-0 flex-col">
      {working && (
        <div
          data-agent-monitor-banner
          data-monitor-status={status}
          className={`border-b px-4 py-3 ${userControl ? 'border-[#e9d9cf] bg-[#fbf3ee]' : 'border-[#cfe3d6] bg-[#e3f4ea]'}`}
        >
          <div className="flex items-start gap-3">
            <span className="relative shrink-0">
              {team ? <AgentAvatar agent={team} size={40} /> : <Monitor className="h-10 w-10 text-[#23864f]" />}
              <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5">
                {!userControl && status !== 'PAUSED BY USER' && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#23864f] opacity-60" />
                )}
                <span className={`relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white ${userControl ? 'bg-[#a35a3b]' : 'bg-[#23864f]'}`} />
              </span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-[#14362a]">
                {userControl ? 'You are in control' : hereLine(copilotId)}
                <span data-monitor-pill className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold tracking-wide ${pillClass}`}>
                  {name.toUpperCase()} — {status}
                </span>
              </p>
              {job && (
                <p
                  key={`${job.phase}-${job.phaseSeed}-${job.control}`}
                  data-monitor-dialogue
                  className="mt-0.5 text-[13px] italic leading-snug text-[#1f4d3a]"
                  aria-live="polite"
                >
                  “{userControl ? phaseLine(copilotId, 'intervention', job.phaseSeed) : line}”
                </p>
              )}
              {job && <p data-monitor-action className="mt-1 text-[11px] text-[#4a5a52]">{job.question ? 'Waiting for your answer in chat' : job.line}</p>}
              {job && (
                <p className="mt-0.5 flex flex-wrap gap-x-3 text-[10.5px] text-[#6b756e]">
                  <span>Step {job.step} of {job.maxSteps}</span>
                  <span>Last action: {ago(job.lastAt, now)}</span>
                  {job.page && <span className="truncate">On {job.page}</span>}
                </p>
              )}
              {!job && session && (
                <p className="mt-1 text-[11px] text-[#4a5a52]">
                  {name} is navigating {isExternalBrowser ? 'the built-in browser' : 'this page directly'} · started {ago(new Date(session.startedAt).getTime(), now)}
                </p>
              )}
            </div>
            {job && !userControl && (
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <button
                  type="button"
                  onClick={() => stop(job.id)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[#c2714f] bg-white px-3 text-xs font-semibold text-[#a35a3b] hover:bg-[#fbf3ee]"
                >
                  <Square className="h-3 w-3" /> Stop
                </button>
                {job.control === 'paused' ? (
                  <button
                    type="button"
                    onClick={() => resume(job.id, 'plain')}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[#cfe3d6] bg-white px-3 text-[11px] font-semibold text-[#14362a] hover:bg-[#f2f6f2]"
                  >
                    <Play className="h-3 w-3" /> Resume
                  </button>
                ) : (
                  !job.question && (
                    <button
                      type="button"
                      onClick={() => pause(job.id)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[#cfe3d6] bg-white px-3 text-[11px] font-semibold text-[#14362a] hover:bg-[#f2f6f2]"
                    >
                      <Pause className="h-3 w-3" /> Pause
                    </button>
                  )
                )}
              </div>
            )}
          </div>
          {job && userControl && (
            <div data-monitor-resume role="group" aria-label="Resume agent" className="mt-3 rounded-xl border border-[#e9d9cf] bg-white p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#14362a]">
                <UserRound className="h-3.5 w-3.5 text-[#a35a3b]" /> {name} paused while you edit this page. Your changes win by default.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => resume(job.id, 'continue')}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#23864f] px-3 text-xs font-semibold text-white hover:bg-[#1f7345]"
                >
                  <Play className="h-3 w-3" /> Resume · keep my changes
                </button>
                <button
                  type="button"
                  onClick={() => pause(job.id)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[#cfe3d6] bg-white px-3 text-xs font-semibold text-[#14362a] hover:bg-[#f2f6f2]"
                >
                  <Pause className="h-3 w-3" /> Keep paused
                </button>
                <button
                  type="button"
                  onClick={() => stop(job.id)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[#c2714f] bg-white px-3 text-xs font-semibold text-[#a35a3b] hover:bg-[#fbf3ee]"
                >
                  <Square className="h-3 w-3" /> Stop task
                </button>
              </div>
            </div>
          )}
          {others.length > 0 && (
            <div data-monitor-switcher className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#4a5a52]">
              <span>Also active:</span>
              {others.map((id) => {
                const a = AI_AGENTS.find((x) => x.id === id)!;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onAgent(id)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#cfe3d6] bg-white py-0.5 pl-0.5 pr-2 font-semibold text-[#14362a] hover:bg-[#f2f6f2]"
                  >
                    <AgentAvatar agent={a} size={16} />
                    {a.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
      {isExternalBrowser ? (
        <EmbeddedLiveFeed
          key={copilotId}
          userId={userId}
          agentId={team?.id || agentId}
          executionId={session?.executionId || executionId}
          sessions={sessions}
          onAgent={onAgent}
          onClose={onClose}
        />
      ) : (
        <div className="p-4 sm:p-5">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#cfe3d6] bg-[#f4f9f5] px-5 py-6 text-center">
            <MousePointerClick className="mb-2 h-6 w-6 text-[#23864f]" />
            <p className="text-sm font-semibold text-[#14362a]">
              {job ? `${name} is acting directly on your page` : `Ready to navigate directly`}
            </p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#4a5a52]">
              No separate work area is opened. Watch the green spotlight cursor move right on your live screen, or click any control to take over instantly.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
