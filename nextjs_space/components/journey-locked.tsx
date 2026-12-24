'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Lock, Check, ArrowRight, ArrowLeft, CalendarCheck, TrendingUp, AlertCircle } from 'lucide-react';
import {
  JOURNEY_FEATURE_LABELS, JOURNEY_FEATURE_BLURB, JOURNEY_STEPS, journeyUnlockHint, journeyNextActionFor,
  CONCIERGE_BOOKING_URL, CONCIERGE_STAT_TEXT, type JourneyInfo,
} from '@/lib/journey';
import { cn } from '@/lib/utils';
import { guidedHref } from '@/components/coach-tour';
import { appendReturnTo } from '@/lib/onboarding/return-to';

// Shown instead of a tool page while the member is still earlier in the
// setup ladder. Points them at the previous tool, never a dead end.
export function JourneyLocked({ feature, journey }: { feature: string; journey: JourneyInfo }) {
  const router = useRouter();
  const pathname = usePathname();
  const label = JOURNEY_FEATURE_LABELS[feature] ?? 'This tool';
  const blurb = JOURNEY_FEATURE_BLURB[feature];
  // The locked route the member was trying to reach, so completing the unlock
  // action can send them back here (honored only under onboarding_v2).
  const liveSteps = journey.liveSteps;
  const ctaHref = appendReturnTo(guidedHref(journeyNextActionFor(feature, journey.stage).href), pathname || '/dashboard');
  // The step to do right now (the gating step, or the current step if that tool is still locked too).
  const gateStep = journeyNextActionFor(feature, journey.stage);
  const previousLabel = JOURNEY_FEATURE_LABELS[gateStep.feature] ?? 'the previous tool';
  const { data: session } = useSession() || {};
  const showConcierge = gateStep.feature === 'website-builder' && ((session?.user as any)?.plan ?? 'free') !== 'free';

  return (
    <div className="flex items-center justify-center min-h-[60vh] py-8">
      <div className="max-w-lg w-full px-4">
        <div className="text-center">
          <div className="relative mx-auto w-16 h-16 mb-5">
            <div className="absolute inset-0 rounded-2xl bg-primary/5 animate-pulse" />
            <div className="relative w-full h-full rounded-2xl bg-muted flex items-center justify-center">
              <Lock className="w-7 h-7 text-muted-foreground" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-2 font-display">{label} is next on your path</h2>
          {blurb ? <p className="text-sm text-foreground/80 mb-2">{blurb}</p> : null}
          <p className="text-muted-foreground leading-relaxed mb-6">{journeyUnlockHint(feature, journey.stage)}</p>
        </div>

        {/* Setup ladder */}
        <div className="rounded-2xl bg-card shadow-sm ring-1 ring-border/60 p-5 mb-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your setup path</p>
            <p className="text-xs text-muted-foreground">Step {Math.min(journey.stage, JOURNEY_STEPS.length)} of {JOURNEY_STEPS.length}</p>
          </div>
          <ol className="space-y-3">
            {JOURNEY_STEPS.map((s, i) => {
              // Under onboarding_v2 the live-truth selector drives the dots so a
              // regressed step (e.g. site unpublished) reads "needs attention".
              const ls = liveSteps?.[i];
              const done = ls ? ls.status === 'complete' : journey.stage > s.stage;
              const attention = ls ? ls.status === 'attention' : false;
              const current = ls ? ls.status === 'current' : journey.stage === s.stage;
              return (
                <li key={s.stage} className="flex items-start gap-3">
                  <span
                    className={cn(
                      'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                      done && 'bg-emerald-500 text-white',
                      attention && 'bg-amber-500 text-white',
                      current && !attention && 'bg-[#23864f] text-white',
                      !done && !current && !attention && 'bg-muted text-muted-foreground',
                    )}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : attention ? <AlertCircle className="w-3.5 h-3.5" /> : current ? s.stage : <Lock className="w-3 h-3" />}
                  </span>
                  <div className="min-w-0">
                    <p className={cn('text-sm font-medium', current || attention ? 'text-foreground' : done ? 'text-muted-foreground line-through' : 'text-muted-foreground')}>
                      {s.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {s.detail} · unlocks {s.unlocks.map((f) => JOURNEY_FEATURE_LABELS[f]).join(' + ')}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="rounded-2xl border border-[#23864f]/15 bg-gradient-to-br from-[#23864f]/[0.06] to-transparent p-5">
          <div className="flex flex-col sm:flex-row gap-2">
            <Link href={ctaHref} className="flex-1">
              <Button className="gap-2 min-h-[44px] w-full bg-[#23864f] hover:bg-[#1c6d41] touch-manipulation">
                Go to {previousLabel}
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
            {showConcierge ? (
              <a href={CONCIERGE_BOOKING_URL} target="_blank" rel="noopener noreferrer" className="flex-1">
                <Button variant="outline" className="gap-2 min-h-[44px] w-full touch-manipulation">
                  <CalendarCheck className="w-4 h-4" />
                  We build it for you, free
                </Button>
              </a>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                className="flex-1 gap-2 min-h-[44px] w-full touch-manipulation"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
            )}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Next step: <span className="font-medium text-foreground">{gateStep.title}</span> in {previousLabel}.
          </p>
          {showConcierge ? (
            <p className="mt-2 flex items-start gap-2 text-xs text-muted-foreground">
              <TrendingUp className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#23864f]" />
              <span>{CONCIERGE_STAT_TEXT}</span>
            </p>
          ) : null}
          {showConcierge ? (
            <button
              type="button"
              onClick={() => router.back()}
              className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[#23864f] hover:underline touch-manipulation"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
