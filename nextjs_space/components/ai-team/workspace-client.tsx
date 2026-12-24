'use client';

// /workspace — activity, screenshots, approvals and knowledge.
// Chat and agent selection live in the single global bubble widget.
// NP Sprout palette only.

import { useEffect, useState } from 'react';
import ExecutionHistory from './execution-history';
import { usePathname, useRouter } from 'next/navigation';
import { Activity, BookOpen, CheckCircle2, Headset, MessageCircle, Monitor, Wrench } from 'lucide-react';
import KnowledgeBase from './knowledge-base';
import { AI_AGENTS, DEFAULT_AGENT_ID, getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
import { useVisualSessions } from './embedded-live-feed';
import AgentMonitor from './agent-monitor';
import { AgentAvatar, useAiTeam } from './primitives';
import { ApprovalsTab, ResultsTab } from './team-panel';

const SELECTED_KEY = 'np-ai-team-agent';

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export default function WorkspaceClient({ userId, firstName, knowledgePreview = false }: { userId: string; firstName: string; knowledgePreview?: boolean }) {
  const router = useRouter();
  const pathname = usePathname() || '/workspace';
  const [selectedId, setSelectedId] = useState<AiAgent['id']>(DEFAULT_AGENT_ID);
  const [panel, setPanel] = useState<'feed' | 'approvals' | 'results' | 'knowledge'>('feed');
  const [feedAgent, setFeedAgent] = useState<string | null>(null);
  const visualSessions = useVisualSessions();
  useEffect(() => {
    const open = (event: Event) => {
      const id = (event as CustomEvent).detail?.agentId;
      if (typeof id === 'string') { setPanel('feed'); setFeedAgent(AI_AGENTS.find((a) => a.copilotAgentId === id)?.id || id); }
    };
    window.addEventListener('np:open-browser-feed', open);
    return () => window.removeEventListener('np:open-browser-feed', open);
  }, []);
  const { state, refresh } = useAiTeam(true, 15000);
  const agent = getAiAgent(selectedId);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(`${SELECTED_KEY}:${userId}`);
      if (saved && AI_AGENTS.some((a) => a.id === saved)) setSelectedId(saved as AiAgent['id']);
    } catch {
      /* ignore */
    }
    const params = new URLSearchParams(window.location.search);
    if (knowledgePreview && params.get('tab') === 'knowledge') {
      setPanel('knowledge');
      const requested = params.get('agent');
      if (AI_AGENTS.some(a => a.id === requested)) setSelectedId(requested as AiAgent['id']);
    }
  }, [userId, knowledgePreview]);
  useEffect(() => {
    const selected = (event: Event) => {
      const id = (event as CustomEvent).detail?.agent;
      if (AI_AGENTS.some(a => a.id === id)) { setSelectedId(id); setFeedAgent(id); }
    };
    window.addEventListener('np:agent-selected', selected);
    return () => window.removeEventListener('np:agent-selected', selected);
  }, []);

  const openLink = (path: string) => router.push(path);
  const talkToHuman = () => window.dispatchEvent(new CustomEvent('np:open-support'));
  const approvals = state?.approvals ?? 0;
  const liveAgent = feedAgent || selectedId;
  const selectAgent = (id: AiAgent['id']) => {
    setSelectedId(id); setFeedAgent(id);
    window.dispatchEvent(new CustomEvent('np:open-ai-team', { detail: { agent: id } }));
  };

  return (
    <div className="mx-auto max-w-[1360px] pb-24 lg:pr-20">
      {/* Top row: section pills + human help */}
      <div className="flex flex-wrap items-center gap-2">
        {([
          { id: 'feed', label: 'Workspace', icon: Activity },
          { id: 'approvals', label: approvals ? `Approvals (${approvals})` : 'Approvals', icon: CheckCircle2 },
          { id: 'results', label: 'Results', icon: Wrench },
        ] as const).map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => setPanel(id)} className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition ${panel === id ? 'bg-[#14362a] text-white' : 'border border-[#e7e1d6] bg-white text-[#4a5a52] hover:bg-[#f2f6f2] hover:text-[#14362a]'}`}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
        {knowledgePreview && <button type="button" onClick={() => setPanel('knowledge')} aria-pressed={panel === 'knowledge'} className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition ${panel === 'knowledge' ? 'bg-[#14362a] text-white' : 'border border-[#e7e1d6] bg-white text-[#4a5a52] hover:bg-[#f2f6f2]'}`}><BookOpen className="h-3.5 w-3.5"/>Knowledge Base</button>}
        <button type="button" onClick={() => selectAgent(selectedId)} className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[#14362a] px-4 text-[13px] font-semibold text-white"><MessageCircle className="h-4 w-4" />Chat with {agent.name}</button>
        <button type="button" onClick={talkToHuman} className="ml-auto inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#e7e1d6] bg-white px-4 text-[13px] font-semibold text-[#14362a] transition hover:bg-[#f2f6f2]">
          <Headset className="h-4 w-4 text-[#4a5a52]" /> Talk to a teammate
        </button>
      </div>

      {knowledgePreview && panel === 'knowledge' && <KnowledgeBase selectedId={selectedId} onSelect={id => { setSelectedId(id); setFeedAgent(id); }} />}
      <div style={{ display: panel === 'knowledge' ? 'none' : 'contents' }}>

      {/* Separate preview and member controls; the agent never operates this document. */}
      <div className="mt-4 min-h-0">
        {/* LEFT — Browser Workspace */}
        <section data-sensitive data-live-activity-card aria-label="Browser Workspace" className="flex h-[calc(100dvh-13rem)] min-h-[360px] flex-col overflow-hidden rounded-[24px] border border-[#e7e1d6] bg-white shadow-[0_8px_30px_-18px_rgba(20,54,42,0.35)]">
          <div className="flex items-center gap-3 border-b border-[#e7e1d6] px-4 py-3">
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-[14px] font-semibold text-[#14362a]">{panel === 'feed' ? 'Browser Workspace' : panel === 'approvals' ? 'Approvals' : 'Results'}</p>
              <p className="text-[11px] text-[#4a5a52]">{panel === 'feed' ? 'Agent actions & screenshots' : panel === 'approvals' ? 'Steps waiting for your go-ahead' : 'What your team has finished'}</p>
            </div>
            {panel === 'feed' && <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e7e1d6] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#14362a]"><Monitor className="h-3.5 w-3.5 text-[#23864f]" /> {getAiAgent(liveAgent as AiAgent['id']).name}</span>}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {panel === 'feed' && <AgentMonitor key={liveAgent} userId={userId} agentId={liveAgent} onAgent={setFeedAgent} onClose={() => setFeedAgent(null)} sessions={visualSessions} />}
            {panel === 'feed' && <ExecutionHistory />}
            {panel === 'approvals' && (
              <div className="flex">
                <ApprovalsTab onDone={() => { void refresh(); }} onOpenChat={selectAgent} />
              </div>
            )}
            {panel === 'results' && (
              <div className="px-4 py-4">
                <ResultsTab onOpenLink={openLink} embedded />
              </div>
            )}
          </div>
        </section>

      </div>
      </div>
    </div>
  );
}
