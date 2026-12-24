'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Lock, Trophy, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMastery } from '@/hooks/use-mastery';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { JOURNEY_DONE_STAGE, journeyCurrentStep } from '@/lib/journey';
import { MASTERY_SEEN_KEY, rankFor, nextRankFor, type MasteryStageResult } from '@/lib/mastery';
import { guidedHref } from '@/components/coach-tour';

/** Thin progress bar; animates from `from` (default 0) to `pct` after mount. */
export function MasteryTrack({
  pct,
  from = 0,
  complete,
  className,
  height = 'h-2',
}: {
  pct: number;
  from?: number;
  complete?: boolean;
  className?: string;
  height?: string;
}) {
  const [width, setWidth] = useState(from);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setWidth(pct));
    return () => window.cancelAnimationFrame(id);
  }, [pct]);
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cn('w-full overflow-hidden rounded-full bg-muted', height, className)}
    >
      <div
        className={cn('h-full rounded-full transition-all duration-700 ease-out', complete ? 'bg-emerald-500' : 'bg-[#23864f]')}
        style={{ width: `${Math.max(width > 0 ? 4 : 0, Math.min(100, width))}%` }}
      />
    </div>
  );
}

/**
 * "My Website mastery · 2 of 4" — one tool's progress. Renders nothing when the
 * ladder is not active for this member or the feature is not on the ladder.
 */
export function MasteryBar({ feature, compact, className }: { feature: string; compact?: boolean; className?: string }) {
  const mastery = useMastery();
  const stage = mastery?.stages.find((s) => s.features.includes(feature)) ?? null;
  if (!mastery || !stage) return null;
  return <MasteryStageRow stage={stage} compact={compact} className={className} />;
}

export function MasteryStageRow({
  stage,
  compact,
  className,
  locked,
}: {
  stage: MasteryStageResult;
  compact?: boolean;
  className?: string;
  locked?: boolean;
}) {
  return (
    <div className={cn('min-w-0', className)} data-testid={`mastery-${stage.features[0]}`}>
      <div className={cn('flex items-center justify-between gap-2', compact ? 'text-[11px]' : 'text-xs')}>
        <span className={cn('flex items-center gap-1 font-medium truncate', stage.complete ? 'text-emerald-600' : locked ? 'text-muted-foreground' : 'text-foreground')}>
          {stage.complete ? <Check className="w-3 h-3" /> : locked ? <Lock className="w-3 h-3" /> : null}
          {stage.label} mastery
        </span>
        <span className={cn('shrink-0 tabular-nums', stage.complete ? 'text-emerald-600 font-semibold' : 'text-muted-foreground')}>
          {stage.done} of {stage.total}
        </span>
      </div>
      <MasteryTrack pct={stage.pct} complete={stage.complete} className="mt-1" height={compact ? 'h-1.5' : 'h-2'} />
    </div>
  );
}

/**
 * Home "Onboarding progress" card: one bar per stage + overall % with the
 * member's rank. The overall bar animates from the last % the member saw.
 */
export function MasteryOverviewCard({ className }: { className?: string }) {
  const mastery = useMastery();
  const { journey } = useFeatureAccess();
  const [from, setFrom] = useState<number | null>(null);

  useEffect(() => {
    if (!mastery) return;
    try {
      const seen = localStorage.getItem(MASTERY_SEEN_KEY);
      setFrom(seen === null ? 0 : Number(seen) || 0);
      localStorage.setItem(MASTERY_SEEN_KEY, String(mastery.pct));
    } catch {
      setFrom(0);
    }
    // Only when the percentage changes — never on every snapshot refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mastery?.pct]);

  if (!mastery || !journey) return null;
  const current = journey.stage < JOURNEY_DONE_STAGE ? journeyCurrentStep(journey.stage) : null;
  // onboarding_v2: the headline %, rank and "to next rank" all come from the
  // selector's live % so every number on Home agrees. Flag OFF -> liveSteps is
  // undefined -> the mastery figures are shown exactly as today.
  const overallPct = journey.livePercent ?? mastery.pct;
  const rank = journey.liveSteps ? rankFor(overallPct) : mastery.rank;
  const nextRank = journey.liveSteps ? nextRankFor(overallPct) : mastery.nextRank;
  const toNext = nextRank ? nextRank.min - overallPct : 0;

  return (
    <section
      aria-labelledby="mastery-heading"
      data-testid="mastery-overview"
      className={cn('rounded-2xl border border-[#23864f]/15 bg-white p-5 shadow-sm dark:bg-card', className)}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id="mastery-heading" className="font-display text-base font-bold tracking-tight">Onboarding progress</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Guide steps and milestones across your setup path.</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-[#23864f]/[0.07] px-3 py-2 ring-1 ring-[#23864f]/15" data-testid="mastery-rank">
          <Trophy className="w-4 h-4 text-[#23864f]" />
          <div className="leading-tight">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#23864f]">Your rank</p>
            <p className="text-sm font-bold text-foreground">{rank}</p>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium">Your setup: {overallPct}%</span>
          <span className="text-muted-foreground">
            {nextRank ? `${toNext}% to ${nextRank.title}` : 'Top rank reached'}
          </span>
        </div>
        <MasteryTrack pct={overallPct} from={from ?? 0} complete={overallPct >= 100} className="mt-1.5" height="h-2.5" />
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-2">
        {mastery.stages.map((s) => {
          const locked = !!journey && journey.stage < s.stage;
          return (
            <li key={s.stage} className={cn('rounded-xl border p-3', s.complete ? 'border-emerald-200 bg-emerald-50/40 dark:bg-emerald-900/10' : locked ? 'border-border/60 bg-muted/30' : 'border-[#23864f]/20 bg-[#23864f]/[0.04]')}>
              <MasteryStageRow stage={s} compact locked={locked} />
              {s.milestone && (
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {s.milestoneDone ? '✓ ' : ''}{s.milestone.label}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      {current && (
        <Link
          href={guidedHref(current.href)}
          className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#23864f] px-4 text-sm font-semibold text-white hover:bg-[#1c6d41] transition-colors"
        >
          {current.cta} <ArrowRight className="w-4 h-4" />
        </Link>
      )}
    </section>
  );
}
