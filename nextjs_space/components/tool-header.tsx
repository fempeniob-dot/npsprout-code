'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { HelpCircle, ArrowRight, GraduationCap, MousePointerClick, Lightbulb, type LucideIcon } from 'lucide-react';
import { TOURS } from '@/components/feature-tour';
import { startCoachTour, hasCoachTour } from '@/components/coach-tour';
import { ToolEducationPanel } from '@/components/tool-education-panel';
import { MasteryBar } from '@/components/mastery-bar';
import { cn } from '@/lib/utils';

/**
 * ToolHeader — the single, standardized header for every tool page.
 *
 * Replaces the old "stacked banners" pattern (big FeatureTour carousel +
 * always-on ProofForecast) that pushed the actual tool 500-700px down the page
 * on a first visit. Instead it renders ONE tight row:
 *
 *   [icon] Title — one-line description            [ How it works ]
 *
 * The "How it works" button opens a slide-in side-sheet containing the exact
 * same step content that used to live in the FeatureTour carousel (sourced from
 * the shared TOURS config, so there is a single source of truth) plus an
 * optional deep-link into the Academy lesson. Curious users open it; everyone
 * else gets straight to work.
 *
 * First-time behavior: the button gives a subtle one-time pulse to invite a
 * click, instead of hijacking the whole screen. Dismissed state is persisted
 * in localStorage per-tool.
 */

interface ToolHeaderProps {
  /** Page title, e.g. 'Psychology Today Optimizer'. */
  title: string;
  /** One-line description shown under the title. */
  description: string;
  /** Lead icon for the title row. */
  icon: LucideIcon;
  /** TOURS key whose steps populate the "How it works" sheet, e.g. 'psych-today'. */
  tourId: string;
  /** Optional deep-link into the Academy for the full lesson. */
  learnHref?: string;
  learnLabel?: string;
  /**
   * Optional TOOL_MARKETING slug. When set, the "How it works" sheet also
   * embeds the tool's education content (takeaways, impact, knowledge check)
   * so learning lives in ONE place instead of stacked page panels.
   */
  eduSlug?: string;
  /** Optional hands-on guide (COACH_TOURS id with mode 'guide') — becomes the final "Guide me" step inside the drawer. */
  guideId?: string;
  /** Optional custom label for the "Guide me" launcher (e.g. a page-specific 'Guide me: this tab'). */
  guideLabel?: string;
  /**
   * Optional "what & why" intro shown at the TOP of the drawer, before the steps —
   * a one-or-two-line answer to "what is this and why do I need it?".
   */
  whyItMatters?: { title?: string; body: string };
  /** Feature key (e.g. 'listings') — renders the mastery progress bar while the onboarding ladder is active. */
  feature?: string;
  className?: string;
}

export function ToolHeader({
  title,
  description,
  icon: Icon,
  tourId,
  learnHref,
  learnLabel = 'Go deeper in the Academy',
  eduSlug,
  guideId,
  guideLabel,
  whyItMatters,
  feature,
  className,
}: ToolHeaderProps) {
  const tour = TOURS[tourId];
  const hasGuide = !!guideId && hasCoachTour(guideId);
  const [open, setOpen] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [ready, setReady] = useState(false);

  const storageKey = `tool-header-seen:${tourId}`;

  useEffect(() => {
    try {
      const seen = localStorage.getItem(storageKey) === '1';
      if (!seen) setNudge(true);
    } catch {
      /* ignore */
    }
    setReady(true);
  }, [storageKey]);

  const markSeen = () => {
    setNudge(false);
    try {
      localStorage.setItem(storageKey, '1');
    } catch {
      /* ignore */
    }
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) markSeen();
  };

  const launchGuide = () => {
    if (!guideId) return;
    handleOpenChange(false);
    // Let the drawer close before the guide's spotlight starts.
    setTimeout(() => startCoachTour(guideId), 180);
  };

  return (
    <div className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3', className)}>
      {/* Title (row 1). On phones the description drops below and spans the full
          width instead of being squeezed into a narrow column beside the buttons. */}
      <h1 className="font-display text-2xl sm:text-[28px] font-medium tracking-[-0.02em] text-forest flex min-w-0 items-center gap-2">
        <Icon className="w-6 h-6 text-primary flex-shrink-0" />
        <span className="truncate">{title}</span>
      </h1>

      {/* Single secondary CTA that opens the unified right-side drawer
          (what & why → how it works → guide me). */}
      <div className="flex-shrink-0 flex items-center gap-2 sm:row-span-2">
        {(tour || hasGuide || whyItMatters) && (
        <Sheet open={open} onOpenChange={handleOpenChange}>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 relative"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">How it works</span>
              {ready && nudge && (
                <motion.span
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-primary"
                  animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}
            </Button>
          </SheetTrigger>
          <SheetContent className="w-full sm:max-w-md overflow-y-auto">
            <SheetHeader className="text-left">
              <SheetTitle className="flex items-center gap-2">
                <Icon className="w-5 h-5 text-primary" />
                {tour?.pageTitle || title}
              </SheetTitle>
              <SheetDescription>What this is, how it works, and a hands-on walkthrough — all in one place.</SheetDescription>
            </SheetHeader>

            {/* 1 · What & why */}
            {whyItMatters && (
              <div className="mt-5 rounded-xl border border-primary/15 bg-primary/5 p-4">
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-semibold text-foreground">{whyItMatters.title || 'Why this matters'}</h3>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{whyItMatters.body}</p>
              </div>
            )}

            {/* 2 · How it works */}
            {tour && (
            <>
            <div className="mt-6 flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">How it works</span>
              <div className="h-px flex-1 bg-border" />
            </div>
            <div className="mt-4 space-y-5">
              {tour.steps.map((step, i) => {
                const StepIcon = step.icon;
                return (
                  <div key={i} className="flex items-start gap-3">
                    <div className="flex-shrink-0 flex flex-col items-center">
                      <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center', step.iconBg)}>
                        <StepIcon className={cn('w-4 h-4', step.iconColor)} />
                      </div>
                      {i < tour.steps.length - 1 && (
                        <div className="w-px flex-1 min-h-[16px] bg-border mt-1" />
                      )}
                    </div>
                    <div className="min-w-0 pb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Step {i + 1}
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold leading-tight mt-0.5">{step.title}</h4>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{step.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            </>
            )}

            {/* Embedded microlearning — takeaways, impact, and knowledge check */}
            {eduSlug && (
              <div className="mt-6 pt-5 border-t border-border">
                <ToolEducationPanel slug={eduSlug} embedded />
              </div>
            )}

            {/* 3 · Guide me — the hands-on walkthrough is the primary next step */}
            <div className="mt-6 space-y-2">
              {hasGuide ? (
                <>
                  <Button className="w-full gap-1.5" onClick={launchGuide}>
                    <MousePointerClick className="w-4 h-4" />
                    {guideLabel || 'Guide me through it'}
                  </Button>
                  <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => handleOpenChange(false)}>
                    I&apos;ll explore on my own
                  </Button>
                </>
              ) : (
                <Button className="w-full" onClick={() => handleOpenChange(false)}>
                  Got it — let&apos;s go
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              )}
              {learnHref && (
                <Link href={learnHref} className="block">
                  <Button variant="ghost" size="sm" className="w-full gap-1.5 text-muted-foreground">
                    <GraduationCap className="w-4 h-4" />
                    {learnLabel}
                  </Button>
                </Link>
              )}
            </div>
          </SheetContent>
        </Sheet>
        )}
      </div>
      <p className="col-span-2 mt-1 text-sm leading-relaxed text-muted-foreground sm:col-span-1">{description}</p>
      {feature && <MasteryBar feature={feature} className="col-span-2 mt-3 max-w-md" />}
    </div>
  );
}
