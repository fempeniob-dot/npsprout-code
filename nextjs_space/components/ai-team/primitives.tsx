'use client';

// Shared building blocks for the NP Sprout AI team (widget, /workspace, Home card).
// Quiet Practice palette only: forest #14362a, action green #23864f, paper #faf8f4,
// mist #f2f6f2, line #e7e1d6, clay #c2714f. No neon.

import Image from 'next/image';
import { useCallback, useEffect, useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { AI_AGENTS, STATUS_LABEL, STATUS_STYLE, type AiAgent, type AiAgentStatus } from '@/lib/ai-team/agents';
import type { WeeklyPlan } from '@/lib/ai-team/server';

export type TeamState = { agents: { id: AiAgent['id']; status: AiAgentStatus }[]; plan: WeeklyPlan; approvals: number };

/** Polls /api/ai-team/me (statuses, weekly plan, approvals). */
export function useAiTeam(enabled = true, intervalMs = 20000) {
  const [state, setState] = useState<TeamState | null>(null);
  const refresh = useCallback(async () => {
    try {
      const r = await fetch('/api/ai-team/me', { cache: 'no-store' });
      if (r.ok) setState(await r.json());
    } catch {
      /* keep last state */
    }
  }, []);
  useEffect(() => {
    if (!enabled) return;
    void refresh();
    const t = setInterval(() => void refresh(), intervalMs);
    return () => clearInterval(t);
  }, [enabled, intervalMs, refresh]);
  const statusOf = (id: AiAgent['id']): AiAgentStatus => AI_AGENTS.find(a => a.id === id)?.standby ? 'standby' : state?.agents.find((a) => a.id === id)?.status ?? (AI_AGENTS.find((a) => a.id === id)?.available ? 'ready' : 'unavailable');
  return { state, refresh, statusOf };
}

export function AgentAvatar({ agent, size = 44, ring = false, dim = false, frameless = false, className = '' }: { agent: AiAgent; size?: number; ring?: boolean; dim?: boolean; frameless?: boolean; className?: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${frameless ? '' : 'rounded-full'} ${ring && !frameless ? 'ring-2 ring-[#14362a] ring-offset-2 ring-offset-[#faf8f4]' : ''} ${className}`}
      style={{ width: size, height: size, backgroundColor: frameless ? 'transparent' : agent.tint, opacity: dim && !agent.standby ? 0.55 : 1 }}
    >
      {failedSource === agent.mascot ? <span role="img" aria-label={`${agent.name}, ${agent.role}`} className="font-semibold" style={{ color: agent.ink }}>{agent.name[0]}</span> : <Image src={agent.mascot} alt={`${agent.name}, ${agent.role}`} width={size} height={size} className={frameless ? 'h-full w-full object-contain' : 'h-[82%] w-[82%] object-contain'} draggable={false} onError={() => setFailedSource(agent.mascot)} />}
    </span>
  );
}

export function StatusPill({ status, size = 'sm' }: { status: AiAgentStatus; size?: 'sm' | 'xs' }) {
  const s = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${size === 'xs' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'}`} style={{ backgroundColor: s.bg, color: s.text }}>
      <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${status === 'working' ? 'animate-pulse' : ''}`} style={{ backgroundColor: s.dot }} />
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Horizontal row of the five mascots; the selected one gets the forest ring. */
export function AgentRow({ selected, onSelect, statusOf, size = 48 }: { selected: AiAgent['id']; onSelect: (id: AiAgent['id']) => void; statusOf: (id: AiAgent['id']) => AiAgentStatus; size?: number }) {
  return (
    <div role="tablist" aria-label="Your AI team" className="flex flex-wrap items-start justify-between gap-1">
      {AI_AGENTS.map((a) => {
        const st = statusOf(a.id);
        const active = a.id === selected;
        return (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={`${a.name}, ${a.role}, ${STATUS_LABEL[st]}`}
            onClick={() => onSelect(a.id)}
            className="flex min-h-[44px] min-w-[52px] flex-col items-center gap-1.5 rounded-2xl px-1 py-1.5 transition hover:bg-white/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14362a]"
          >
            <span className="relative">
              <AgentAvatar agent={a} size={size} ring={active} dim={!a.available} />
              {st === 'needs_approval' && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-[#faf8f4] bg-[#c2714f]" aria-hidden />}
              {st === 'working' && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 animate-pulse rounded-full border-2 border-[#faf8f4] bg-[#23864f]" aria-hidden />}
            </span>
            <span className={`text-[11px] leading-none ${active ? 'font-semibold text-[#14362a]' : 'text-[#4a5a52]'}`}>{a.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Selected-agent card: mascot, name, role, status, one-line tagline and a primary action. */
export function AgentCard({ agent, status, onChat, compact = false }: { agent: AiAgent; status: AiAgentStatus; onChat?: () => void; compact?: boolean }) {
  return (
    <div className="rounded-[20px] border border-[#e7e1d6] bg-white p-4 shadow-[0_8px_30px_-18px_rgba(20,54,42,0.35)]">
      <div className="flex items-center gap-3">
        <AgentAvatar agent={agent} size={compact ? 44 : 56} dim={!agent.available} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[15px] font-semibold text-[#14362a]">{agent.name}</p>
            <StatusPill status={status} size="xs" />
          </div>
          <p className="text-xs font-medium" style={{ color: agent.ink }}>{agent.role}</p>
        </div>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-[#4a5a52]">{agent.tagline}</p>
      {onChat && (
        <button type="button" onClick={onChat} disabled={!agent.available} className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#14362a] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#1d4636] disabled:cursor-not-allowed disabled:opacity-50">
          {agent.available ? `Chat with ${agent.name}` : agent.standby ? 'Standby' : 'Coming soon'} {agent.available && <ChevronRight className="h-3.5 w-3.5" />}
        </button>
      )}
    </div>
  );
}

/** "This Week's Plan — 2 of 3 done" with a progress bar and the task checklist. */
export function PlanCard({ plan, onView, showItems = true }: { plan: WeeklyPlan | null | undefined; onView?: () => void; showItems?: boolean }) {
  const total = plan?.total ?? 0;
  const done = plan?.done ?? 0;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="rounded-[20px] border border-[#e7e1d6] bg-white p-4 shadow-[0_8px_30px_-18px_rgba(20,54,42,0.35)]">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] font-semibold text-[#14362a]">This Week&apos;s Plan</p>
        <span className="text-xs font-medium text-[#4a5a52]">{total ? `${done} of ${total} done` : 'No actions yet'}</span>
      </div>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#f2f6f2]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-[#23864f] transition-all" style={{ width: `${pct}%` }} />
      </div>
      {showItems && !!plan?.items.length && (
        <ul className="mt-3 space-y-2">
          {plan.items.map((it) => {
            const a = AI_AGENTS.find((x) => x.id === it.agentId) || AI_AGENTS[0];
            return (
              <li key={it.id} className="flex items-start gap-2.5 text-[13px]">
                <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${it.done ? 'border-[#23864f] bg-[#23864f] text-white' : 'border-[#c9c3b8] bg-white'}`} aria-hidden>
                  {it.done && <Check className="h-3 w-3" />}
                </span>
                <span className={`flex-1 leading-snug ${it.done ? 'text-[#6b7194] line-through' : 'text-[#14362a]'}`}>{it.title}</span>
                <AgentAvatar agent={a} size={20} />
              </li>
            );
          })}
        </ul>
      )}
      {!plan?.items.length && showItems && <p className="mt-3 text-[13px] leading-relaxed text-[#4a5a52]">Ask Sprout to plan your week and your top 3 actions will show up here.</p>}
      {onView && (
        <button type="button" onClick={onView} className="mt-3 inline-flex min-h-[36px] items-center gap-1 text-[13px] font-semibold text-[#14362a] hover:underline">
          View plan <ChevronRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export type TeamTab = 'home' | 'chat' | 'approvals' | 'results';

export function BottomTabs({ tab, onTab, approvals, items }: { tab: TeamTab; onTab: (t: TeamTab) => void; approvals: number; items: { id: TeamTab; label: string; icon: React.ComponentType<{ className?: string }> }[] }) {
  return (
    <nav aria-label="AI team sections" className="grid grid-cols-4 border-t border-[#e7e1d6] bg-white px-1 pb-[max(env(safe-area-inset-bottom),6px)] pt-1">
      {items.map(({ id, label, icon: Icon }) => {
        const active = tab === id;
        return (
          <button key={id} type="button" aria-current={active ? 'page' : undefined} onClick={() => onTab(id)} className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] transition ${active ? 'font-semibold text-[#14362a]' : 'text-[#6b7194] hover:text-[#14362a]'}`}>
            <span className={`flex h-7 w-10 items-center justify-center rounded-full ${active ? 'bg-[#dce5dc]' : ''}`}>
              <Icon className="h-4 w-4" />
            </span>
            {label}
            {id === 'approvals' && approvals > 0 && <span className="absolute right-3 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#c2714f] px-1 text-[10px] font-bold text-white">{approvals > 9 ? '9+' : approvals}</span>}
          </button>
        );
      })}
    </nav>
  );
}
