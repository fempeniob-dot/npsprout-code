'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useHomeData } from '@/hooks/use-home-data';
import { useRouter, usePathname } from 'next/navigation';
import {
  Popover, PopoverContent, PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import {
  Zap, Users, UserPlus, Sparkles, RefreshCw, Star, Globe, CheckCircle2,
  ArrowRight, Loader2, Target,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { guideForPath, guideHref } from '@/components/coach-tour';
import { MousePointerClick } from 'lucide-react';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { journeyCurrentStep } from '@/lib/journey';

interface NBA {
  key: string;
  label: string;
  detail: string;
  href: string;
  actionLabel: string;
  iconKey: string;
  tone: string;
}

const ICONS: Record<string, any> = {
  users: Users, userplus: UserPlus, sparkles: Sparkles, refresh: RefreshCw,
  star: Star, globe: Globe, zap: Zap, check: CheckCircle2,
};

const TONES: Record<string, { chip: string; dot: string; iconBg: string; iconText: string }> = {
  primary: { chip: 'text-primary', dot: 'bg-primary', iconBg: 'bg-primary/10', iconText: 'text-primary' },
  amber: { chip: 'text-amber-600', dot: 'bg-amber-500', iconBg: 'bg-amber-100 dark:bg-amber-950/30', iconText: 'text-amber-600' },
  blue: { chip: 'text-blue-600', dot: 'bg-blue-500', iconBg: 'bg-blue-100 dark:bg-blue-950/30', iconText: 'text-blue-600' },
  green: { chip: 'text-green-600', dot: 'bg-green-500', iconBg: 'bg-green-100 dark:bg-green-950/30', iconText: 'text-green-600' },
  purple: { chip: 'text-purple-600', dot: 'bg-purple-500', iconBg: 'bg-purple-100 dark:bg-purple-950/30', iconText: 'text-purple-600' },
  indigo: { chip: 'text-indigo-600', dot: 'bg-indigo-500', iconBg: 'bg-indigo-100 dark:bg-indigo-950/30', iconText: 'text-indigo-600' },
};

export function NextBestAction() {
  const [recommendedPrimary, setPrimary] = useState<NBA | null>(null);
  const { journey } = useFeatureAccess();
  // onboarding_v2: the pill points at the first step that isn't live-complete
  // (so an undone step, e.g. an unpublished site, is surfaced again). When all
  // four are live-complete, step is null and the post-onboarding recommender
  // action takes over. Flag OFF -> liveSteps undefined -> uses sticky stage as today.
  const liveCurrent = journey?.liveSteps?.find((s) => !s.live) ?? null;
  const step = journey?.liveSteps
    ? liveCurrent ? journeyCurrentStep(liveCurrent.stage) : null
    : journey ? journeyCurrentStep(journey.stage) : null;
  const primary: NBA | null = step ? { key: `setup-${step.stage}`, label: step.title, detail: step.detail, href: step.href, actionLabel: step.cta, iconKey: 'zap', tone: 'primary' } : recommendedPrimary;
  const [alternates, setAlternates] = useState<NBA[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const home = useHomeData();
  // The first render takes the recommender result from the shared /api/home
  // payload; later route changes refetch the (cheap) route directly.
  const usedHomeRef = useRef(false);
  const homeNba = home.available ? home.data?.nextBestAction ?? null : null;
  const homeReady = home.available && !home.loading;

  const fetchNBA = useCallback(async (seed?: { primary: NBA | null; alternates: NBA[] } | null) => {
    try {
      // Fetch both the classic recommender and the Growth Journey in parallel.
      // The journey's single next step is the app's "one voice" — when present
      // it becomes the primary action so the header chip always echoes the
      // same step as the Home page journey card.
      const [nbaRes, osRes] = await Promise.all([
        seed ? null : fetch('/api/next-best-action').catch(() => null),
        fetch('/api/growth-os').catch(() => null),
      ]);

      let nbaPrimary: NBA | null = seed?.primary ?? null;
      let nbaAlternates: NBA[] = seed?.alternates ?? [];
      if (nbaRes?.ok) {
        const data = await nbaRes.json();
        nbaPrimary = data.primary ?? null;
        nbaAlternates = data.alternates ?? [];
      }

      let journeyPrimary: NBA | null = null;
      if (osRes?.ok) {
        const os = await osRes.json();
        const step = os?.nextStep;
        if (step?.title && step?.href) {
          journeyPrimary = {
            key: `journey-${step.pillarId ?? 'next'}`,
            label: step.title,
            detail: step.subtitle ?? '',
            href: step.href,
            actionLabel: step.ctaLabel ?? 'Go',
            iconKey: step.kind === 'learn' ? 'sparkles' : 'zap',
            tone: 'primary',
          };
        }
      }

      if (journeyPrimary) {
        setPrimary(journeyPrimary);
        const alts = [
          ...(nbaPrimary && nbaPrimary.href !== journeyPrimary.href ? [nbaPrimary] : []),
          ...nbaAlternates.filter((a) => a.href !== journeyPrimary!.href),
        ].slice(0, 3);
        setAlternates(alts);
      } else {
        setPrimary(nbaPrimary);
        setAlternates(nbaAlternates);
      }
    } catch {
      /* silent — non-critical widget */
    } finally {
      setLoading(false);
    }
  }, []);

  // Refetch when the route changes so the recommendation stays current as the
  // member activates channels and completes work.
  useEffect(() => {
    if (home.available && !usedHomeRef.current) {
      if (!homeReady) return; // wait for the shared payload instead of a second request
      usedHomeRef.current = true;
      fetchNBA(homeNba ? { primary: homeNba.primary ?? null, alternates: homeNba.alternates ?? [] } : null);
      return;
    }
    fetchNBA();
  }, [fetchNBA, pathname, home.available, homeReady, homeNba]);

  if (loading && !step) {
    return (
      <div className="flex items-center gap-2 h-9 px-3 rounded-full border border-border bg-card/60">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
        <span className="hidden sm:inline text-xs text-muted-foreground">Finding your next move…</span>
      </div>
    );
  }

  if (!primary) return null;

  const tone = TONES[primary.tone] ?? TONES.primary;
  const Icon = ICONS[primary.iconKey] ?? Target;

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            'group flex items-center gap-2 h-9 pl-2.5 pr-3 rounded-full border border-border bg-card',
            'hover:border-primary/40 hover:shadow-sm transition-all max-w-[60vw] sm:max-w-none'
          )}
          aria-label="Your next best action"
        >
          <span className="relative flex h-2 w-2 flex-shrink-0">
            <span className={cn('animate-ping absolute inline-flex h-full w-full rounded-full opacity-60', tone.dot)} />
            <span className={cn('relative inline-flex rounded-full h-2 w-2', tone.dot)} />
          </span>
          <span className="hidden sm:inline text-xs font-semibold uppercase tracking-wider text-muted-foreground">Next</span>
          <span className={cn('text-xs font-medium truncate max-w-[36vw] sm:max-w-[220px]', 'text-foreground')}>
            {primary.label}
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all flex-shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[340px] p-0 overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/40">
          <div className="flex items-center gap-2 mb-2">
            <Target className="w-3.5 h-3.5 text-primary" />
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Your next best move</span>
          </div>
          <div className="flex items-start gap-3">
            <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0', tone.iconBg)}>
              <Icon className={cn('w-4.5 h-4.5', tone.iconText)} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground leading-snug">{primary.label}</p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{primary.detail}</p>
            </div>
          </div>
          <Button size="sm" className="w-full mt-3 h-8 text-xs" onClick={() => go(primary.href)}>
            {primary.actionLabel}
            <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Button>
          {(() => {
            const g = guideForPath(primary.href);
            return g ? (
              <button
                type="button"
                onClick={() => go(guideHref(g.tourId))}
                className="mt-2 w-full min-h-[44px] rounded-lg border border-[#23864f]/30 bg-white px-3 text-xs font-semibold text-[#23864f] hover:bg-[#23864f]/10 inline-flex items-center justify-center gap-1.5"
              >
                <MousePointerClick className="w-3.5 h-3.5" /> Guide me through it
              </button>
            ) : null;
          })()}
        </div>

        {!step && alternates.length > 0 && (
          <div className="p-2">
            <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Then consider</p>
            {alternates.map((a) => {
              const aTone = TONES[a.tone] ?? TONES.primary;
              const AIcon = ICONS[a.iconKey] ?? Target;
              return (
                <button
                  key={a.key}
                  onClick={() => go(a.href)}
                  className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-accent text-left transition-colors"
                >
                  <div className={cn('w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0', aTone.iconBg)}>
                    <AIcon className={cn('w-3.5 h-3.5', aTone.iconText)} />
                  </div>
                  <span className="flex-1 text-xs font-medium text-foreground truncate">{a.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
