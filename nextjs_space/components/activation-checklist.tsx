'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Check, Circle, Lock, MousePointerClick, Palette } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AccentGreeting } from '@/components/ui/accent-greeting';
import type { ActivationSummary } from '@/lib/activation';
import { guidedHref, startCoachTour } from '@/components/coach-tour';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { useHomeData } from '@/hooks/use-home-data';
import { OnboardingProgressDrawer } from '@/components/onboarding-progress-drawer';
import { ListingQuickRequest } from '@/components/listing-quick-request';
import { JOURNEY_DONE_STAGE, JOURNEY_STEPS, JOURNEY_FEATURE_LABELS, JOURNEY_TOTAL_STEPS, journeyCurrentStep } from '@/lib/journey';

/**
 * Whether Home is showing this checklist as its hero (same rule PracticePulseHero
 * uses). Other Home widgets read it to avoid repeating the setup guide.
 * Returns null while the Home payload is still loading.
 */
export function useSetupHeroActive(): boolean | null {
  const { journey } = useFeatureAccess();
  const home = useHomeData();
  if (home.available && home.loading) return null;
  const activation = home.available ? home.data?.activation ?? null : null;
  return !!activation && (journey ? journey.stage < JOURNEY_DONE_STAGE : !activation.activatedAt);
}

interface Props {
  activation: ActivationSummary;
  greeting: string;
}

/**
 * The Home focal point while a member is still activating. Replaces the
 * Growth Score band until all five steps are done, then hands back to it.
 * One primary CTA (the next step), everything else is quiet context.
 */
export function ActivationChecklist({ activation, greeting }: Props) {
  const { nextStep: activationNext } = activation;

  // While the setup ladder is active, the Home next step is the ladder's current
  // step so the member is never sent to a tool that is still locked.
  const { journey } = useFeatureAccess();
  // onboarding_v2: when the live-truth view is attached, counts / percent /
  // checkmarks come from LIVE truth (a step undone shows "needs attention"),
  // while locked state still follows sticky access. Flag OFF -> liveSteps is
  // undefined -> every value below falls back to today's behaviour.
  const liveSteps = journey?.liveSteps;
  const steps: Array<{ id: string; label: string; href: string; done: boolean; status?: string; progress?: { current: number; target: number } }> = liveSteps
    ? liveSteps.map(s => ({ id: String(s.stage), label: s.title, href: s.href, done: s.live, status: s.status }))
    : journey
    ? JOURNEY_STEPS.map(s => ({ id: String(s.stage), label: s.title, href: s.href, done: journey.stage > s.stage }))
    : activation.steps;
  // First step that isn't live-complete (a regressed step counts as "not done").
  const currentLive = liveSteps?.find(s => !s.live) ?? null;
  const completed = liveSteps ? (journey?.liveCompletedCount ?? 0) : journey ? Math.min(journey.stage - 1, JOURNEY_TOTAL_STEPS) : activation.completed;
  const total = journey ? JOURNEY_TOTAL_STEPS : activation.total;
  const pct = liveSteps ? (journey?.livePercent ?? 0) : Math.round((completed / total) * 100);
  const nextId = liveSteps ? (currentLive ? String(currentLive.stage) : undefined) : journey ? String(journey.stage) : activationNext?.id;
  const ladderStep = liveSteps
    ? (currentLive ? journeyCurrentStep(currentLive.stage) : null)
    : journey && journey.stage < JOURNEY_DONE_STAGE ? journeyCurrentStep(journey.stage) : null;
  const nextStep = ladderStep
    ? {
        label: ladderStep.title,
        detail: `${ladderStep.detail}. Unlocks ${ladderStep.unlocks.map((f) => JOURNEY_FEATURE_LABELS[f]).join(' + ')}.`,
        href: ladderStep.href,
        cta: ladderStep.cta,
      }
    : activationNext;
  const stepLabel = ladderStep
    ? `Step ${ladderStep.stage} of ${JOURNEY_TOTAL_STEPS} · Up next`
    : `Step ${Math.max(steps.findIndex((s) => s.id === nextId), 0) + 1} of ${total} · Up next`;

  // Listings step: request in place on Home instead of sending the member to another page.
  const [listingOpen, setListingOpen] = useState(false);
  const isListingsStep = nextStep?.href === '/listings';
  const listingTarget = ladderStep ? 1 : activationNext?.progress?.target ?? 3;
  const listingCurrent = ladderStep ? 0 : activationNext?.progress?.current ?? 0;
  const ctaClass = 'inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#1c6d41] shadow-sm transition hover:bg-white/90';

  // Ring geometry
  const r = 30;
  const c = 2 * Math.PI * r;

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="overflow-hidden rounded-2xl glass-hero-band text-white"
      aria-labelledby="home-greeting"
      data-testid="activation-checklist"
      data-coach="home-hero"
    >
      <div className="flex flex-col gap-6 px-6 pb-6 pt-7 sm:px-8 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <h2 id="home-greeting" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            <AccentGreeting text={greeting} />
          </h2>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-white/75">
            {journey ? 'Four steps to get your practice found and referred. Finish each one to unlock the next tool.' : 'Build your practice presence one step at a time. Start with the next action below.'}
          </p>

          {nextStep && (
            <div className="mt-5 rounded-xl border border-white/15 bg-white/10 p-4 sm:p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
                {stepLabel}
              </p>
              <p className="mt-1 text-lg font-semibold">{nextStep.label}</p>
              <p className="mt-1 text-sm text-white/70">{nextStep.detail}</p>
              {ladderStep?.stage === 2 && (
                <div className="mt-3 flex items-start gap-2.5 rounded-lg bg-white/10 px-3 py-2.5 ring-1 ring-white/15" data-testid="hero-brand-kit-intro">
                  <Palette className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden />
                  <p className="text-sm leading-relaxed text-white/80">
                    <span className="font-semibold text-white">Your Practice Brand Kit is your design guide.</span>{' '}
                    Set your logo, brand color and contact details once, and they carry through to My Website.{' '}
                    <Link
                      href="/practice-brand-kit"
                      className="inline-flex min-h-[32px] items-center gap-1 font-semibold text-white underline underline-offset-2 hover:text-white/90"
                    >
                      Open Brand Kit <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                  </p>
                </div>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                {isListingsStep ? (
                  <button type="button" onClick={() => setListingOpen(true)} data-coach="home-next-step" className={ctaClass}>
                    {nextStep.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </button>
                ) : (
                  <Link href={guidedHref(nextStep.href)} data-coach="home-next-step" className={ctaClass}>
                    {nextStep.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                )}
                <span className="text-xs text-white/60">
                  {isListingsStep ? 'Opens right here. Pick and send in under a minute.' : 'A guide walks you through it.'}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-4 lg:w-[22rem] lg:flex-col lg:items-stretch">
          <div className="flex items-center gap-3">
            <svg width="76" height="76" viewBox="0 0 76 76" role="img" aria-label={`${completed} of ${total} steps complete`}>
              <circle cx="38" cy="38" r={r} stroke="rgba(255,255,255,0.2)" strokeWidth="7" fill="none" />
              <circle
                cx="38"
                cy="38"
                r={r}
                stroke="#fbbf24"
                strokeWidth="7"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c - (c * pct) / 100}
                transform="rotate(-90 38 38)"
                style={{ transition: 'stroke-dashoffset 600ms ease' }}
              />
              <text x="38" y="43" textAnchor="middle" fill="white" fontSize="15" fontWeight="700">
                {completed}/{total}
              </text>
            </svg>
            <div>
              <p className="text-sm font-semibold">
                {completed} of {total} done
              </p>
              {journey ? (
                <OnboardingProgressDrawer variant="link" />
              ) : (
                <p className="text-xs text-white/65">Complete your checklist to reveal your Growth Score.</p>
              )}
            </div>
          </div>

          <ol className="hidden flex-1 space-y-1.5 lg:block" aria-label="Setup steps">
            {steps.map((step, i) => {
              const isNext = nextId === step.id;
              const stepLocked = liveSteps ? step.status === 'locked' : (journey && !step.done && !isNext);
              const needsAttention = step.status === 'attention';
              // Setup ladder: future steps are locked, so they are labels, not links.
              if (stepLocked) {
                return (
                  <li key={step.id}>
                    <div className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-white/50" aria-disabled>
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/25 text-[11px]" aria-hidden>
                        {i + 1}
                      </span>
                      <span className="truncate">{step.label}</span>
                      <Lock className="ml-auto h-3 w-3 text-white/35" aria-label="Locked" />
                    </div>
                  </li>
                );
              }
              return (
                <li key={step.id}>
                  <Link
                    href={isNext ? guidedHref(step.href) : step.href}
                    onClick={(e) => {
                      if (isNext && isListingsStep) {
                        e.preventDefault();
                        setListingOpen(true);
                      }
                    }}
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition',
                      step.done && 'text-white/60 hover:bg-white/5',
                      isNext && 'bg-white/10 font-semibold text-white',
                      !step.done && !isNext && 'text-white/75 hover:bg-white/5',
                    )}
                    aria-current={isNext ? 'step' : undefined}
                  >
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px]',
                        step.done ? 'border-emerald-300 bg-emerald-400 text-[#141a45]' : needsAttention ? 'border-amber-300 text-amber-200' : 'border-white/40',
                      )}
                      aria-hidden
                    >
                      {step.done ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className={cn('truncate', step.done && 'line-through decoration-white/40')}>{step.label}</span>
                    {needsAttention && (
                      <span className="ml-auto rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">Needs attention</span>
                    )}
                    {step.progress && !step.done && (
                      <span className="ml-auto text-xs tabular-nums text-white/60">
                        {step.progress.current}/{step.progress.target}
                      </span>
                    )}
                    {!step.progress && !step.done && !isNext && <Circle className="ml-auto h-3 w-3 text-white/30" aria-hidden />}
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* The one place on Home to take the page tour (replaces the separate Guide me row) */}
      <div className="flex justify-end border-t border-white/10 px-6 py-2 sm:px-8">
        <button
          type="button"
          onClick={() => startCoachTour('home-first-look')}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-white/70 transition hover:text-white"
        >
          <MousePointerClick className="h-3.5 w-3.5" aria-hidden /> New here? Take a 60-second tour of Home
        </button>
      </div>

      {/* Compact step strip on small screens */}
      <ol className="flex gap-1.5 border-t border-white/10 px-6 py-3 sm:px-8 lg:hidden" aria-label="Setup progress">
        {steps.map((step) => (
          <li
            key={step.id}
            className={cn('h-1.5 flex-1 rounded-full', step.done ? 'bg-emerald-400' : nextId === step.id ? 'bg-amber-300' : 'bg-white/20')}
            title={step.label}
          />
        ))}
      </ol>

      {isListingsStep && (
        <ListingQuickRequest open={listingOpen} onOpenChange={setListingOpen} target={listingTarget} current={listingCurrent} />
      )}
    </motion.section>
  );
}

export default ActivationChecklist;
