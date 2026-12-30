'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Inbox as InboxIcon,
  Mail,
  Search,
  Copy,
  Check,
  Archive,
  ArchiveRestore,
  CornerUpLeft,
  Send,
  RefreshCw,
  Paperclip,
  X,
  CircleDot,
  Phone,
  StickyNote,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';
import MessagesView from './messages-view';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  NpMailbox,
  NpMessage,
  Inquiry,
  InquiryStage,
  STAGES,
  STAGE_LABEL,
  STAGE_COLOR,
  ACCENT,
  ACCENT_HOVER,
  INK,
  fmt,
  initials,
} from './types';

type Filter = 'all' | 'unread' | 'archived';
type Tab = 'messages' | 'inbox' | 'inquiries';

export default function NpInboxClient() {
  const [tab, setTab] = useState<Tab>('inbox');
  const [mailbox, setMailbox] = useState<NpMailbox | null>(null);
  const [messages, setMessages] = useState<NpMessage[]>([]);
  const [inquiryCounts, setInquiryCounts] = useState<Record<string, number>>({});
  const [inquiryTotal, setInquiryTotal] = useState(0);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<NpMessage | null>(null);
  const [copied, setCopied] = useState(false);
  const [smsUnread, setSmsUnread] = useState(0);
  const [messagesKey, setMessagesKey] = useState(0);

  // Inquiries (kanban)
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [inqLoading, setInqLoading] = useState(false);
  const [openInquiry, setOpenInquiry] = useState<Inquiry | null>(null);

  const deepLinkDone = useRef(false);

  const loadInbox = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ filter, q });
      const res = await fetch(`/api/np-inbox?${sp.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      setMailbox(data.mailbox ?? null);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      setInquiryCounts(data.inquiryCounts || {});
      setInquiryTotal(data.inquiryTotal || 0);
    } catch {
      toast.error('Could not load your inbox.');
    } finally {
      setLoading(false);
    }
  }, [filter, q]);

  const loadInquiries = useCallback(async () => {
    setInqLoading(true);
    try {
      const res = await fetch('/api/np-inbox/inquiries', { cache: 'no-store' });
      const data = await res.json();
      setInquiries(Array.isArray(data.items) ? data.items : []);
      setInquiryCounts(data.counts || {});
      setInquiryTotal((data.items || []).length);
    } catch {
      toast.error('Could not load inquiries.');
    } finally {
      setInqLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  useEffect(() => {
    if (tab === 'inquiries') loadInquiries();
  }, [tab, loadInquiries]);

  // Deep links: ?tab=inquiries | ?msg=<id> | ?inquiry=<id>
  useEffect(() => {
    if (deepLinkDone.current) return;
    deepLinkDone.current = true;
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get('tab');
    if (t === 'inquiries') setTab('inquiries');
    if (t === 'messages' || sp.get('thread')) setTab('messages');
    const msg = sp.get('msg');
    if (msg) {
      setTab('inbox');
      void openMessage(msg);
    }
    const inq = sp.get('inquiry');
    if (inq) {
      setTab('inquiries');
      void openInquiryById(inq);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openMessage = useCallback(
    async (id: string) => {
      setSelectedId(id);
      setSelected(null);
      try {
        const res = await fetch(`/api/np-inbox/${id}`, { cache: 'no-store' });
        if (!res.ok) throw new Error();
        const data = await res.json();
        setSelected(data.message);
        setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, readAt: m.readAt || new Date().toISOString() } : m)));
      } catch {
        toast.error('Could not open that message.');
      }
    },
    [],
  );

  const openInquiryById = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/np-inbox/inquiries/${id}`, { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setOpenInquiry(data.item);
    } catch {
      toast.error('Could not open that inquiry.');
    }
  }, []);

  const copyAddress = () => {
    if (!mailbox?.address) return;
    navigator.clipboard.writeText(mailbox.address);
    setCopied(true);
    toast.success('Email address copied');
    setTimeout(() => setCopied(false), 1500);
  };

  const unreadCount = useMemo(() => messages.filter((m) => !m.readAt && !m.archivedAt).length, [messages]);

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 md:px-6">
      {/* Header */}
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: INK }}>
            Inbox
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Text conversations, emails and website inquiries for your practice, all in one place.
          </p>
        </div>
        <MailboxPill mailbox={mailbox} copied={copied} onCopy={copyAddress} />
      </div>

      {/* Tabs */}
      <div className="mb-4 flex items-center gap-1 border-b">
        <TabButton active={tab === 'messages'} onClick={() => setTab('messages')} icon={<MessageSquare className="h-4 w-4" />} label="Messages" count={smsUnread} />
        <TabButton active={tab === 'inbox'} onClick={() => setTab('inbox')} icon={<Mail className="h-4 w-4" />} label="Emails" count={unreadCount} />
        <TabButton
          active={tab === 'inquiries'}
          onClick={() => setTab('inquiries')}
          icon={<InboxIcon className="h-4 w-4" />}
          label="Inquiries"
          count={inquiryCounts['new'] || 0}
        />
        <div className="ml-auto">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => (tab === 'inbox' ? loadInbox() : tab === 'inquiries' ? loadInquiries() : setMessagesKey((k) => k + 1))}
            className="gap-1.5 text-muted-foreground"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        </div>
      </div>

      {tab === 'messages' ? (
        <MessagesView key={messagesKey} onUnread={setSmsUnread} />
      ) : tab === 'inbox' ? (
        <InboxView
          mailbox={mailbox}
          messages={messages}
          loading={loading}
          filter={filter}
          setFilter={setFilter}
          q={q}
          setQ={setQ}
          onSearch={loadInbox}
          selectedId={selectedId}
          selected={selected}
          onOpen={openMessage}
          onClose={() => {
            setSelectedId(null);
            setSelected(null);
          }}
          reload={loadInbox}
          setMessages={setMessages}
          setSelected={setSelected}
        />
      ) : (
        <InquiriesView
          inquiries={inquiries}
          counts={inquiryCounts}
          loading={inqLoading}
          mailbox={mailbox}
          open={openInquiry}
          onOpen={setOpenInquiry}
          reload={loadInquiries}
        />
      )}
    </div>
  );
}

function MailboxPill({ mailbox, copied, onCopy }: { mailbox: NpMailbox | null; copied: boolean; onCopy: () => void }) {
  if (!mailbox || !mailbox.address) {
    return (
      <div className="rounded-lg border border-dashed bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        Your practice email is being set up.
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2 shadow-sm">
      <span
        className="inline-flex h-2 w-2 shrink-0 rounded-full"
        style={{ background: mailbox.live ? '#047857' : '#f59e0b' }}
        title={mailbox.live ? 'Receiving email' : 'Activating'}
      />
      <div className="leading-tight">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Your practice email</div>
        <div className="font-mono text-sm font-medium" style={{ color: INK }}>
          {mailbox.address}
        </div>
      </div>
      <button
        onClick={onCopy}
        className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md border text-muted-foreground transition hover:bg-muted"
        title="Copy address"
      >
        {copied ? <Check className="h-3.5 w-3.5" style={{ color: '#047857' }} /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  count: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative -mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
        active ? 'text-[color:var(--ink)]' : 'border-transparent text-muted-foreground hover:text-foreground'
      }`}
      style={active ? { borderColor: ACCENT, color: INK } : { borderColor: 'transparent' }}
    >
      {icon}
      {label}
      {count > 0 && (
        <span
          className="inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white"
          style={{ background: ACCENT }}
        >
          {count}
        </span>
      )}
    </button>
  );
}

/* ----------------------------- INBOX ----------------------------- */

function InboxView(props: {
  mailbox: NpMailbox | null;
  messages: NpMessage[];
  loading: boolean;
  filter: Filter;
  setFilter: (f: Filter) => void;
  q: string;
  setQ: (s: string) => void;
  onSearch: () => void;
  selectedId: string | null;
  selected: NpMessage | null;
  onOpen: (id: string) => void;
  onClose: () => void;
  reload: () => void;
  setMessages: React.Dispatch<React.SetStateAction<NpMessage[]>>;
  setSelected: React.Dispatch<React.SetStateAction<NpMessage | null>>;
}) {
  const { messages, loading, filter, setFilter, q, setQ, onSearch, selectedId, selected, onOpen, onClose, reload, setMessages, setSelected } =
    props;

  const filters: Filter[] = ['all', 'unread', 'archived'];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(320px,380px)_1fr]">
      {/* List column */}
      <div className="flex flex-col rounded-xl border bg-white">
        <div className="border-b p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onSearch()}
              placeholder="Search email"
              className="pl-8"
            />
          </div>
          <div className="mt-2 flex gap-1">
            {filters.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition ${
                  filter === f ? 'text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
                style={filter === f ? { background: ACCENT } : undefined}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <div className="max-h-[calc(100vh-280px)] min-h-[300px] overflow-y-auto">
          {loading ? (
            <div className="space-y-2 p-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : messages.length === 0 ? (
            <EmptyInbox filter={filter} mailbox={props.mailbox} />
          ) : (
            <ul className="divide-y">
              {messages.map((m) => {
                const unread = !m.readAt && !m.archivedAt;
                return (
                  <li key={m.id}>
                    <button
                      onClick={() => onOpen(m.id)}
                      className={`flex w-full items-start gap-3 px-3 py-3 text-left transition hover:bg-muted/50 ${
                        selectedId === m.id ? 'bg-[color:var(--accent-soft)]' : ''
                      }`}
                      style={selectedId === m.id ? { background: '#ecf8f1' } : undefined}
                    >
                      <div
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                        style={{ background: unread ? ACCENT : '#94a3b8' }}
                      >
                        {initials(m.fromName, m.fromEmail)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`truncate text-sm ${unread ? 'font-semibold' : 'font-medium'}`} style={{ color: INK }}>
                            {m.fromName || m.fromEmail}
                          </span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">{fmt(m.receivedAt)}</span>
                        </div>
                        <div className={`truncate text-sm ${unread ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>
                          {m.subject || '(no subject)'}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">{m.snippet}</div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        {unread && <span className="h-2 w-2 rounded-full" style={{ background: ACCENT }} />}
                        {m.repliedAt && <CornerUpLeft className="h-3 w-3 text-muted-foreground" />}
                        {m.attachmentCount > 0 && <Paperclip className="h-3 w-3 text-muted-foreground" />}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Reading column */}
      <div className="rounded-xl border bg-white">
        {!selectedId ? (
          <div className="flex h-full min-h-[400px] flex-col items-center justify-center p-8 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
              <Mail className="h-7 w-7 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium" style={{ color: INK }}>
              Select a message to read
            </p>
            <p className="mt-1 max-w-xs text-xs text-muted-foreground">
              Replies are sent from your practice email so clients always see a consistent address.
            </p>
          </div>
        ) : (
          <MessageReader
            key={selectedId}
            message={selected}
            mailbox={props.mailbox}
            onClose={onClose}
            onChanged={(patch) => {
              setMessages((prev) => prev.map((m) => (m.id === selectedId ? { ...m, ...patch } : m)));
              setSelected((s) => (s ? { ...s, ...patch } : s));
            }}
            reload={reload}
          />
        )}
      </div>
    </div>
  );
}

function EmptyInbox({ filter, mailbox }: { filter: Filter; mailbox: NpMailbox | null }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <InboxIcon className="mb-3 h-8 w-8 text-muted-foreground" />
      <p className="text-sm font-medium" style={{ color: INK }}>
        {filter === 'archived' ? 'No archived email' : filter === 'unread' ? 'No unread email' : 'No email yet'}
      </p>
      <p className="mt-1 max-w-[240px] text-xs text-muted-foreground">
        {mailbox?.address
          ? `Messages sent to ${mailbox.address} will appear here.`
          : 'Your practice email is being set up. Messages will appear here once it is ready.'}
      </p>
    </div>
  );
}

function MessageReader({
  message,
  mailbox,
  onClose,
  onChanged,
  reload,
}: {
  message: NpMessage | null;
  mailbox: NpMailbox | null;
  onClose: () => void;
  onChanged: (patch: Partial<NpMessage>) => void;
  reload: () => void;
}) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!message) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const toggleArchive = async () => {
    setBusy(true);
    const archived = !message.archivedAt;
    try {
      const res = await fetch(`/api/np-inbox/${message.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived }),
      });
      if (!res.ok) throw new Error();
      onChanged({ archivedAt: archived ? new Date().toISOString() : null });
      toast.success(archived ? 'Archived' : 'Moved to inbox');
      reload();
    } catch {
      toast.error('Could not update the message.');
    } finally {
      setBusy(false);
    }
  };

  const markUnread = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/np-inbox/${message.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ read: false }),
      });
      if (!res.ok) throw new Error();
      onChanged({ readAt: null });
      toast.success('Marked as unread');
      reload();
    } catch {
      toast.error('Could not update the message.');
    } finally {
      setBusy(false);
    }
  };

  const sendReply = async () => {
    const text = replyText.trim();
    if (!text) return;
    setSending(true);
    try {
      const res = await fetch(`/api/np-inbox/${message.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send');
      toast.success('Reply sent');
      setReplyText('');
      setReplyOpen(false);
      onChanged({ repliedAt: new Date().toISOString(), readAt: new Date().toISOString() });
      reload();
    } catch (e: any) {
      toast.error(e.message || 'Could not send your reply.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* toolbar */}
      <div className="flex items-center justify-between gap-2 border-b p-3">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => setReplyOpen((v) => !v)}>
            <CornerUpLeft className="h-4 w-4" /> Reply
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={toggleArchive} disabled={busy}>
            {message.archivedAt ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
            {message.archivedAt ? 'Unarchive' : 'Archive'}
          </Button>
          <Button variant="ghost" size="sm" onClick={markUnread} disabled={busy}>
            Mark unread
          </Button>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* header */}
      <div className="border-b p-4">
        <h2 className="text-lg font-semibold" style={{ color: INK }}>
          {message.subject || '(no subject)'}
        </h2>
        <div className="mt-2 flex items-center gap-3">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold text-white"
            style={{ background: ACCENT }}
          >
            {initials(message.fromName, message.fromEmail)}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium" style={{ color: INK }}>
              {message.fromName || message.fromEmail}
              <span className="ml-1 font-normal text-muted-foreground">&lt;{message.fromEmail}&gt;</span>
            </div>
            <div className="text-xs text-muted-foreground">
              to {message.toAddress} · {new Date(message.receivedAt).toLocaleString('en-US')}
            </div>
          </div>
        </div>
      </div>

      {/* body */}
      <div className="flex-1 overflow-y-auto p-4">
        {message.html ? (
          <iframe
            title="Email content"
            className="h-[460px] w-full rounded-md border"
            sandbox=""
            srcDoc={message.html}
          />
        ) : (
          <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-foreground">{message.body}</pre>
        )}
      </div>

      {/* reply box */}
      {replyOpen && (
        <div className="border-t bg-muted/30 p-4">
          <div className="mb-2 text-xs text-muted-foreground">
            Replying to <span className="font-medium">{message.fromEmail}</span>
            {mailbox?.address && (
              <>
                {' '}from <span className="font-mono font-medium" style={{ color: INK }}>{mailbox.address}</span>
              </>
            )}
          </div>
          <Textarea
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Write your reply…"
            rows={5}
            className="bg-white"
          />
          <div className="mt-2 flex items-center justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setReplyOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              data-agent-send onClick={sendReply}
              disabled={sending || !replyText.trim()}
              className="gap-1.5 text-white"
              style={{ background: ACCENT }}
              onMouseEnter={(e) => (e.currentTarget.style.background = ACCENT_HOVER)}
              onMouseLeave={(e) => (e.currentTarget.style.background = ACCENT)}
            >
              <Send className="h-4 w-4" /> {sending ? 'Sending…' : 'Send reply'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* --------------------------- INQUIRIES --------------------------- */

function InquiriesView({
  inquiries,
  counts,
  loading,
  mailbox,
  open,
  onOpen,
  reload,
}: {
  inquiries: Inquiry[];
  counts: Record<string, number>;
  loading: boolean;
  mailbox: NpMailbox | null;
  open: Inquiry | null;
  onOpen: (i: Inquiry | null) => void;
  reload: () => void;
}) {
  const byStage = useMemo(() => {
    const map: Record<InquiryStage, Inquiry[]> = { new: [], contacted: [], scheduled: [], closed: [], archived: [] };
    for (const i of inquiries) map[i.stage]?.push(i);
    return map;
  }, [inquiries]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {STAGES.map((s) => (
          <Skeleton key={s} className="h-64 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (inquiries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border bg-white px-6 py-20 text-center">
        <InboxIcon className="mb-3 h-9 w-9 text-muted-foreground" />
        <p className="text-sm font-medium" style={{ color: INK }}>
          No inquiries yet
        </p>
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">
          When someone fills out the “Contact us” form on your website, their message shows up here as a ticket you can
          track and reply to.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {STAGES.map((stage) => (
          <div key={stage} className="flex w-[280px] shrink-0 flex-col rounded-xl border bg-muted/30">
            <div className="flex items-center justify-between border-b bg-white px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: STAGE_COLOR[stage] }} />
                <span className="text-sm font-semibold" style={{ color: INK }}>
                  {STAGE_LABEL[stage]}
                </span>
              </div>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {byStage[stage].length}
              </span>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-2" style={{ maxHeight: 'calc(100vh - 300px)' }}>
              {byStage[stage].length === 0 ? (
                <div className="px-2 py-6 text-center text-xs text-muted-foreground">Nothing here</div>
              ) : (
                byStage[stage].map((inq) => <InquiryCard key={inq.id} inquiry={inq} onClick={() => onOpen(inq)} />)
              )}
            </div>
          </div>
        ))}
      </div>

      {open && (
        <InquiryDrawer
          inquiry={open}
          mailbox={mailbox}
          onClose={() => onOpen(null)}
          onUpdated={(it) => {
            onOpen(it);
            reload();
          }}
        />
      )}
    </>
  );
}

function InquiryCard({ inquiry, onClick }: { inquiry: Inquiry; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full rounded-lg border bg-white p-3 text-left shadow-sm transition hover:shadow-md"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm font-semibold" style={{ color: INK }}>
          {inquiry.name}
        </span>
        <span className="shrink-0 text-[11px] text-muted-foreground">{fmt(inquiry.createdAt)}</span>
      </div>
      {inquiry.email && <div className="mt-0.5 truncate text-xs text-muted-foreground">{inquiry.email}</div>}
      {inquiry.message && <p className="mt-1.5 line-clamp-2 text-xs text-foreground/80">{inquiry.message}</p>}
      <div className="mt-2 flex items-center gap-2">
        {inquiry.lastContactedAt && (
          <Badge variant="secondary" className="gap-1 text-[10px]">
            <CornerUpLeft className="h-2.5 w-2.5" /> Contacted
          </Badge>
        )}
        {inquiry.notes && <StickyNote className="h-3 w-3 text-muted-foreground" />}
        {inquiry.phone && <Phone className="h-3 w-3 text-muted-foreground" />}
      </div>
    </button>
  );
}

function InquiryDrawer({
  inquiry,
  mailbox,
  onClose,
  onUpdated,
}: {
  inquiry: Inquiry;
  mailbox: NpMailbox | null;
  onClose: () => void;
  onUpdated: (i: Inquiry) => void;
}) {
  const [replyText, setReplyText] = useState('');
  const [notes, setNotes] = useState(inquiry.notes || '');
  const [sending, setSending] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [movingTo, setMovingTo] = useState<InquiryStage | null>(null);

  useEffect(() => {
    setNotes(inquiry.notes || '');
  }, [inquiry.id, inquiry.notes]);

  const moveStage = async (stage: InquiryStage) => {
    if (stage === inquiry.stage) return;
    setMovingTo(stage);
    try {
      const res = await fetch(`/api/np-inbox/inquiries/${inquiry.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      toast.success(`Moved to ${STAGE_LABEL[stage]}`);
      onUpdated(data.item);
    } catch {
      toast.error('Could not move the ticket.');
    } finally {
      setMovingTo(null);
    }
  };

  const saveNotes = async () => {
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/np-inbox/inquiries/${inquiry.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      toast.success('Notes saved');
      onUpdated(data.item);
    } catch {
      toast.error('Could not save notes.');
    } finally {
      setSavingNotes(false);
    }
  };

  const sendReply = async () => {
    const text = replyText.trim();
    if (!text) return;
    setSending(true);
    try {
      const res = await fetch(`/api/np-inbox/inquiries/${inquiry.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send');
      toast.success('Reply sent');
      setReplyText('');
      onUpdated(data.item);
    } catch (e: any) {
      toast.error(e.message || 'Could not send your reply.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl gap-0 overflow-hidden p-0">
        <div className="flex items-start justify-between gap-3 border-b p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: STAGE_COLOR[inquiry.stage] }} />
              <h2 className="truncate text-lg font-semibold" style={{ color: INK }}>
                {inquiry.name}
              </h2>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {inquiry.email && <span>{inquiry.email}</span>}
              {inquiry.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3 w-3" /> {inquiry.phone}
                </span>
              )}
              <span>{new Date(inquiry.createdAt).toLocaleString('en-US')}</span>
            </div>
          </div>
        </div>

        <div className="max-h-[70vh] overflow-y-auto">
          {/* stage mover */}
          <div className="border-b px-5 py-3">
            <div className="mb-1.5 text-xs font-medium text-muted-foreground">Stage</div>
            <div className="flex flex-wrap gap-1.5">
              {STAGES.map((s) => {
                const active = s === inquiry.stage;
                return (
                  <button
                    key={s}
                    onClick={() => moveStage(s)}
                    disabled={movingTo !== null}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active ? 'text-white' : 'bg-white text-muted-foreground hover:bg-muted'
                    }`}
                    style={active ? { background: STAGE_COLOR[s], borderColor: STAGE_COLOR[s] } : undefined}
                  >
                    {active ? <CircleDot className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                    {STAGE_LABEL[s]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* message */}
          <div className="border-b px-5 py-4">
            <div className="mb-1.5 text-xs font-medium text-muted-foreground">Their message</div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
              {inquiry.message || 'No message provided.'}
            </p>
          </div>

          {/* reply */}
          <div className="border-b px-5 py-4">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Reply by email</span>
              {mailbox?.address && (
                <span className="text-[11px] text-muted-foreground">
                  from <span className="font-mono font-medium" style={{ color: INK }}>{mailbox.address}</span>
                </span>
              )}
            </div>
            {inquiry.email ? (
              <>
                <Textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Reply to ${inquiry.name}…`}
                  rows={4}
                />
                <div className="mt-2 flex justify-end">
                  <Button
                    size="sm"
                    data-agent-send onClick={sendReply}
                    disabled={sending || !replyText.trim()}
                    className="gap-1.5 text-white"
                    style={{ background: ACCENT }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = ACCENT_HOVER)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = ACCENT)}
                  >
                    <Send className="h-4 w-4" /> {sending ? 'Sending…' : 'Send reply'}
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">This inquiry did not include an email address to reply to.</p>
            )}
          </div>

          {/* notes */}
          <div className="px-5 py-4">
            <div className="mb-1.5 text-xs font-medium text-muted-foreground">Private notes</div>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add a note for yourself…" rows={3} />
            <div className="mt-2 flex justify-end">
              <Button variant="outline" size="sm" onClick={saveNotes} disabled={savingNotes || notes === (inquiry.notes || '')}>
                {savingNotes ? 'Saving…' : 'Save notes'}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
