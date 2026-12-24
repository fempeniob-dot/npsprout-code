'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, BookOpen, ChevronDown, ChevronUp, Loader2, Lock, MessageSquareText, Send, Sparkles, StickyNote, UserRoundCheck, X, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ageLabel, pageLabel, type ListRow } from '@/components/support/support-inbox-client';

const API = '/api/support/agent';
const POLL_MS = 4_000;

export type Me = { id: string; name: string; email: string; isAdmin: boolean };
export type AgentInfo = { id: string; name: string; email: string; isAdmin: boolean; lastSeenAt: string | null; state: 'online' | 'away' | 'offline'; activeCount: number };

type Msg = { id: string; senderId: string | null; senderType: 'member' | 'agent' | 'system'; senderName: string; senderInitials: string; body: string; isInternalNote: boolean; createdAt: string };
type Detail = ListRow & { avaTranscript: { role: string; content: string }[]; ratingNote: string | null };
type Suggestion = { draft: string; basis: { type: 'article' | 'source'; title: string; url: string | null; kind?: string }[]; coverage: 'high' | 'low' | 'none'; question: string };
type Article = { id: string; title: string; category: string; body: string; relatedPath: string | null };

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

type Props = {
  id: string;
  me: Me;
  agents: AgentInfo[];
  snippets: string[];
  slaMinutes: number;
  initialRow: ListRow | null;
  onBack: () => void;
  onChanged: () => void;
  /** Admin board embeds the reader inside its own card (no phone overlay). */
  embedded?: boolean;
};

export function ConversationReader({ id, me, agents, snippets, initialRow, onBack, onChanged, embedded }: Props) {
  const [conv, setConv] = useState<Detail | null>(initialRow ? { ...initialRow, avaTranscript: [], ratingNote: null } : null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [canReply, setCanReply] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState('');
  const [mode, setMode] = useState<'reply' | 'note'>('reply');
  const [sending, setSending] = useState(false);
  const [showAva, setShowAva] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [articleOpen, setArticleOpen] = useState(false);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const typingAt = useRef(0);
  const lastId = useRef<string | null>(null);

  const fetchDetail = useCallback(async (incremental: boolean) => {
    const after = incremental && lastId.current ? `?after=${encodeURIComponent(lastId.current)}` : '';
    const res = await fetch(`${API}/${id}${after}`, { cache: 'no-store' });
    if (!res.ok) {
      if (res.status === 404) { toast.error('That conversation is gone'); onBack(); }
      return;
    }
    const j = await res.json();
    setConv(j.conversation);
    setCanReply(!!j.canReply);
    const rows: Msg[] = j.messages || [];
    if (incremental && lastId.current) {
      if (rows.length) {
        setMessages((prev) => {
          const known = new Set(prev.map((m) => m.id));
          return [...prev, ...rows.filter((m) => !known.has(m.id))];
        });
        lastId.current = rows[rows.length - 1].id;
      }
    } else {
      setMessages(rows);
      if (rows.length) lastId.current = rows[rows.length - 1].id;
    }
    setLoaded(true);
  }, [id, onBack]);

  useEffect(() => {
    lastId.current = null;
    setLoaded(false);
    void fetchDetail(false).catch(() => {});
    const t = setInterval(() => { if (document.visibilityState === 'visible') void fetchDetail(true).catch(() => {}); }, POLL_MS);
    return () => clearInterval(t);
  }, [fetchDetail]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loaded]);

  // Phone: hide the page behind the reader (same trick as the outreach inbox).
  useEffect(() => {
    if (embedded) return;
    document.body.setAttribute('data-support-reader', 'open');
    return () => document.body.removeAttribute('data-support-reader');
  }, [embedded]);

  const post = useCallback(async (payload: Record<string, unknown>) => {
    const res = await fetch(`${API}/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j?.error || 'Something went wrong');
    return j;
  }, [id]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const j = await post({ action: mode === 'note' ? 'note' : 'message', body: text });
      if (j?.message) {
        setMessages((prev) => (prev.some((m) => m.id === j.message.id) ? prev : [...prev, j.message]));
        lastId.current = j.message.id;
      }
      setDraft('');
      if (mode === 'note') setMode('reply');
      await fetchDetail(false);
      onChanged();
    } catch (e: any) {
      toast.error(e?.message || 'Could not send');
      void fetchDetail(false);
      onChanged();
    } finally { setSending(false); }
  };

  const suggest = async () => {
    if (suggesting) return;
    setSuggesting(true);
    try {
      const j = (await post({ action: 'draft' })) as Suggestion;
      setSuggestion(j);
    } catch (e: any) {
      toast.error(e?.message || 'Could not write a draft');
    } finally { setSuggesting(false); }
  };

  const useSuggestion = () => {
    if (!suggestion) return;
    setMode('reply');
    setDraft((d) => (d.trim() ? `${d.trimEnd()}\n\n${suggestion.draft}` : suggestion.draft));
    setSuggestion(null);
  };

  const onDraftChange = (v: string) => {
    setDraft(v);
    if (mode === 'reply' && Date.now() - typingAt.current > 3000 && conv?.status === 'active') {
      typingAt.current = Date.now();
      void post({ action: 'typing' }).catch(() => {});
    }
  };

  const act = async (payload: Record<string, unknown>, okMsg?: string) => {
    try {
      const j = await post(payload);
      if (okMsg) toast.success(okMsg);
      await fetchDetail(false);
      onChanged();
      return j;
    } catch (e: any) {
      toast.error(e?.message || 'Something went wrong');
      void fetchDetail(false);
      onChanged();
      return null;
    }
  };

  const status = conv?.status;
  const mineOrAdmin = !!conv && (conv.assigneeId === me.id || me.isAdmin);
  const canWrite = status === 'waiting' || (status === 'active' && mineOrAdmin) || (status === 'closed' && mineOrAdmin && mode === 'note');
  const lockedBy = status === 'active' && !mineOrAdmin ? conv?.agentName : null;
  const otherAgents = useMemo(() => agents.filter((a) => a.id !== me.id), [agents, me.id]);
  const memberQuestion = useMemo(() => messages.find((m) => m.senderType === 'member')?.body || conv?.subject || '', [messages, conv]);
  const lastAgentAnswer = useMemo(() => [...messages].reverse().find((m) => m.senderType === 'agent' && !m.isInternalNote)?.body || '', [messages]);

  const shell = embedded
    ? 'flex h-[70vh] min-h-[480px] flex-col overflow-hidden rounded-xl bg-white shadow-sm'
    : 'fixed inset-0 z-[60] flex flex-col bg-white lg:static lg:z-auto lg:h-[calc(100vh-11rem)] lg:min-h-[520px] lg:overflow-hidden lg:rounded-xl lg:shadow-sm';

  return (
    <div className={shell} data-support-reader-root="">
      {/* Header */}
      <div className="flex items-center gap-2.5 border-b border-[#181e25]/10 px-3 py-2.5 sm:px-4">
        <button type="button" onClick={onBack} aria-label="Back to the list" className="-ml-1 rounded-full p-1.5 text-[#181e25]/70 hover:bg-[#f6f3ee] lg:hidden"><ArrowLeft className="h-5 w-5" /></button>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#23864f]/10 text-xs font-semibold text-[#1c6d41]">{conv?.member.initials || '…'}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-[#181e25]">{conv?.member.name || 'Loading…'}</span>
            {status && <StatusPill status={status} agentName={conv?.agentName || null} mine={conv?.assigneeId === me.id} />}
          </div>
          <div className="truncate text-xs text-[#181e25]/55">
            {conv?.member.practice ? `${conv.member.practice} · ` : ''}{conv?.member.plan ? `${conv.member.plan} plan` : ''}{conv?.pageUrl ? ` · asked from ${pageLabel(conv.pageUrl)}` : ''}
          </div>
        </div>
        {conv && status !== 'closed' && (
          <div className="flex shrink-0 items-center gap-1">
            {(status === 'waiting' || mineOrAdmin) && otherAgents.length > 0 && (
              <Button type="button" size="sm" variant="outline" className="h-8 gap-1 border-[#181e25]/15 px-2 text-xs" onClick={() => setHandoffOpen(true)} title="Hand off to a teammate">
                <UserRoundCheck className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Hand off</span>
              </Button>
            )}
            {(status === 'waiting' || mineOrAdmin) && (
              <Button type="button" size="sm" variant="outline" className="h-8 gap-1 border-[#181e25]/15 px-2 text-xs" onClick={() => setCloseOpen(true)}>
                <X className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Close</span>
              </Button>
            )}
          </div>
        )}
        {conv && status === 'closed' && mineOrAdmin && (
          <Button type="button" size="sm" variant="outline" className="h-8 border-[#181e25]/15 px-2 text-xs" onClick={() => act({ action: 'reopen' }, 'Reopened')}>Reopen</Button>
        )}
        {!embedded && <button type="button" onClick={onBack} aria-label="Close reader" className="hidden rounded-full p-1.5 text-[#181e25]/60 hover:bg-[#f6f3ee] lg:block"><X className="h-4 w-4" /></button>}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#f3faf6] px-3 py-3 sm:px-4">
        {conv && conv.avaTranscript.length > 0 && (
          <div className="rounded-xl border border-[#e3f4ea] bg-white">
            <button type="button" onClick={() => setShowAva((v) => !v)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-[#1c6d41]">
              <Sparkles className="h-3.5 w-3.5" /> What Sprout already told them ({conv.avaTranscript.length} messages)
              {showAva ? <ChevronUp className="ml-auto h-3.5 w-3.5" /> : <ChevronDown className="ml-auto h-3.5 w-3.5" />}
            </button>
            {showAva && (
              <div className="space-y-1.5 border-t border-[#e3f4ea] px-3 py-2">
                {conv.avaTranscript.map((t, i) => (
                  <p key={i} className="text-xs text-[#181e25]/75"><span className="font-semibold text-[#181e25]">{t.role === 'user' ? 'Member' : 'Sprout'}:</span> {t.content}</p>
                ))}
              </div>
            )}
          </div>
        )}
        {!loaded && <div className="flex items-center gap-2 text-sm text-[#23864f]"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>}
        {messages.map((m) => {
          if (m.senderType === 'system') return <p key={m.id} className="text-center text-[11px] text-[#181e25]/50">{m.body}</p>;
          if (m.isInternalNote) {
            return (
              <div key={m.id} className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800"><StickyNote className="h-3 w-3" /> Internal note · {m.senderName} · {fmtTime(m.createdAt)}</div>
                <p className="whitespace-pre-wrap">{m.body}</p>
              </div>
            );
          }
          const mine = m.senderType === 'agent';
          return (
            <div key={m.id} className={mine ? 'flex justify-end' : 'flex items-end gap-2'}>
              {!mine && <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#23864f]/10 text-[10px] font-semibold text-[#1c6d41]">{m.senderInitials}</span>}
              <div className={mine ? 'max-w-[85%] rounded-2xl rounded-br-sm bg-[#23864f] px-3.5 py-2 text-sm text-white' : 'max-w-[85%] rounded-2xl rounded-bl-sm border border-[#e3f4ea] bg-white px-3.5 py-2 text-sm text-[#14362a] shadow-sm'}>
                <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                <p className={`mt-0.5 text-[10px] ${mine ? 'text-white/70' : 'text-[#181e25]/45'}`}>{mine && m.senderId !== me.id ? `${m.senderName} · ` : ''}{fmtTime(m.createdAt)}</p>
              </div>
            </div>
          );
        })}
        {conv?.memberTyping && <p className="text-xs italic text-[#23864f]">{conv.member.name.split(' ')[0]} is typing…</p>}
        {conv?.status === 'closed' && conv.rating != null && (
          <div className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm">
            <span className="text-amber-500">{'★'.repeat(conv.rating)}{'☆'.repeat(5 - conv.rating)}</span>
            {conv.ratingNote && <p className="mt-1 text-xs text-[#181e25]/70">“{conv.ratingNote}”</p>}
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-[#181e25]/10 bg-white px-3 py-2.5 sm:px-4">
        {lockedBy ? (
          <p className="flex items-center gap-2 py-1 text-sm text-[#181e25]/65"><Lock className="h-4 w-4" /> {lockedBy} is handling this one.{me.isAdmin ? '' : ' Ask them to hand it off if you need to step in.'}</p>
        ) : status === 'closed' && !mineOrAdmin ? (
          <p className="py-1 text-sm text-[#181e25]/65">This chat is closed.</p>
        ) : (
          <>
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <div className="flex rounded-md bg-[#f6f3ee] p-0.5 text-xs">
                <button type="button" onClick={() => setMode('reply')} className={`rounded px-2 py-1 font-medium ${mode === 'reply' ? 'bg-white text-[#181e25] shadow-sm' : 'text-[#181e25]/60'}`} disabled={status === 'closed'}>Reply</button>
                <button type="button" onClick={() => setMode('note')} className={`rounded px-2 py-1 font-medium ${mode === 'note' ? 'bg-amber-100 text-amber-900 shadow-sm' : 'text-[#181e25]/60'}`}>Internal note</button>
              </div>
              {mode === 'reply' && snippets.length > 0 && (
                <Popover>
                  <PopoverTrigger asChild>
                    <button type="button" className="inline-flex items-center gap-1 rounded-md border border-[#181e25]/15 px-2 py-1 text-xs text-[#181e25]/75 hover:bg-[#f6f3ee]"><Zap className="h-3 w-3" /> Quick reply</button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-80 p-1.5">
                    {snippets.map((s, i) => (
                      <button key={i} type="button" onClick={() => setDraft((d) => (d ? `${d}\n${s}` : s))} className="block w-full rounded px-2 py-1.5 text-left text-xs text-[#181e25]/85 hover:bg-[#f6f3ee]">{s}</button>
                    ))}
                  </PopoverContent>
                </Popover>
              )}
              {mode === 'reply' && (
                <button type="button" onClick={() => setArticleOpen(true)} className="inline-flex items-center gap-1 rounded-md border border-[#181e25]/15 px-2 py-1 text-xs text-[#181e25]/75 hover:bg-[#f6f3ee]"><BookOpen className="h-3 w-3" /> Insert article</button>
              )}
              {mode === 'reply' && status !== 'closed' && (
                <button type="button" onClick={suggest} disabled={suggesting} className="inline-flex items-center gap-1 rounded-md border border-[#23864f]/30 bg-[#23864f]/5 px-2 py-1 text-xs font-medium text-[#23864f] hover:bg-[#23864f]/10 disabled:opacity-60">
                  {suggesting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />} {suggesting ? 'Writing a draft…' : 'Suggest reply'}
                </button>
              )}
              {status === 'waiting' && mode === 'reply' && <span className="ml-auto text-[11px] text-[#181e25]/55">Sending makes this chat yours</span>}
            </div>
            {suggestion && mode === 'reply' && (
              <div className="mb-2 rounded-xl border border-[#23864f]/25 bg-[#23864f]/5 p-3 text-sm">
                <div className="mb-1 flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-[#23864f]" />
                  <span className="text-xs font-semibold text-[#23864f]">Suggested reply</span>
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${suggestion.coverage === 'high' ? 'bg-emerald-100 text-emerald-800' : suggestion.coverage === 'low' ? 'bg-amber-100 text-amber-800' : 'bg-[#181e25]/10 text-[#181e25]/70'}`}>
                    {suggestion.coverage === 'high' ? 'Grounded in your knowledge base' : suggestion.coverage === 'low' ? 'Partly covered — check before sending' : 'Nothing in the knowledge base — asks for details'}
                  </span>
                  <button type="button" onClick={() => setSuggestion(null)} className="ml-auto rounded p-0.5 text-[#181e25]/50 hover:bg-white hover:text-[#181e25]" aria-label="Dismiss suggestion"><X className="h-3.5 w-3.5" /></button>
                </div>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#181e25]/90">{suggestion.draft}</p>
                {suggestion.basis.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <span className="text-[10px] uppercase tracking-wide text-[#181e25]/50">Based on</span>
                    {suggestion.basis.map((b, i) => (
                      <span key={i} className="inline-flex items-center gap-1 rounded-full border border-[#181e25]/10 bg-white px-2 py-0.5 text-[11px] text-[#181e25]/75">
                        {b.type === 'article' ? <BookOpen className="h-3 w-3" /> : <MessageSquareText className="h-3 w-3" />}
                        {b.url && b.type === 'source' ? <a href={b.url} target="_blank" rel="noreferrer" className="hover:underline">{b.title}</a> : b.title}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-2 flex gap-2">
                  <Button type="button" size="sm" onClick={useSuggestion} className="h-7 bg-[#23864f] px-3 text-xs hover:bg-[#1c6d41]">Use this draft</Button>
                  <Button type="button" size="sm" variant="outline" onClick={suggest} disabled={suggesting} className="h-7 px-3 text-xs">{suggesting ? 'Writing…' : 'Try again'}</Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setSuggestion(null)} className="h-7 px-3 text-xs">Dismiss</Button>
                </div>
              </div>
            )}
            <div className="flex items-end gap-2">
              <Textarea
                value={draft}
                onChange={(e) => onDraftChange(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
                placeholder={mode === 'note' ? 'Private note — the member never sees this' : `Reply to ${conv?.member.name.split(' ')[0] || 'the member'}… (Enter to send, Shift+Enter for a new line)`}
                rows={2}
                disabled={!canWrite && mode === 'reply'}
                className={`min-h-[44px] flex-1 resize-none text-sm ${mode === 'note' ? 'border-amber-300 bg-amber-50' : ''}`}
              />
              <Button type="button" onClick={send} disabled={sending || !draft.trim() || (!canWrite && mode === 'reply')} className={`h-11 w-11 shrink-0 p-0 ${mode === 'note' ? 'bg-amber-500 hover:bg-amber-600' : 'bg-[#23864f] hover:bg-[#1c6d41]'}`} aria-label={mode === 'note' ? 'Save note' : 'Send reply'}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === 'note' ? <StickyNote className="h-4 w-4" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </>
        )}
      </div>

      <ArticlePicker open={articleOpen} onClose={() => setArticleOpen(false)} onPick={(a) => { setDraft((d) => `${d ? `${d}\n\n` : ''}${a.body.trim()}${a.relatedPath ? `\n\nHere's the page: ${a.relatedPath}` : ''}`); setArticleOpen(false); }} />

      <HandoffDialog open={handoffOpen} agents={otherAgents} onClose={() => setHandoffOpen(false)} onConfirm={async (toAgentId, note) => { setHandoffOpen(false); await act({ action: 'handoff', toAgentId, note }, 'Handed off'); }} />

      <CloseDialog
        open={closeOpen}
        question={memberQuestion}
        answer={lastAgentAnswer}
        onClose={() => setCloseOpen(false)}
        onConfirm={async (article) => {
          setCloseOpen(false);
          const j = await act({ action: 'close', ...(article ? { article } : {}) }, article ? 'Closed — draft article saved for the admin' : 'Closed');
          if (j) onBack();
        }}
      />
    </div>
  );
}

export function StatusPill({ status, agentName, mine }: { status: 'waiting' | 'active' | 'closed'; agentName: string | null; mine?: boolean }) {
  if (status === 'waiting') return <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">Waiting</span>;
  if (status === 'closed') return <span className="rounded-full bg-[#181e25]/5 px-2 py-0.5 text-[11px] font-medium text-[#181e25]/60">Closed</span>;
  return <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-900">{mine ? 'Yours' : agentName || 'Active'}</span>;
}

function ArticlePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (a: Article) => void }) {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Article[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const r = await fetch(`${API}/articles?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
        const j = await r.json();
        setRows(j.articles || []);
      } catch { setRows([]); } finally { setBusy(false); }
    }, 200);
    return () => clearTimeout(t);
  }, [q, open]);
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Insert an article</DialogTitle><DialogDescription>Pastes the answer into your reply so everyone answers the same way. Edit before sending.</DialogDescription></DialogHeader>
        <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the knowledge base…" />
        <div className="max-h-72 space-y-1 overflow-y-auto">
          {busy && rows.length === 0 && <p className="px-1 py-2 text-xs text-[#181e25]/55">Searching…</p>}
          {!busy && rows.length === 0 && <p className="px-1 py-2 text-xs text-[#181e25]/55">No article matches. The admin can add one from Admin Hub → Support.</p>}
          {rows.map((a) => (
            <button key={a.id} type="button" onClick={() => onPick(a)} className="block w-full rounded-lg border border-[#181e25]/10 px-3 py-2 text-left hover:bg-[#f6f3ee]">
              <div className="text-sm font-medium text-[#181e25]">{a.title}</div>
              <div className="line-clamp-2 text-xs text-[#181e25]/65">{a.body}</div>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function HandoffDialog({ open, agents, onClose, onConfirm }: { open: boolean; agents: AgentInfo[]; onClose: () => void; onConfirm: (toAgentId: string, note: string) => void }) {
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => { if (open) { setTo(agents.find((a) => a.state === 'online')?.id || agents[0]?.id || ''); setNote(''); } }, [open, agents]);
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Hand off to a teammate</DialogTitle><DialogDescription>They take over right away; the member sees “… is now helping you.”</DialogDescription></DialogHeader>
        <div className="space-y-2">
          {agents.map((a) => (
            <label key={a.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 ${to === a.id ? 'border-[#23864f] bg-[#23864f]/5' : 'border-[#181e25]/10'}`}>
              <input type="radio" name="handoff" checked={to === a.id} onChange={() => setTo(a.id)} className="accent-[#23864f]" />
              <span className={`h-2 w-2 rounded-full ${a.state === 'online' ? 'bg-emerald-500' : a.state === 'away' ? 'bg-amber-400' : 'bg-[#181e25]/25'}`} />
              <span className="text-sm text-[#181e25]">{a.name}{a.isAdmin ? ' (admin)' : ''}</span>
              <span className="ml-auto text-xs text-[#181e25]/55">{a.state}{a.activeCount ? ` · ${a.activeCount} active` : ''}</span>
            </label>
          ))}
        </div>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Optional note for them (internal)" className="text-sm" />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="button" disabled={!to} className="bg-[#23864f] hover:bg-[#1c6d41]" onClick={() => onConfirm(to, note)}>Hand off</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CloseDialog({ open, question, answer, onClose, onConfirm }: { open: boolean; question: string; answer: string; onClose: () => void; onConfirm: (article: { title: string; body: string; category: string } | null) => void }) {
  const [makeArticle, setMakeArticle] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  useEffect(() => {
    if (open) { setMakeArticle(false); setTitle(question.slice(0, 100)); setBody(answer); }
  }, [open, question, answer]);
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Close this chat?</DialogTitle><DialogDescription>The member gets a thank-you and a rating prompt. They can start a new chat any time.</DialogDescription></DialogHeader>
        {answer && (
          <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#181e25]/10 px-3 py-2 text-sm">
            <input type="checkbox" checked={makeArticle} onChange={(e) => setMakeArticle(e.target.checked)} className="mt-0.5 accent-[#23864f]" />
            <span><span className="font-medium text-[#181e25]">Turn this into an article</span><br /><span className="text-xs text-[#181e25]/65">Saves a draft from the question and your answer. The admin reviews and publishes it so Sprout can answer next time.</span></span>
          </label>
        )}
        {makeArticle && (
          <div className="space-y-2">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Article title" />
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} className="text-sm" placeholder="The answer" />
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Keep open</Button>
          <Button type="button" className="bg-[#23864f] hover:bg-[#1c6d41]" onClick={() => onConfirm(makeArticle && title.trim() && body.trim() ? { title: title.trim(), body: body.trim(), category: 'troubleshooting' } : null)}>
            <MessageSquareText className="mr-1.5 h-4 w-4" /> Close chat
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
