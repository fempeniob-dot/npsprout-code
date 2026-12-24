'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Facebook, Globe, Instagram, Pause, Play, RefreshCw, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ACCENT, api, CHANNEL_LABEL, errorText, STATUS_LABEL, when, type ConversationDetail, type ConversationRow, type MessageRow } from './api';

const FILTERS = [
  { key: 'attention', label: 'Needs attention' },
  { key: 'open', label: 'Open' },
  { key: 'resolved', label: 'Resolved' },
  { key: '', label: 'All' },
] as const;

const STATUS_TONE: Record<string, string> = {
  urgent: 'bg-red-100 text-red-800', needs_human: 'bg-amber-100 text-amber-900', open: 'bg-emerald-100 text-emerald-800', resolved: 'bg-slate-100 text-slate-600',
};

function ChannelIcon({ kind }: { kind: ConversationRow['channel']['kind'] }) {
  const Icon = kind === 'facebook' ? Facebook : kind === 'instagram' ? Instagram : Globe;
  return <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-label={CHANNEL_LABEL[kind]} />;
}

const who = (c: Pick<ConversationRow, 'displayName' | 'externalUserId' | 'channel'>) =>
  c.displayName || (c.channel.kind === 'website' ? `Website visitor ${c.externalUserId.slice(-4)}` : `${CHANNEL_LABEL[c.channel.kind]} user ${c.externalUserId.slice(-4)}`);

/** Shared inbox: hand-offs and drafts across the website widget, Messenger and Instagram for one agent. */
export function InboxTab({ agentId, initialConversationId, onChanged }: { agentId: string; initialConversationId?: string; onChanged: () => void }) {
  const [filter, setFilter] = useState<string>(initialConversationId ? '' : 'attention');
  const [rows, setRows] = useState<ConversationRow[] | null>(null);
  const [selected, setSelected] = useState<string | null>(initialConversationId || null);

  const loadList = useCallback(async () => {
    try {
      const data = await api<{ conversations: ConversationRow[] }>(`/api/admin/brand-voice/agents/${agentId}/conversations${filter ? `?status=${filter}` : ''}`);
      setRows(data.conversations);
    } catch (error) {
      toast.error(errorText(error));
      setRows((prev) => prev ?? []);
    }
  }, [agentId, filter]);

  useEffect(() => {
    void loadList();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void loadList(); }, 10000);
    return () => window.clearInterval(timer);
  }, [loadList]);

  const changed = useCallback(() => { void loadList(); onChanged(); }, [loadList, onChanged]);

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      <section className="rounded-xl border bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-1 border-b p-2">
          {FILTERS.map((f) => (
            <button
              key={f.key || 'all'}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${filter === f.key ? 'text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              style={filter === f.key ? { backgroundColor: ACCENT } : undefined}
            >
              {f.label}
            </button>
          ))}
          <Button variant="ghost" size="icon-sm" className="ml-auto" onClick={() => void loadList()} aria-label="Refresh conversations">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
        <div className="max-h-[640px] overflow-y-auto">
          {rows === null && <p className="p-4 text-sm text-slate-500">Loading…</p>}
          {rows?.length === 0 && (
            <p className="p-4 text-sm text-slate-500">
              {filter === 'attention' ? 'Nothing needs a person right now.' : 'No conversations here yet.'}
            </p>
          )}
          {rows?.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelected(c.id)}
              className={`flex w-full flex-col gap-1 border-b px-3 py-3 text-left hover:bg-slate-50 ${selected === c.id ? 'bg-emerald-50/60' : ''}`}
            >
              <div className="flex items-center gap-2">
                <ChannelIcon kind={c.channel.kind} />
                <span className="truncate text-sm font-medium text-slate-900">{who(c)}</span>
                <span className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_TONE[c.status] || 'bg-slate-100'}`}>{STATUS_LABEL[c.status] || c.status}</span>
              </div>
              <p className="line-clamp-2 text-xs text-slate-600">{c.lastMessage ? `${c.lastMessage.role === 'contact' ? '' : c.lastMessage.role === 'bot' ? 'Agent: ' : 'Team: '}${c.lastMessage.content}` : '—'}</p>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span>{when(c.lastMessageAt)}</span>
                {c.drafts > 0 && <Badge variant="secondary" className="text-[10px]">{c.drafts} draft{c.drafts === 1 ? '' : 's'}</Badge>}
                {c.botPaused && <span>· bot paused</span>}
              </div>
            </button>
          ))}
        </div>
      </section>
      {selected ? (
        <Thread key={selected} conversationId={selected} onChanged={changed} />
      ) : (
        <section className="flex min-h-[320px] items-center justify-center rounded-xl border bg-white p-6 text-sm text-slate-500 shadow-sm">
          Pick a conversation to read it, approve drafts or reply.
        </section>
      )}
    </div>
  );
}

function Thread({ conversationId, onChanged }: { conversationId: string; onChanged: () => void }) {
  const [data, setData] = useState<ConversationDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  const load = useCallback(async () => {
    try {
      setData(await api<ConversationDetail>(`/api/admin/brand-voice/conversations/${conversationId}`));
    } catch (error) {
      const message = errorText(error);
      if (/not found/i.test(message)) setMissing(true);
      else toast.error(message);
    }
  }, [conversationId]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 10000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const count = data?.conversation.messages.length ?? 0;
    if (count !== lastCount.current) { lastCount.current = count; bottom.current?.scrollIntoView({ block: 'end' }); }
  }, [data]);

  async function act(key: string, json: Record<string, unknown>, success: string) {
    setBusy(key);
    try {
      await api(`/api/admin/brand-voice/conversations/${conversationId}`, { json });
      toast.success(success);
      if (json.action === 'reply') setReply('');
      onChanged();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(null);
      await load();
    }
  }

  if (missing) return <section className="rounded-xl border bg-white p-6 text-sm text-slate-500 shadow-sm">This conversation no longer exists.</section>;
  if (!data) return <section className="rounded-xl border bg-white p-6 text-sm text-slate-500 shadow-sm">Loading conversation…</section>;

  const c = data.conversation;
  const adminWindow = data.window.admin;
  const botWindow = data.window.bot;
  return (
    <section className="flex min-h-[560px] flex-col rounded-xl border bg-white shadow-sm">
      <header className="flex flex-wrap items-center gap-2 border-b p-3">
        <ChannelIcon kind={c.channel.kind} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{who(c)}</p>
          <p className="text-xs text-slate-500">{c.channel.name} · {CHANNEL_LABEL[c.channel.kind]}</p>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[c.status] || 'bg-slate-100'}`}>{STATUS_LABEL[c.status] || c.status}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          {c.botPaused ? (
            <Button size="sm" variant="outline" loading={busy === 'resume'} onClick={() => void act('resume', { action: 'resume' }, 'Bot resumed for this conversation')}>
              <Play className="mr-1 h-4 w-4" /> Hand back to bot
            </Button>
          ) : (
            <Button size="sm" variant="outline" loading={busy === 'pause'} onClick={() => void act('pause', { action: 'pause' }, 'Bot paused for this conversation')}>
              <Pause className="mr-1 h-4 w-4" /> Pause bot
            </Button>
          )}
          {c.status !== 'resolved' && (
            <Button size="sm" variant="outline" loading={busy === 'resolve'} onClick={() => void act('resolve', { action: 'resolve' }, 'Marked resolved')}>
              <CheckCircle2 className="mr-1 h-4 w-4" /> Resolve
            </Button>
          )}
        </div>
      </header>

      {c.status === 'urgent' && (
        <div className="flex items-start gap-2 border-b bg-red-50 px-4 py-2 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          Safety wording was detected. The person was pointed to 988 / 911. Please follow up personally as soon as possible.
        </div>
      )}
      {c.channel.status !== 'active' && (
        <div className="border-b bg-amber-50 px-4 py-2 text-sm text-amber-900">This channel is {c.channel.status === 'error' ? 'disconnected — reconnect it under Channels' : 'paused'}; sends may fail.</div>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-4" style={{ maxHeight: 520 }}>
        {c.messages.map((m) => <Message key={m.id} message={m} busy={busy} botWindowOk={botWindow.ok} onApprove={(content) => void act(`approve:${m.id}`, { action: 'approve', messageId: m.id, content }, m.role === 'bot' ? 'Reply sent' : 'Sent')} onDiscard={() => void act(`discard:${m.id}`, { action: 'discard', messageId: m.id }, 'Draft discarded')} />)}
        <div ref={bottom} />
      </div>

      <footer className="space-y-2 border-t p-3">
        {!adminWindow.ok ? (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">{adminWindow.reason}</p>
        ) : adminWindow.messagingType === 'MESSAGE_TAG' ? (
          <p className="rounded-md bg-sky-50 px-3 py-2 text-xs text-sky-900">Past 24 hours: your reply goes out with Meta&apos;s HUMAN_AGENT tag (allowed up to 7 days for replies typed by a person).</p>
        ) : null}
        <Textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder="Reply as the practice team…"
          rows={3}
          maxLength={4000}
          disabled={!adminWindow.ok}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && reply.trim()) void act('reply', { action: 'reply', text: reply }, 'Reply sent'); }}
        />
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-slate-500">Sending a reply yourself pauses the bot in this conversation.</p>
          <Button size="sm" loading={busy === 'reply'} disabled={!reply.trim() || !adminWindow.ok} onClick={() => void act('reply', { action: 'reply', text: reply }, 'Reply sent')} style={{ backgroundColor: ACCENT }}>
            <Send className="mr-1 h-4 w-4" /> Send
          </Button>
        </div>
      </footer>
    </section>
  );
}

function Message({ message: m, busy, botWindowOk, onApprove, onDiscard }: { message: MessageRow; busy: string | null; botWindowOk: boolean; onApprove: (content?: string) => void; onDiscard: () => void }) {
  const [draft, setDraft] = useState(m.content);
  const mine = m.role !== 'contact';
  const pending = m.role === 'bot' && (m.status === 'draft' || m.status === 'failed');
  const label = m.role === 'contact' ? 'Customer' : m.role === 'bot' ? 'Agent' : 'Team';
  const tone = m.status === 'discarded' ? 'border-dashed bg-white text-slate-400 line-through'
    : pending ? 'border-amber-300 bg-amber-50 text-slate-900'
    : m.status === 'failed' ? 'border-red-300 bg-red-50 text-slate-900'
    : mine ? 'border-emerald-200 bg-emerald-50 text-slate-900' : 'border-slate-200 bg-white text-slate-900';

  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`w-full max-w-[85%] rounded-xl border px-3 py-2 text-sm shadow-sm ${tone}`}>
        <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-500">
          <span className="font-medium">{label}</span>
          <span>{when(m.createdAt)}</span>
          {m.status === 'draft' && <Badge variant="outline" className="text-[10px]">Draft — not sent</Badge>}
          {m.status === 'failed' && <Badge variant="destructive" className="text-[10px]">Not delivered</Badge>}
          {m.status === 'discarded' && <span>discarded</span>}
        </div>
        {pending ? (
          <div className="space-y-2">
            <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={Math.min(8, Math.max(3, Math.ceil(draft.length / 70)))} maxLength={4000} className="bg-white" />
            {m.error && <p className="text-xs text-red-700">{m.error}</p>}
            {!botWindowOk && <p className="text-xs text-amber-900">Meta&apos;s 24-hour window has closed, so an AI draft can no longer be sent. Reply yourself if the HUMAN_AGENT tag is enabled.</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="xs" variant="ghost" loading={busy === `discard:${m.id}`} onClick={onDiscard}>
                <Trash2 className="mr-1 h-3.5 w-3.5" /> Discard
              </Button>
              <Button size="xs" loading={busy === `approve:${m.id}`} disabled={!draft.trim() || !botWindowOk} onClick={() => onApprove(draft !== m.content ? draft : undefined)} style={{ backgroundColor: ACCENT }}>
                <Send className="mr-1 h-3.5 w-3.5" /> {draft !== m.content ? 'Send edited reply' : m.status === 'failed' ? 'Retry send' : 'Approve & send'}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="whitespace-pre-wrap break-words">{m.content}</p>
            {m.error && m.status === 'failed' && <p className="mt-1 text-xs text-red-700">{m.error}</p>}
          </>
        )}
      </div>
    </div>
  );
}
