'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { nextPhrase } from '@/lib/lead-search/loading-phrases';

export type SearchProgressSource = {
  id: string;
  label: string;
  /** Status line shown while this source is still running. */
  activeText: string;
  loading: boolean;
  /** Typical time this source takes; tunes how fast its share of the bar fills. */
  expectedMs?: number;
};

type Run = { firstAt: number; startedAt: Record<string, number>; done: boolean };

const SLOW_AFTER_MS = 15000;
const DONE_HOLD_MS = 900;
const PHRASE_MS = 2600;

/**
 * Progress bar with a percentage for multi-source searches. Each source that
 * finishes counts as real progress; while a source is still running its share
 * eases toward (but never reaches) full, so the bar keeps moving without ever
 * claiming the search is done before the results actually arrive.
 */
export function SearchProgressBar({ sources, className = '' }: { sources: SearchProgressSource[]; className?: string }) {
  const [run, setRun] = useState<Run | null>(null);
  const [now, setNow] = useState(0);
  const maxPct = useRef(0);
  const sourcesRef = useRef(sources);
  sourcesRef.current = sources;
  const loadingKey = sources.map((s) => (s.loading ? '1' : '0')).join('');
  const anyLoading = loadingKey.includes('1');

  // Start, extend or finish the current run whenever a source starts or stops loading.
  useEffect(() => {
    const t = Date.now();
    const list = sourcesRef.current;
    setRun((prev) => {
      if (list.some((s) => s.loading)) {
        const fresh = !prev || prev.done;
        const base: Run = fresh ? { firstAt: t, startedAt: {}, done: false } : prev;
        const startedAt = { ...base.startedAt };
        let changed = fresh;
        for (const s of list) {
          if (s.loading && startedAt[s.id] === undefined) { startedAt[s.id] = t; changed = true; }
        }
        if (fresh) maxPct.current = 0;
        return changed ? { ...base, startedAt } : base;
      }
      return prev && !prev.done ? { ...prev, done: true } : prev;
    });
    setNow(t);
  }, [loadingKey]);

  // Tick while searching so the bar keeps moving.
  useEffect(() => {
    if (!anyLoading) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [anyLoading]);

  // Rotate a casual status phrase (random, never repeated back-to-back) so a
  // long search reads as alive rather than stuck.
  const [phrase, setPhrase] = useState<string | null>(null);
  useEffect(() => {
    if (!anyLoading) { setPhrase(null); return; }
    setPhrase((prev) => nextPhrase(prev));
    const id = setInterval(() => setPhrase((prev) => nextPhrase(prev)), PHRASE_MS);
    return () => clearInterval(id);
  }, [anyLoading]);

  // Hold the finished bar at 100% briefly, then hide it.
  useEffect(() => {
    if (!run?.done) return;
    const id = setTimeout(() => setRun((prev) => (prev?.done ? null : prev)), DONE_HOLD_MS);
    return () => clearTimeout(id);
  }, [run?.done]);

  if (!run) return null;

  const members = sources.filter((s) => run.startedAt[s.id] !== undefined);
  const doneCount = members.filter((s) => !s.loading).length;
  let pct = 100;
  if (!run.done && members.length > 0) {
    const share = members.reduce((sum, s) => {
      if (!s.loading) return sum + 1;
      const elapsed = Math.max(0, now - run.startedAt[s.id]);
      const tau = (s.expectedMs ?? 10000) / 2;
      return sum + 0.95 * (1 - Math.exp(-elapsed / tau));
    }, 0);
    pct = Math.min(97, Math.max(3, Math.round((share / members.length) * 100)));
    pct = Math.max(pct, maxPct.current);
    maxPct.current = pct;
  }
  const active = members.find((s) => s.loading);
  const slow = !run.done && now - run.firstAt > SLOW_AFTER_MS;
  const statusText = run.done ? 'Search complete' : phrase || active?.activeText || 'Finishing up…';
  const detailText = !run.done && phrase ? active?.activeText : null;

  return (
    <div className={`rounded-lg border border-emerald-200 dark:border-emerald-900 bg-white/80 dark:bg-slate-900/50 p-3 ${className}`}>
      <div className="flex items-center justify-between gap-3 mb-2">
        <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-200 min-w-0" aria-live="polite">
          {run.done ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#23864f]" /> : <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-[#23864f]" />}
          <span key={statusText} className="truncate motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-300">{statusText}</span>
        </p>
        <span className="text-sm font-semibold tabular-nums text-[#23864f] dark:text-emerald-300">{pct}%</span>
      </div>
      {detailText && <p className="mb-2 truncate text-[11px] text-muted-foreground">{detailText}</p>}
      <div
        role="progressbar"
        aria-label="Search progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950/60"
      >
        <div className="h-full rounded-full bg-[#23864f] transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
      </div>
      {members.length > 1 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {members.map((s) => (
            <span key={s.id} className={`inline-flex items-center gap-1 ${s.loading ? '' : 'text-[#23864f] dark:text-emerald-300'}`}>
              {s.loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
              {s.label}
            </span>
          ))}
          <span className="ml-auto tabular-nums">{doneCount} of {members.length} sources done</span>
        </div>
      )}
      {slow && (
        <p className="mt-2 text-[11px] text-muted-foreground">Still working — larger areas take a little longer. Please keep this page open.</p>
      )}
    </div>
  );
}
