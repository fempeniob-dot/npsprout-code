'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, ExternalLink, MapPin, Pause, Play, RefreshCw, Search } from 'lucide-react';
import type { County, GapMeta, LiveFeed, LiveKind, ViewId } from '@/lib/gap-finder/model';
import { STATE_NAMES, townsOf } from '@/lib/gap-finder/model';
import { CARD, Eyebrow, SELECT, Seg } from './ui';

export const POLL_MS = 60_000;
const RETRY_MS = 15_000;
const DAY = 86_400_000;

export type LiveStatus = { mode: 'idle' | 'loading' | 'live' | 'paused' | 'error'; fresh: number };

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** "June 2025" → "2025-06-01" (start of the snapshot month). */
function vintageStart(v: string): string {
  const m = /([a-z]+)\s+(\d{4})/i.exec(v);
  const i = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1;
  return m && i >= 0 ? `${m[2]}-${String(i + 1).padStart(2, '0')}-01` : '9999-12-31';
}
const dayMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
function fmtDate(iso: string) {
  const t = dayMs(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }) : '–';
}
function ago(iso: string, ref: number) {
  const t = dayMs(iso);
  if (!Number.isFinite(t)) return '';
  const d = Math.max(0, Math.floor((ref - t) / DAY));
  if (d === 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 60) return `${d} days ago`;
  const mo = Math.round(d / 30.4);
  return mo < 24 ? `${mo} months ago` : `${Math.round(d / 365)} years ago`;
}
const normTown = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

const ROLES: Record<LiveKind, string[]> = { rx: ['PMHNP', 'Psych CNS', 'Psychiatrist'], tx: ['LCSW', 'Psychologist', 'Counselor', 'MFT'] };
const ROLE_STYLE: Record<string, string> = {
  PMHNP: 'bg-violet-50 text-violet-700 ring-violet-200',
  'Psych CNS': 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  Psychiatrist: 'bg-sky-50 text-sky-700 ring-sky-200',
  LCSW: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Psychologist: 'bg-teal-50 text-teal-700 ring-teal-200',
  Counselor: 'bg-amber-50 text-amber-800 ring-amber-200',
  MFT: 'bg-rose-50 text-rose-700 ring-rose-200',
};

type Props = {
  county: County | null;
  counties: County[];
  meta: GapMeta;
  view: ViewId;
  onPickCounty: (f: string) => void;
  onGoToMap: () => void;
  onStatus: (s: LiveStatus) => void;
};

export function LiveFeedPanel({ county, counties, meta, view, onPickCounty, onGoToMap, onStatus }: Props) {
  const [kindPick, setKindPick] = useState<LiveKind | null>(null);
  const kind: LiveKind = kindPick ?? (view === 'tx' ? 'tx' : 'rx');
  const towns = useMemo(() => (county ? townsOf(county) : []), [county]);
  const [townPick, setTownPick] = useState<{ f: string; town: string } | null>(null);
  const town = county ? (townPick && townPick.f === county.f ? townPick.town : towns[0] ?? '') : '';
  const [otherTown, setOtherTown] = useState('');
  const [paused, setPaused] = useState(false);
  const [feed, setFeed] = useState<LiveFeed | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  const [role, setRole] = useState('all');
  const [sinceOnly, setSinceOnly] = useState(false);
  const [limit, setLimit] = useState(40);
  const [now, setNow] = useState(0);
  const [q, setQ] = useState('');
  const [qOpen, setQOpen] = useState(false);

  const nextAt = useRef(0);
  const [nextAtMs, setNextAtMs] = useState(0);
  const busy = useRef(false);
  const reqId = useRef(0);
  const pausedRef = useRef(false);
  const seen = useRef<{ key: string; npis: Set<string> }>({ key: '', npis: new Set() });

  const scopeKey = county && town ? `${county.s}|${normTown(town)}|${kind}` : '';
  const sinceISO = useMemo(() => vintageStart(meta.vintage), [meta.vintage]);

  const load = useCallback(async (force = false) => {
    if (!county || !town) return;
    const id = ++reqId.current;
    busy.current = true;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ state: county.s, city: town, kind });
      if (force) qs.set('force', '1');
      const res = await fetch(`/api/admin/gap-finder/live?${qs}`, { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (id !== reqId.current) return;
      if (!res.ok) throw new Error((body as { error?: string }).error || `Live feed unavailable (${res.status})`);
      const f = body as LiveFeed;
      nextAt.current = Date.now() + POLL_MS;
      setNextAtMs(nextAt.current);
      if (seen.current.key !== scopeKey) {
        seen.current = { key: scopeKey, npis: new Set(f.providers.map((p) => p.npi)) };
        setFresh(new Set());
      } else {
        const added = f.providers.filter((p) => !seen.current.npis.has(p.npi));
        if (added.length) {
          added.forEach((p) => seen.current.npis.add(p.npi));
          setFresh((prev) => new Set([...prev, ...added.map((p) => p.npi)]));
          toast.success(`${added.length} new ${added.length === 1 ? 'provider' : 'providers'} in ${town}, ${county.s}`, {
            description: added.slice(0, 3).map((p) => `${p.name} (${p.role})`).join(', '),
          });
        }
      }
      setFeed(f);
      setErr(null);
    } catch (e) {
      if (id !== reqId.current) return;
      nextAt.current = Date.now() + RETRY_MS;
      setNextAtMs(nextAt.current);
      console.error('[gap-finder] live NPI feed failed:', e);
      setErr(e instanceof Error ? e.message : 'Live feed unavailable');
    } finally {
      if (id === reqId.current) { busy.current = false; setLoading(false); }
    }
  }, [county, town, kind, scopeKey]);

  useEffect(() => { pausedRef.current = paused; }, [paused]);

  // One ticker drives the countdown and the 60s poll; hidden tabs skip polls and catch up on return.
  useEffect(() => {
    if (!scopeKey) return;
    const kick = window.setTimeout(() => { setNow(Date.now()); void load(); }, 0);
    const iv = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (!pausedRef.current && !document.hidden && !busy.current && t >= nextAt.current) void load();
    }, 1000);
    return () => { window.clearTimeout(kick); window.clearInterval(iv); };
  }, [load, scopeKey]);

  const current = feed && scopeKey === `${feed.state}|${normTown(feed.city)}|${feed.kind}` ? feed : null;
  const mode: LiveStatus['mode'] = !scopeKey ? 'idle' : err ? 'error' : paused ? 'paused' : !current ? 'loading' : 'live';
  useEffect(() => { onStatus({ mode, fresh: fresh.size }); }, [mode, fresh.size, onStatus]);

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    return counties.filter((d) => d.n.toLowerCase().includes(s) || d.t.toLowerCase().includes(s)).sort((a, b) => b.p - a.p).slice(0, 8);
  }, [q, counties]);

  if (!county) {
    return (
      <div className={`${CARD} flex flex-col items-center gap-3 px-6 py-16 text-center`}>
        <MapPin className="h-8 w-8 text-gray-300" aria-hidden />
        <p className="text-sm text-gray-600">Pick a county on the opportunity map to stream its newest registered clinicians.</p>
        <button type="button" onClick={onGoToMap} className="min-h-[40px] rounded-lg bg-[#23864f] px-4 text-sm font-semibold text-white hover:bg-[#1c6d41]">Open the map</button>
      </div>
    );
  }

  const providers = current?.providers ?? [];
  const ref = current ? Date.parse(current.fetchedAt) : 0;
  const sinceCount = providers.filter((p) => p.enumeratedAt >= sinceISO).length;
  const last90 = providers.filter((p) => ref - dayMs(p.enumeratedAt) <= 90 * DAY).length;
  const roles = ROLES[kind];
  const activeRole = roles.includes(role) ? role : 'all';
  const list = providers.filter((p) => (activeRole === 'all' || p.role === activeRole) && (!sinceOnly || p.enumeratedAt >= sinceISO));
  const snapshot = kind === 'rx' ? county.np + county.md : county.sw + county.phd + county.co;
  const secs = Math.max(0, Math.ceil((nextAtMs - now) / 1000));
  const kindNoun = kind === 'rx' ? 'prescribers' : 'therapists';

  const applyTown = (t: string) => { setTownPick({ f: county.f, town: t }); setRole('all'); setLimit(40); };
  const submitOther = (e: React.FormEvent) => {
    e.preventDefault();
    const t = otherTown.trim();
    if (!t) return;
    if (!/^[\p{L} .'\-]{2,60}$/u.test(t)) { toast.error('Use letters only for the town name.'); return; }
    applyTown(t);
    setOtherTown('');
  };

  const STATUS = {
    live: { dot: 'bg-emerald-500', ring: 'bg-emerald-400', text: 'Live', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
    loading: { dot: 'bg-sky-500', ring: 'bg-sky-400', text: 'Connecting', cls: 'bg-sky-50 text-sky-700 ring-sky-200' },
    paused: { dot: 'bg-gray-400', ring: '', text: 'Paused', cls: 'bg-gray-100 text-gray-600 ring-gray-200' },
    error: { dot: 'bg-amber-500', ring: 'bg-amber-400', text: 'Retrying', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
    idle: { dot: 'bg-gray-300', ring: '', text: 'Idle', cls: 'bg-gray-100 text-gray-600 ring-gray-200' },
  }[mode];

  return (
    <div className="space-y-5">
      <div className={`${CARD} space-y-5 p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <Eyebrow>Live feed · CMS NPPES NPI Registry</Eyebrow>
            <h2 className="mt-1.5 font-serif text-2xl font-semibold text-gray-900">{town}, {county.s}</h2>
            <p className="mt-0.5 text-sm text-gray-600">
              Newest {kindNoun} with a practice location here · {county.n}, {STATE_NAMES[county.s] ?? county.s}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${STATUS.cls}`} aria-live="polite">
              <span className="relative flex h-2 w-2">
                {STATUS.ring && mode !== 'paused' && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${STATUS.ring}`} />}
                <span className={`relative inline-flex h-2 w-2 rounded-full ${STATUS.dot}`} />
              </span>
              {STATUS.text}
            </span>
            {current && now > 0 && (
              <span className="text-xs tabular-nums text-gray-500">
                Updated {new Date(ref).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
                {!paused && <> · next in {secs}s</>}
              </span>
            )}
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-200 hover:bg-gray-50"
            >
              {paused ? <Play className="h-3.5 w-3.5" aria-hidden /> : <Pause className="h-3.5 w-3.5" aria-hidden />}
              {paused ? 'Resume' : 'Pause'}
            </button>
            <button
              type="button"
              onClick={() => void load(true)}
              disabled={loading}
              aria-label="Refresh now"
              title="Refresh now"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-700 ring-1 ring-inset ring-gray-200 hover:bg-gray-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <Seg<LiveKind>
            label="Clinicians"
            value={kind}
            onChange={(v) => { setKindPick(v); setRole('all'); setLimit(40); }}
            options={[{ value: 'rx', label: 'Prescribers' }, { value: 'tx', label: 'Therapists' }]}
          />
          {towns.length > 1 && (
            <label className="flex flex-col gap-1.5">
              <Eyebrow>Town in county</Eyebrow>
              <select className={SELECT} value={towns.includes(town) ? town : ''} onChange={(e) => e.target.value && applyTown(e.target.value)}>
                {!towns.includes(town) && <option value="">{town}</option>}
                {towns.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
          )}
          <form onSubmit={submitOther} className="flex flex-col gap-1.5">
            <Eyebrow>Another town in {county.s}</Eyebrow>
            <div className="flex gap-1.5">
              <input value={otherTown} onChange={(e) => setOtherTown(e.target.value)} placeholder="e.g. Layton" aria-label={`Another town in ${county.s}`} className={`${SELECT} w-40`} />
              <button type="submit" className="h-9 rounded-lg px-3 text-sm font-medium text-[#1c6d41] ring-1 ring-inset ring-gray-200 hover:bg-violet-50">Go</button>
            </div>
          </form>
          <div className="relative flex flex-col gap-1.5">
            <Eyebrow>Switch county</Eyebrow>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
              <input
                value={q}
                onChange={(e) => { setQ(e.target.value); setQOpen(true); }}
                onFocus={() => setQOpen(true)}
                onBlur={() => window.setTimeout(() => setQOpen(false), 120)}
                placeholder="County or town"
                aria-label="Switch county"
                className={`${SELECT} w-56 pl-8`}
              />
            </div>
            {qOpen && matches.length > 0 && (
              <ul role="listbox" className="absolute left-0 top-full z-20 mt-1 w-72 overflow-hidden rounded-xl bg-white py-1 shadow-lg ring-1 ring-gray-200">
                {matches.map((d) => (
                  <li key={d.f}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => { onPickCounty(d.f); setQ(''); setQOpen(false); setRole('all'); setLimit(40); }}
                      className="flex w-full flex-col items-start px-3 py-2 text-left hover:bg-violet-50"
                    >
                      <span className="text-sm font-medium text-gray-900">{d.n}, {d.s}</span>
                      <span className="w-full truncate text-xs text-gray-500">{d.t || d.r}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {err && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden />
          <span>{err} {current ? 'Showing the last successful pull.' : ''} Next attempt in {secs}s.</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: `Practicing in ${town}`, value: current ? `${providers.length.toLocaleString('en-US')}${current.truncated ? '+' : ''}` : null, hint: 'Live registry, practice-location city' },
          { label: `New since ${meta.vintage}`, value: current ? sinceCount.toLocaleString('en-US') : null, hint: 'Enumerated after the map snapshot' },
          { label: 'Enumerated in last 90 days', value: current ? last90.toLocaleString('en-US') : null, hint: 'Brand-new NPIs' },
          { label: `County total, ${meta.vintage}`, value: snapshot.toLocaleString('en-US'), hint: kind === 'rx' ? 'PMHNPs + psychiatrists, whole county' : 'LCSWs, psychologists, counselors/MFTs' },
        ].map((k) => (
          <div key={k.label} className={`${CARD} p-4`}>
            <div className="text-xs font-medium text-gray-500">{k.label}</div>
            {k.value == null ? <div className="mt-2 h-7 w-16 animate-pulse rounded bg-gray-100" /> : <div className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{k.value}</div>}
            <div className="mt-0.5 text-[11.5px] text-gray-400">{k.hint}</div>
          </div>
        ))}
      </div>

      <section className={`${CARD} overflow-hidden`} aria-label="Newest registered clinicians">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-3.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by role">
            {(['all', ...roles] as string[]).map((r) => {
              const n = r === 'all' ? providers.length : providers.filter((p) => p.role === r).length;
              const on = activeRole === r;
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={on}
                  onClick={() => { setRole(r); setLimit(40); }}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${on ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  {r === 'all' ? 'All' : r} <span className={on ? 'text-white/70' : 'text-gray-400'}>{current ? n : ''}</span>
                </button>
              );
            })}
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-600">
            <input type="checkbox" checked={sinceOnly} onChange={(e) => { setSinceOnly(e.target.checked); setLimit(40); }} className="h-4 w-4 rounded border-gray-300 accent-[#23864f]" />
            Only new since {meta.vintage}
          </label>
        </div>

        {!current ? (
          <ul aria-busy="true" className="divide-y divide-gray-100">
            {Array.from({ length: 6 }).map((_, i) => (
              <li key={i} className="flex items-center gap-3 px-5 py-4">
                <div className="h-9 w-9 animate-pulse rounded-full bg-gray-100" />
                <div className="flex-1 space-y-2"><div className="h-3.5 w-48 animate-pulse rounded bg-gray-100" /><div className="h-3 w-72 animate-pulse rounded bg-gray-100" /></div>
              </li>
            ))}
          </ul>
        ) : list.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-gray-500">
            No {activeRole === 'all' ? kindNoun : activeRole}{sinceOnly ? ` registered since ${meta.vintage}` : ''} list a practice location in {town}, {county.s}. Try a larger nearby town.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {list.slice(0, limit).map((p) => {
              const isFresh = fresh.has(p.npi);
              const initials = p.name.split(' ').map((s) => s[0]).slice(0, 2).join('');
              return (
                <li key={p.npi} className={`flex items-start gap-3 px-5 py-3.5 transition-colors ${isFresh ? 'bg-emerald-50/70 animate-in fade-in slide-in-from-top-1' : 'hover:bg-gray-50'}`}>
                  <div aria-hidden className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600">{initials}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold text-gray-900">{p.name}</span>
                      {p.credential && <span className="text-xs text-gray-500">{p.credential}</span>}
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${ROLE_STYLE[p.role] ?? 'bg-gray-50 text-gray-700 ring-gray-200'}`}>{p.role}</span>
                      {isFresh && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">New</span>}
                      {!isFresh && p.enumeratedAt >= sinceISO && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700">Since snapshot</span>}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-gray-500">{p.taxonomy} · {p.city} {p.zip}</div>
                  </div>
                  <div className="flex-shrink-0 text-right">
                    <div className="text-sm font-medium tabular-nums text-gray-900">{fmtDate(p.enumeratedAt)}</div>
                    <div className="text-xs text-gray-500">{ago(p.enumeratedAt, ref)}</div>
                    <a
                      href={`https://npiregistry.cms.hhs.gov/provider-view/${p.npi}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex items-center gap-0.5 text-[11.5px] text-[#1c6d41] hover:underline"
                    >
                      NPI {p.npi} <ExternalLink className="h-3 w-3" aria-hidden />
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {current && list.length > limit && (
          <div className="flex justify-center border-t border-gray-100 p-3">
            <button type="button" onClick={() => setLimit((n) => n + 40)} className="min-h-[40px] rounded-lg px-4 text-sm font-medium text-[#1c6d41] ring-1 ring-inset ring-gray-200 hover:bg-violet-50">
              Show 40 more
            </button>
          </div>
        )}
        <p className="border-t border-gray-100 px-5 py-3 text-[11.5px] leading-relaxed text-gray-500">
          Pulled straight from the public NPI Registry and re-checked every {POLL_MS / 1000} seconds while this page is open (paused when the browser tab is hidden). Matches use the practice-location city, so clinicians in neighboring towns are not included.
          {current?.truncated && ' The registry caps very large cities, so this list may be incomplete here.'}
          {current?.partial && ' One registry query did not answer on this pull; it is retried automatically.'}
        </p>
      </section>
    </div>
  );
}
