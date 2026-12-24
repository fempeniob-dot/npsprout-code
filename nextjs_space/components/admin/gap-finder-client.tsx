'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { AlertTriangle, BookOpen, Map as MapIcon, Radio, RefreshCw, Waves } from 'lucide-react';
import type { Filters, GapDataset } from '@/lib/gap-finder/model';
import { DEFAULT_FILTERS, OFF, RAMP, VIEWS, passes, quintile, quintileBreaks } from '@/lib/gap-finder/model';
import { CountyMap } from '@/components/admin/gap-finder/county-map';
import { CountyPanel } from '@/components/admin/gap-finder/county-panel';
import { CountyTable, sortRows, type SortState } from '@/components/admin/gap-finder/county-table';
import { GapFilters } from '@/components/admin/gap-finder/filters';
import { GapMethod } from '@/components/admin/gap-finder/method';
import { LiveFeedPanel, type LiveStatus } from '@/components/admin/gap-finder/live-feed';
import { SmartZipPanel } from '@/components/admin/gap-finder/smart-zip';

type TabId = 'map' | 'live' | 'smartzip' | 'method';
const TABS: { id: TabId; label: string; icon: typeof MapIcon }[] = [
  { id: 'map', label: 'Opportunity map', icon: MapIcon },
  { id: 'live', label: 'Live NPI feed', icon: Radio },
  { id: 'smartzip', label: 'Smart ZIP plan', icon: Waves },
  { id: 'method', label: 'Method & limits', icon: BookOpen },
];
const isTab = (v: string | null): v is TabId => v === 'map' || v === 'live' || v === 'smartzip' || v === 'method';

function Header() {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#23864f]">Mental-health workforce · 3,144 U.S. counties</div>
      <h1 className="mt-1 text-2xl font-bold text-gray-900">Gap Finder</h1>
      <p className="mt-1 max-w-3xl text-sm leading-relaxed text-gray-500">
        Where are PMHNPs and therapists most needed? Each county is scored on residents with frequent mental distress per local prescriber (or therapist), counted
        across a roughly 30-mile catchment. The referral-pool view finds places where therapists are plentiful but prescribers are scarce, and the live feed shows
        who has registered since the snapshot.
      </p>
    </div>
  );
}

export function GapFinderClient() {
  const [data, setData] = useState<GapDataset | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      // Transient 5xx (e.g. a saturated DB pool during the admin check) is retried quietly.
      for (let i = 0; i < 3 && alive; i++) {
        try {
          const res = await fetch('/api/admin/gap-finder');
          if (res.status >= 500 && i < 2) { await new Promise((r) => setTimeout(r, 800 * (i + 1))); continue; }
          if (!res.ok) throw new Error(`Could not load the county dataset (${res.status}).`);
          const json = (await res.json()) as GapDataset;
          if (alive) setData(json);
          return;
        } catch (e) {
          if (i < 2) { await new Promise((r) => setTimeout(r, 800 * (i + 1))); continue; }
          if (!alive) return;
          console.error('[gap-finder] dataset load failed:', e);
          setErr(e instanceof Error ? e.message : 'Could not load the county dataset.');
        }
      }
    })();
    return () => { alive = false; };
  }, [attempt]);

  if (data) return <Workspace data={data} />;

  return (
    <div className="space-y-6">
      <Header />
      {err ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl bg-amber-50 p-6 text-sm text-amber-900 ring-1 ring-amber-200">
          <span className="flex items-center gap-2 font-medium"><AlertTriangle className="h-4 w-4" aria-hidden />{err}</span>
          <button
            type="button"
            onClick={() => { setErr(null); setAttempt((a) => a + 1); }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-white px-4 font-medium text-gray-900 shadow-sm ring-1 ring-amber-200 hover:bg-amber-100"
          >
            <RefreshCw className="h-4 w-4" aria-hidden /> Try again
          </button>
        </div>
      ) : (
        <div aria-busy="true" aria-label="Loading the county map" className="space-y-5">
          <div className="h-12 w-full max-w-md animate-pulse rounded-xl bg-gray-100" />
          <div className="h-28 animate-pulse rounded-2xl bg-gray-100" />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="aspect-[975/610] animate-pulse rounded-2xl bg-gray-100" />
            <div className="h-96 animate-pulse rounded-2xl bg-gray-100" />
          </div>
        </div>
      )}
    </div>
  );
}

function Workspace({ data }: { data: GapDataset }) {
  const { counties, meta, geo } = data;
  const [tab, setTab] = useState<TabId>('map');
  const [liveMounted, setLiveMounted] = useState(false);
  const [smartMounted, setSmartMounted] = useState(false);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [qInput, setQInput] = useState('');
  const [sort, setSort] = useState<SortState>({ key: null, dir: -1 });
  const [shown, setShown] = useState(50);
  const [selF, setSelF] = useState<string | null>(null);
  const [live, setLive] = useState<LiveStatus>({ mode: 'idle', fresh: 0 });
  const [freshSeen, setFreshSeen] = useState(0);
  const tabRef = useRef<TabId>('map');
  const tabsRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => { tabRef.current = tab; }, [tab]);

  // Deep link: /admin/gap-finder?tab=live
  useEffect(() => {
    const t = window.setTimeout(() => {
      const q = new URLSearchParams(window.location.search).get('tab');
      if (isTab(q) && q !== 'map') { setTab(q); if (q === 'live') setLiveMounted(true); if (q === 'smartzip') setSmartMounted(true); }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const go = useCallback((t: TabId, scroll = false) => {
    setTab(t);
    if (t === 'live') { setLiveMounted(true); setFreshSeen(live.fresh); }
    if (t === 'smartzip') setSmartMounted(true);
    const url = new URL(window.location.href);
    if (t === 'map') url.searchParams.delete('tab'); else url.searchParams.set('tab', t);
    window.history.replaceState(window.history.state, '', url.toString());
    const el = tabsRef.current;
    if (scroll && el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [live.fresh]);

  const onStatus = useCallback((s: LiveStatus) => {
    setLive(s);
    setFreshSeen((prev) => (tabRef.current === 'live' ? s.fresh : Math.min(prev, s.fresh)));
  }, []);

  const applyFilters = useCallback((patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setSelF(null); // like the original tool: a filter change re-focuses the top-ranked county
    setShown(50);
  }, []);

  useEffect(() => {
    const q = qInput.trim();
    if (q === filters.q) return;
    const t = window.setTimeout(() => applyFilters({ q }), 180);
    return () => window.clearTimeout(t);
  }, [qInput, filters.q, applyFilters]);

  const resetFilters = () => { setQInput(''); setFilters(DEFAULT_FILTERS); setSelF(null); setShown(50); };
  const dirty = qInput !== '' || (Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]).some((k) => k !== 'view' && filters[k] !== DEFAULT_FILTERS[k]);

  const byF = useMemo(() => new Map(counties.map((d) => [d.f, d])), [counties]);
  const rows = useMemo(() => geo.counties.map(([id]) => byF.get(meta.mapAliases[id] || id)), [geo, byF, meta]);
  const breaks = useMemo(() => quintileBreaks(counties), [counties]);
  const states = useMemo(() => [...new Set(counties.map((d) => d.s))].sort(), [counties]);
  const filtered = useMemo(() => counties.filter((d) => passes(d, filters)), [counties, filters]);
  const sorted = useMemo(() => sortRows(filtered, sort, filters.view), [filtered, sort, filters.view]);
  const score = VIEWS[filters.view].score;
  const fills = useMemo(
    () => rows.map((d) => (d && passes(d, filters) ? RAMP[quintile(d[score], breaks[score])] : OFF)),
    [rows, filters, score, breaks],
  );

  const selected = (selF ? byF.get(selF) : undefined) ?? sorted[0] ?? null;
  const selKey = selected?.f ?? null;

  const onMapSelect = useCallback((f: string) => {
    setSelF(f);
    if (window.innerWidth < 1024) window.setTimeout(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 0);
  }, []);
  const onTableSelect = useCallback((f: string) => setSelF(f), []);
  const onSort = useCallback((s: SortState) => { setSort(s); setShown(50); }, []);
  const openLive = useCallback(() => go('live', true), [go]);
  const openMap = useCallback(() => go('map', true), [go]);

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const next = e.key === 'ArrowRight' ? (i + 1) % TABS.length : e.key === 'ArrowLeft' ? (i + TABS.length - 1) % TABS.length : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    go(TABS[next].id);
    document.getElementById(`gf-tab-${TABS[next].id}`)?.focus();
  };

  const unseen = tab === 'live' ? 0 : Math.max(0, live.fresh - freshSeen);
  const liveDot =
    live.mode === 'live' ? 'bg-emerald-500' : live.mode === 'error' ? 'bg-amber-500' : live.mode === 'loading' ? 'bg-sky-500' : live.mode === 'paused' ? 'bg-gray-400' : '';

  return (
    <div className="space-y-6">
      <Header />

      <div ref={tabsRef} className="scroll-mt-4">
        <div role="tablist" aria-label="Gap Finder views" onKeyDown={onTabKey} className="inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-gray-100 p-1">
          {TABS.map((t) => {
            const on = tab === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                id={`gf-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`gf-panel-${t.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => go(t.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]/40 ${
                  on ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {t.label}
                {t.id === 'live' && liveDot && (
                  <span className="relative flex h-2 w-2" aria-hidden>
                    {live.mode === 'live' && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />}
                    <span className={`relative inline-flex h-2 w-2 rounded-full ${liveDot}`} />
                  </span>
                )}
                {t.id === 'live' && unseen > 0 && (
                  <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">
                    {unseen} new<span className="sr-only"> providers</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div id="gf-panel-map" role="tabpanel" aria-labelledby="gf-tab-map" hidden={tab !== 'map'} className="space-y-5">
        <GapFilters
          filters={filters}
          states={states}
          qInput={qInput}
          onQInput={setQInput}
          onChange={applyFilters}
          onReset={resetFilters}
          dirty={dirty}
        />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <CountyMap geo={geo} rows={rows} fills={fills} selF={selKey} view={filters.view} meta={meta} onSelect={onMapSelect} />
          <div ref={panelRef} className="scroll-mt-4 lg:sticky lg:top-4">
            <CountyPanel d={selected} view={filters.view} meta={meta} onOpenLive={openLive} />
          </div>
        </div>
        <CountyTable
          rows={sorted}
          view={filters.view}
          breaks={breaks}
          selF={selKey}
          onSelect={onTableSelect}
          sort={sort}
          onSort={onSort}
          shown={shown}
          onMore={() => setShown((n) => n + 50)}
        />
      </div>

      {/* Stays mounted after the first visit so polling and new-provider alerts continue on other tabs. */}
      <div id="gf-panel-live" role="tabpanel" aria-labelledby="gf-tab-live" hidden={tab !== 'live'}>
        {liveMounted && (
          <LiveFeedPanel
            county={selected}
            counties={counties}
            meta={meta}
            view={filters.view}
            onPickCounty={setSelF}
            onGoToMap={openMap}
            onStatus={onStatus}
          />
        )}
      </div>

      <div id="gf-panel-smartzip" role="tabpanel" aria-labelledby="gf-tab-smartzip" hidden={tab !== 'smartzip'}>
        {smartMounted && <SmartZipPanel />}
      </div>

      <div id="gf-panel-method" role="tabpanel" aria-labelledby="gf-tab-method" hidden={tab !== 'method'}>
        <GapMethod meta={meta} onOpenLive={openLive} />
      </div>
    </div>
  );
}
