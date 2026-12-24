'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';
import { AlertTriangle, BookOpen, Inbox, LayoutDashboard, ListChecks, RefreshCw, Search, Settings2 } from 'lucide-react';
import { type Data, type QueueRow } from './listings/shared';
import { OverviewTab } from './listings/overview-tab';
import { AssistedTab } from './listings/assisted-tab';
import { QueueTab, type QueuePreset } from './listings/queue-tab';
import { RequestDrawer } from './listings/request-drawer';
import { SettingsTab } from './listings/settings-tab';
import { AuditsTab, ChecklistTab, RegistryTab } from './listings/support-tabs';

type Tab = 'overview' | 'queue' | 'checklist' | 'registry' | 'assisted' | 'audits' | 'settings';
const TABS: Tab[] = ['overview', 'queue', 'checklist', 'registry', 'assisted', 'audits', 'settings'];

/** Deep links from the Admin Overview inbox: /admin/listings?tab=queue&preset=overdue (SSR-safe via useSearchParams). */
function readDeepLink(sp: { get(name: string): string | null }): { tab: Tab; preset: QueuePreset | null } {
  const t = sp.get('tab') as Tab | null;
  const tab = t && TABS.includes(t) ? t : 'overview';
  const p = sp.get('preset');
  const preset: QueuePreset | null = p === 'overdue' ? { overdue: true } : p ? { status: p } : null;
  return { tab, preset };
}

export default function ListingsOpsClient() {
  const searchParams = useSearchParams();
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(() => readDeepLink(searchParams).tab);
  const [preset, setPreset] = useState<QueuePreset | null>(() => readDeepLink(searchParams).preset);
  const [presetKey, setPresetKey] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/admin/listings', { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status === 403 ? 'Admin access required' : await res.text());
      setData(await res.json()); setError(null);
    } catch (e: any) {
      console.error('[admin/listings] load failed', e);
      setError(e?.message || 'Could not load');
      if (!silent) toast.error('Could not load Directory Submission Ops data');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    void load(true);
    // Keep the shared list fresh while reps claim and finish requests.
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(true); }, 30_000);
    const onVis = () => { if (document.visibilityState === 'visible') void load(true); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [load]);

  const refreshSilent = useCallback(() => load(true), [load]);
  const goQueue = useCallback((p?: QueuePreset) => { setPreset(p || {}); setPresetKey((k) => k + 1); setTab('queue'); }, []);
  const openRow: QueueRow | null = data && openId ? data.queue.find((r) => r.id === openId) || null : null;
  const pendingChecklist = data ? data.checklist.filter((c) => !c.done).length : 0;

  const tabs: { key: Tab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number; alert?: boolean }[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'queue', label: 'Queue', icon: Inbox, badge: data?.stats.open, alert: !!data?.stats.overdue },
    { key: 'checklist', label: 'Setup checklist', icon: ListChecks, badge: data ? pendingChecklist : undefined },
    { key: 'registry', label: 'Directories', icon: BookOpen },
    { key: 'assisted', label: 'Assisted submissions', icon: ListChecks },
    { key: 'audits', label: 'Visibility audits', icon: Search },
    { key: 'settings', label: 'Settings', icon: Settings2 },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#181e25]">Directory Submission Ops</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#181e25]/60">
            One place to get every practice&apos;s directory listings live fast. Work the queue oldest-first, keep the practice posted, and watch time-to-live fall.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <GuideMeButton tourId="listings-work-request" />
          {data?.stats.overdue ? (
            <button type="button" onClick={() => goQueue({ overdue: true })} className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-200"><AlertTriangle className="h-3.5 w-3.5" /> {data.stats.overdue} past SLA</button>
          ) : null}
          <Button variant="outline" size="sm" onClick={() => load()} disabled={loading} className="gap-1.5 border-[#181e25]/15">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      {data && tab !== 'overview' && (
        <div className="grid grid-cols-3 gap-2 sm:max-w-xl" role="group" aria-label="Queue at a glance">
          {([
            { label: 'Waiting', value: data.stats.queued, hint: 'Requested, not claimed', preset: { status: 'assist_requested' } as QueuePreset, alert: false },
            { label: 'In progress', value: data.stats.inProgress, hint: 'Being worked', preset: { status: 'assist_in_progress' } as QueuePreset, alert: false },
            { label: `Past SLA (${data.sla}d)`, value: data.stats.overdue, hint: data.stats.overdue ? 'Work these first' : 'All within SLA', preset: { overdue: true } as QueuePreset, alert: data.stats.overdue > 0 },
          ]).map((k) => (
            <button
              key={k.label} type="button" onClick={() => goQueue(k.preset)} aria-label={`${k.label}: ${k.value}. Open in queue`}
              className={`min-h-[44px] rounded-xl border px-3 py-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${k.alert ? 'border-red-200 bg-red-50' : 'border-[#181e25]/10 bg-white'}`}
            >
              <div className={`text-[11px] font-medium uppercase tracking-wide ${k.alert ? 'text-red-800' : 'text-[#181e25]/55'}`}>{k.label}</div>
              <div className={`text-xl font-semibold tabular-nums ${k.alert ? 'text-red-900' : 'text-[#181e25]'}`}>{k.value}</div>
              <div className={`hidden text-[11px] sm:block ${k.alert ? 'text-red-800/80' : 'text-[#181e25]/50'}`}>{k.hint}</div>
            </button>
          ))}
        </div>
      )}

      <div className="-mx-1 overflow-x-auto px-1">
        <div className="inline-flex min-w-full gap-1 rounded-xl border border-[#181e25]/10 bg-white p-1 shadow-sm sm:min-w-0">
          {tabs.map((t) => (
            <button
              key={t.key} type="button" data-coach={t.key === 'queue' ? 'lo-tab-queue' : undefined} onClick={() => { setTab(t.key); if (t.key === 'queue') setPreset(null); }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition ${tab === t.key ? 'bg-[#23864f] text-white' : 'text-[#181e25]/70 hover:bg-[#f6f3ee]'}`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
              {t.badge != null && t.badge > 0 && <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${tab === t.key ? 'bg-white/20 text-white' : t.alert ? 'bg-red-100 text-red-800' : 'bg-[#f6f3ee] text-[#181e25]/70'}`}>{t.badge}</span>}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}</div>
          {[0, 1].map((i) => <Skeleton key={i} className="h-48 w-full rounded-xl" />)}
        </div>
      ) : error && !data ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center">
          <AlertTriangle className="mx-auto h-7 w-7 text-red-600" />
          <h2 className="mt-2 text-sm font-semibold text-red-900">Could not load the ops portal</h2>
          <p className="mt-1 text-xs text-red-800/80">{error}</p>
          <Button type="button" size="sm" variant="outline" className="mt-4 border-red-300" onClick={() => load()}>Try again</Button>
        </div>
      ) : data ? (
        <>
          {tab === 'overview' && <OverviewTab data={data} onGoQueue={goQueue} onGoChecklist={() => setTab('checklist')} onSaved={refreshSilent} />}
          {tab === 'queue' && <QueueTab key={presetKey} rows={data.queue} sla={data.sla} reps={data.reps} preset={preset} onOpen={(r) => setOpenId(r.id)} onSaved={refreshSilent} />}
          {tab === 'checklist' && <ChecklistTab items={data.checklist} onSaved={refreshSilent} />}
          {tab === 'registry' && <RegistryTab rows={data.registry} paused={data.paused} onSaved={refreshSilent} />}
          {tab === 'assisted' && <AssistedTab rows={data.queue} onOpen={r => setOpenId(r.id)} />}
          {tab === 'audits' && <AuditsTab rows={data.audits} />}
          {tab === 'settings' && <SettingsTab key={`${data.sla}|${(data.repNames ?? data.reps).join(',')}`} sla={data.sla} reps={data.repNames ?? data.reps} team={data.team} autoAssign={data.autoAssign} onSaved={refreshSilent} />}
          <RequestDrawer row={openRow} sla={data.sla} reps={data.reps} onClose={() => setOpenId(null)} onSaved={refreshSilent} />
          <CoachTour tourId="listings-work-request" />
        </>
      ) : null}
    </div>
  );
}
