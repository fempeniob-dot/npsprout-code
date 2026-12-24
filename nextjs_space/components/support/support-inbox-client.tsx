'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Hand, Inbox, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ConversationReader, type AgentInfo, type Me } from '@/components/support/conversation-reader';

const API = '/api/support/agent';
const REFRESH_MS = 10_000;

export type ListRow = {
  id: string;
  status: 'waiting' | 'active' | 'closed';
  subject: string;
  pageUrl: string | null;
  createdAt: string;
  claimedAt: string | null;
  closedAt: string | null;
  firstReplyAt: string | null;
  lastMessageAt: string;
  rating: number | null;
  assigneeId: string | null;
  agentName: string | null;
  member: { id: string; name: string; initials: string; email: string; plan: string; practice: string | null };
  lastMessage: { body: string; senderType: string; createdAt: string } | null;
  unread: boolean;
  memberTyping: boolean;
};

type Data = {
  me: Me;
  waiting: ListRow[];
  mine: ListRow[];
  closed: ListRow[];
  stats: { answered: number; medianFirstReplyMin: number | null; longestWaitMin: number | null; avgRating: number | null; ratedCount: number; waitingCount: number };
  slaMinutes: number;
  snippets: string[];
  agents: AgentInfo[];
};
type Tab = 'waiting' | 'mine' | 'closed';

export function ageMinutes(iso: string, now = Date.now()) {
  return Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
}
export function ageLabel(iso: string) {
  const m = ageMinutes(iso);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h`;
  return `${Math.floor(h / 24)} d`;
}
export function pageLabel(url: string | null) {
  if (!url) return null;
  try {
    const p = url.startsWith('http') ? new URL(url).pathname : url.split('?')[0];
    if (p === '/' || !p) return 'Home';
    return p.replace(/^\//, '').split('/').map((s) => s.replace(/-/g, ' ')).join(' › ');
  } catch {
    return url;
  }
}

export function SupportInboxClient() {
  const router = useRouter();
  const params = useSearchParams();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [tab, setTab] = useState<Tab>('waiting');
  const [selectedId, setSelectedId] = useState<string | null>(params?.get('c') || null);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const seenWaiting = useRef<Set<string> | null>(null);
  const tabTouched = useRef(false);

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await fetch(API, { cache: 'no-store' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) { window.location.reload(); return; }
        if (res.status === 403) { setForbidden(true); return; }
        throw new Error(j?.error || 'Could not load the inbox');
      }
      const d = j as Data;
      // Toast for brand-new waiting conversations (not on the first load).
      const ids = new Set(d.waiting.map((r) => r.id));
      if (seenWaiting.current) {
        const fresh = d.waiting.filter((r) => !seenWaiting.current!.has(r.id));
        if (fresh.length) {
          const r = fresh[0];
          toast(`${r.member.name} is waiting`, {
            description: r.subject.slice(0, 100),
            action: { label: 'Open', onClick: () => { setTab('waiting'); setSelectedId(r.id); } },
          });
        }
      }
      seenWaiting.current = ids;
      setData(d);
      setError(null);
    } catch (e: any) {
      console.error('[support] load failed', e);
      setError(e?.message || 'Could not load the inbox');
    } finally { if (manual) setRefreshing(false); }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, REFRESH_MS);
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const onVis = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); clearInterval(tick); document.removeEventListener('visibilitychange', onVis); };
  }, [load]);

  // Land on the most useful tab the first time: Mine if there is active work, else Waiting.
  useEffect(() => {
    if (!data || tabTouched.current) return;
    tabTouched.current = true;
    if (selectedId) {
      const inMine = data.mine.some((r) => r.id === selectedId);
      const inClosed = data.closed.some((r) => r.id === selectedId);
      setTab(inMine ? 'mine' : inClosed ? 'closed' : 'waiting');
    } else if (!data.waiting.length && data.mine.length) setTab('mine');
  }, [data, selectedId]);

  // Keep ?c= in the URL so a refresh or a shared link lands on the same chat.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (selectedId) url.searchParams.set('c', selectedId); else url.searchParams.delete('c');
    window.history.replaceState(null, '', url.toString());
  }, [selectedId]);

  const list = useMemo(() => (data ? data[tab] : []), [data, tab]);
  const selectedRow = useMemo(() => data ? [...data.waiting, ...data.mine, ...data.closed].find((r) => r.id === selectedId) || null : null, [data, selectedId]);

  const claim = async (row: ListRow) => {
    setClaiming(row.id);
    try {
      const res = await fetch(`${API}/${row.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'claim' }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || 'Could not claim');
      toast.success(`${row.member.name} is now yours`);
      await load();
      setTab('mine');
      setSelectedId(row.id);
    } catch (e: any) {
      toast.error(e?.message || 'Could not claim');
      void load();
    } finally { setClaiming(null); }
  };

  if (forbidden) {
    return (
      <div className="mx-auto max-w-md rounded-xl bg-white p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-[#181e25]">Support is not switched on for you</h1>
        <p className="mt-2 text-sm text-[#181e25]/70">Ask your admin to switch on Support for your account.</p>
        <Button type="button" size="sm" className="mt-3 bg-[#23864f] hover:bg-[#1c6d41]" onClick={() => router.push('/fulfillment')}>Go to Listings</Button>
      </div>
    );
  }
  if (error && !data) {
    return (
      <div className="rounded-xl bg-white p-6 text-center shadow-sm">
        <p className="text-sm text-[#181e25]/75">{error}</p>
        <Button type="button" size="sm" className="mt-3 bg-[#23864f] hover:bg-[#1c6d41]" onClick={() => load(true)}>Try again</Button>
      </div>
    );
  }
  if (!data) {
    return <div className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div>;
  }

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'waiting', label: 'Waiting', count: data.waiting.length },
    { id: 'mine', label: 'Mine', count: data.mine.length },
    { id: 'closed', label: 'Closed today', count: data.closed.length },
  ];
  const firstName = data.me.name.replace(/^(dr|mr|mrs|ms|mx)\.?\s+/i, '').split(' ')[0];
  const unreadMine = data.mine.filter((r) => r.unread).length;

  return (
    <div className="space-y-5">
      <section className="rounded-xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-[#181e25]">Hi {firstName}</h1>
            <p className="mt-1 text-sm text-[#181e25]/65">
              Members who tapped <span className="font-medium">Talk to a human</span> land here. Replying to a waiting chat makes it yours — no separate claim needed. Aim to answer within {data.slaMinutes} min.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" className="gap-1.5 border-[#181e25]/15" onClick={() => load(true)} disabled={refreshing}>
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Waiting for a human" value={String(data.waiting.length)} tone={data.waiting.length ? 'warn' : 'plain'} />
          <Stat label="Mine, unread" value={String(unreadMine)} tone={unreadMine ? 'bad' : 'plain'} />
          <Stat label="Answered today" value={String(data.stats.answered)} />
          <Stat label="Median first reply" value={data.stats.medianFirstReplyMin == null ? '—' : `${data.stats.medianFirstReplyMin} min`} />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="min-w-0 space-y-3">
          <div className="flex gap-1 overflow-x-auto rounded-lg bg-white p-1 shadow-sm" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                className={`flex-1 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition ${tab === t.id ? 'bg-[#23864f] text-white' : 'text-[#181e25]/70 hover:bg-[#f6f3ee]'}`}
              >
                {t.label} <span className={`ml-1 rounded-full px-1.5 text-xs ${tab === t.id ? 'bg-white/20' : t.id === 'waiting' && t.count ? 'bg-amber-100 text-amber-900' : 'bg-[#181e25]/5'}`}>{t.count}</span>
              </button>
            ))}
          </div>

          {list.length === 0 ? (
            <div className="rounded-xl bg-white px-6 py-12 text-center shadow-sm">
              <Inbox className="mx-auto h-8 w-8 text-[#23864f]/60" />
              <p className="mt-3 text-sm text-[#181e25]/70">
                {tab === 'waiting' ? 'Nobody is waiting. New requests show up here within 10 seconds.'
                  : tab === 'mine' ? (data.waiting.length ? 'Nothing on your plate. Pick one from Waiting.' : 'Nothing on your plate right now.')
                  : 'Chats closed today show up here.'}
              </p>
              {tab === 'mine' && data.waiting.length > 0 && <Button type="button" size="sm" className="mt-3 bg-[#23864f] hover:bg-[#1c6d41]" onClick={() => setTab('waiting')}>Open Waiting</Button>}
            </div>
          ) : (
            <ul className="space-y-2">
              {list.map((r) => {
                const waitedMin = ageMinutes(r.createdAt, now);
                const overSla = r.status === 'waiting' && waitedMin >= data.slaMinutes;
                const active = r.id === selectedId;
                return (
                  <li key={r.id}>
                    <div
                      role="button" tabIndex={0}
                      onClick={() => setSelectedId(r.id)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(r.id); } }}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl bg-white p-3.5 shadow-sm transition hover:shadow-md ${active ? 'ring-2 ring-[#23864f]' : overSla ? 'ring-1 ring-amber-300' : ''}`}
                    >
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#23864f]/10 text-xs font-semibold text-[#1c6d41]">{r.member.initials}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`truncate text-sm ${r.unread ? 'font-semibold text-[#181e25]' : 'font-medium text-[#181e25]/90'}`}>{r.member.name}</span>
                          {r.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-[#23864f]" aria-label="Unread" />}
                          <span className={`ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[11px] ${overSla ? 'bg-amber-100 text-amber-900' : 'bg-[#181e25]/5 text-[#181e25]/60'}`}>
                            {r.status === 'closed' && r.closedAt ? `closed ${ageLabel(r.closedAt)} ago` : r.status === 'waiting' ? `waiting ${ageLabel(r.createdAt)}` : ageLabel(r.lastMessageAt)}
                          </span>
                        </div>
                        <div className="truncate text-xs text-[#181e25]/55">{r.member.practice || r.member.email}{pageLabel(r.pageUrl) ? ` · from ${pageLabel(r.pageUrl)}` : ''}</div>
                        <div className="mt-1 line-clamp-2 text-sm text-[#181e25]/75">
                          {r.memberTyping ? <span className="italic text-[#23864f]">typing…</span> : r.lastMessage ? `${r.lastMessage.senderType === 'agent' ? 'You: ' : ''}${r.lastMessage.body}` : r.subject}
                        </div>
                        {tab === 'closed' && r.rating != null && <div className="mt-1 text-[11px] text-amber-600">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</div>}
                        {tab === 'closed' && r.agentName && <div className="text-[11px] text-[#181e25]/50">handled by {r.agentName}</div>}
                      </div>
                      {tab === 'waiting' && (
                        <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                          <Button type="button" size="sm" disabled={claiming === r.id} onClick={() => claim(r)} className="gap-1.5 bg-[#23864f] hover:bg-[#1c6d41]">
                            <Hand className="h-3.5 w-3.5" /> {claiming === r.id ? 'Claiming…' : 'Claim'}
                          </Button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="min-w-0">
          {selectedId ? (
            <ConversationReader
              key={selectedId}
              id={selectedId}
              me={data.me}
              agents={data.agents}
              snippets={data.snippets}
              slaMinutes={data.slaMinutes}
              initialRow={selectedRow}
              onBack={() => setSelectedId(null)}
              onChanged={() => { void load(); }}
            />
          ) : (
            <div className="hidden h-full min-h-[320px] items-center justify-center rounded-xl border border-dashed border-[#181e25]/15 bg-white/60 p-6 text-center text-sm text-[#181e25]/55 lg:flex">
              Pick a conversation to read it here. Replying to a waiting one claims it for you.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, tone = 'plain' }: { label: string; value: string; tone?: 'plain' | 'bad' | 'warn' }) {
  const bg = tone === 'bad' ? 'bg-red-50' : tone === 'warn' ? 'bg-amber-50' : 'bg-[#f6f3ee]';
  const fg = tone === 'bad' ? 'text-red-800' : tone === 'warn' ? 'text-amber-900' : 'text-[#181e25]';
  return (
    <div className={`rounded-lg px-3 py-2.5 ${bg}`}>
      <div className={`text-2xl font-semibold ${fg}`}>{value}</div>
      <div className={`text-xs ${tone === 'plain' ? 'text-[#181e25]/60' : `${fg}/80`}`}>{label}</div>
    </div>
  );
}
