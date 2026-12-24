'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ExternalLink, Hand, Inbox, Mail, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { RequestDrawer } from '@/components/admin/listings/request-drawer';
import { AgeChip, OPEN_STATUSES, StatusChip, fmtDate, patchListings, type QueueRow } from '@/components/admin/listings/shared';

const API = '/api/fulfillment';
const REFRESH_MS = 30_000;

type FulfillmentData = {
  me: { id: string; name: string; isAdmin: boolean };
  sla: number;
  autoAssign: { enabled: boolean; delayHours: number };
  rows: QueueRow[];
  stats: { mine: number; unassigned: number; overdueMine: number; team: number };
};
type Tab = 'mine' | 'shared' | 'done';

const isOpen = (r: QueueRow) => OPEN_STATUSES.includes(r.status);
const isUnassigned = (r: QueueRow) => !r.assistAssignee && !r.assigneeUserId;

export function FulfillmentClient() {
  const [data, setData] = useState<FulfillmentData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('mine');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await fetch(API, { cache: 'no-store' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401 || j?.disabled) { window.location.reload(); return; }
        throw new Error(j?.error || 'Could not load your tasks');
      }
      setData(j as FulfillmentData);
      setError(null);
    } catch (e: any) {
      console.error('[fulfillment] load failed', e);
      setError(e?.message || 'Could not load your tasks');
    } finally { if (manual) setRefreshing(false); }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, REFRESH_MS);
    const onVis = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [load]);

  const groups = useMemo(() => {
    const rows = data?.rows || [];
    const mine = rows.filter((r) => r.mine && isOpen(r)).sort((a, b) => Number(b.overdue) - Number(a.overdue) || (b.ageDays ?? 0) - (a.ageDays ?? 0));
    const shared = rows.filter((r) => isOpen(r) && isUnassigned(r));
    const done = rows.filter((r) => r.mine && !isOpen(r)).sort((a, b) => (b.markedLiveAt || b.updatedAt).localeCompare(a.markedLiveAt || a.updatedAt));
    return { mine, shared, done };
  }, [data]);

  const selected = useMemo(() => data?.rows.find((r) => r.id === selectedId) || null, [data, selectedId]);

  const claim = async (row: QueueRow) => {
    setClaiming(row.id);
    try {
      await patchListings({ kind: 'claim', id: row.id }, API);
      toast.success(`${row.publisherName} for ${row.np.name} is now yours`);
      await load();
      setTab('mine');
      setSelectedId(row.id);
    } catch (e: any) {
      toast.error(e?.message || 'Could not claim');
      void load();
    } finally { setClaiming(null); }
  };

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

  const list = groups[tab];
  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'mine', label: 'My tasks', count: groups.mine.length },
    { id: 'shared', label: 'Shared list', count: groups.shared.length },
    { id: 'done', label: 'Done (14 days)', count: groups.done.length },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-[#181e25]">Hi {data.me.name.replace(/^(dr|mr|mrs|ms|mx)\.?\s+/i, '').split(' ')[0]}</h1>
            <p className="mt-1 text-sm text-[#181e25]/65">
              Get each practice listed on its directory, then paste the live link and mark it live.
              {data.autoAssign.enabled ? ` Requests nobody claims within ${data.autoAssign.delayHours}h are assigned automatically.` : ''}
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" className="gap-1.5 border-[#181e25]/15" onClick={() => load(true)} disabled={refreshing}>
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="My open tasks" value={data.stats.mine} />
          <Stat label="My overdue" value={data.stats.overdueMine} tone={data.stats.overdueMine ? 'bad' : 'plain'} />
          <Stat label="Waiting in shared list" value={data.stats.unassigned} />
          <Stat label="Team open total" value={data.stats.team} />
        </div>
      </section>

      <div className="flex gap-1 overflow-x-auto rounded-lg bg-white p-1 shadow-sm" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`flex-1 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition ${tab === t.id ? 'bg-[#23864f] text-white' : 'text-[#181e25]/70 hover:bg-[#f6f3ee]'}`}
          >
            {t.label} <span className={`ml-1 rounded-full px-1.5 text-xs ${tab === t.id ? 'bg-white/20' : 'bg-[#181e25]/5'}`}>{t.count}</span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="rounded-xl bg-white px-6 py-12 text-center shadow-sm">
          <Inbox className="mx-auto h-8 w-8 text-[#23864f]/60" />
          <p className="mt-3 text-sm text-[#181e25]/70">
            {tab === 'mine' ? (groups.shared.length ? 'Nothing on your plate. Pick one from the Shared list.' : 'Nothing on your plate right now.')
              : tab === 'shared' ? 'The shared list is empty — every request has an owner.'
              : 'Listings you mark live show up here for 14 days.'}
          </p>
          {tab === 'mine' && groups.shared.length > 0 && <Button type="button" size="sm" className="mt-3 bg-[#23864f] hover:bg-[#1c6d41]" onClick={() => setTab('shared')}>Open the shared list</Button>}
        </div>
      ) : (
        <ul className="space-y-2.5">
          {list.map((r) => (
            <li key={r.id}>
              <div
                role="button" tabIndex={0}
                onClick={() => setSelectedId(r.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(r.id); } }}
                className={`flex cursor-pointer flex-col gap-3 rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md sm:flex-row sm:items-center sm:justify-between ${r.overdue && isOpen(r) ? 'ring-1 ring-red-200' : ''}`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#181e25]">{r.publisherName}</span>
                    <StatusChip status={r.status} />
                    <AgeChip row={r} sla={data.sla} />
                    {!!r.newMail && (r.mine || isUnassigned(r)) && <span className="inline-flex items-center gap-1 rounded-full bg-[#23864f] px-2 py-0.5 text-[11px] font-medium text-white"><Mail className="h-3 w-3" /> {r.newMail === 1 ? 'New email' : `${r.newMail} new emails`}</span>}
                  </div>
                  <div className="mt-1 truncate text-sm text-[#181e25]/70">
                    {r.np.name}{r.np.practiceName ? ` · ${r.np.practiceName}` : ''}{r.np.city ? ` · ${r.np.city}` : ''}{r.np.states?.length ? ` · ${r.np.states.join(', ')}` : ''}
                  </div>
                  <div className="mt-0.5 text-xs text-[#181e25]/50">
                    {tab === 'done' ? `Live ${fmtDate(r.markedLiveAt || r.updatedAt)}` : `Requested ${fmtDate(r.assistRequestedAt)}`}
                    {r.estMinutes ? ` · ~${r.estMinutes} min` : ''}
                    {r.npNote && tab !== 'done' ? ' · note from the practice' : ''}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  {tab === 'shared' && (
                    <Button type="button" size="sm" disabled={claiming === r.id} onClick={() => claim(r)} className="gap-1.5 bg-[#23864f] hover:bg-[#1c6d41]">
                      <Hand className="h-3.5 w-3.5" /> {claiming === r.id ? 'Claiming…' : 'Claim'}
                    </Button>
                  )}
                  {tab === 'done' && r.profileUrl && (
                    <a href={r.profileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1 rounded-md border border-[#181e25]/15 px-3 text-xs font-medium text-[#181e25] hover:bg-[#f6f3ee]">View listing <ExternalLink className="h-3 w-3" /></a>
                  )}
                  <Button type="button" size="sm" variant="outline" className="border-[#181e25]/15" onClick={() => setSelectedId(r.id)}>Open</Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <RequestDrawer
        row={selected}
        sla={data.sla}
        reps={[]}
        mode="rep"
        api={API}
        onClose={() => setSelectedId(null)}
        onSaved={() => { void load(); }}
      />
    </div>
  );
}

function Stat({ label, value, tone = 'plain' }: { label: string; value: number; tone?: 'plain' | 'bad' }) {
  return (
    <div className={`rounded-lg px-3 py-2.5 ${tone === 'bad' ? 'bg-red-50' : 'bg-[#f6f3ee]'}`}>
      <div className={`text-2xl font-semibold ${tone === 'bad' ? 'text-red-800' : 'text-[#181e25]'}`}>{value}</div>
      <div className={`text-xs ${tone === 'bad' ? 'text-red-800/80' : 'text-[#181e25]/60'}`}>{label}</div>
    </div>
  );
}
