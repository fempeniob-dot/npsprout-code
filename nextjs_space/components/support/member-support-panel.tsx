'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ChatnodeConsent, useSupportProvider } from '@/components/support/chatnode-consent';
import { looksLikeTask } from '@/lib/support/ava-actions/registry';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, ExternalLink, FileText, Headset, HelpCircle, Loader2, MinusCircle, Send, Sparkles, Star, ThumbsDown, ThumbsUp, X } from 'lucide-react';

/** One step Sprout ran (or wants confirmed) in action mode. */
type AvaCard = {
  kind: 'action' | 'confirm' | 'ask';
  tool: string;
  label: string;
  status: 'done' | 'failed' | 'skipped' | 'ask' | 'pending' | 'cancelled';
  summary: string;
  navigate?: { path: string; label: string } | null;
  options?: string[];
  pendingId?: string;
  tier?: string;
  undoable?: boolean;
};

type AvaMsg = {
  role: 'user' | 'assistant';
  content: string;
  turnId?: string;
  link?: { path: string; label: string } | null;
  offerHuman?: boolean;
  feedback?: 'up' | 'down' | null;
  citations?: { title: string; url: string | null }[];
  cards?: AvaCard[];
};

const YES_RE = /^(yes|y|yes please|confirm|confirmed|go ahead|do it|ok|okay|sure|proceed|send|send it|send now|send email|send the email)[.!]?$/i;
const NO_RE = /^(no|n|cancel|stop|never mind|nevermind|don't|dont|skip)[.!]?$/i;

type Conversation = { id: string; status: 'waiting' | 'active' | 'closed'; subject: string; createdAt: string; claimedAt: string | null; closedAt: string | null; rating: number | null; agentName: string | null };
type TeamMsg = { id: string; senderType: 'member' | 'agent' | 'system'; senderName: string; body: string; createdAt: string };
type PastConversation = { id: string; subject: string; createdAt: string; closedAt: string | null; agentName: string | null; messages: TeamMsg[] };

/** Cached panel state so reopening the bubble, changing pages or a new tab shows history instantly (refreshed in the background). */
type PanelCache = { conv?: Conversation | null; msgs?: TeamMsg[]; history?: PastConversation[]; ava?: AvaMsg[] };
const CACHE_KEY = 'np-support-panel-v2';

function readCache(userId: string): PanelCache {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${CACHE_KEY}:${userId}`);
    return raw ? (JSON.parse(raw) as PanelCache) : {};
  } catch {
    return {};
  }
}

function writeCache(userId: string, patch: PanelCache) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${CACHE_KEY}:${userId}`, JSON.stringify({ ...readCache(userId), ...patch }));
  } catch {
    /* storage unavailable */
  }
}

type Suggestions = { chips: string[]; intro: string; withinHours: boolean; hoursLabel: string; awayMessage: string; slaMinutes: number };

export type SupportMode = 'ava' | 'team';

interface Props {
  userId: string;
  firstName: string;
  pathname: string;
  initialMode: SupportMode;
  onClose: () => void;
  onModeChange?: (mode: SupportMode) => void;
}

const INPUT_CLASS = 'flex-1 rounded-full border border-[#e3f4ea] bg-[#f3faf6] px-4 py-2.5 text-sm outline-none focus:border-[#23864f] focus:ring-1 focus:ring-[#23864f]';

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function handleTeamMessageKeyDown(event: KeyboardEvent<HTMLTextAreaElement>, send: () => Promise<void>) {
  if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
  event.preventDefault();
  if (!event.repeat) void send();
}

/** Signed-in member panel for the floating bubble: Sprout helper (knowledge base) + Team chat (humans). */
export default function MemberSupportPanel({ userId, firstName, pathname, initialMode, onClose, onModeChange }: Props) {
  const router = useRouter();
  const supportProvider = useSupportProvider();
  const [mode, setModeState] = useState<SupportMode>(initialMode);
  const [sugg, setSugg] = useState<Suggestions | null>(null);
  // Panel is only mounted after the member opens the bubble (never server-rendered), so the cache can seed state directly.
  const [cached] = useState<PanelCache>(() => readCache(userId));
  const [ava, setAva] = useState<AvaMsg[]>(() => cached.ava ?? []);
  const [avaInput, setAvaInput] = useState('');
  const [avaLoading, setAvaLoading] = useState(false);
  const [avaWorking, setAvaWorking] = useState(false);

  const [conv, setConv] = useState<Conversation | null | undefined>(() => cached.conv);
  const [msgs, setMsgs] = useState<TeamMsg[]>(() => cached.msgs ?? []);
  const [history, setHistory] = useState<PastConversation[]>(() => cached.history ?? []);
  const [typing, setTyping] = useState<string | null>(null);
  const [teamInput, setTeamInput] = useState('');
  const [sending, setSending] = useState(false);
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState('');
  const [rateNote, setRateNote] = useState('');
  const [ratingDone, setRatingDone] = useState(false);
  const [error, setError] = useState('');

  const scrollRef = useRef<HTMLDivElement>(null);
  const lastTypingPing = useRef(0);

  const setMode = useCallback(
    (m: SupportMode) => {
      setModeState(m);
      onModeChange?.(m);
    },
    [onModeChange],
  );

  useEffect(() => {
    fetch(`/api/support/suggestions?path=${encodeURIComponent(pathname)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setSugg(d))
      .catch(() => {});
  }, [pathname]);

  // Persist what the member has seen so reopening never resets the chat.
  useEffect(() => {
    writeCache(userId, { conv: conv === undefined ? undefined : conv, msgs, history, ava: ava.slice(-40) });
  }, [userId, conv, msgs, history, ava]);

  // Team chat: load (+ past conversations on demand) and 4s poll while in team mode.
  const loadTeam = useCallback(async (withHistory = false) => {
    try {
      const r = await fetch(withHistory ? '/api/support/me?history=1' : '/api/support/me');
      if (!r.ok) return;
      const d = await r.json();
      setConv(d.conversation ?? null);
      setMsgs(d.messages ?? []);
      setTyping(d.typing ?? null);
      if (Array.isArray(d.history)) setHistory(d.history);
    } catch {
      /* keep last state */
    }
  }, []);

  // Know about an existing thread (and past ones) as soon as the panel opens (even in Sprout mode),
  // so "Talk to a human" lands in the live conversation instead of a blank form.
  useEffect(() => {
    void loadTeam(true);
  }, [loadTeam]);

  // When the current thread gets closed, fold it into history.
  const convStatus = conv?.status;
  useEffect(() => {
    if (convStatus === 'closed') void loadTeam(true);
  }, [convStatus, loadTeam]);

  useEffect(() => {
    if (mode !== 'team') return;
    void loadTeam();
    const t = setInterval(() => void loadTeam(), 4000);
    return () => clearInterval(t);
  }, [mode, loadTeam]);

  // If the thread turns out to be open after the compose form was shown, switch to it.
  useEffect(() => {
    if (composing && conv && conv.status !== 'closed') setComposing(false);
  }, [composing, conv]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [ava, avaLoading, msgs, typing, mode, composing, conv]);

  const lastQuestion = [...ava].reverse().find((m) => m.role === 'user')?.content ?? '';

  function talkToHuman() {
    setError('');
    setMode('team');
    if (conv && conv.status !== 'closed') return;
    if (conv === undefined) {
      // Not loaded yet — fetch first, only compose when there is no open thread.
      void (async () => {
        try {
          const r = await fetch('/api/support/me?history=1');
          if (r.ok) {
            const d = await r.json();
            setConv(d.conversation ?? null);
            setMsgs(d.messages ?? []);
            setTyping(d.typing ?? null);
            if (Array.isArray(d.history)) setHistory(d.history);
            if (d.conversation && d.conversation.status !== 'closed') return;
          }
        } catch {
          /* fall through to compose */
        }
        setDraft(lastQuestion);
        setComposing(true);
      })();
      return;
    }
    setDraft(lastQuestion);
    setComposing(true);
  }

  /** The most recent confirm card that is still waiting on the user, if any. */
  function pendingConfirm(): { msgIndex: number; card: AvaCard } | null {
    for (let i = ava.length - 1; i >= 0; i--) {
      const cards = ava[i].cards || [];
      const c = cards.find((x) => x.kind === 'confirm' && x.status === 'pending' && x.pendingId);
      if (c) return { msgIndex: i, card: c };
      if (ava[i].role === 'user' && i < ava.length - 1) break; // a newer exchange exists
    }
    return null;
  }

  async function askAva(text: string) {
    const q = text.trim();
    if (!q || avaLoading || !supportProvider.canSend) return;
    // "yes" / "no" right after a Confirm card resolves that card.
    const pend = pendingConfirm();
    if (pend && (YES_RE.test(q) || NO_RE.test(q))) {
      setAvaInput('');
      await resolveConfirm(pend.msgIndex, pend.card.pendingId!, YES_RE.test(q), q);
      return;
    }
    const history = ava.map((m) => ({ role: m.role, content: [m.content, ...(m.cards || []).map(c => c.summary)].filter(Boolean).join('\n').slice(0, 1200) }));
    setAva((p) => [...p, { role: 'user', content: q }]);
    setAvaInput('');
    setAvaLoading(true);
    const lastAssistant = [...ava].reverse().find(m => m.role === 'assistant');
    const task = looksLikeTask(q) || !!lastAssistant?.cards?.some(c => c.tool.startsWith('email.') && ['ask', 'pending', 'failed'].includes(c.status));
    setAvaWorking(task);
    try {
      if (task) {
        const r = await fetch('/api/support/act', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: q, history, pageUrl: pathname }) });
        const d = await r.json();
        if (!r.ok) throw new Error(d?.error || 'failed');
        if (d.handled) {
          const cards: AvaCard[] = Array.isArray(d.cards) ? d.cards : [];
          setAva((p) => [...p.map(m => ({ ...m, cards: m.cards?.map(c => cards.some(n => n.tool === 'email.prepare' || n.tool === 'email.cancel') && c.tool.startsWith('email.') && c.status === 'pending' ? { ...c, status: 'cancelled' as const } : c) })), { role: 'assistant', content: typeof d.reply === 'string' ? d.reply : '', cards, feedback: null }]);
          return;
        }
        // The planner decided this is a question, not a task — answer it in helper mode.
      }
      setAvaWorking(false);
      const r = await fetch('/api/support/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q, history, pageUrl: pathname, chatnodeConsent: supportProvider.consent }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d?.error || 'failed');
      setAva((p) => [...p, { role: 'assistant', content: d.providerNotice ? `${d.providerNotice}\n\n${d.answer}` : d.answer, turnId: d.turnId, link: d.link ?? null, offerHuman: !!d.offerHuman, feedback: null, citations: Array.isArray(d.citations) ? d.citations : [] }]);
    } catch (e) {
      setAva((p) => [...p, { role: 'assistant', content: e instanceof Error && e.message !== 'failed' ? e.message : "I couldn't reach my help articles just now. Tap Talk to a human and a teammate will pick this up.", offerHuman: true }]);
    } finally {
      setAvaLoading(false);
      setAvaWorking(false);
    }
  }

  /** Confirm or cancel a pending step; the result arrives as a new Sprout message. */
  async function resolveConfirm(msgIndex: number, pendingId: string, approve: boolean, echo?: string) {
    if (avaLoading) return;
    setAva((p) => [
      ...p.map((m, j) => (j === msgIndex ? { ...m, cards: (m.cards || []).map((c) => (c.pendingId === pendingId ? { ...c, status: 'skipped', summary: `${c.summary}\nConfirmation submitted; see the result below.` } as AvaCard : c)) } : m)),
      { role: 'user', content: echo || (approve ? 'Confirm' : 'Cancel') },
    ]);
    setAvaLoading(true);
    setAvaWorking(approve);
    try {
      const r = await fetch('/api/support/act', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(approve ? { confirm: pendingId, pageUrl: pathname } : { cancel: pendingId, pageUrl: pathname }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d?.error || 'failed');
      setAva((p) => [...p, { role: 'assistant', content: typeof d.reply === 'string' ? d.reply : '', cards: Array.isArray(d.cards) ? d.cards : [], feedback: null }]);
    } catch (e) {
      setAva((p) => [...p, { role: 'assistant', content: e instanceof Error && e.message !== 'failed' ? e.message : 'I could not confirm the result. Check outreach history before trying another send.', offerHuman: true }]);
    } finally {
      setAvaLoading(false);
      setAvaWorking(false);
    }
  }

  async function feedback(i: number, f: 'up' | 'down') {
    const m = ava[i];
    if (!m?.turnId) return;
    setAva((p) => p.map((x, j) => (j === i ? { ...x, feedback: f, offerHuman: x.offerHuman || f === 'down' } : x)));
    await fetch('/api/support/ask/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ turnId: m.turnId, feedback: f }) }).catch(() => {});
  }

  function openLink(path: string) {
    onClose();
    router.push(path);
  }

  async function startConversation() {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError('');
    try {
      const transcript = ava.slice(-6).map((m) => ({ role: m.role, content: m.content }));
      const r = await fetch('/api/support/me', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'start', body: text, pageUrl: pathname, avaTranscript: transcript }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d?.error || 'Could not send');
      setComposing(false);
      setDraft('');
      setRatingDone(false);
      await loadTeam(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send');
    } finally {
      setSending(false);
    }
  }

  async function sendTeam() {
    const text = teamInput.trim();
    if (!text || sending) return;
    setSending(true);
    setError('');
    try {
      const r = await fetch('/api/support/me', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'message', body: text }) });
      const d = await r.json();
      if (!r.ok) {
        if (d?.closed) await loadTeam();
        throw new Error(d?.error || 'Could not send');
      }
      setTeamInput('');
      setMsgs((p) => (p.some((m) => m.id === d.message.id) ? p : [...p, d.message]));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send');
    } finally {
      setSending(false);
    }
  }

  function pingTyping() {
    const now = Date.now();
    if (now - lastTypingPing.current < 3000) return;
    lastTypingPing.current = now;
    fetch('/api/support/me', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'typing' }) }).catch(() => {});
  }

  async function rate(stars: number) {
    await fetch('/api/support/me', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'rate', rating: stars, note: rateNote }) }).catch(() => {});
    setRatingDone(true);
    setConv((c) => (c ? { ...c, rating: stars } : c));
  }

  const statusPill = (() => {
    if (!conv || composing) return null;
    if (conv.status === 'waiting') return { text: 'Waiting for a teammate', cls: 'bg-amber-100 text-amber-800' };
    if (conv.status === 'active') return { text: `${conv.agentName ?? 'A teammate'} is helping`, cls: 'bg-emerald-100 text-emerald-800' };
    return { text: 'Closed', cls: 'bg-slate-200 text-slate-700' };
  })();

  const isTeam = mode === 'team';
  const showCompose = isTeam && (composing || conv === null);
  const showRating = isTeam && !composing && conv?.status === 'closed' && (conv.rating === null && !ratingDone);

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 bg-gradient-to-r from-[#14362a] to-[#1c6d41] px-4 py-3.5">
        {isTeam ? (
          <button type="button" aria-label="Back to Sprout" onClick={() => setMode('ava')} className="-ml-1 rounded-full p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white">
            <ArrowLeft className="h-4 w-4" />
          </button>
        ) : (
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
        )}
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-semibold text-white">{isTeam ? 'Support team' : 'Sprout · Help'}</p>
          {isTeam && statusPill ? (
            <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusPill.cls}`}>{statusPill.text}</span>
          ) : (
            <p className="text-[11px] text-white/70">{isTeam ? 'Real people, in the app' : 'Answers from our help articles'}</p>
          )}
        </div>
        {!isTeam && (
          <button type="button" onClick={talkToHuman} className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25">
            <Headset className="h-3.5 w-3.5" /> Talk to a human
          </button>
        )}
        <button aria-label="Close chat" onClick={onClose} className="rounded-full p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#f3faf6] px-4 py-4 sm:h-[400px] sm:flex-none">
        {!isTeam && (
          <>
            <Bubble>
              Hi{firstName ? ` ${firstName}` : ''}! {sugg?.intro ?? 'Ask me how anything in NP Collaborator works, or tap Talk to a human and a teammate will jump in.'}
            </Bubble>
            {ava.length === 0 && sugg && (
              <div className="flex flex-wrap gap-2">
                {sugg.chips.map((c) => (
                  <button key={c} type="button" disabled={!supportProvider.canSend} onClick={() => (c.endsWith('…') ? setAvaInput(c.replace(/…$/, '')) : askAva(c))} className="rounded-full border border-[#a7dfc1] bg-white px-3 py-1.5 text-xs font-medium text-[#185636] transition hover:border-[#23864f] hover:bg-[#e3f4ea]">
                    {c}
                  </button>
                ))}
              </div>
            )}
            {ava.map((m, i) =>
              m.role === 'user' ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-[#23864f] px-3.5 py-2.5 text-sm text-white">
                    <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                  </div>
                </div>
              ) : (
                <div key={i} className="flex justify-start">
                  <div className="max-w-[88%] rounded-2xl rounded-bl-sm border border-[#e3f4ea] bg-white px-3.5 py-2.5 text-sm text-[#14362a] shadow-sm">
                    {m.content && <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>}
                    {!!m.cards?.length && (
                      <div className={`space-y-2 ${m.content ? 'mt-2' : ''}`}>
                        {m.cards.map((c, ci) => (
                          <div key={ci} className={`rounded-xl border px-3 py-2 ${c.status === 'failed' ? 'border-rose-200 bg-rose-50' : c.kind === 'confirm' && c.status === 'pending' ? 'border-amber-200 bg-amber-50' : 'border-[#d2efdf] bg-[#f3faf6]'}`}>
                            <div className="flex items-start gap-2">
                              {c.status === 'done' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" /> : c.status === 'failed' ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" /> : c.status === 'ask' ? <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#185636]" /> : c.status === 'pending' ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /> : <MinusCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#6b7194]" />}
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7194]">{c.kind === 'confirm' && c.status === 'pending' ? `Confirm · ${c.label}` : c.label}</p>
                                <p className="whitespace-pre-wrap leading-relaxed">{c.summary}</p>
                                {c.kind === 'confirm' && c.status === 'pending' && c.pendingId && (
                                  <div className="mt-2 flex items-center gap-2">
                                    <button type="button" onClick={() => resolveConfirm(i, c.pendingId!, true)} disabled={avaLoading} className="rounded-full bg-[#23864f] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50">Confirm</button>
                                    <button type="button" onClick={() => resolveConfirm(i, c.pendingId!, false)} disabled={avaLoading} className="text-xs font-medium text-[#6b7194] underline-offset-2 hover:underline disabled:opacity-50">Cancel</button>
                                    <span className="ml-auto text-[11px] text-[#6b7194]">{c.tier === 'cost' ? 'Uses credits' : c.tier === 'send' ? 'Sends a message' : 'Cannot be undone'}</span>
                                  </div>
                                )}
                                {c.status === 'ask' && !!c.options?.length && (
                                  <div className="mt-2 flex flex-wrap gap-1.5">
                                    {c.options.map((o) => (
                                      <button key={o} type="button" disabled={avaLoading} onClick={() => askAva(o)} className="rounded-full border border-[#a7dfc1] bg-white px-2.5 py-1 text-xs font-medium text-[#185636] hover:bg-[#e3f4ea]">{o}</button>
                                    ))}
                                  </div>
                                )}
                                {(c.navigate || c.undoable) && (
                                  <div className="mt-2 flex items-center gap-3">
                                    {c.navigate && (
                                      <button type="button" onClick={() => openLink(c.navigate!.path)} className="inline-flex items-center gap-1 rounded-full bg-[#23864f] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95">
                                        {c.navigate.label} <ArrowRight className="h-3 w-3" />
                                      </button>
                                    )}
                                    {c.undoable && i === ava.length - 1 && (
                                      <button type="button" disabled={avaLoading} onClick={() => askAva('Undo that')} className="text-xs font-medium text-[#185636] underline-offset-2 hover:underline disabled:opacity-50">Undo</button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {m.link && (
                      <button type="button" onClick={() => openLink(m.link!.path)} className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#23864f] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95">
                        {m.link.label} <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                    {!!m.citations?.length && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-[#6b7194]">Sources:</span>
                        {m.citations.map((c, ci) =>
                          c.url ? (
                            <a key={ci} href={c.url} target="_blank" rel="noopener noreferrer" title={c.url} className="inline-flex max-w-[200px] items-center gap-1 rounded-full bg-[#e3f4ea] px-2 py-0.5 text-[11px] font-medium text-[#185636] hover:bg-[#e3f4ea]">
                              <span className="truncate">{c.title}</span> <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : (
                            <span key={ci} className="inline-flex max-w-[200px] items-center gap-1 rounded-full bg-[#eceef6] px-2 py-0.5 text-[11px] text-[#4a506f]">
                              <FileText className="h-3 w-3 shrink-0" /> <span className="truncate">{c.title}</span>
                            </span>
                          ),
                        )}
                      </div>
                    )}
                    {m.turnId && (
                      <div className="mt-2 flex items-center gap-1 border-t border-[#d2efdf] pt-2">
                        <span className="mr-1 text-[11px] text-[#6b7194]">Helpful?</span>
                        <button type="button" aria-label="Helpful" onClick={() => feedback(i, 'up')} className={`rounded-full p-1 ${m.feedback === 'up' ? 'bg-emerald-100 text-emerald-700' : 'text-[#6b7194] hover:bg-[#e3f4ea]'}`}>
                          <ThumbsUp className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" aria-label="Not helpful" onClick={() => feedback(i, 'down')} className={`rounded-full p-1 ${m.feedback === 'down' ? 'bg-rose-100 text-rose-700' : 'text-[#6b7194] hover:bg-[#e3f4ea]'}`}>
                          <ThumbsDown className="h-3.5 w-3.5" />
                        </button>
                        {m.offerHuman && (
                          <button type="button" onClick={talkToHuman} className="ml-auto inline-flex items-center gap-1 rounded-full border border-[#a7dfc1] px-2.5 py-1 text-[11px] font-semibold text-[#185636] hover:bg-[#e3f4ea]">
                            <Headset className="h-3 w-3" /> Talk to a human
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ),
            )}
            {avaLoading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-[#e3f4ea] bg-white px-3.5 py-2.5 text-sm text-[#23864f] shadow-sm">
                  <Loader2 className="h-4 w-4 animate-spin" /> {avaWorking ? 'Sprout is working on it…' : 'Sprout is looking that up…'}
                </div>
              </div>
            )}
          </>
        )}

        {isTeam && conv === undefined && !composing && (
          <div className="flex items-center gap-2 text-sm text-[#23864f]">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </div>
        )}

        {isTeam && conv !== undefined && (history.length > 0 || (composing && conv?.status === 'closed')) && (
          <>
            {[...history, ...(composing && conv?.status === 'closed' ? [{ ...conv, messages: msgs }] : [])].map((h) => (
              <div key={h.id} className="space-y-3">
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-wide text-[#6b7194]">
                  <span className="h-px flex-1 bg-[#e3f4ea]" />
                  <span className="max-w-[70%] truncate">{dateLabel(h.createdAt)}{h.agentName ? ` · ${h.agentName}` : ''}</span>
                  <span className="h-px flex-1 bg-[#e3f4ea]" />
                </div>
                {h.messages.map((m) => renderTeamMsg(m, true))}
                <p className="text-center text-[10px] text-[#6b7194]">Conversation closed{h.closedAt ? ` · ${dateLabel(h.closedAt)}` : ''}</p>
              </div>
            ))}
            {(conv || composing) && (
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-wide text-[#6b7194]">
                <span className="h-px flex-1 bg-[#e3f4ea]" />
                <span>{conv && !composing ? dateLabel(conv.createdAt) : 'New conversation'}</span>
                <span className="h-px flex-1 bg-[#e3f4ea]" />
              </div>
            )}
          </>
        )}

        {showCompose && (
          <div className="rounded-2xl border border-[#a7dfc1] bg-white p-3.5 shadow-sm">
            <p className="text-sm font-semibold text-[#14362a]">What are you stuck on?</p>
            <p className="mt-0.5 text-xs text-[#6b7194]">
              {sugg?.withinHours ? `We usually reply within ${sugg.slaMinutes} minutes.` : sugg?.awayMessage ?? 'A teammate will reply as soon as possible.'}
              {sugg && !sugg.withinHours ? ` Office hours: ${sugg.hoursLabel}.` : ''}
            </p>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => handleTeamMessageKeyDown(e, startConversation)}
              rows={4}
              autoFocus
              placeholder="Tell us what happened and where"
              className="mt-2.5 w-full rounded-lg border border-[#e3f4ea] px-3 py-2 text-sm outline-none focus:border-[#23864f] focus:ring-1 focus:ring-[#23864f]"
            />
            {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
            <button type="button" disabled={sending || !draft.trim()} onClick={startConversation} className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#23864f] to-[#1c6d41] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send to the team
            </button>
            {ava.length > 0 && <p className="mt-2 text-center text-[11px] text-[#6b7194]">Your chat with Sprout is attached so you don&apos;t repeat yourself.</p>}
          </div>
        )}

        {isTeam && conv && !composing && (
          <>
            {msgs.map((m) => renderTeamMsg(m, false))}
            {typing && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm border border-[#e3f4ea] bg-white px-3.5 py-2 text-xs text-[#23864f] shadow-sm">{typing} is typing…</div>
              </div>
            )}
            {showRating && (
              <div className="rounded-2xl border border-[#a7dfc1] bg-white p-3.5 text-center shadow-sm">
                <p className="text-sm font-semibold text-[#14362a]">How did we do?</p>
                <div className="mt-2 flex justify-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button key={s} type="button" aria-label={`${s} star${s > 1 ? 's' : ''}`} onClick={() => rate(s)} className="rounded-full p-1 text-amber-400 hover:scale-110">
                      <Star className="h-6 w-6" />
                    </button>
                  ))}
                </div>
                <input value={rateNote} onChange={(e) => setRateNote(e.target.value)} placeholder="Anything to add? (optional)" className="mt-2 w-full rounded-lg border border-[#e3f4ea] px-3 py-1.5 text-xs outline-none focus:border-[#23864f]" />
              </div>
            )}
            {conv.status === 'closed' && (conv.rating !== null || ratingDone) && <p className="text-center text-xs text-emerald-700">Thanks for the rating!</p>}
            {conv.status === 'closed' && (
              <button type="button" onClick={() => { setDraft(''); setComposing(true); setError(''); }} className="mx-auto block rounded-full border border-[#a7dfc1] bg-white px-4 py-2 text-xs font-semibold text-[#185636] hover:bg-[#e3f4ea]">
                Start a new conversation
              </button>
            )}
          </>
        )}
      </div>

      {/* Input */}
      {!isTeam && <ChatnodeConsent state={supportProvider} />}
      {!isTeam && (
        <form onSubmit={(e) => { e.preventDefault(); askAva(avaInput); }} className="flex items-center gap-2 border-t border-[#eceef6] bg-white px-3 py-3">
          <input value={avaInput} onChange={(e) => setAvaInput(e.target.value)} placeholder="Ask Sprout to do a task or answer a question…" className={INPUT_CLASS} />
          <SendButton disabled={avaLoading || !avaInput.trim() || !supportProvider.canSend} />
        </form>
      )}
      {isTeam && conv && conv.status !== 'closed' && !composing && (
        <form onSubmit={(e) => { e.preventDefault(); sendTeam(); }} className="border-t border-[#eceef6] bg-white px-3 py-3">
          {error && <p className="mb-1 px-1 text-xs text-red-500">{error}</p>}
          <div className="flex items-center gap-2">
            <textarea value={teamInput} onChange={(e) => { setTeamInput(e.target.value); pingTyping(); }} onKeyDown={(e) => handleTeamMessageKeyDown(e, sendTeam)} rows={1} placeholder="Write a message…" className={`${INPUT_CLASS} min-w-0 resize-none`} />
            <SendButton disabled={sending || !teamInput.trim()} />
          </div>
        </form>
      )}
    </div>
  );
}

function renderTeamMsg(m: TeamMsg, past: boolean) {
  const dim = past ? ' opacity-80' : '';
  if (m.senderType === 'system') {
    return <p key={m.id} className={`px-4 text-center text-[11px] leading-snug text-[#6b7194]${dim}`}>{m.body}</p>;
  }
  if (m.senderType === 'member') {
    return (
      <div key={m.id} className={`flex justify-end${dim}`}>
        <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-[#23864f] px-3.5 py-2.5 text-sm text-white">
          <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
          <p className="mt-1 text-right text-[10px] text-white/70">{timeLabel(m.createdAt)}</p>
        </div>
      </div>
    );
  }
  return (
    <div key={m.id} className={`flex justify-start${dim}`}>
      <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-[#e3f4ea] bg-white px-3.5 py-2.5 text-sm text-[#14362a] shadow-sm">
        <p className="mb-0.5 text-[11px] font-semibold text-[#23864f]">{m.senderName}</p>
        <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
        <p className="mt-1 text-[10px] text-[#6b7194]">{timeLabel(m.createdAt)}</p>
      </div>
    </div>
  );
}

function Bubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex justify-start">
      <div className="max-w-[88%] rounded-2xl rounded-bl-sm border border-[#e3f4ea] bg-white px-3.5 py-2.5 text-sm text-[#14362a] shadow-sm">
        <p className="leading-relaxed">{children}</p>
      </div>
    </div>
  );
}

function SendButton({ disabled }: { disabled: boolean }) {
  return (
    <button type="submit" disabled={disabled} aria-label="Send message" className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#23864f] to-[#1c6d41] text-white transition hover:opacity-95 disabled:opacity-50">
      <Send className="h-4 w-4" />
    </button>
  );
}
