'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Copy, FlaskConical, Inbox, Info, Loader2, RefreshCw, Search, Send, ShieldAlert, CheckCircle2, BellOff, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ComposerContact } from './email-composer';
import { InboxReader } from './inbox-reader';
import { WrapEmail } from '@/components/wrap-email';
import {
  STAGE_CHIP, senderLabel, shortWhen, type InboxCounts, type InboxFilter, type InboxMailbox, type InboxRow, type ReplyRequest,
} from './inbox-types';

const FILTERS: { value: InboxFilter; label: string; countKey?: keyof InboxCounts }[] = [
  { value: 'unread', label: 'Unread', countKey: 'unread' },
  { value: 'all', label: 'All' },
  { value: 'needs_reply', label: 'Needs reply', countKey: 'needs_reply' },
  { value: 'archived', label: 'Archived' },
];

const EMPTY_COPY: Record<InboxFilter, string> = {
  unread: 'You are all caught up. No unread replies.',
  all: 'Nothing in your Inbox right now.',
  needs_reply: 'Nothing waiting on you. Every reply has an answer.',
  archived: 'Archived and ignored messages show up here.',
};

/** Keep older pages the member already loaded when a silent refresh brings back page one. */
function mergeRows(page: InboxRow[], prev: InboxRow[], pageHasMore: boolean) {
  if (!pageHasMore || page.length === 0) return page;
  const last = page[page.length - 1].receivedAt;
  const ids = new Set(page.map((r) => r.id));
  return [...page, ...prev.filter((r) => !ids.has(r.id) && r.receivedAt < last)];
}

export function InboxPanel({
  contacts, focusReplyId, onFocusHandled, onReply, onCompose, onOpenContact, refreshKey = 0, onUnreadChange,
}: {
  contacts: ComposerContact[];
  focusReplyId?: string | null;
  onFocusHandled?: () => void;
  onReply: (r: ReplyRequest) => void;
  onCompose: (contactIds?: string[]) => void;
  onOpenContact?: (contactId: string) => void;
  refreshKey?: number;
  onUnreadChange?: (unread: number) => void;
}) {
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [q, setQ] = useState('');
  const [qd, setQd] = useState('');
  const [rows, setRows] = useState<InboxRow[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [counts, setCounts] = useState<InboxCounts | null>(null);
  const [mailbox, setMailbox] = useState<InboxMailbox | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const reqRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<string | null>(null);
  useEffect(() => { selectedRef.current = selectedId; }, [selectedId]);

  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 300); return () => clearTimeout(t); }, [q]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const on = () => setIsMobile(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const fetchPage = useCallback(async (before?: string) => {
    const sp = new URLSearchParams({ filter });
    if (qd) sp.set('q', qd);
    if (before) sp.set('before', before);
    const res = await fetch(`/api/outreach/inbox?${sp.toString()}`, { cache: 'no-store' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || 'Could not load your Inbox.');
    return j as { replies: InboxRow[]; hasMore: boolean; counts: InboxCounts; mailbox: InboxMailbox; hasSent: boolean };
  }, [filter, qd]);

  const load = useCallback(async (silent = false) => {
    const id = ++reqRef.current;
    if (!silent) setLoading(true);
    try {
      const j = await fetchPage();
      if (id !== reqRef.current) return;
      setRows((prev) => {
        if (!silent) return j.replies;
        const merged = mergeRows(j.replies, prev, j.hasMore);
        // While reading an unread message in the Unread view, keep it in place instead of letting it vanish.
        const sel = selectedRef.current;
        const keep = sel && !merged.some((r) => r.id === sel) ? prev.find((r) => r.id === sel) : null;
        return keep ? [...merged, keep].sort((a, b) => (a.receivedAt < b.receivedAt ? 1 : -1)) : merged;
      });
      if (!silent || !j.hasMore) setHasMore(j.hasMore);
      setCounts(j.counts);
      setMailbox(j.mailbox);
    } catch (e) {
      if (!silent) toast.error(e instanceof Error ? e.message : 'Could not load your Inbox.');
    } finally {
      if (id === reqRef.current) setLoading(false);
    }
  }, [fetchPage]);

  useEffect(() => { load(false); }, [load, refreshKey]);

  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(true); }, 15_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => { if (counts) onUnreadChange?.(counts.unread); }, [counts, onUnreadChange]);

  useEffect(() => {
    if (!focusReplyId) return;
    setSelectedId(focusReplyId);
    onFocusHandled?.();
    // Opened from elsewhere (contact timeline, toast, deep link): bring the Inbox into view.
    // No cleanup on purpose: onFocusHandled clears focusReplyId right away, which would cancel the timer.
    setTimeout(() => rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  }, [focusReplyId, onFocusHandled]);

  // Full-screen reader on phones: stop the page behind it from scrolling.
  useEffect(() => {
    if (!(isMobile && selectedId)) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Hide the floating help bubble so it doesn't cover the reader's action bar.
    document.body.dataset.inboxReader = 'open';
    return () => { document.body.style.overflow = prev; delete document.body.dataset.inboxReader; };
  }, [isMobile, selectedId]);

  const select = (id: string) => {
    setSelectedId(id);
    setRows((prev) => prev.map((r) => (r.id === id && !r.readAt ? { ...r, readAt: new Date().toISOString() } : r)));
    setCounts((c) => {
      const row = rows.find((r) => r.id === id);
      return c && row && !row.readAt && !row.archivedAt && !row.ignoredAt ? { ...c, unread: Math.max(0, c.unread - 1) } : c;
    });
    setTimeout(() => load(true), 1200);
  };

  const removed = (id: string) => {
    const idx = rows.findIndex((r) => r.id === id);
    const rest = rows.filter((r) => r.id !== id);
    setRows(rest);
    const next = idx >= 0 ? rest[idx] ?? rest[idx - 1] : null;
    setSelectedId(!isMobile && next ? next.id : null);
  };

  const loadMore = async () => {
    const last = rows[rows.length - 1];
    if (!last) return;
    setLoadingMore(true);
    try {
      const j = await fetchPage(last.receivedAt);
      setRows((prev) => [...prev, ...j.replies.filter((r) => !prev.some((p) => p.id === r.id))]);
      setHasMore(j.hasMore);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not load more.');
    } finally {
      setLoadingMore(false);
    }
  };

  const sendDemo = async () => {
    setDemoBusy(true);
    try {
      const res = await fetch('/api/outreach/inbox/demo', { method: 'POST' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'Could not create a sample reply.');
      setQ(''); setQd('');
      if (filter !== 'all') setFilter('all'); else await load(true);
      setSelectedId(j.id);
      toast.success('Sample reply added', { description: 'It shows how replies look. It never changes your pipeline.' });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not create a sample reply.');
    } finally {
      setDemoBusy(false);
    }
  };

  const copyAddress = async () => {
    if (!mailbox) return;
    try { await navigator.clipboard.writeText(mailbox.address); toast.success('Reply address copied'); } catch { toast.error('Could not copy. Select the address and copy it.'); }
  };

  const firstLoad = loading && !counts;
  const nothingEver = !!counts && counts.all + counts.archived === 0 && !qd;

  if (firstLoad) {
    return (
      <div className="rounded-2xl border bg-card shadow-sm p-10 flex items-center justify-center text-sm text-muted-foreground gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading your Inbox…
      </div>
    );
  }

  if (nothingEver && mailbox) {
    return (
      <div className="rounded-2xl border bg-card shadow-sm px-6 py-14 sm:py-16 text-center">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-violet-100 dark:bg-violet-900/40 flex items-center justify-center"><Inbox className="w-7 h-7 text-violet-600 dark:text-violet-300" /></div>
        <h3 className="mt-5 text-lg font-semibold">No replies yet</h3>
        <p className="mt-1.5 text-sm text-muted-foreground max-w-md mx-auto">Replies to your outreach will show up here, tied to the right contact. Your reply address is</p>
        <div className="mt-3 inline-flex max-w-full items-center gap-1 rounded-full bg-muted pl-4 pr-1 py-1 text-sm">
          <span className="min-w-0 [overflow-wrap:anywhere] font-mono text-[13px]"><WrapEmail value={mailbox.address} /></span>
          <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={copyAddress} aria-label="Copy reply address"><Copy className="w-3.5 h-3.5" /></Button>
        </div>
        {!mailbox.live && (
          <p className="mt-3 text-xs text-muted-foreground max-w-md mx-auto">Incoming mail isn&apos;t switched on yet, so for now replies go straight to {mailbox.copiesTo}. Once it&apos;s on, they land here automatically.</p>
        )}
        <div className="mt-7 flex flex-col sm:flex-row gap-2 justify-center">
          <Button onClick={() => onCompose()} className="gap-1.5"><Send className="w-4 h-4" /> Send an introduction</Button>
          {/* Sample replies only until real incoming mail is live. */}
          {!mailbox.live && (
            <Button variant="outline" onClick={sendDemo} disabled={demoBusy} className="gap-1.5">
              {demoBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FlaskConical className="w-4 h-4" />} See a sample reply
            </Button>
          )}
        </div>
      </div>
    );
  }

  const reader = (variant: 'pane' | 'sheet') => selectedId && (
    <InboxReader
      key={selectedId}
      replyId={selectedId}
      contacts={contacts}
      variant={variant}
      onBack={() => setSelectedId(null)}
      onChanged={() => load(true)}
      onRemoved={removed}
      onReply={onReply}
      onOpenContact={onOpenContact}
    />
  );

  return (
    <>
      <div ref={rootRef} className="rounded-2xl border bg-card shadow-sm overflow-hidden scroll-mt-24">
        {mailbox && !mailbox.live && (
          <div className="flex items-start gap-2 px-4 py-2.5 text-xs bg-muted/60 text-muted-foreground border-b">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>Incoming mail isn&apos;t switched on yet. Until it is, real replies go to {mailbox.copiesTo}; sample replies show here.</span>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:h-[min(720px,calc(100vh-120px))] lg:min-h-[560px]">
          {/* List */}
          <div className="flex flex-col min-h-0 min-w-0 lg:border-r">
            <div className="p-3 space-y-3 border-b">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search replies" className="pl-9 pr-8 h-9" aria-label="Search replies" />
                  {q && <button type="button" onClick={() => setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground" aria-label="Clear search"><X className="w-3.5 h-3.5" /></button>}
                </div>
                <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => load(false)} aria-label="Refresh Inbox" title="Refresh">
                  <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
                </Button>
                {mailbox && !mailbox.live && (
                  <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={sendDemo} disabled={demoBusy} aria-label="Add a sample reply" title="Add a sample reply">
                    {demoBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FlaskConical className="w-4 h-4" />}
                  </Button>
                )}
              </div>
              <div role="tablist" aria-label="Filter replies" className="flex w-full min-w-0 gap-1 rounded-lg bg-muted p-1 overflow-x-auto">
                {FILTERS.map((f) => {
                  const n = f.countKey && counts ? counts[f.countKey] : 0;
                  const active = filter === f.value;
                  return (
                    <button key={f.value} role="tab" aria-selected={active} type="button" onClick={() => setFilter(f.value)}
                      className={cn('flex-1 min-w-fit whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-all flex items-center justify-center gap-1.5',
                        active ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                      {f.label}
                      {n > 0 && <span className={cn('min-w-[18px] h-[18px] px-1 rounded-full text-[10px] leading-[18px] font-semibold', active || f.value === 'unread' ? 'bg-violet-600 text-white' : 'bg-muted-foreground/15 text-foreground')}>{n > 99 ? '99+' : n}</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={cn('flex-1 min-h-0 lg:overflow-y-auto', loading && 'opacity-60 transition-opacity')}>
              {rows.length === 0 ? (
                <div className="px-6 py-14 text-center text-sm text-muted-foreground">
                  <Inbox className="w-7 h-7 mx-auto mb-2 opacity-40" />
                  {qd ? <>No replies match &ldquo;{qd}&rdquo;.</> : EMPTY_COPY[filter]}
                </div>
              ) : (
                <ul>
                  {rows.map((r) => <Row key={r.id} r={r} selected={r.id === selectedId} onClick={() => select(r.id)} />)}
                </ul>
              )}
              {hasMore && (
                <div className="p-3">
                  <Button variant="ghost" className="w-full" onClick={loadMore} disabled={loadingMore}>{loadingMore && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}Load older replies</Button>
                </div>
              )}
            </div>
          </div>

          {/* Reader (desktop) */}
          <div className="hidden lg:flex flex-col min-h-0 min-w-0">
            {selectedId && !isMobile ? reader('pane') : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-10">
                <div className="w-14 h-14 rounded-2xl bg-violet-50 dark:bg-violet-950/40 flex items-center justify-center"><Inbox className="w-7 h-7 text-violet-500" /></div>
                <p className="mt-4 font-medium">Pick a message to read it</p>
                {counts && <p className="mt-1 text-sm text-muted-foreground">{counts.unread} unread · {counts.needs_reply} waiting on you</p>}
                {mailbox && (
                  <button type="button" onClick={copyAddress} className="mt-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
                    Your reply address: <span className="font-mono [overflow-wrap:anywhere]"><WrapEmail value={mailbox.address} /></span><Copy className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {isMobile && selectedId && createPortal(
        <div className="fixed inset-0 z-50 bg-background flex flex-col" role="dialog" aria-modal="true" aria-label="Message">
          {reader('sheet')}
        </div> as Parameters<typeof createPortal>[0],
        document.body,
      )}
    </>
  );
}

function Row({ r, selected, onClick }: { r: InboxRow; selected: boolean; onClick: () => void }) {
  const unread = !r.readAt;
  const unknown = !r.contact;
  const stage = r.contact && (r.contact.stage === 'warm' || r.contact.stage === 'referring') ? STAGE_CHIP[r.contact.stage] : null;
  return (
    <li className="border-b last:border-b-0">
      <button type="button" onClick={onClick} aria-current={selected ? 'true' : undefined}
        className={cn('w-full text-left px-4 py-3 flex gap-2.5 transition-colors outline-none focus-visible:bg-muted',
          selected ? 'bg-violet-50 dark:bg-violet-950/30 shadow-[inset_3px_0_0_hsl(var(--primary))]' : 'hover:bg-muted/60')}>
        <span className="pt-[7px] w-2 shrink-0">{unread && <span className="block w-2 h-2 rounded-full bg-violet-600" aria-label="Unread" />}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className={cn('truncate text-sm', unread ? 'font-semibold' : 'font-medium')}>
              {senderLabel(r)}
              {r.contact?.practiceName && <span className="font-normal text-muted-foreground"> · {r.contact.practiceName}</span>}
            </span>
            <span className={cn('ml-auto text-xs shrink-0', unread ? 'text-violet-700 dark:text-violet-300 font-medium' : 'text-muted-foreground')}>{shortWhen(r.receivedAt)}</span>
          </span>
          <span className={cn('block truncate text-sm mt-0.5', unread ? 'text-foreground' : 'text-muted-foreground')}>{r.subject || '(no subject)'}</span>
          <span className="flex items-center gap-1.5 mt-0.5">
            <span className="truncate text-xs text-muted-foreground flex-1">{r.snippet}</span>
            {unknown && <span className="shrink-0 inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100"><ShieldAlert className="w-2.5 h-2.5" />Unknown</span>}
            {r.intent === 'opt_out' && <span className="shrink-0 inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-100"><BellOff className="w-2.5 h-2.5" />Stop</span>}
            {stage && <span className={cn('shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full', stage.className)}>{stage.label}</span>}
            {r.source === 'demo' && <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100">Sample</span>}
            {r.repliedBackAt && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-label="You replied" />}
          </span>
        </span>
      </button>
    </li>
  );
}
