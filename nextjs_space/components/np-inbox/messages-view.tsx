'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, MessageSquare, PhoneMissed, Search, Send, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { ThreadSummary, ThreadDetail, StaffMember, ThreadFilter, SavedReply } from '@/lib/messaging/conversations';
import { fillPlaceholders } from '@/lib/messaging/placeholders';
import { ACCENT, INK, fmt } from './types';
import { PushAlertsToggle } from './push-alerts';

type ListPayload = {
  threads: ThreadSummary[];
  counts: Record<ThreadFilter, number>;
  staff: StaffMember[];
  savedReplies: SavedReply[];
  practice: { practiceName: string; bookingLink: string };
  number: string | null;
  connected: boolean;
  canSimulate: boolean;
};

const FILTERS: { key: ThreadFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'handed_off', label: 'Handed off' },
  { key: 'ai', label: 'AI handling' },
  { key: 'unassigned', label: 'Unassigned' },
  { key: 'missed_call', label: 'Missed call' },
  { key: 'closed', label: 'Closed' },
];

/** New inbound messages show up within this many ms without a manual refresh (IN-01: ≤ 10 s). */
const POLL_MS = 8000;

const CHANNEL_LABEL: Record<string, string> = { sms: 'SMS', ig: 'IG', wa: 'WA', fb: 'FB', web: 'WEB' };
const CHANNEL_NAME: Record<string, string> = { sms: 'Text message', ig: 'Instagram DM', wa: 'WhatsApp', fb: 'Messenger', web: 'Website chat' };

function ChannelBadge({ channel }: { channel: string }) {
  return (
    <span
      title={CHANNEL_NAME[channel] || channel}
      className="shrink-0 rounded border px-1 py-px text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
    >
      {CHANNEL_LABEL[channel] || channel}
    </span>
  );
}

/** What the poll compares so the panel reflects consent and booking records live (IN-04), not just new messages. */
function threadFingerprint(t: ThreadDetail) {
  return [
    t.lastMessageAt,
    t.status,
    t.handling,
    t.assignedTo?.id ?? '',
    t.contact.smsConsent,
    t.contact.smsConsentAt ?? '',
    t.contact.status,
    t.contact.name ?? '',
    t.bookings.map((b) => `${b.id}:${b.status}:${b.startsAt}`).join(','),
    t.tags.join(','),
    t.notes.map((n) => n.id).join(','),
  ].join('|');
}

/** Every channel on a thread: the reply channel first, then the others merged in (IN-03). */
function threadChannels(t: Pick<ThreadSummary, 'channel' | 'channels'>): string[] {
  const rest = (t.channels || []).filter((c) => c !== t.channel);
  return [t.channel, ...rest];
}

function ChannelBadges({ t }: { t: Pick<ThreadSummary, 'channel' | 'channels'> }) {
  return (
    <>
      {threadChannels(t).map((c) => (
        <ChannelBadge key={c} channel={c} />
      ))}
    </>
  );
}

/** One status word per thread, in the order the mockup uses: Closed > Handed off > AI handling > assignee > Unassigned. */
function statusTag(t: Pick<ThreadSummary, 'status' | 'handling' | 'assignedTo'>): { label: string; tone: 'green' | 'amber' | 'gray' | 'blue' } {
  if (t.status === 'closed') return { label: 'Closed', tone: 'gray' };
  if (t.handling === 'handed_off') return { label: 'Handed off', tone: 'amber' };
  if (t.handling === 'ai') return { label: 'AI handling', tone: 'blue' };
  if (t.assignedTo) return { label: t.assignedTo.name, tone: 'amber' };
  return { label: 'Unassigned', tone: 'gray' };
}

function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}
function dateTimeOf(iso: string) {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? timeOf(iso) : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + timeOf(iso);
}

export default function MessagesView({ onUnread }: { onUnread?: (n: number) => void }) {
  const [data, setData] = useState<ListPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ThreadFilter>('all');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [thread, setThread] = useState<ThreadDetail | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  const load = useCallback(async (opts: { silent?: boolean } = {}) => {
    if (!opts.silent) setLoading(true);
    try {
      const res = await fetch(`/api/messaging/threads?filter=${filter}&q=${encodeURIComponent(q)}`, { cache: 'no-store' });
      const json = (await res.json()) as ListPayload;
      if (!res.ok) throw new Error((json as unknown as { error?: string }).error || 'Failed to load');
      setData(json);
      onUnread?.(json.threads.reduce((n, t) => n + (t.unreadCount > 0 ? 1 : 0), 0));
    } catch (e) {
      if (!opts.silent) toast.error(e instanceof Error ? e.message : 'Could not load messages');
    } finally {
      if (!opts.silent) setLoading(false);
    }
  }, [filter, q, onUnread]);

  useEffect(() => {
    load();
  }, [load]);

  // Poll so a new message on any channel appears within 10 s. Paused while the tab is hidden.
  const selectedRef = useRef<string | null>(null);
  const lastSeenRef = useRef<string | null>(null);
  useEffect(() => {
    selectedRef.current = selectedId;
  }, [selectedId]);
  useEffect(() => {
    lastSeenRef.current = thread ? threadFingerprint(thread) : null;
  }, [thread]);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const tick = async () => {
      if (document.visibilityState !== 'visible') return;
      await load({ silent: true });
      const id = selectedRef.current;
      if (!id) return;
      try {
        const res = await fetch(`/api/messaging/threads/${id}`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        const t = json.thread as ThreadDetail | undefined;
        if (t && threadFingerprint(t) !== lastSeenRef.current) setThread(t);
      } catch {
        /* next tick retries */
      }
    };
    const start = () => {
      if (!timer) timer = setInterval(tick, POLL_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
        start();
      } else stop();
    };
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [load]);

  const openThread = useCallback(async (id: string) => {
    setSelectedId(id);
    setThreadLoading(true);
    try {
      const res = await fetch(`/api/messaging/threads/${id}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to open thread');
      setThread(json.thread);
      setData((d) => (d ? { ...d, threads: d.threads.map((t) => (t.id === id ? { ...t, unreadCount: 0 } : t)) } : d));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not open thread');
    } finally {
      setThreadLoading(false);
    }
  }, []);

  // Deep link ?thread=<id>
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('thread');
    if (id) openThread(id);
  }, [openThread]);

  const applyThread = (t: ThreadDetail) => {
    setThread(t);
    setData((d) =>
      d
        ? {
            ...d,
            threads: d.threads.map((x) =>
              x.id === t.id ? { ...x, status: t.status, handling: t.handling, assignedTo: t.assignedTo, lastPreview: t.lastPreview, lastMessageAt: t.lastMessageAt, contact: t.contact, channel: t.channel, channels: t.channels, tags: t.tags } : x,
            ),
          }
        : d,
    );
  };

  const patchThread = async (id: string, patch: Record<string, unknown>) => {
    const res = await fetch(`/api/messaging/threads/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || 'Could not update');
      return;
    }
    applyThread(json.thread);
    if ('status' in patch || 'handling' in patch) load();
  };

  const simulate = async (channel: 'sms' | 'fb' | 'wa' = 'sms', opts: { handling?: 'ai'; crisis?: boolean } = {}) => {
    const res = await fetch('/api/messaging/simulate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel, ...opts }) });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || 'Simulation failed');
      return;
    }
    toast.success(
      opts.crisis ? 'Test crisis message played in — alert sent to your registered phones' : opts.handling === 'ai' ? 'Test thread added with the AI handling it' : channel === 'sms' ? 'Missed call and reply played into your inbox' : `Test ${channel === 'wa' ? 'WhatsApp' : 'Messenger'} thread added (last message 30 h ago)`,
    );
    await load();
    openThread(json.conversationId);
  };

  const staff = data?.staff ?? [];
  const showList = !selectedId;

  return (
    <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
      {data && !data.connected && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-amber-50/70 px-4 py-2 text-xs text-amber-900">
          <span>
            {data.number ? 'Texting is not connected yet, so replies are saved here but not sent.' : 'No texting number is connected to this practice yet. Replies are saved here but not sent.'}
          </span>
          {data.canSimulate && (
            <span className="flex flex-wrap gap-x-3">
              <button onClick={() => simulate('sms')} className="underline underline-offset-2 hover:text-amber-950">
                Play a test missed call + reply
              </button>
              <button onClick={() => simulate('fb')} className="underline underline-offset-2 hover:text-amber-950">
                Test Messenger thread (24h passed)
              </button>
              <button onClick={() => simulate('wa')} className="underline underline-offset-2 hover:text-amber-950">
                Test WhatsApp thread (24h passed)
              </button>
              <button onClick={() => simulate('sms', { handling: 'ai' })} className="underline underline-offset-2 hover:text-amber-950">
                Test AI-handled thread
              </button>
              <button onClick={() => simulate('sms', { crisis: true })} className="underline underline-offset-2 hover:text-amber-950">
                Test crisis message
              </button>
            </span>
          )}
        </div>
      )}
      <div className="grid min-h-[560px] md:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_260px]">
        {/* Thread list */}
        <aside className={`${showList ? 'block' : 'hidden'} border-r md:block`}>
          <div className="border-b p-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Name, phone or message"
                className="h-9 pl-8 text-sm"
              />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {FILTERS.map((f) => {
                const active = filter === f.key;
                const n = data?.counts?.[f.key] ?? 0;
                return (
                  <button
                    key={f.key}
                    onClick={() => setFilter(f.key)}
                    className={`rounded-full border px-2.5 py-1 text-xs transition ${active ? 'text-white' : 'text-muted-foreground hover:bg-muted'}`}
                    style={active ? { background: ACCENT, borderColor: ACCENT } : undefined}
                  >
                    {f.label} {n > 0 && <span className="opacity-80">{n}</span>}
                  </button>
                );
              })}
            </div>
            <PushAlertsToggle className="mt-2.5" />
          </div>
          <div data-sensitive="true" className="max-h-[70vh] overflow-y-auto">
            {loading && !data ? (
              <div className="space-y-3 p-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : (data?.threads.length ?? 0) === 0 ? (
              <div className="px-4 py-12 text-center text-sm text-muted-foreground">
                <MessageSquare className="mx-auto mb-2 h-6 w-6 opacity-40" />
                {filter === 'all' ? 'No text conversations yet. When a caller texts your practice number, the thread shows up here.' : 'Nothing here.'}
              </div>
            ) : (
              data!.threads.map((t) => <ThreadRow key={t.id} t={t} active={t.id === selectedId} onClick={() => openThread(t.id)} />)
            )}
          </div>
        </aside>

        {/* Thread */}
        <section className={`${showList ? 'hidden md:flex' : 'flex'} min-w-0 flex-col`}>
          {!selectedId ? (
            <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-muted-foreground">Pick a conversation to read and reply.</div>
          ) : threadLoading && !thread ? (
            <div className="space-y-3 p-4">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-20 w-3/4" />
              <Skeleton className="h-20 w-2/3 self-end" />
            </div>
          ) : thread ? (
            <ThreadPane
              thread={thread}
              staff={staff}
              onBack={() => {
                setSelectedId(null);
                setThread(null);
              }}
              onPatch={(patch) => patchThread(thread.id, patch)}
              onReplied={(t) => {
                applyThread(t);
                load();
              }}
              onContact={() => setContactOpen(true)}
              savedReplies={data?.savedReplies ?? []}
              practice={data?.practice ?? { practiceName: '', bookingLink: '' }}
              onSavedReplies={(r) => setData((d) => (d ? { ...d, savedReplies: r } : d))}
            />
          ) : null}
        </section>

        {/* Contact panel (desktop) */}
        <aside className="hidden border-l xl:block">
          {thread ? (
            <ContactPanel thread={thread} staff={staff} onPatch={(patch) => patchThread(thread.id, patch)} onThread={applyThread} onManageTeam={() => setTeamOpen(true)} />
          ) : (
            <div className="p-4 text-xs text-muted-foreground">
              <button onClick={() => setTeamOpen(true)} className="underline underline-offset-2">
                Manage your team
              </button>
              <span> · {staff.length === 0 ? 'no staff added yet' : `${staff.length} on the list`}</span>
            </div>
          )}
        </aside>
      </div>

      {/* Contact panel (phone / tablet) */}
      <Dialog open={contactOpen} onOpenChange={setContactOpen}>
        <DialogContent className="max-w-sm p-0">
          {thread && <ContactPanel thread={thread} staff={staff} onPatch={(patch) => patchThread(thread.id, patch)} onThread={applyThread} onManageTeam={() => { setContactOpen(false); setTeamOpen(true); }} />}
        </DialogContent>
      </Dialog>

      <TeamDialog open={teamOpen} onOpenChange={setTeamOpen} staff={staff} onChange={(s) => setData((d) => (d ? { ...d, staff: s } : d))} />
    </div>
  );
}

function ThreadRow({ t, active, onClick }: { t: ThreadSummary; active: boolean; onClick: () => void }) {
  const name = t.contact.name || t.contact.phoneDisplay || 'Website visitor';
  return (
    <button onClick={onClick} className={`block w-full border-b px-4 py-3 text-left transition hover:bg-muted/40 ${active ? 'bg-[#f1f7f3]' : ''}`}>
      <div className="flex items-center gap-2">
        <ChannelBadges t={t} />
        <span className={`truncate text-sm ${t.unreadCount > 0 ? 'font-semibold' : 'font-medium'}`} style={{ color: INK }}>
          {name}
        </span>
        <span className="ml-auto shrink-0 text-xs text-muted-foreground">{fmt(t.lastMessageAt)}</span>
      </div>
      <div className={`mt-1 truncate text-sm ${t.unreadCount > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>{t.lastPreview || '—'}</div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {t.tags.includes('crisis') && <Tag tone="red">Crisis</Tag>}
        {t.tags.includes('missed_call') && <Tag tone="green">Missed call</Tag>}
        {(() => {
          const st = statusTag(t);
          return <Tag tone={st.tone}>{st.label}</Tag>;
        })()}
      </div>
    </button>
  );
}

function Tag({ tone, children }: { tone: 'green' | 'amber' | 'gray' | 'blue' | 'red'; children: React.ReactNode }) {
  const cls =
    tone === 'red' ? 'bg-red-50 text-red-800' : tone === 'green' ? 'bg-[#e6f2ea] text-[#1f6b43]' : tone === 'amber' ? 'bg-amber-50 text-amber-800' : tone === 'blue' ? 'bg-sky-50 text-sky-800' : 'bg-muted text-muted-foreground';
  return <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${cls}`}>{children}</span>;
}

function ThreadPane({
  thread,
  staff,
  onBack,
  onPatch,
  onReplied,
  onContact,
  savedReplies,
  practice,
  onSavedReplies,
}: {
  thread: ThreadDetail;
  staff: StaffMember[];
  onBack: () => void;
  onPatch: (patch: Record<string, unknown>) => void;
  onReplied: (t: ThreadDetail) => void;
  onContact: () => void;
  savedReplies: SavedReply[];
  practice: { practiceName: string; bookingLink: string };
  onSavedReplies: (r: SavedReply[]) => void;
}) {
  const [draft, setDraft] = useState('');
  const [repliesOpen, setRepliesOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const repliesRef = useRef<HTMLDivElement>(null);
  const [sending, setSending] = useState(false);
  const [templateId, setTemplateId] = useState('');
  const [templateParams, setTemplateParams] = useState<string[]>([]);
  const [mergeOpen, setMergeOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const name = thread.contact.name || thread.contact.phoneDisplay || 'Website visitor';
  const closed = thread.status === 'closed';
  const win = thread.window;
  const windowClosed = win.applies && !win.open;
  const template = thread.templates.find((t) => t.id === templateId) ?? null;
  const placeholderCount = template ? Math.max(0, ...Array.from(template.body.matchAll(/\{\{(\d+)\}\}/g), (m) => Number(m[1]))) : 0;
  useEffect(() => {
    setTemplateId('');
    setTemplateParams([]);
    setSuggestion(null);
    setRepliesOpen(false);
  }, [thread.id]);

  useEffect(() => {
    if (!repliesOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!repliesRef.current?.contains(e.target as Node)) setRepliesOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [repliesOpen]);

  // IN-05: one click inserts the saved reply with placeholders filled in.
  const insertSaved = (r: SavedReply) => {
    const text = fillPlaceholders(r.body, {
      firstName: thread.contact.name?.split(/\s+/)[0] ?? '',
      practiceName: practice.practiceName,
      bookingLink: practice.bookingLink,
    });
    setDraft((d) => (d.trim() ? `${d.replace(/\s+$/, '')} ${text}` : text));
    setRepliesOpen(false);
    setSuggestion(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const suggest = async () => {
    if (suggesting) return;
    setSuggesting(true);
    try {
      const res = await fetch(`/api/messaging/threads/${thread.id}/suggest`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not suggest a reply');
      setSuggestion(json.suggestion);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not suggest a reply');
    } finally {
      setSuggesting(false);
    }
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [thread.messages.length, thread.id]);

  const send = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/messaging/threads/${thread.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: draft }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not send');
      setDraft('');
      onReplied(json.thread);
      if (json.deliveryStatus === 'not_connected') toast.message(`Saved to the thread. ${json.warning || 'This channel is not connected yet, so it was not sent.'}`);
      else if (json.deliveryStatus === 'failed') toast.error(json.warning || 'Twilio could not send this text.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not send');
    } finally {
      setSending(false);
    }
  };

  const sendTemplate = async () => {
    if (!template || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/messaging/threads/${thread.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId: template.id, params: templateParams.slice(0, placeholderCount) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not send template');
      setTemplateId('');
      setTemplateParams([]);
      onReplied(json.thread);
      if (json.deliveryStatus === 'not_connected') toast.message(`Template saved to the thread. ${json.warning || 'WhatsApp is not connected yet, so it was not sent.'}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not send template');
    } finally {
      setSending(false);
    }
  };

  const headerTag = statusTag(thread);
  const merged = threadChannels(thread).length > 1;
  const subtitle = [
    merged
      ? `${threadChannels(thread).map((c) => CHANNEL_NAME[c] || c).join(' + ')} · replies go by ${CHANNEL_NAME[thread.channel] || thread.channel}`
      : CHANNEL_NAME[thread.channel] || CHANNEL_LABEL[thread.channel] || thread.channel,
    thread.tags.includes('missed_call') ? 'started from a missed call' : null,
    thread.handling === 'ai' ? 'the AI assistant is replying' : thread.handling === 'handed_off' ? 'handed off to staff · AI paused' : 'staff handling · AI paused',
    thread.assignedTo ? `assigned to ${thread.assignedTo.name}` : 'unassigned',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <div className="flex items-start gap-3 border-b px-4 py-3">
        <button onClick={onBack} className="mt-0.5 rounded p-1 text-muted-foreground hover:bg-muted md:hidden" aria-label="Back">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <ChannelBadges t={thread} />
            <span className="truncate text-base font-semibold" style={{ color: INK }}>
              {name}
            </span>
            {thread.tags.includes('crisis') && <Tag tone="red">Crisis</Tag>}
            <Tag tone={headerTag.tone}>{headerTag.label}</Tag>
          </div>
          <div className="truncate text-xs text-muted-foreground">{subtitle}</div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <select
            value={thread.assignedTo?.id ?? ''}
            onChange={(e) => onPatch({ assignedToId: e.target.value || null })}
            className="h-8 max-w-[150px] rounded-md border bg-white px-2 text-xs"
            aria-label="Assign to"
          >
            <option value="">Unassigned</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <Button size="sm" variant="outline" className="h-8 text-xs xl:hidden" onClick={onContact}>
            Contact
          </Button>
          {!closed && (
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs"
              onClick={() => onPatch({ handling: thread.handling === 'ai' ? 'staff' : 'ai' })}
              title={thread.handling === 'ai' ? 'The AI stops replying on this thread until you return it' : 'Let the AI assistant reply on this thread again'}
            >
              {thread.handling === 'ai' ? 'Take over' : 'Return to AI'}
            </Button>
          )}
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => onPatch({ status: closed ? 'open' : 'closed' })}>
            {closed ? 'Reopen' : 'Close'}
          </Button>
          <button onClick={() => setMergeOpen(true)} className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">
            Merge…
          </button>
        </div>
      </div>
      <MergeDialog open={mergeOpen} onOpenChange={setMergeOpen} thread={thread} onMerged={onReplied} />

      <div data-sensitive="true" className="flex-1 space-y-3 overflow-y-auto bg-[#fafbfa] px-4 py-4" style={{ maxHeight: '58vh' }}>
        {thread.missedCallAt && (
          <div className="text-center text-xs text-muted-foreground">
            <PhoneMissed className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />
            Missed call at {dateTimeOf(thread.missedCallAt)}
            {thread.textBackAt ? ` · automatic text-back sent ${timeOf(thread.textBackAt)}` : ' · no automatic text-back yet'}
          </div>
        )}
        {thread.messages.map((m) => {
          const out = m.direction === 'outbound';
          if (m.kind === 'system') {
            return (
              <div key={m.id} className="text-center text-xs text-muted-foreground">
                {m.body} · {dateTimeOf(m.createdAt)}
              </div>
            );
          }
          const via = merged && m.channel ? ` · ${CHANNEL_LABEL[m.channel] || m.channel}` : '';
          return (
            <div key={m.id} className={`flex ${out ? 'justify-end' : 'justify-start'}`}>
              <div className="max-w-[78%]">
                {out && <div className="mb-0.5 text-right text-[11px] text-muted-foreground">{m.kind === 'text_back' ? 'Automatic text-back' : m.kind === 'template' ? `${m.authorName || 'You'} · approved template` : m.authorName || 'You'}</div>}
                <div className={`whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-sm ${out ? 'bg-[#e6f2ea]' : 'border bg-white'}`} style={{ color: INK }}>
                  {m.body}
                </div>
                <div className={`mt-0.5 text-[11px] text-muted-foreground ${out ? 'text-right' : ''}`}>
                  {timeOf(m.createdAt)}
                  {via}
                  {out && m.deliveryStatus === 'not_connected' && ' · not sent (channel not connected)'}
                  {out && m.deliveryStatus === 'failed' && ` · failed${m.error ? `: ${m.error}` : ''}`}
                  {out && m.deliveryStatus === 'delivered' && ' · delivered'}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="border-t px-4 py-3">
        {thread.channel === 'sms' && thread.contact.smsConsent === 'opted_out' ? (
          <div className="text-xs text-muted-foreground">This contact replied STOP. Texting them again is blocked until they text START.</div>
        ) : windowClosed ? (
          <div className="space-y-2.5">
            <div className="text-xs text-muted-foreground">
              <span className="font-medium" style={{ color: INK }}>
                Free text is blocked.
              </span>{' '}
              {win.explanation}
              {win.lastInboundAt ? ` Their last message was ${dateTimeOf(win.lastInboundAt)}.` : ''}
            </div>
            {win.templatesAllowed &&
              (thread.templates.length === 0 ? (
                <div className="text-xs text-muted-foreground">No approved WhatsApp templates yet. They are added under Channels &amp; compliance once WhatsApp is connected.</div>
              ) : (
                <div className="space-y-2">
                  <div className="text-[11px] text-muted-foreground">Send an approved template instead</div>
                  <select
                    value={templateId}
                    onChange={(e) => {
                      setTemplateId(e.target.value);
                      setTemplateParams([]);
                    }}
                    className="h-9 w-full rounded-md border bg-white px-2 text-sm"
                    aria-label="Approved template"
                  >
                    <option value="">Pick a template…</option>
                    {thread.templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} · {t.language}
                      </option>
                    ))}
                  </select>
                  {template && (
                    <>
                      <div className="whitespace-pre-wrap rounded-md border bg-[#fafbfa] px-3 py-2 text-sm" style={{ color: INK }}>
                        {template.body.replace(/\{\{(\d+)\}\}/g, (_, n) => templateParams[Number(n) - 1] || `{{${n}}}`)}
                      </div>
                      {placeholderCount > 0 && (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {Array.from({ length: placeholderCount }, (_, i) => (
                            <Input
                              key={i}
                              value={templateParams[i] ?? ''}
                              onChange={(e) =>
                                setTemplateParams((p) => {
                                  const next = [...p];
                                  next[i] = e.target.value;
                                  return next;
                                })
                              }
                              placeholder={`{{${i + 1}}}`}
                              className="h-8 text-sm"
                            />
                          ))}
                        </div>
                      )}
                      <Button data-agent-send onClick={sendTemplate} disabled={sending} className="h-9 gap-1.5 text-white" style={{ background: ACCENT }}>
                        <Send className="h-4 w-4" /> Send template
                      </Button>
                    </>
                  )}
                </div>
              ))}
          </div>
        ) : (
          <>
            {suggestion && (
              <div className="mb-2 rounded-md bg-[#fafbfa] px-3 py-2 text-sm" style={{ color: INK }}>
                <span className="text-muted-foreground">Suggested reply: </span>
                {suggestion}
                <div className="mt-1 flex gap-3 text-[11px]">
                  <button
                    className="font-medium underline underline-offset-2"
                    style={{ color: ACCENT }}
                    onClick={() => {
                      setDraft(suggestion);
                      setSuggestion(null);
                      requestAnimationFrame(() => textareaRef.current?.focus());
                    }}
                  >
                    Use it
                  </button>
                  <button className="text-muted-foreground underline underline-offset-2" onClick={() => setSuggestion(null)}>
                    Dismiss
                  </button>
                </div>
              </div>
            )}
            <div className="mb-1 flex flex-wrap items-center gap-x-3 text-[11px] text-muted-foreground">
              <span>
                Reply by {CHANNEL_NAME[thread.channel] || 'message'}
                {win.applies && win.closesAt ? ` · free text open until ${dateTimeOf(win.closesAt)}` : ''}
              </span>
              <span className="ml-auto flex gap-3">
                <div ref={repliesRef} className="relative">
                  <button className="underline underline-offset-2" onClick={() => setRepliesOpen((v) => !v)}>
                    Saved replies
                  </button>
                  {repliesOpen && (
                    <div className="absolute bottom-full right-0 z-20 mb-1 w-72 rounded-md border bg-white py-1 shadow-md">
                      {savedReplies.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-muted-foreground">No saved replies yet.</div>
                      ) : (
                        <div className="max-h-64 overflow-y-auto">
                          {savedReplies.map((r) => (
                            <button key={r.id} onClick={() => insertSaved(r)} className="block w-full px-3 py-1.5 text-left hover:bg-[#fafbfa]">
                              <div className="text-xs font-medium" style={{ color: INK }}>
                                {r.title}
                              </div>
                              <div className="truncate text-[11px] text-muted-foreground">{r.body}</div>
                            </button>
                          ))}
                        </div>
                      )}
                      <button
                        className="block w-full border-t px-3 py-1.5 text-left text-[11px] text-muted-foreground underline underline-offset-2"
                        onClick={() => {
                          setRepliesOpen(false);
                          setManageOpen(true);
                        }}
                      >
                        Manage saved replies
                      </button>
                    </div>
                  )}
                </div>
                <button className="underline underline-offset-2" onClick={suggest} disabled={suggesting}>
                  {suggesting ? 'Thinking...' : 'Suggest a reply'}
                </button>
              </span>
            </div>
            <div className="flex items-end gap-2">
              <Textarea
                ref={textareaRef}
                data-sensitive="true"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') send();
                }}
                placeholder="Type a reply…"
                rows={2}
                className="min-h-[44px] resize-none text-sm"
              />
              <Button data-agent-send onClick={send} disabled={sending || !draft.trim()} className="h-10 gap-1.5 text-white" style={{ background: ACCENT }}>
                <Send className="h-4 w-4" /> Send
              </Button>
            </div>
          </>
        )}
      </div>
      <SavedRepliesDialog open={manageOpen} onOpenChange={setManageOpen} replies={savedReplies} onChange={onSavedReplies} />
    </>
  );
}

/** IN-05: keep the practice's saved replies. Placeholders: {{first_name}} {{practice_name}} {{booking_link}}. */
function SavedRepliesDialog({ open, onOpenChange, replies, onChange }: { open: boolean; onOpenChange: (v: boolean) => void; replies: SavedReply[]; onChange: (r: SavedReply[]) => void }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const reset = () => {
    setTitle('');
    setBody('');
    setEditing(null);
  };
  const call = async (method: 'POST' | 'PATCH' | 'DELETE', payload: Record<string, unknown>) => {
    setBusy(true);
    try {
      const res = await fetch('/api/messaging/saved-replies', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save');
      onChange(json.savedReplies);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save');
      return false;
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    const ok = editing ? await call('PATCH', { id: editing, title, body }) : await call('POST', { title, body });
    if (ok) reset();
  };
  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) reset(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">Saved replies</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          {replies.length > 0 && (
            <div className="max-h-56 space-y-2 overflow-y-auto">
              {replies.map((r) => (
                <div key={r.id} className="text-xs">
                  <div className="flex items-baseline gap-2">
                    <span className="font-medium" style={{ color: INK }}>
                      {r.title}
                    </span>
                    <button
                      className="text-muted-foreground underline underline-offset-2"
                      onClick={() => {
                        setEditing(r.id);
                        setTitle(r.title);
                        setBody(r.body);
                      }}
                    >
                      Edit
                    </button>
                    <button className="text-muted-foreground underline underline-offset-2" disabled={busy} onClick={() => call('DELETE', { id: r.id })}>
                      Delete
                    </button>
                  </div>
                  <div className="whitespace-pre-wrap text-muted-foreground">{r.body}</div>
                </div>
              ))}
            </div>
          )}
          <div className="space-y-2 border-t pt-3">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name, e.g. Refill received" className="h-8 text-sm" maxLength={60} />
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Hi {{first_name}}, this is {{practice_name}}..." rows={3} className="text-sm" maxLength={1200} />
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <button className="font-medium underline underline-offset-2" style={{ color: ACCENT }} disabled={busy || !title.trim() || !body.trim()} onClick={save}>
                {busy ? 'Saving...' : editing ? 'Save changes' : 'Add reply'}
              </button>
              {editing && (
                <button className="underline underline-offset-2" onClick={reset}>
                  Cancel
                </button>
              )}
              <span className="ml-auto">Placeholders: {'{{first_name}} {{practice_name}} {{booking_link}}'}</span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

type MergeCandidate = {
  id: string;
  channel: string;
  channels: string[];
  status: string;
  lastMessageAt: string;
  lastPreview: string;
  contact: { name: string | null; phone: string | null; email?: string | null };
};

/** IN-03: fold another thread (same person on a different channel) into this one. */
function MergeDialog({ open, onOpenChange, thread, onMerged }: { open: boolean; onOpenChange: (v: boolean) => void; thread: ThreadDetail; onMerged: (t: ThreadDetail) => void }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<MergeCandidate[] | null>(null);
  const [pick, setPick] = useState<MergeCandidate | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setQ('');
      setPick(null);
      setItems(null);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/messaging/threads/${thread.id}/merge?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Could not load threads');
        setItems(json.candidates);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Could not load threads');
        setItems([]);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [open, q, thread.id]);

  const merge = async () => {
    if (!pick || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/messaging/threads/${thread.id}/merge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otherId: pick.id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not merge');
      onMerged(json.thread);
      onOpenChange(false);
      toast.success('Threads merged.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not merge');
    } finally {
      setBusy(false);
    }
  };

  const name = thread.contact.name || thread.contact.phoneDisplay || 'Website visitor';
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">Merge into this thread</DialogTitle>
        </DialogHeader>
        {pick ? (
          <div className="space-y-3 text-sm">
            <p>
              Move everything from <span className="font-medium">{pick.contact.name || pick.contact.phone || pick.contact.email || 'Website visitor'}</span> ({threadChannels(pick).map((c) => CHANNEL_LABEL[c] || c).join(' + ')}) into{' '}
              <span className="font-medium">{name}</span>? Messages and calls are kept in one timeline, and replies go out on whichever channel they wrote from last.
            </p>
            <div className="flex items-center gap-3">
              <Button size="sm" className="h-8 text-xs text-white" style={{ background: ACCENT }} onClick={merge} disabled={busy}>
                {busy ? 'Merging…' : 'Merge threads'}
              </Button>
              <button onClick={() => setPick(null)} className="text-xs text-muted-foreground underline underline-offset-2">
                Back
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">Pick the other thread from the same person — for example their WhatsApp thread when this one is SMS.</p>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or number" className="h-9 text-sm" />
            <div className="max-h-72 divide-y overflow-y-auto rounded-md border">
              {items === null ? (
                <div className="p-3 text-xs text-muted-foreground">Loading…</div>
              ) : items.length === 0 ? (
                <div className="p-3 text-xs text-muted-foreground">No other threads found.</div>
              ) : (
                items.map((c) => (
                  <button key={c.id} onClick={() => setPick(c)} className="block w-full px-3 py-2.5 text-left hover:bg-muted/40">
                    <div className="flex items-center gap-2">
                      <ChannelBadges t={c} />
                      <span className="truncate text-sm font-medium" style={{ color: INK }}>
                        {c.contact.name || c.contact.phone || c.contact.email || 'Website visitor'}
                      </span>
                      <span className="ml-auto shrink-0 text-xs text-muted-foreground">{fmt(c.lastMessageAt)}</span>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-muted-foreground">{c.lastPreview || '—'}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

const CONSENT_SOURCE: Record<string, string> = { keyword: 'by text keyword', first_text: 'texted the practice first', staff: 'recorded by staff', web: 'from the website' };
const BOOKING_STATUS: Record<string, string> = { scheduled: 'Scheduled', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No-show' };

function visitLabel(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + timeOf(iso);
}

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function ContactPanel({
  thread,
  staff,
  onPatch,
  onThread,
  onManageTeam,
}: {
  thread: ThreadDetail;
  staff: StaffMember[];
  onPatch: (patch: Record<string, unknown>) => void;
  onThread: (t: ThreadDetail) => void;
  onManageTeam: () => void;
}) {
  const [name, setName] = useState(thread.contact.name ?? '');
  const [addingVisit, setAddingVisit] = useState(false);
  const [visitAt, setVisitAt] = useState('');
  const [visitBusy, setVisitBusy] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [addingTag, setAddingTag] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);
  useEffect(() => setName(thread.contact.name ?? ''), [thread.contact.name, thread.id]);
  useEffect(() => {
    setAddingVisit(false);
    setVisitAt('');
    setTagDraft('');
    setAddingTag(false);
    setNoteDraft('');
  }, [thread.id]);

  const customTags = thread.tags.filter((t) => t !== 'missed_call' && t !== 'crisis');
  const saveTags = (tags: string[]) => onPatch({ tags });
  const addTag = () => {
    const t = tagDraft.trim();
    if (!t) return;
    saveTags([...customTags, t]);
    setTagDraft('');
    setAddingTag(false);
  };
  const noteCall = async (method: 'POST' | 'DELETE', payload: Record<string, unknown>) => {
    setNoteBusy(true);
    try {
      const res = await fetch(`/api/messaging/threads/${thread.id}/notes`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save note');
      onThread(json.thread);
      if (method === 'POST') setNoteDraft('');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save note');
    } finally {
      setNoteBusy(false);
    }
  };

  // IN-04: the timeline is built from the records themselves — calls, consent events, bookings, merges — plus the first replies.
  const timeline = useMemo(() => {
    const items: { at: string; label: string }[] = [];
    for (const c of thread.calls) items.push({ at: c.occurredAt, label: c.outcome === 'answered' ? 'Call answered' : 'Missed call' });
    for (const c of thread.calls) if (c.textBackAt) items.push({ at: c.textBackAt, label: 'Text-back sent' });
    const firstIn = thread.messages.find((m) => m.direction === 'inbound');
    if (firstIn) items.push({ at: firstIn.createdAt, label: 'Caller replied' });
    const firstAi = thread.messages.find((m) => m.direction === 'outbound' && m.authorType === 'ai');
    if (firstAi) items.push({ at: firstAi.createdAt, label: 'AI answered' });
    const firstOut = thread.messages.find((m) => m.direction === 'outbound' && m.authorType === 'staff');
    if (firstOut) items.push({ at: firstOut.createdAt, label: `${firstOut.authorName || 'Staff'} replied` });
    for (const m of thread.messages) if (m.kind === 'system') items.push({ at: m.createdAt, label: m.body.replace(/\.$/, '') });
    for (const e of thread.consentEvents) {
      items.push({ at: e.at, label: `${e.state === 'opted_out' ? 'Opted out' : 'Opted in'} · ${CONSENT_SOURCE[e.source] || e.source}` });
    }
    for (const b of thread.bookings) {
      items.push({ at: b.createdAt, label: `Booked ${visitLabel(b.startsAt)}` });
      if (b.status === 'completed') items.push({ at: b.startsAt, label: 'Visit completed' });
      if (b.status === 'cancelled') items.push({ at: b.startsAt, label: 'Visit cancelled' });
      if (b.status === 'no_show') items.push({ at: b.startsAt, label: 'No-show' });
    }
    return items.sort((a, b) => a.at.localeCompare(b.at));
  }, [thread]);

  const consentAt = thread.contact.smsConsentAt ? ', ' + new Date(thread.contact.smsConsentAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
  const lead = thread.contact.leadSource === 'missed_call' ? 'Missed call' : thread.contact.leadSource === 'sms' ? 'Text' : thread.contact.leadSource === 'web' ? 'Website' : thread.contact.leadSource === 'referral' ? 'Referral' : thread.contact.leadSource || '—';
  const next = thread.nextVisit;
  const history = thread.bookings.filter((b) => b.id !== next?.id).slice(-3).reverse();

  const bookingCall = async (method: 'POST' | 'PATCH', body: Record<string, unknown>) => {
    if (visitBusy) return;
    setVisitBusy(true);
    try {
      const res = await fetch(`/api/messaging/threads/${thread.id}/bookings`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save the visit');
      onThread(json.thread);
      setAddingVisit(false);
      setVisitAt('');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save the visit');
    } finally {
      setVisitBusy(false);
    }
  };

  const selectCls = 'mt-0.5 -ml-1 h-7 w-full max-w-full cursor-pointer rounded bg-transparent px-1 text-sm hover:bg-muted/60';

  return (
    <div data-sensitive="true" className="space-y-5 p-4 text-sm">
      <div>
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Contact</div>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            if (name.trim() !== (thread.contact.name ?? '')) onPatch({ contactName: name.trim() || null });
          }}
          placeholder="Add a name"
          className="mt-1 h-8 border-0 border-b px-0 text-base font-semibold shadow-none focus-visible:ring-0"
          style={{ color: INK, borderRadius: 0 }}
        />
        <div className="mt-1 text-muted-foreground">{thread.contact.phoneDisplay || (thread.contact as { email?: string | null }).email || 'No phone number'}</div>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-3">
        <Field label="Lead source" value={lead} />
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">SMS consent</div>
          <select
            value={thread.contact.smsConsent}
            onChange={(e) => onPatch({ smsConsent: e.target.value })}
            className={selectCls}
            style={{ color: INK }}
            aria-label="SMS consent"
            title="Change only when the patient gave or withdrew consent themselves (e.g. on a call). Texted STOP/START always wins."
          >
            {thread.contact.smsConsent === 'unknown' && <option value="unknown">Unknown</option>}
            <option value="opted_in">Opted in{thread.contact.smsConsent === 'opted_in' ? consentAt : ''}</option>
            <option value="opted_out">Opted out{thread.contact.smsConsent === 'opted_out' ? consentAt : ''}</option>
          </select>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Status</div>
          <select value={thread.contact.status} onChange={(e) => onPatch({ contactStatus: e.target.value })} className={selectCls} style={{ color: INK }} aria-label="Contact status">
            <option value="new">New patient</option>
            <option value="patient">Patient</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Tags</div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {thread.tags.includes('crisis') && <Tag tone="red">Crisis</Tag>}
            {thread.tags.includes('missed_call') && <Tag tone="amber">Missed call</Tag>}
            {customTags.map((t) => (
              <span key={t} className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]" style={{ color: INK }}>
                {t}
                <button aria-label={`Remove tag ${t}`} className="text-muted-foreground hover:text-foreground" onClick={() => saveTags(customTags.filter((x) => x !== t))}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {addingTag ? (
              <input
                autoFocus
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addTag();
                  if (e.key === 'Escape') {
                    setAddingTag(false);
                    setTagDraft('');
                  }
                }}
                onBlur={() => (tagDraft.trim() ? addTag() : setAddingTag(false))}
                maxLength={24}
                placeholder="tag"
                className="h-6 w-24 rounded-full border bg-white px-2 text-[11px] outline-none"
                aria-label="New tag"
              />
            ) : (
              customTags.length < 9 && (
                <button className="text-[11px] text-muted-foreground underline underline-offset-2" onClick={() => setAddingTag(true)}>
                  Add tag
                </button>
              )
            )}
          </div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Next visit</div>
          {next ? (
            <div className="mt-0.5" style={{ color: INK }}>
              {visitLabel(next.startsAt)}
              <div className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] text-muted-foreground">
                <button className="underline underline-offset-2" onClick={() => bookingCall('PATCH', { bookingId: next.id, status: 'completed' })} disabled={visitBusy}>
                  Done
                </button>
                <button className="underline underline-offset-2" onClick={() => bookingCall('PATCH', { bookingId: next.id, status: 'no_show' })} disabled={visitBusy}>
                  No-show
                </button>
                <button className="underline underline-offset-2" onClick={() => bookingCall('PATCH', { bookingId: next.id, status: 'cancelled' })} disabled={visitBusy}>
                  Cancel
                </button>
              </div>
            </div>
          ) : addingVisit ? (
            <div className="mt-0.5 space-y-1.5">
              <input
                type="datetime-local"
                value={visitAt}
                onChange={(e) => setVisitAt(e.target.value)}
                className="h-8 w-full rounded-md border bg-white px-2 text-xs"
                aria-label="Visit date and time"
              />
              <div className="flex gap-2 text-[11px]">
                <button
                  className="font-medium underline underline-offset-2"
                  style={{ color: ACCENT }}
                  disabled={!visitAt || visitBusy}
                  onClick={() => bookingCall('POST', { startsAt: new Date(visitAt).toISOString() })}
                >
                  {visitBusy ? 'Saving…' : 'Save visit'}
                </button>
                <button className="text-muted-foreground underline underline-offset-2" onClick={() => setAddingVisit(false)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-0.5" style={{ color: INK }}>
              None
              <button
                className="ml-2 text-[11px] text-muted-foreground underline underline-offset-2"
                onClick={() => {
                  const d = new Date();
                  d.setDate(d.getDate() + 1);
                  d.setHours(10, 0, 0, 0);
                  setVisitAt(toLocalInput(d));
                  setAddingVisit(true);
                }}
              >
                Add visit
              </button>
            </div>
          )}
        </div>
      </div>
      {history.length > 0 && (
        <div className="text-xs text-muted-foreground">
          {history.map((b) => (
            <div key={b.id}>
              {visitLabel(b.startsAt)} · {BOOKING_STATUS[b.status] || b.status}
            </div>
          ))}
        </div>
      )}
      <div>
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Assigned to</div>
        <select
          value={thread.assignedTo?.id ?? ''}
          onChange={(e) => onPatch({ assignedToId: e.target.value || null })}
          className="mt-1 h-9 w-full rounded-md border bg-white px-2 text-sm"
        >
          <option value="">Unassigned</option>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button onClick={onManageTeam} className="mt-1.5 text-xs text-muted-foreground underline underline-offset-2">
          Manage your team
        </button>
      </div>
      <div>
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Notes</div>
        <div className="mt-1 space-y-1.5">
          <Textarea
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && noteDraft.trim()) noteCall('POST', { body: noteDraft });
            }}
            placeholder="Internal note — the contact never sees this"
            rows={2}
            className="min-h-[40px] resize-none text-xs"
            maxLength={2000}
          />
          <button className="text-[11px] font-medium underline underline-offset-2" style={{ color: ACCENT }} disabled={noteBusy || !noteDraft.trim()} onClick={() => noteCall('POST', { body: noteDraft })}>
            {noteBusy ? 'Saving...' : 'Add note'}
          </button>
        </div>
        {thread.notes.length > 0 && (
          <ul className="mt-2 space-y-2">
            {thread.notes.map((n) => (
              <li key={n.id} className="text-xs">
                <div className="flex items-baseline gap-2 text-[11px] text-muted-foreground">
                  <span>
                    {n.authorName} · {dateTimeOf(n.createdAt)}
                  </span>
                  <button className="underline underline-offset-2" disabled={noteBusy} onClick={() => noteCall('DELETE', { noteId: n.id })}>
                    Delete
                  </button>
                </div>
                <div className="whitespace-pre-wrap" style={{ color: INK }}>
                  {n.body}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {timeline.length > 0 && (
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Timeline</div>
          <ol className="mt-1.5 space-y-1.5">
            {timeline.map((t, i) => (
              <li key={i} className="text-xs">
                <span className="text-muted-foreground">{dateTimeOf(t.at)}</span> · {t.label}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5" style={{ color: INK }}>
        {value}
      </div>
    </div>
  );
}

function TeamDialog({
  open,
  onOpenChange,
  staff,
  onChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  staff: StaffMember[];
  onChange: (s: StaffMember[]) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const add = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/messaging/staff', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not add');
      onChange(json.staff);
      setName('');
      setEmail('');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not add');
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: string) => {
    const res = await fetch(`/api/messaging/staff?id=${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (res.ok) onChange(json.staff);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle style={{ color: INK }}>Your team</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">People you can assign conversations to. Front desk, a nurse, yourself.</p>
        <ul className="divide-y rounded-md border">
          {staff.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No one yet.</li>}
          {staff.map((s) => (
            <li key={s.id} className="flex items-center gap-2 px-3 py-2 text-sm">
              <span style={{ color: INK }}>{s.name}</span>
              {s.email && <span className="truncate text-xs text-muted-foreground">{s.email}</span>}
              <button onClick={() => remove(s.id)} className="ml-auto rounded p-1 text-muted-foreground hover:bg-muted" aria-label={`Remove ${s.name}`}>
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="h-9 text-sm" />
          <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (optional)" className="h-9 text-sm" />
          <Button onClick={add} disabled={busy || !name.trim()} className="h-9 shrink-0 gap-1 text-white" style={{ background: ACCENT }}>
            <UserPlus className="h-4 w-4" /> Add
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
