'use client';

import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Trophy, TrendingUp, ChevronDown } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { LEADERBOARD, LEADERBOARD_SAMPLE } from '@/lib/leaderboard-data';
import { cn } from '@/lib/utils';

const MEDALS = ['bg-amber-400 text-amber-950', 'bg-slate-300 text-slate-800', 'bg-orange-300 text-orange-950'];

function money(n: number) {
  return `$${n.toLocaleString('en-US')}`;
}

/**
 * Optional Home board, placed last and collapsed by default: the member chooses
 * to see how top NPs are doing. Illustrative rankings remain explicitly labeled.
 */
export function PractitionerLeaderboard({ className }: { className?: string }) {
  const rows = LEADERBOARD.slice(0, 5);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <Card className={cn('overflow-hidden border-[#46b486]/30 bg-[#eef8f3] text-[#0f2f22] shadow-sm dark:border-emerald-800/50 dark:bg-emerald-950/25 dark:text-emerald-50', className)} data-testid="practitioner-leaderboard">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#46b486]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#46b486] dark:hover:bg-emerald-900/20"
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#d7f0e3] dark:bg-emerald-900/60" aria-hidden>
            <Trophy className="h-4 w-4 text-[#2c7d5b] dark:text-emerald-300" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Curious how top NPs are doing?</span>
            <span className="block text-xs text-[#24684c] dark:text-emerald-200">See this month&apos;s top 5 NPs and the growth actions behind their results.</span>
          </span>
        </span>
        <span className="flex items-center gap-2">
          {LEADERBOARD_SAMPLE && <span className="rounded-full bg-[#d7f0e3] px-2.5 py-1 text-[11px] font-semibold text-[#1f5c43] dark:bg-emerald-900 dark:text-emerald-100">Sample community data</span>}
          <span className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold">
            {open ? 'Hide' : 'Show top NPs'}
            <ChevronDown className={cn('h-3.5 w-3.5 motion-safe:transition-transform', open && 'rotate-180')} aria-hidden />
          </span>
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            key="leaderboard-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
      <CardContent className="px-4 pb-3 pt-0">
        <div className="overflow-x-auto pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#46b486]" tabIndex={0} role="region" aria-label="Top five NPs this month; scroll horizontally on smaller screens">
          <ol className="grid min-w-[900px] grid-cols-5 gap-2">
            {rows.map((r, i) => (
              <li key={r.id} className="min-w-0 rounded-xl bg-white/85 p-3 text-slate-950 shadow-sm dark:bg-slate-900/80 dark:text-slate-50">
                <div className="flex items-start gap-2">
                  <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold', MEDALS[i] ?? 'bg-amber-100 text-amber-900')} aria-label={`Rank ${i + 1}`}>{i + 1}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold leading-4">{r.name}</p>
                    <p className="mt-0.5 text-[10px] text-slate-600 dark:text-slate-300">{r.credentials}</p>
                  </div>
                </div>
                <div className="mt-2 flex items-end justify-between gap-1 text-xs">
                  <span className="font-bold tabular-nums">{r.totalActions} <span className="font-normal text-slate-600 dark:text-slate-300">actions</span></span>
                  <span className="font-semibold tabular-nums">{money(r.revenue)}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <details className="group mt-1">
          <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center justify-between gap-2 rounded-lg text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#46b486] [&::-webkit-details-marker]:hidden">
            <span className="text-[#24684c] dark:text-emerald-200">{LEADERBOARD_SAMPLE ? 'Illustrative rankings and revenue, not actual member results.' : 'Ranked by growth actions this month.'}</span>
            <span className="inline-flex items-center gap-1 font-semibold">View details <ChevronDown className="h-3.5 w-3.5 motion-safe:transition-transform group-open:rotate-180" /></span>
          </summary>
          <ol className="divide-y divide-[#46b486]/25 dark:divide-emerald-800/50">
            {rows.map((r, i) => (
              <li key={r.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="text-xs font-semibold">{i + 1}. {r.name}</p><p className="mt-1 text-xs text-[#24684c] dark:text-emerald-200">{r.location} · {r.rank}</p></div>
                <div className="flex flex-wrap items-center gap-1.5">{r.actions.map(a => <span key={a.label} className="rounded-full bg-white/80 px-2 py-1 text-[11px] text-[#1f5c43] dark:bg-emerald-900/60 dark:text-emerald-100">{a.count} {a.label}</span>)}</div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 dark:text-emerald-300"><TrendingUp className="h-3 w-3" /> +{r.change}%</span>
              </li>
            ))}
          </ol>
          <p className="pt-2 text-xs text-[#24684c] dark:text-emerald-200">Revenue represents estimated new-patient value attributed to referral, listing and review activity{LEADERBOARD_SAMPLE ? ' in this sample dataset' : ''}.</p>
        </details>
      </CardContent>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
