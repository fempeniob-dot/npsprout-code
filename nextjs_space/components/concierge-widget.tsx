'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMounted } from '@/components/client-only';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import { X, Send, Loader2, CheckCircle2 } from 'lucide-react';
import type { SupportMode } from '@/components/support/member-support-panel';
import TeamPanel from '@/components/ai-team/team-panel';
import AgentRail from '@/components/ai-team/agent-rail';
import MascotDragProvider from '@/components/ai-team/mascot-drag';
import { MASCOT_DROP_EVENT, type MascotDrop } from '@/lib/ai-team/mascot-drop';
import { AgentAvatar } from '@/components/ai-team/primitives';
import { getDisplayName } from '@/lib/display-name';
import { getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
import { useVisualSessions } from '@/components/ai-team/embedded-live-feed';
import AgentMonitor, { runningJobFor } from '@/components/ai-team/agent-monitor';
import { useAgentJobs } from '@/components/ai-team/interface-control';
import { isolatedTeamTask } from '@/lib/ai-team/execution-placement';
import { ChatnodeConsent, useSupportProvider } from '@/components/support/chatnode-consent';
import { DOCK_DEFAULT_BROWSER, clampBrowserShare } from '@/lib/browser-vision/screenshot-state';

const DOCK_SHARE_KEY = 'np:agent-dock-share';
/** Agent panel width in px for a browser share of the viewport (never narrower than a readable chat column). */
function dockPanelWidth(share: number, viewport: number) { return Math.min(608, Math.max(408, Math.round(viewport * (1 - clampBrowserShare(share))))); }

type Msg = { role: 'user' | 'assistant'; content: string };

const LEAD_TOKEN = '[[LEAD_FORM]]';

const VISITOR_KEY = 'ava_visitor_seen';
const PEEK_SESSION_KEY = 'ava_peek_shown';

const GREETING_NEW =
  "Hi, I’m Sprout, your guide and team leader. Ask me about NP Sprout — I’ll help you find your next step. Where are you with your practice right now?";

const GREETING_RETURNING =
  "Hey, it's you again! How have you been? I'm Sprout, here whenever you need a hand. What can I help you with today?";

const PEEK_NEW =
  "Hi, I’m Sprout, your guide and team leader. Ask me anything about NP Sprout.";

const PEEK_RETURNING =
  "Hey, it's you again! How have you been? Need a hand today?";

export default function ConciergeWidget() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: session } = useSession() || {};
  const mounted = useMounted();
  const signedIn = mounted && !!session?.user;
  const firstName = getDisplayName(session?.user?.name, 'there');
  const [open, setOpen] = useState(false);
  const [teamMounted, setTeamMounted] = useState(false);
  const [chatRequest, setChatRequest] = useState(0);
  const [workspaceLayout, setWorkspaceLayout] = useState({ count: 1, maximized: false });
  const updateWorkspaceLayout = useCallback((count: number, maximized: boolean) => setWorkspaceLayout(old => old.count === count && old.maximized === maximized ? old : { count, maximized }), []);
  const multiWorkspace = workspaceLayout.count > 1 || workspaceLayout.maximized;
  const reducedMotion = useReducedMotion();
  useEffect(() => { if (open && signedIn) setTeamMounted(true); }, [open, signedIn]);
  const [executionChild, setExecutionChild] = useState(false);
  const [previewAgent, setPreviewAgent] = useState<AiAgent['id']>('sage');
  const [supportMode, setSupportMode] = useState<SupportMode>('ava');
  // The Agents page is the team chat: there, the floating one only opens for a human at NP Sprout.
  const agentsPage = pathname === '/agents' || pathname === '/my-website', quietPage = agentsPage || pathname === '/dashboard' || pathname === '/needs-ok' || pathname === '/inbox', teamChatHere = agentsPage && !(open && supportMode === 'team');
  useEffect(() => { if (agentsPage) setOpen(false); }, [agentsPage]);
  const excluded = teamChatHere || /^\/(admin|fulfillment|support|onboarding|site-preview)(\/|$)/.test(pathname || '');
  const sessions = useVisualSessions(signedIn && !excluded && !executionChild);
  const { jobs } = useAgentJobs();
  const selectedJob = runningJobFor(jobs, previewAgent);
  const isolatedAgent = isolatedTeamTask({ agentId: getAiAgent(previewAgent).copilotAgentId });
  const activeWork = !isolatedAgent && ((!!selectedJob && !selectedJob.isolatedWorkArea) || sessions.some(s => s.agentId === getAiAgent(previewAgent).copilotAgentId && ['running', 'paused', 'waiting_for_user', 'waiting_for_approval'].includes(s.state)));
  // Normal chat floats like Messenger. Only active execution reserves work/chat space.
  const docked = signedIn && open && activeWork && !excluded && !executionChild && !pathname?.startsWith('/workspace');
  const chatFirst = signedIn && open && !docked && !excluded && !executionChild;
  useEffect(() => {
    if (signedIn && open && !excluded && !executionChild) document.documentElement.dataset.teamChat = 'open';
    else delete document.documentElement.dataset.teamChat;
    window.dispatchEvent(new Event('np:team-chat-layout'));
    return () => { delete document.documentElement.dataset.teamChat; window.dispatchEvent(new Event('np:team-chat-layout')); };
  }, [signedIn, open, excluded, executionChild]);
  const selectedExternalSession = sessions.find(
    s =>
      s.agentId === getAiAgent(previewAgent).copilotAgentId &&
      s.adapter === 'headless' &&
      ['running', 'paused', 'waiting_for_user', 'waiting_for_approval'].includes(s.state)
  );
  useEffect(() => { setExecutionChild(window.parent !== window && new URLSearchParams(location.search).has('agent-execution')); }, []);
  // When an agent starts a task, the left monitor follows that agent.
  useEffect(() => {
    const follow = (event: Event) => {
      const id = (event as CustomEvent).detail?.agentId;
      if (typeof id === 'string' && isolatedTeamTask({ agentId: id })) return;
      const team = typeof id === 'string' ? getAiAgent(id.replace(/^team-/, '') as AiAgent['id']) : null;
      if (team) { setPreviewAgent(team.id); setTeamAgent(team.id); setChatRequest(n => n + 1); if (!location.pathname.startsWith('/workspace')) setOpen(true); }
    };
    window.addEventListener('np:open-browser-feed', follow);
    return () => window.removeEventListener('np:open-browser-feed', follow);
  }, []);
  // Resizable split: browser (app surface) keeps 55–75% of the width, default 66%; the agent panel takes the rest.
  const [dockShare, setDockShare] = useState(DOCK_DEFAULT_BROWSER);
  const [dragging, setDragging] = useState(false);
  useEffect(() => { try { const saved = Number(localStorage.getItem(DOCK_SHARE_KEY)); if (saved) setDockShare(clampBrowserShare(saved)); } catch { /* storage unavailable */ } }, []);
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => { root.style.setProperty('--np-agent-dock', `${dockPanelWidth(dockShare, window.innerWidth)}px`); };
    if (docked) { root.dataset.agentDock = 'open'; apply(); window.addEventListener('resize', apply); }
    else { delete root.dataset.agentDock; root.style.removeProperty('--np-agent-dock'); }
    window.dispatchEvent(new Event('np:agent-dock'));
    return () => { window.removeEventListener('resize', apply); delete root.dataset.agentDock; root.style.removeProperty('--np-agent-dock'); window.dispatchEvent(new Event('np:agent-dock')); };
  }, [docked, dockShare]);
  function startDockResize(e: React.PointerEvent<HTMLButtonElement>) {
    e.preventDefault(); setDragging(true);
    const move = (ev: PointerEvent) => setDockShare(clampBrowserShare(ev.clientX / window.innerWidth));
    const stop = () => { setDragging(false); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); setDockShare(s => { try { localStorage.setItem(DOCK_SHARE_KEY, String(s)); } catch { /* ignore */ } return s; }); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', stop);
  }
  const supportProvider = useSupportProvider(open && !signedIn);
  const [teamAgent, setTeamAgent] = useState<AiAgent['id'] | null>(null);
  const [teamDraft, setTeamDraft] = useState<string | null>(null);
  const memberId = session?.user?.id || '';
  useEffect(() => {
    if (!memberId) return;
    let id: AiAgent['id'] = 'sage';
    try { id = getAiAgent(localStorage.getItem(`np-ai-team-agent:${memberId}`)).id; } catch { /* optional storage */ }
    setPreviewAgent(id); setTeamAgent(id);
  }, [memberId]);
  const rememberAgent = useCallback((id: AiAgent['id']) => {
    setPreviewAgent(id);
    try { localStorage.setItem(`np-ai-team-agent:${memberId}`, id); } catch { /* optional storage */ }
    window.dispatchEvent(new CustomEvent('np:agent-selected', { detail: { agent: id } }));
  }, [memberId]);
  function selectBubble(id: AiAgent['id']) {
    rememberAgent(id); setTeamAgent(id); setTeamDraft(null); setSupportMode('ava');
    setChatRequest(n => n + 1); setOpen(true); setPeek(false);
  }
  useEffect(() => {
    if (!signedIn || excluded || executionChild) return;
    const drop = (event: Event) => { const detail = (event as CustomEvent<MascotDrop>).detail; if (detail?.action === 'open') selectBubble(detail.id); };
    const hide = () => setOpen(false);
    window.addEventListener(MASCOT_DROP_EVENT, drop); window.addEventListener('np:hide-team-workspace', hide);
    return () => { window.removeEventListener(MASCOT_DROP_EVENT, drop); window.removeEventListener('np:hide-team-workspace', hide); };
  }, [signedIn, excluded, executionChild, memberId]);
  const [unread, setUnread] = useState(0);
  const lastToastId = useRef<string | null>(null);
  const [returning, setReturning] = useState(false);
  const [peek, setPeek] = useState(false);
  const [peekDismissed, setPeekDismissed] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([{ role: 'assistant', content: GREETING_NEW }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // lead form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const scrollRef = useRef<HTMLDivElement>(null);

  // Hide Sprout while the member is focused on a single website-builder task (brand
  // Rebuild or customizing the site). The builder signals this via a window event.
  const [builderFocus, setBuilderFocus] = useState(false);
  useEffect(() => {
    if (typeof document !== 'undefined') setBuilderFocus(document.body.dataset.builderFocus === '1');
    const onFocus = (e: Event) => setBuilderFocus(!!(e as CustomEvent).detail);
    window.addEventListener('np:builder-focus', onFocus as EventListener);
    return () => window.removeEventListener('np:builder-focus', onFocus as EventListener);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, showForm, submitted, open]);

  // Landing CTA reuses the single global concierge and existing demo-request form.
  useEffect(() => {
    const openDemoRequest = () => {
      setPeek(false);
      setPeekDismissed(true);
      setOpen(true);
      setShowForm(true);
    };
    window.addEventListener('ava:request-demo', openDemoRequest);
    return () => window.removeEventListener('ava:request-demo', openDemoRequest);
  }, []);

  // Detect new vs returning visitor. The greeting popup shows once per visit
  // (browser session) and never on phones, where it covers page content —
  // the launcher bubble alone is enough there.
  useEffect(() => {
    let isReturning = false;
    let alreadyPeeked = false;
    try {
      isReturning = !!localStorage.getItem(VISITOR_KEY);
      localStorage.setItem(VISITOR_KEY, String(Date.now()));
      alreadyPeeked = !!sessionStorage.getItem(PEEK_SESSION_KEY);
    } catch {
      // storage unavailable — treat as a new visitor
    }
    setReturning(isReturning);
    setMessages([{ role: 'assistant', content: isReturning ? GREETING_RETURNING : GREETING_NEW }]);
    // No auto-popping greeting bubble. The launcher stays visible and the chat
    // opens only when the user clicks it — opt-in, per the manual-control
    // philosophy (no on-load interruptions). `alreadyPeeked` is intentionally
    // left read above to preserve existing session bookkeeping.
    void alreadyPeeked;
  }, []);

  function openChat() {
    setPeek(false);
    setPeekDismissed(true);
    setOpen(true);
  }

  // Members: ?support=1 opens the team chat directly (used by email links).
  useEffect(() => {
    if (!signedIn) return;
    if (searchParams?.get('support') === '1') {
      setSupportMode('team');
      setOpen(true);
    }
  }, [signedIn, searchParams]);

  // Members: in-app "np:open-support" event (e.g. after an upgrade request) opens the team chat.
  useEffect(() => {
    if (!signedIn) return;
    const onOpen = (e: Event) => {
      const prefill = (e as CustomEvent).detail?.message as string | undefined;
      setSupportMode('team');
      setPeek(false);
      setPeekDismissed(true);
      setOpen(true);
      if (prefill) setInput(prefill);
    };
    window.addEventListener('np:open-support', onOpen);
    return () => window.removeEventListener('np:open-support', onOpen);
  }, [signedIn]);

  // Members: "np:open-ai-team" (Home card, workspace) opens the AI team chat on a given agent.
  useEffect(() => {
    if (!signedIn || agentsPage) return;
    const onOpen = (e: Event) => {
      const d = (e as CustomEvent).detail || {};
      setSupportMode('ava');
      const id = getAiAgent(d.agent).id;
      setTeamAgent(id);
      rememberAgent(id);
      setChatRequest(n => n + 1);
      setTeamDraft(typeof d.draft === 'string' ? d.draft : null);
      setPeek(false);
      setPeekDismissed(true);
      setOpen(true);
    };
    window.addEventListener('np:open-ai-team', onOpen);
    return () => window.removeEventListener('np:open-ai-team', onOpen);
  }, [signedIn, agentsPage, rememberAgent]);

  // Members: poll for unanswered teammate replies (badge + toast), 30s.
  useEffect(() => {
    if (!signedIn) return;
    let stop = false;
    const tick = async () => {
      try {
        const r = await fetch('/api/support/me/unread', { cache: 'no-store' });
        if (!r.ok) return;
        const d = await r.json();
        if (stop) return;
        const n = Number(d?.unread || 0);
        setUnread(n);
        // A live human thread (or unread teammate replies) means the bubble should open on the team chat.
        if (!open && (d?.status === 'active' || d?.status === 'waiting' || n > 0)) setSupportMode('team');
        const latestId: string | null = d?.latest?.id || null;
        if (n > 0 && latestId && latestId !== lastToastId.current && !open) {
          lastToastId.current = latestId;
          toast(`${d?.agentName || 'Support'} replied`, {
            description: String(d?.latest?.body || '').slice(0, 120),
            action: {
              label: 'Open',
              onClick: () => {
                setSupportMode('team');
                setOpen(true);
              },
            },
          });
        }
      } catch {
        // offline — try again next tick
      }
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [signedIn, open]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading || !supportProvider.canSend) return;
    const next = [...messages, { role: 'user' as const, content: trimmed }];
    setMessages(next);
    setInput('');
    setLoading(true);
    try {
      const res = await fetch('/api/concierge/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next, chatnodeConsent: supportProvider.consent }),
      });
      const data = await res.json();
      let reply: string = data?.reply || "Sorry, I didn't catch that — could you say it another way?";

      if (reply.includes(LEAD_TOKEN)) {
        reply = reply.replace(LEAD_TOKEN, '').trim();
        setShowForm(true);
      }
      setMessages((prev) => [...prev, { role: 'assistant', content: data.providerNotice ? `${data.providerNotice}\n\n${reply}` : reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: "Hmm, I couldn't reach my brain just now. Mind trying again?" },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function submitLead(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || !email.trim()) {
      setFormError('Please add your name and email.');
      return;
    }
    setFormLoading(true);
    try {
      const transcript = messages.map((m) => ({ role: m.role, content: m.content }));
      const res = await fetch('/api/concierge/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, honeypot, transcript, interest: 'Landing concierge chat' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data?.error || 'Something went wrong. Please try again.');
        setFormLoading(false);
        return;
      }
      setSubmitted(true);
      setShowForm(false);
    } catch {
      setFormError('Something went wrong. Please try again.');
    } finally {
      setFormLoading(false);
    }
  }

  // Sprout is a prospect-facing concierge; keep it out of the Admin Hub, where it
  // covers drawer footers and guide cards on small screens.
  if (pathname?.startsWith('/admin') || pathname?.startsWith('/fulfillment') || pathname?.startsWith('/support') || pathname?.startsWith('/onboarding')) return null;

  // One task at a time: hidden while the website builder is in Rebuild or editing mode.
  if (executionChild || (builderFocus && !signedIn) || (signedIn && teamChatHere)) return null;

  return (
    <MascotDragProvider><div data-concierge-widget="" data-member-agent={signedIn || undefined} data-chat-first={chatFirst || undefined} data-agent-docked={docked || undefined} data-multi-workspace={multiWorkspace || undefined} className="fixed bottom-5 right-5 z-[300] flex flex-col items-end">
      {/* Only cover the left pane for an isolated external headless browser session;
          for in-app tasks, keep [data-app-surface] live and uncovered so the user watches SpotlightCursor navigate directly! */}
      {docked && selectedExternalSession && <div data-agent-dock-preview className="overflow-y-auto bg-[#faf8f4]">
        <AgentMonitor key={previewAgent} userId={session?.user?.id || ''} agentId={previewAgent} executionId={selectedExternalSession.executionId} sessions={sessions} onAgent={id => { setPreviewAgent(id as AiAgent['id']); setTeamAgent(id as AiAgent['id']); }} onClose={() => setOpen(false)} />
      </div>}
      {docked && <button type="button" data-agent-dock-handle aria-label="Resize the agent panel" title="Drag to resize · browser keeps 55–75%" onPointerDown={startDockResize} onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setDockShare(s => { const next = clampBrowserShare(s + (e.key === 'ArrowLeft' ? -0.02 : 0.02)); try { localStorage.setItem(DOCK_SHARE_KEY, String(next)); } catch { /* ignore */ } return next; }); } }} className={`hidden md:flex ${dragging ? 'bg-[#23864f]/40' : 'bg-transparent hover:bg-[#23864f]/25'}`}><span className="h-10 w-1 rounded-full bg-[#9aa39c]" /></button>}
      <AnimatePresence>
        {(open || teamMounted) && signedIn && (
          <motion.div
            key="member-support"
            data-agent-chat-panel
            initial={reducedMotion ? false : { opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: open ? 1 : 0, y: open || reducedMotion ? 0 : 20, scale: open || reducedMotion ? 1 : 0.96 }}
            transition={{ duration: reducedMotion ? 0 : 0.2, ease: 'easeOut' }}
            aria-hidden={!open}
            data-chat-visible={open}
            className="fixed z-[80] flex flex-col overflow-hidden rounded-[24px] border border-[#e7e1d6] bg-[#faf8f4]"
            style={{ display: open ? 'flex' : 'none', boxShadow: '0 24px 70px -18px rgba(20,54,42,0.30)' }}
          >
            <TeamPanel
              key={session?.user?.id}
              userId={session?.user?.id || ''}
              firstName={firstName}
              pathname={pathname || '/'}
              initialMode={supportMode}
              initialAgent={teamAgent}
              initialDraft={teamDraft}
              externalPreview={docked}
              bubbleNavigation
              visible={open}
              chatRequest={chatRequest}
              onAgentChange={rememberAgent}
              onLayoutChange={updateWorkspaceLayout}
              onClose={() => {
                setOpen(false);
                setTeamDraft(null);
                toast('Chat hidden — any work continues. Reopen a teammate to return.');
              }}
              onModeChange={(m) => {
                setSupportMode(m);
                if (m === 'team') setUnread(0);
              }}
            />
          </motion.div>
        )}
        {open && !signedIn && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="mb-3 w-[calc(100vw-2.5rem)] max-w-[380px] overflow-hidden rounded-2xl border border-white/60 bg-white shadow-2xl"
            style={{ boxShadow: '0 20px 60px -12px rgba(11,16,46,0.45)' }}
          >
            {/* Header */}
            <div className="flex items-center gap-3 bg-forest px-4 py-3.5">
              <AgentAvatar agent={getAiAgent('sage')} size={40} />
              <div className="flex-1 leading-tight">
                <p className="text-sm font-semibold text-white">Sprout — NP Sprout</p>
                <p className="text-[11px] text-white/70">Your guide & team leader</p>
              </div>
              <button
                aria-label="Close chat"
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="h-[360px] space-y-3 overflow-y-auto bg-[#f3faf6] px-4 py-4">
              {messages.map((m, i) => (
                <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                  <div
                    className={
                      m.role === 'user'
                        ? 'max-w-[80%] rounded-2xl rounded-br-sm bg-[#23864f] px-3.5 py-2.5 text-sm text-white'
                        : 'max-w-[85%] rounded-2xl rounded-bl-sm border border-[#e3f4ea] bg-white px-3.5 py-2.5 text-sm text-[#14362a] shadow-sm'
                    }
                  >
                    <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-[#e3f4ea] bg-white px-3.5 py-2.5 text-sm text-[#23864f] shadow-sm">
                    <Loader2 className="h-4 w-4 animate-spin" /> Sprout is typing…
                  </div>
                </div>
              )}

              {/* Lead form */}
              {showForm && !submitted && (
                <form
                  onSubmit={submitLead}
                  className="rounded-2xl border border-[#a7dfc1] bg-white p-3.5 shadow-sm"
                >
                  <p className="mb-2.5 text-sm font-semibold text-[#14362a]">
                    Where should your Client Success Manager reach you to set up your free demo call?
                  </p>
                  {/* Honeypot */}
                  <input
                    type="text"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    className="hidden"
                    aria-hidden="true"
                  />
                  <div className="space-y-2">
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name"
                      className="w-full rounded-lg border border-[#e3f4ea] px-3 py-2 text-sm outline-none focus:border-[#23864f] focus:ring-1 focus:ring-[#23864f]"
                    />
                    <input
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      type="email"
                      placeholder="Email address"
                      className="w-full rounded-lg border border-[#e3f4ea] px-3 py-2 text-sm outline-none focus:border-[#23864f] focus:ring-1 focus:ring-[#23864f]"
                    />
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      type="tel"
                      placeholder="Phone number"
                      className="w-full rounded-lg border border-[#e3f4ea] px-3 py-2 text-sm outline-none focus:border-[#23864f] focus:ring-1 focus:ring-[#23864f]"
                    />
                  </div>
                  {formError && <p className="mt-2 text-xs text-red-500">{formError}</p>}
                  <button
                    type="submit"
                    disabled={formLoading}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-primary hover:bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
                  >
                    {formLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Book my free demo call
                  </button>
                  <p className="mt-2 text-center text-[11px] text-[#6b7194]">
                    It's free to start, nothing to pay yet.
                  </p>
                </form>
              )}

              {/* Success */}
              {submitted && (
                <div className="flex justify-start">
                  <div className="flex items-start gap-2 rounded-2xl border border-[#cfeede] bg-[#f0fbf5] px-3.5 py-3 text-sm text-[#1f7a4d] shadow-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" />
                    <span>
                      You're all set! One of our Client Success Managers will reach out shortly to set up
                      your free demo call and answer all your questions. Nothing to pay to get started, talk soon!
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Input */}
            <ChatnodeConsent state={supportProvider} />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex items-center gap-2 border-t border-[#eceef6] bg-white px-3 py-3"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about pricing, referrals, getting found…"
                className="flex-1 rounded-full border border-[#e3f4ea] bg-[#f3faf6] px-4 py-2.5 text-sm outline-none focus:border-[#23864f] focus:ring-1 focus:ring-[#23864f]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim() || !supportProvider.canSend}
                aria-label="Send message"
                className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary hover:bg-brand-700 text-white transition hover:opacity-95 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Greeting peek bubble */}
      <AnimatePresence>
        {peek && !open && !peekDismissed && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="mb-3 flex w-[calc(100vw-2.5rem)] max-w-[300px] items-start gap-2.5 rounded-2xl border border-white/60 bg-white px-3.5 py-3 shadow-2xl"
            style={{ boxShadow: '0 18px 44px -12px rgba(11,16,46,0.4)' }}
          >
            <AgentAvatar agent={getAiAgent('sage')} size={32} />
            <button
              type="button"
              onClick={openChat}
              className="flex-1 text-left"
            >
              <p className="text-sm leading-snug text-[#14362a]">
                {returning ? PEEK_RETURNING : PEEK_NEW}
              </p>
              <span className="mt-1 inline-block text-xs font-semibold text-[#14362a]">
                Chat with Sprout
              </span>
            </button>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => {
                setPeek(false);
                setPeekDismissed(true);
              }}
              className="-m-2.5 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-[#6b7194] transition hover:bg-[#e3f4ea] hover:text-[#14362a]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Member bubbles replace the launcher; visitor concierge stays unchanged. */}
      {signedIn ? !quietPage && <AgentRail key={memberId} userId={memberId} selected={previewAgent} open={open} sessions={sessions} unread={unread} onSelect={selectBubble} onSupport={() => { setSupportMode('team'); setOpen(true); }} /> : <motion.button
        data-agent-launcher
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => {
          setPeek(false);
          setPeekDismissed(true);
          setOpen((o) => !o);
        }}
        aria-label={open ? 'Close Sprout chat' : 'Chat with Sprout'}
        className={`relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border text-primary shadow-lift ${signedIn && !open ? 'border-[#c9d9cc] bg-[#dce5dc]' : 'border-line bg-white'}`}
      >
        {!open && unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
        <AnimatePresence mode="wait" initial={false}>
          {open ? (
            <motion.span key="x" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }}>
              <X className="h-6 w-6" />
            </motion.span>
          ) : (
            <motion.span key="chat" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} className="flex items-center justify-center">
              <AgentAvatar agent={getAiAgent('sage')} size={48} />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>}
    </div></MascotDragProvider>
  );
}
