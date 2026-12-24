'use client';

import { useState } from 'react';
import { ChevronRight, Trophy } from 'lucide-react';
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { MasteryOverviewCard } from '@/components/mastery-bar';
import { useMastery } from '@/hooks/use-mastery';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { cn } from '@/lib/utils';

/**
 * Home "Onboarding progress" detail, kept out of the main content flow in a
 * right-side slide-over drawer. `pill` is a standalone trigger; `link` is a quiet
 * text trigger used inside the dark setup hero so Home has one setup guide.
 */
export function OnboardingProgressDrawer({
  className,
  variant = 'pill',
}: {
  className?: string;
  variant?: 'pill' | 'link';
}) {
  const [open, setOpen] = useState(false);
  const mastery = useMastery();
  const { journey } = useFeatureAccess();

  if (!mastery) return null;
  // onboarding_v2: the headline % agrees with "x of 4" from the selector. Flag
  // OFF -> livePercent is undefined -> the mastery detailed % is shown as today.
  const pct = journey?.livePercent ?? mastery.pct;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {variant === 'link' ? (
          <button
            type="button"
            className={cn(
              'inline-flex min-h-[32px] items-center gap-1 text-xs font-semibold text-white/80 underline-offset-4 transition hover:text-white hover:underline',
              className
            )}
          >
            View detailed progress · {pct}%
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            className={cn(
              'flex items-center gap-2 h-9 px-3 rounded-full border border-[#23864f]/20 bg-white hover:border-[#23864f]/40 hover:shadow-sm transition-all text-xs font-semibold text-foreground dark:bg-card',
              className
            )}
          >
            <Trophy className="w-4 h-4 text-[#23864f]" />
            <span>Onboarding progress</span>
            <span className="text-[#23864f]">{pct}%</span>
          </button>
        )}
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto pt-12">
        {/* The card carries the visible heading; this title is for screen readers only. */}
        <SheetHeader className="sr-only">
          <SheetTitle>Onboarding progress</SheetTitle>
        </SheetHeader>
        <MasteryOverviewCard className="border-0 shadow-none p-0 bg-transparent dark:bg-transparent" />
      </SheetContent>
    </Sheet>
  );
}
