'use client';

// Sprout widget shell for the NP Sprout AI team: Home / Chat / Approvals / Results
// tabs (mobile mockup), with the existing human "Support team" chat kept intact
// behind "Talk to a teammate". NP Sprout palette only.

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BarChart3, CheckCircle2, ExternalLink, Headset, House, Loader2, MessageCircle, MoreHorizontal, X } from 'lucide-react';
import MemberSupportPanel, { type SupportMode } from '@/components/support/member-support-panel';
import { AI_AGENTS, DEFAULT_AGENT_ID, getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
import type { Approval, ResultCard } from '@/lib/ai-team/server';
import { readApiResponse } from '@/lib/api-response';
import AgentWorkspace, { AddTeammate } from './agent-workspace';
import { useAgentWorkspace } from './use-agent-workspace';
import { chatTabActivity } from '@/lib/ai-team/chat-tabs';
import { bubbleStatus } from '@/lib/ai-team/bubble-presence';
import { useChatPresence } from '@/lib/ai-team/chat-presence';
import { useAgentJobs } from './interface-control';
import { useVisualSessions } from './embedded-live-feed';
import { AgentAvatar, AgentCard, AgentRow, BottomTabs, StatusPill, useAiTeam, type TeamTab } from './primitives';

interface Props {
  userId: string;
  firstName: string;
  pathname: string;
  initialMode: SupportMode;
  /** Opens straight on the chat tab with this agent (from the Home card / np:open-ai-team). */
  initialAgent?: AiAgent['id'] | null;
  initialDraft?: string | null;
  externalPreview?: boolean;
  bubbleNavigation?: boolean;
  visible?: boolean;
  chatRequest?: number;
  onAgentChange?: (id: AiAgent['id']) => void;
  onLayoutChange?: (count: number, maximized: boolean) => void;
  onClose: () => void;
  onModeChange?: (mode: SupportMode) => void;
}

const TABS: { id: TeamTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'chat', label: 'Chat', icon: MessageCircle },
  { id: 'approvals', label: 'Approvals', icon: CheckCircle2 },
  { id: 'results', label: 'Results', icon: BarChart3 },
];

const SELECTED_KEY = 'np-ai-team-agent';

export default function TeamPanel({ userId, firstName, pathname, initialMode, initialAgent, initialDraft, onClose, onModeChange, externalPreview = false, onAgentChange, onLayoutChange, bubbleNavigation = false, visible = true, chatRequest = 0 }: Props) {
  const router = useRouter();
  const [human, setHuman] = useState(initialMode === 'team');
  const [tab, setTab] = useState<TeamTab>('chat');
  const workspace = useAgentWorkspace(userId, initialAgent || DEFAULT_AGENT_ID);
  const selectedId = workspace.layout.focused;
  const setSelectedId = useCallback((id: AiAgent['id']) => { workspace.open(id); setDraft(null); }, [workspace.open]);
  const visibleCount = workspace.layout.panels.filter(p => p.visibility === 'visible').length;
  useEffect(() => { onLayoutChange?.(!human && tab === 'chat' ? visibleCount : 1, !human && tab === 'chat' && !!workspace.layout.maximized); }, [visibleCount, workspace.layout.maximized, human, tab, onLayoutChange]);
  const [draft, setDraft] = useState<string | null>(initialDraft || null);
  const [menu, setMenu] = useState(false);
  const { state, refresh, statusOf: storedStatus } = useAiTeam(!human, 20000);
  const sessions = useVisualSessions();
  const { jobs } = useAgentJobs();
  const chatBusy = useChatPresence(userId);
  const statusOf = (id: AiAgent['id']) => bubbleStatus(getAiAgent(id), storedStatus(id), jobs, sessions, chatBusy(id));
  const activityOf = (id: AiAgent['id']) => chatTabActivity(getAiAgent(id), storedStatus(id), jobs, sessions, chatBusy(id));
  const agent = getAiAgent(selectedId);
  const status = statusOf(agent.id);
  useEffect(() => { onAgentChange?.(selectedId); }, [selectedId, onAgentChange]);

  // Remember the last agent the member talked to.
  useEffect(() => {
    if (initialAgent) return;
    try {
      const saved = window.localStorage.getItem(`${SELECTED_KEY}:${userId}`);
      if (saved && AI_AGENTS.some((a) => a.id === saved)) setSelectedId(saved as AiAgent['id']);
    } catch {
      /* ignore */
    }
  }, [userId, initialAgent]);
  useEffect(() => {
    try {
      window.localStorage.setItem(`${SELECTED_KEY}:${userId}`, selectedId);
    } catch {
      /* ignore */
    }
  }, [selectedId, userId]);

  // Keep the widget in sync when the host fires np:open-support / np:open-ai-team while open.
  useEffect(() => {
    setHuman(initialMode === 'team');
  }, [initialMode]);
  useEffect(() => {
    if (initialAgent) {
      setSelectedId(initialAgent);
      setTab('chat');
      setHuman(false);
    }
  }, [initialAgent, chatRequest]);
  useEffect(() => {
    if (initialDraft) setDraft(initialDraft);
  }, [initialDraft]);

  const openLink = useCallback(
    (path: string) => {
      router.push(path);
    },
    [onClose, router],
  );

  const goHuman = () => {
    setMenu(false);
    setHuman(true);
    onModeChange?.('team');
  };

  const humanPanel = human ? (
      <MemberSupportPanel
        userId={userId}
        firstName={firstName}
        pathname={pathname}
        initialMode="team"
        onClose={onClose}
        onModeChange={(m) => {
          if (m === 'ava') {
            setHuman(false);
            onModeChange?.('ava');
          } else onModeChange?.(m);
        }}
      />
  ) : null;

  const workingCount = AI_AGENTS.filter(a => statusOf(a.id) === 'working').length;
  const approvals = state?.approvals ?? 0;

  return (
    <>
    {humanPanel}
    <div hidden={human} data-team-chat-active={!human && tab === 'chat' && visibleCount > 0 ? 'true' : undefined} className={human ? 'hidden' : 'flex h-full flex-col bg-[#faf8f4]'}>
      {/* Header — selected agent, like the mobile mockup's "Sprout · Growth Coach · Working" */}
      <div data-team-heading className="relative flex shrink-0 items-center gap-3 border-b border-[#e7e1d6] bg-white px-4 py-3">
        <AgentAvatar agent={getAiAgent(DEFAULT_AGENT_ID)} size={32} />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[14px] font-semibold text-[#14362a]">{tab === 'chat' ? 'Team workspace' : 'Your AI team'}</p>
          <p data-agent-chat-status role="status" className="hidden md:block text-[11px] leading-4 text-[#4a5a52]">
            {tab === 'chat' ? 'Independent conversations · work continues when hidden' : 'NP Sprout · your team, together'}
          </p>
        </div>
        {tab === 'chat' && <div className="hidden md:block"><AddTeammate ids={workspace.layout.panels.filter(p => p.visibility === 'visible').map(p => p.id)} openAgent={setSelectedId} /></div>}
        <button type="button" aria-label="More" aria-expanded={menu} onClick={() => setMenu((m) => !m)} className="flex h-11 w-11 md:h-9 md:w-9 items-center justify-center rounded-full text-[#4a5a52] transition hover:bg-[#f2f6f2] hover:text-[#14362a]">
          <MoreHorizontal className="h-5 w-5" />
        </button>
        <button type="button" aria-label="Hide workspace" title="Hide workspace — all tasks continue" onClick={onClose} className="flex h-11 w-11 md:h-9 md:w-9 items-center justify-center rounded-full text-[#4a5a52] transition hover:bg-[#f2f6f2] hover:text-[#14362a]">
          <X className="h-5 w-5" />
        </button>
        {menu && (
          <div role="menu" className="absolute right-12 top-12 z-10 w-56 overflow-hidden rounded-2xl border border-[#e7e1d6] bg-white py-1 shadow-[0_18px_50px_-20px_rgba(20,54,42,0.45)]">
            <button type="button" role="menuitem" onClick={() => openLink('/workspace')} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] text-[#14362a] hover:bg-[#f2f6f2]">
              <ExternalLink className="h-4 w-4 text-[#4a5a52]" /> Open the full workspace
            </button>
            <button type="button" role="menuitem" onClick={goHuman} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] text-[#14362a] hover:bg-[#f2f6f2]">
              <Headset className="h-4 w-4 text-[#4a5a52]" /> Talk to a teammate (human)
            </button>
          </div>
        )}
      </div>

      {/* Body */}
      {tab === 'home' && (
        <div className="flex-1 overflow-y-auto px-4 pb-4 pt-4">
          <h2 className="text-[20px] font-semibold leading-tight tracking-tight text-[#14362a]">Hi{firstName ? `, ${firstName}` : ''}! 👋</h2>
          <p className="mt-1 text-[13px] text-[#4a5a52]">{workingCount > 0 ? 'Your AI team is working for you.' : 'Your AI team is ready when you are.'}</p>
          <div className="mt-4">
            <AgentRow selected={selectedId} onSelect={(id) => { setSelectedId(id); setTab('chat'); }} statusOf={statusOf} size={46} />
          </div>
          <div className="mt-4 space-y-3">
            <AgentCard agent={agent} status={status} compact />
            {approvals > 0 && (
              <button type="button" onClick={() => setTab('approvals')} className="flex w-full items-center justify-between rounded-[20px] border border-[#f1d9cc] bg-[#f6eae2] px-4 py-3 text-left text-[13px] text-[#14362a]">
                <span>
                  <span className="font-semibold">{approvals} waiting on you</span> — a quick go-ahead keeps things moving.
                </span>
                <span className="font-semibold text-[#a35a3b]">Review</span>
              </button>
            )}
          </div>
        </div>
      )}

      {(
        <div hidden={tab !== 'chat'} className={tab === 'chat' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
          {!bubbleNavigation && <div className="border-b border-[#e7e1d6] bg-white/70 px-4 py-2">
            <AgentRow selected={selectedId} onSelect={setSelectedId} statusOf={statusOf} size={34} />
          </div>}
          <AgentWorkspace
            layout={workspace.layout}
            dispatch={workspace.dispatch}
            openAgent={setSelectedId}
            activityOf={activityOf}
            onEmpty={onClose}
            visible={visible && !human && tab === 'chat'}
            controlsOnly={externalPreview}
            userId={userId}
            firstName={firstName}
            pathname={pathname}
            onOpenLink={openLink}
            onTalkToHuman={goHuman}
            onSwitchAgent={setSelectedId}
            onTurn={() => void refresh()}
            draft={draft}
            draftAgent={initialAgent || DEFAULT_AGENT_ID}
            className="min-h-0 flex-1"
          />
        </div>
      )}

      {tab === 'approvals' && <ApprovalsTab onDone={() => void refresh()} onOpenChat={(id) => { setSelectedId(id); setTab('chat'); }} />}

      {tab === 'results' && <ResultsTab onOpenLink={openLink} />}

      <BottomTabs tab={tab} onTab={next => { if (next === 'chat') setSelectedId(selectedId); setTab(next); }} approvals={approvals} items={TABS} />
    </div>
    </>
  );
}

/* ---------- Approvals ---------- */

export function ApprovalsTab({ onDone, onOpenChat }: { onDone?: () => void; onOpenChat?: (id: AiAgent['id']) => void }) {
  const [items, setItems] = useState<Approval[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/ai-team/approvals', { cache: 'no-store' });
      if (r.ok) setItems(((await r.json()) as { approvals: Approval[] }).approvals);
    } catch {
      /* keep */
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function act(a: Approval, action: 'approve' | 'skip') {
    setBusy(a.messageId);
    setNote(null);
    try {
      const r = await fetch('/api/ai-team/approvals', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' }, body: JSON.stringify({ messageId: a.messageId, action }) });
      const d = await readApiResponse(r);
      if (!r.ok) setNote(d?.error || 'Something went wrong.');
      else if (action === 'approve') setNote(`${getAiAgent(a.agentId).name} is on it — open the chat to follow along.`);
      setItems((xs) => (xs || []).filter((x) => x.messageId !== a.messageId));
      onDone?.();
    } catch (error) {
      console.error('[ai-team/approval]', error);
      setNote(error instanceof Error ? error.message : 'The approval could not be completed.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 pb-4 pt-4">
      <h2 className="text-[18px] font-semibold tracking-tight text-[#14362a]">Approvals</h2>
      <p className="mt-1 text-[13px] text-[#4a5a52]">Your team only acts after you say go.</p>
      {note && <p className="mt-3 rounded-2xl bg-[#dce5dc] px-3 py-2 text-[13px] text-[#14362a]">{note}</p>}
      {items === null && (
        <p className="mt-6 flex items-center gap-2 text-[13px] text-[#6b7194]">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking…
        </p>
      )}
      {items && items.length === 0 && (
        <div className="mt-6 rounded-[20px] border border-dashed border-[#dce5dc] bg-white p-5 text-center">
          <CheckCircle2 className="mx-auto h-6 w-6 text-[#23864f]" />
          <p className="mt-2 text-[14px] font-semibold text-[#14362a]">Nothing waiting on you.</p>
          <p className="mt-1 text-[12px] text-[#4a5a52]">When an agent needs a go-ahead, it shows up here.</p>
        </div>
      )}
      <ul className="mt-4 space-y-3">
        {(items || []).map((a) => {
          const ag = getAiAgent(a.agentId);
          return (
            <li key={a.messageId} className="rounded-[20px] border border-[#e7e1d6] bg-white p-4 shadow-[0_8px_30px_-18px_rgba(20,54,42,0.35)]">
              <div className="flex items-center gap-2.5">
                <AgentAvatar agent={ag} size={32} />
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="text-[13px] font-semibold text-[#14362a]">{ag.name}</p>
                  <p className="text-[11px] text-[#6b7194]">{ag.role}</p>
                </div>
                <StatusPill status="needs_approval" size="xs" />
              </div>
              <p className="mt-3 whitespace-pre-wrap text-[13px] leading-relaxed text-[#14362a]">{a.text}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" disabled={busy === a.messageId} onClick={() => act(a, 'approve')} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#23864f] px-4 text-[13px] font-semibold text-white transition hover:bg-[#1c6d41] disabled:opacity-60">
                  {busy === a.messageId ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Go ahead
                </button>
                <button type="button" disabled={busy === a.messageId} onClick={() => act(a, 'skip')} className="inline-flex min-h-[38px] items-center rounded-full border border-[#e7e1d6] bg-white px-4 text-[13px] font-semibold text-[#14362a] transition hover:bg-[#f2f6f2] disabled:opacity-60">
                  Not now
                </button>
                {onOpenChat && (
                  <button type="button" onClick={() => onOpenChat(ag.id)} className="ml-auto text-[12px] font-semibold text-[#4a5a52] hover:text-[#14362a] hover:underline">
                    Open chat
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- Results ---------- */

export function ResultsTab({ onOpenLink, embedded = false }: { onOpenLink: (path: string) => void; embedded?: boolean }) {
  const [cards, setCards] = useState<ResultCard[] | null>(null);
  useEffect(() => {
    let stop = false;
    fetch('/api/ai-team/results', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { cards: ResultCard[] } | null) => {
        if (!stop && d) setCards(d.cards);
      })
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, []);

  const grid = (
    <div className={`grid gap-3 ${embedded ? 'sm:grid-cols-2' : ''}`}>
      {cards === null &&
        [0, 1, 2].map((i) => <div key={i} className="h-[84px] animate-pulse rounded-[20px] border border-[#e7e1d6] bg-white" />)}
      {(cards || []).map((c) => {
        const ag = getAiAgent(c.agentId);
        return (
          <button key={`${c.agentId}:${c.title}`} type="button" onClick={() => onOpenLink(c.href)} className="flex items-center gap-3 rounded-[20px] border border-[#e7e1d6] bg-white p-4 text-left shadow-[0_8px_30px_-18px_rgba(20,54,42,0.35)] transition hover:border-[#dce5dc] hover:bg-[#fdfcfa]">
            <AgentAvatar agent={ag} size={36} dim={!c.connected} />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-[12px] font-medium text-[#4a5a52]">{c.title}</p>
              <p className="mt-0.5 text-[20px] font-semibold tracking-tight text-[#14362a]">{c.value}</p>
              <p className="truncate text-[11px] text-[#6b7194]">{c.note}</p>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-[#c9c3b8]" />
          </button>
        );
      })}
    </div>
  );

  if (embedded) return grid;
  return (
    <div className="flex-1 overflow-y-auto px-4 pb-4 pt-4">
      <h2 className="text-[18px] font-semibold tracking-tight text-[#14362a]">Results</h2>
      <p className="mt-1 text-[13px] text-[#4a5a52]">Real numbers from your practice — nothing estimated.</p>
      <div className="mt-4">{grid}</div>
    </div>
  );
}
