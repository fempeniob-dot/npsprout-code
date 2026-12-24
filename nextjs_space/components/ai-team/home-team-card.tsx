'use client';

// Home card: "Your AI team" — mascots row, this week's plan, Ask Sprout / Open workspace.

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { DEFAULT_AGENT_ID, getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
import { AgentRow, PlanCard, StatusPill, useAiTeam } from './primitives';

export default function HomeTeamCard() {
  const [selectedId, setSelectedId] = useState<AiAgent['id']>(DEFAULT_AGENT_ID);
  const { state, statusOf } = useAiTeam(true, 30000);
  const agent = getAiAgent(selectedId);
  const working = state?.agents.filter((a) => a.status === 'working').length ?? 0;
  const approvals = state?.approvals ?? 0;

  const ask = (draft?: string) => window.dispatchEvent(new CustomEvent('np:open-ai-team', { detail: { agent: agent.available ? agent.id : 'sage', draft } }));

  return (
    <section aria-label="Your AI team" className="rounded-[24px] border border-[#e7e1d6] bg-[#faf8f4] p-5 shadow-[0_8px_30px_-18px_rgba(20,54,42,0.35)]">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#4a5a52]">Your AI team</p>
              <h2 className="mt-1 text-[20px] font-semibold tracking-tight text-[#14362a]">{working > 0 ? 'Working for you right now.' : 'Ready when you are.'}</h2>
            </div>
            <Link href="/workspace" className="inline-flex min-h-[36px] items-center gap-1 text-[13px] font-semibold text-[#14362a] hover:underline">
              Open workspace <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 max-w-[420px]">
            <AgentRow selected={selectedId} onSelect={setSelectedId} statusOf={statusOf} size={52} />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[20px] border border-[#e7e1d6] bg-white px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[14px] font-semibold text-[#14362a]">{agent.name}</p>
                <span className="text-[12px] font-medium" style={{ color: agent.ink }}>{agent.role}</span>
                <StatusPill status={statusOf(agent.id)} size="xs" />
              </div>
              <p className="mt-1 text-[13px] text-[#4a5a52]">{agent.tagline}</p>
            </div>
            <button type="button" onClick={() => ask()} disabled={!agent.available} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#14362a] px-4 text-[13px] font-semibold text-white transition hover:bg-[#1d4636] disabled:cursor-not-allowed disabled:opacity-50">
              <MessageCircle className="h-4 w-4" /> {agent.available ? `Ask ${agent.name}` : 'Coming soon'}
            </button>
          </div>
          {approvals > 0 && (
            <button type="button" onClick={() => ask()} className="mt-3 text-[13px] font-semibold text-[#a35a3b] hover:underline">
              {approvals} {approvals === 1 ? 'request is' : 'requests are'} waiting for your go-ahead →
            </button>
          )}
        </div>
        <PlanCard plan={state?.plan} onView={() => { setSelectedId('sage'); window.dispatchEvent(new CustomEvent('np:open-ai-team', { detail: { agent: 'sage', draft: "Show me this week's plan" } })); }} />
      </div>
    </section>
  );
}
