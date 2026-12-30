'use client';
// The Agents way of working: the team on the left, one conversation, and the live website beside it.
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AI_AGENTS, STATUS_LABEL, getAiAgent, type AiAgent, type AiAgentStatus } from '@/lib/ai-team/agents';
import { parseAgentsHref, safeReminderHref } from '@/lib/ai-team/reminder-ui';
import AgentChatDeck from './agent-chat-deck';
import AgentReminder from './agent-reminder';
import LiveWebsite from './live-website';
import { FollowupNews, FollowupUpdates } from './followups/followup-job';
import { AgentAvatar, useAiTeam } from './primitives';
import { TEAM_CHANGED } from './team-api';

const TONE: Partial<Record<AiAgentStatus, string>> = { working: 'text-[#1c6d41]', needs_approval: 'text-[#8a4a2e]' };

export default function AgentsPanel({ userId, firstName }: { userId: string; firstName: string }) {
  const router = useRouter();
  const [selected, setSelected] = useState<AiAgent['id']>('sage');
  const [draft, setDraft] = useState<{ agent: AiAgent['id']; text: string } | null>(null);
  const [showSite, setShowSite] = useState(false);
  const { refresh, statusOf } = useAiTeam(true, 8000);
  const key = `np-ai-team-agent:${userId}`;
  const agent = getAiAgent(selected);
  const wide = useRef(true);
  const [split, setSplit] = useState(true);

  const pick = useCallback((id: AiAgent['id'], text?: string) => {
    // Webster's workspace is the website builder.
    if (id === 'webster') { router.push(`/my-website${text ? `?ask=${encodeURIComponent(text)}` : ''}`); return; }
    setSelected(id); setShowSite(false);
    setDraft(text ? { agent: id, text } : null);
    try { localStorage.setItem(key, id); } catch { /* storage unavailable */ }
  }, [key, router]);

  const openReminderHref = useCallback((href: string) => {
    const safe = safeReminderHref(href);
    if (!safe) return;
    const inAgents = parseAgentsHref(safe);
    if (inAgents) { pick(inAgents.agentId, inAgents.ask); return; }
    router.push(safe);
  }, [pick, router]);

  useEffect(() => {
    try { const saved = localStorage.getItem(key); if (saved) { const known = getAiAgent(saved); if (known.available && known.id !== 'webster') setSelected(known.id); } } catch { /* storage unavailable */ }
    // A task handed over from Manual mode (or a link) lands in the box, never sent by itself.
    const params = new URLSearchParams(window.location.search), asked = params.get('agent'), text = params.get('ask');
    if (asked || text) { pick(getAiAgent(asked).id, text?.slice(0, 2000) || undefined); window.history.replaceState(null, '', '/agents'); }
    const media = window.matchMedia('(min-width: 1024px)');
    const fit = () => { wide.current = media.matches; setSplit(media.matches); };
    fit(); media.addEventListener('change', fit);
    return () => media.removeEventListener('change', fit);
  }, [key, pick]);

  useEffect(() => {
    const open = (event: Event) => { const detail = (event as CustomEvent).detail || {}; pick(getAiAgent(detail.agent).id, typeof detail.draft === 'string' ? detail.draft : undefined); };
    const changed = () => void refresh();
    window.addEventListener('np:open-ai-team', open); window.addEventListener(TEAM_CHANGED, changed);
    return () => { window.removeEventListener('np:open-ai-team', open); window.removeEventListener(TEAM_CHANGED, changed); };
  }, [pick, refresh]);

  const working = AI_AGENTS.some(item => statusOf(item.id) === 'working');
  const siteShown = split || showSite;
  return <div data-agents-panel className="flex h-full min-h-0 flex-col overflow-hidden bg-[#faf8f4] text-[#2b2824] lg:flex-row">
    <nav aria-label="Your team" className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#e7e1d6] px-2 py-2 lg:w-[112px] lg:flex-col lg:gap-1.5 lg:overflow-y-auto lg:overflow-x-hidden lg:border-b-0 lg:border-r lg:px-2.5 lg:py-5">
      {AI_AGENTS.filter(item => !item.standby).map(item => {
        const status = statusOf(item.id), on = item.id === selected;
        return <button key={item.id} type="button" aria-pressed={on} disabled={!item.available} onClick={() => pick(item.id)}
          className={`flex min-w-[84px] flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-[#14362a] transition disabled:cursor-default lg:flex-none lg:py-2.5 focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794] ${on ? 'bg-[#e6f1ea]' : 'hover:bg-[#f2f6f2] disabled:hover:bg-transparent'}`}>
          <AgentAvatar agent={item} size={46} dim={!item.available} className="max-lg:!h-9 max-lg:!w-9" />
          <span className="text-[14px] font-semibold leading-tight">{item.name}</span>
          <span className={`whitespace-nowrap text-[12px] leading-tight ${TONE[status] || 'text-[#5d574f]'}`}>{item.id === 'sage' && status === 'ready' ? 'Team lead' : STATUS_LABEL[status]}</span>
        </button>;
      })}
      {/* Ava works in the Inbox, not in this conversation. */}
      <Link href="/inbox?view=agents" className="flex min-w-[84px] flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-[#14362a] transition hover:bg-[#f2f6f2] focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794] lg:flex-none lg:py-2.5">
        <AgentAvatar agent={getAiAgent('ava')} size={46} className="max-lg:!h-9 max-lg:!w-9" />
        <span className="text-[14px] font-semibold leading-tight">Ava</span>
        <span className="whitespace-nowrap text-[12px] leading-tight text-[#5d574f]">Inbox</span>
      </Link>
    </nav>
    {!split && <div role="group" aria-label="What to show" className="flex shrink-0 gap-1 border-b border-[#e7e1d6] bg-white p-1.5">
      {([['Conversation', false], ['Your website', true]] as const).map(([label, value]) => <button key={label} type="button" aria-pressed={showSite === value} onClick={() => setShowSite(value)} className={`min-h-[44px] flex-1 rounded-full text-[15px] font-medium transition ${showSite === value ? 'bg-[#14362a] text-white' : 'text-[#14362a] hover:bg-[#f2f6f2]'}`}>{label}</button>)}
    </div>}
    <section aria-label="Conversation with your team" className={`min-h-0 min-w-0 flex-1 flex-col lg:max-w-[540px] lg:basis-[420px] ${!split && showSite ? 'hidden' : 'flex'}`}>
      {selected === 'maildred' ? <div className="max-h-[60%] shrink-0 overflow-y-auto px-3 empty:hidden [&>section]:py-3"><FollowupUpdates /></div> : <div className="shrink-0 px-3 pt-2 empty:hidden"><FollowupNews onOpen={() => pick('maildred')} /></div>}
      <div className="shrink-0 px-3 pt-2 empty:hidden"><AgentReminder userId={userId} selectedAgent={selected} onOpenHref={openReminderHref} /></div>
      <AgentChatDeck className="min-h-0 flex-1" simple showLiveFeed={false} userId={userId} firstName={firstName} agent={agent} pathname="/agents" draft={draft?.agent === selected ? draft.text : null}
        onSwitchAgent={id => pick(id)} onOpenLink={path => router.push(path)} onTalkToHuman={() => window.dispatchEvent(new CustomEvent('np:open-support'))} onTurn={() => void refresh()} />
    </section>
    <div className={`min-h-0 min-w-0 flex-1 border-[#e7e1d6] bg-[#f2f6f2]/60 p-4 lg:border-l lg:p-6 ${siteShown ? 'flex' : 'hidden'}`}>
      <LiveWebsite working={working} active={siteShown} className="flex-1" />
    </div>
  </div>;
}
