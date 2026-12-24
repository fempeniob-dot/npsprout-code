'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fireConfetti } from '@/lib/confetti';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { AccentGreeting } from '@/components/ui/accent-greeting';
import { cn } from '@/lib/utils';
import { getDisplayName } from '@/lib/display-name';
import { useHomeData } from '@/hooks/use-home-data';
import { ACTIVATION_EVENTS, trackActivation } from '@/lib/analytics/events';
import { ActivationChecklist } from '@/components/activation-checklist';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { JOURNEY_DONE_STAGE } from '@/lib/journey';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Users,
  ArrowRight,
  Trophy,
  Sparkles,
  Timer,
  PartyPopper,
} from 'lucide-react';

interface DashboardSummary {
  transformationScore: number;
  scoreDelta: number;
  scorePhase: string;
  isPersonalBest: boolean;
  followUpsDue: number;
  staleContacts: number;
  nextMilestoneLabel: string;
  todayMoves?: { total: number; completed: number };
}

interface ResultsSummary {
  month: string;
  thisMonth: { patients: number; estValue: number; actions: number };
  lastMonth: { patients: number; estValue: number; actions: number };
  deltas: { patients: number | null; estValue: number | null; actions: number | null };
  totalContacts: number;
  referringCount: number;
  profileStrength: number;
}

interface Progress {
  hasBrandBasics: boolean;
  contactCount: number;
  hasSentOutreach: boolean;
  listingsOn: number;
}

interface Action {
  key: string;
  title: string;
  why: string;
  href: string;
  /** Only set for steps on the first-referral path, where the estimate is known. */
  minutes?: number;
  onClick?: () => void;
}

// Same storage keys the retired Home "first referral" rail used, so people who
// already skipped it or saw the celebration are not shown it again.
const PATH_HIDDEN_KEY = 'first_referral_rail_dismissed';
const PREVIEW_KEY = 'first_referral_rail_previewed';
const CELEBRATED_KEY = 'first_referral_rail_celebrated';
const ACTIVATED_KEY = 'activation_celebrated';

function DeltaPill({ value, suffix = '%' }: { value: number | null | undefined; suffix?: string }) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return <span className="text-xs text-white/50">first month tracked</span>;
  }
  const up = value > 0;
  const flat = value === 0;
  const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
        flat && 'bg-white/10 text-white/70',
        up && 'bg-emerald-400/20 text-emerald-200',
        !up && !flat && 'bg-rose-400/20 text-rose-200',
      )}
    >
      <Icon className="h-3 w-3" />
      {up ? '+' : ''}
      {value}
      {suffix} vs last month
    </span>
  );
}

// The top of Home: one greeting with the single next step (the focal point), then
// the composite score, the outcome a practice owner cares about, and Today's Plan —
// which also carries the day-one "first referral" path so it is not a second card.
export function PracticePulseHero() {
  const { journey } = useFeatureAccess();
  const { data: session } = useSession() || {};
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [results, setResults] = useState<ResultsSummary | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewed, setPreviewed] = useState(false);
  const [pathHidden, setPathHidden] = useState(true); // hidden until storage is read
  const [celebrating, setCelebrating] = useState(false);
  const home = useHomeData();
  const homeReady = home.available && !home.loading;

  useEffect(() => {
    try {
      setPreviewed(localStorage.getItem(PREVIEW_KEY) === '1');
      setPathHidden(localStorage.getItem(PATH_HIDDEN_KEY) === '1');
    } catch {
      setPathHidden(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    // With the shell's HomeDataProvider mounted, the three cards come from the
    // single /api/home payload; the per-route fetches remain as a fallback.
    if (home.available && !homeReady) return;
    (async () => {
      try {
        const [a, b, c] = home.available
          ? [home.data?.summary ?? null, home.data?.results ?? null, home.data?.referralProgress ?? null]
          : await Promise.all([
              fetch('/api/dashboard-summary', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
              fetch('/api/results-summary', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
              fetch('/api/first-referral-progress', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
            ]);
        if (cancelled) return;
        setSummary(a as DashboardSummary | null);
        setResults(b as ResultsSummary | null);
        setProgress(c as Progress | null);
        // Growth Score is on screen now — count it once per browser session.
        if (a) {
          try {
            if (sessionStorage.getItem('gs_viewed') !== '1') {
              sessionStorage.setItem('gs_viewed', '1');
              trackActivation(ACTIVATION_EVENTS.GROWTH_SCORE_VIEWED);
            }
          } catch {
            /* storage unavailable */
          }
        }
        if (c?.hasSentOutreach) {
          setCelebrating(true);
          void fireConfetti({ particleCount: 110, spread: 85, origin: { y: 0.4 }, colors: ['#23864f', '#1c6d41', '#fbbf24', '#34d399'] });
          toast.success('Your first branded intro is out — referrals incoming!');
        }
      } catch (err) {
        console.error('[PracticePulseHero] load failed', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [home.available, homeReady, home.data]);

  // Setup checklist just finished on this load — celebrate exactly once.
  const activation = home.data?.activation ?? null;
  useEffect(() => {
    if (!activation?.justActivated) return;
    try {
      if (localStorage.getItem(ACTIVATED_KEY) === '1') return;
      localStorage.setItem(ACTIVATED_KEY, '1');
      toast.success('Setup complete — your Growth Score is now live.');
      void fireConfetti({ particleCount: 110, spread: 85, origin: { y: 0.4 }, colors: ['#23864f', '#1c6d41', '#fbbf24', '#34d399'] });
    } catch {
      /* storage unavailable */
    }
  }, [activation?.justActivated]);

  const markPreviewed = useCallback(() => {
    try {
      localStorage.setItem(PREVIEW_KEY, '1');
    } catch {
      /* ignore */
    }
    setPreviewed(true);
  }, []);

  const hidePath = () => {
    try {
      localStorage.setItem(PATH_HIDDEN_KEY, '1');
    } catch {
      /* ignore */
    }
    setPathHidden(true);
  };

  const actions = useMemo<Action[]>(() => {
    const list: Action[] = [];
    if (progress && !progress.hasBrandBasics) {
      list.push({
        key: 'brand',
        title: 'Finish your practice basics',
        why: 'Name + specialties power every listing and email we send for you.',
        href: '/practice-info',
        minutes: 2,
      });
    }
    if (progress && progress.contactCount < 3) {
      const n = 3 - progress.contactCount;
      list.push({
        key: 'contacts',
        title: `Add ${n} referral colleague${n === 1 ? '' : 's'}`,
        why: 'Therapists, PCPs, school counselors you already know. Practices with 3+ active referrers fill 2× faster.',
        href: '/referrals?tab=pipeline&add=1',
        minutes: 4,
      });
    }
    if (progress && progress.contactCount > 0 && !progress.hasSentOutreach) {
      list.push({
        key: 'send',
        title: previewed ? 'Send your first branded intro' : 'Preview & send your first branded intro',
        why: 'Your logo, colors and bio are already written in. The first referral almost always follows the first email.',
        href: '/referrals?tab=pipeline',
        minutes: previewed ? 1 : 3,
        onClick: markPreviewed,
      });
    }
    if (summary && summary.followUpsDue > 0) {
      list.push({
        key: 'followups',
        title: `Clear ${summary.followUpsDue} follow-up${summary.followUpsDue === 1 ? '' : 's'} due`,
        why: 'Warm contacts go cold in about 10 days without a touch.',
        href: '/referrals?tab=follow-ups',
      });
    }
    if (progress && progress.listingsOn < 5) {
      list.push({
        key: 'listings',
        title: 'Turn on 5 directory listings',
        why: 'Each verified listing is another front door patients can walk through.',
        href: '/listings',
      });
    }
    if (results && results.thisMonth.patients === 0) {
      list.push({
        key: 'attribution',
        title: 'Log a new patient and where they found you',
        why: 'Attribution is how we prove which channel is paying for itself.',
        href: '/lead-attribution',
      });
    }
    if (summary && summary.staleContacts > 0) {
      list.push({
        key: 'stale',
        title: `Re-warm ${summary.staleContacts} stale contact${summary.staleContacts === 1 ? '' : 's'}`,
        why: 'A two-line check-in keeps you top of mind for their next referral.',
        href: '/referrals?tab=pipeline',
      });
    }
    if (list.length < 3) {
      list.push({
        key: 'moves',
        title: 'Complete today’s growth moves',
        why: summary?.nextMilestoneLabel
          ? `Next milestone: ${summary.nextMilestoneLabel}.`
          : 'Small daily moves compound into a full caseload.',
        href: '#daily-moves',
      });
    }
    return list.slice(0, 3);
  }, [progress, summary, results, previewed, markPreviewed]);

  // Day-one "first referral" path (brand → 3 colleagues → preview → send), shown
  // as a progress line inside Today's Plan until the first intro goes out.
  const path = useMemo(() => {
    if (!progress) return null;
    const steps = [
      { done: progress.hasBrandBasics, minutes: 2 },
      { done: progress.contactCount >= 3, minutes: 4 },
      { done: previewed || progress.hasSentOutreach, minutes: 2 },
      { done: progress.hasSentOutreach, minutes: 1 },
    ];
    const done = steps.filter((s) => s.done).length;
    const minutesLeft = steps.filter((s) => !s.done).reduce((n, s) => n + s.minutes, 0);
    return { done, total: steps.length, minutesLeft };
  }, [progress, previewed]);

  if (loading) {
    return <Skeleton className="h-72 w-full rounded-2xl" />;
  }

  const name = getDisplayName(session?.user?.name, '');
  const returning = Boolean(progress?.hasBrandBasics || (progress?.contactCount ?? 0) > 0 || (summary?.transformationScore ?? 0) > 0);
  const greeting = `${returning ? 'Welcome back' : 'Welcome'}${name ? `, ${name}` : ''}`;
  const next = actions[0];

  const score = summary?.transformationScore ?? 0;
  const delta = summary?.scoreDelta ?? 0;
  const DeltaIcon = delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
  const noHistory =
    !results || (results.thisMonth.patients === 0 && results.lastMonth.patients === 0);
  const showPath = Boolean(path && !pathHidden && (path.done < path.total || celebrating));

  // Still activating: the five-step checklist is the focal point instead of the score.
  if (homeReady && activation && (journey ? journey.stage < JOURNEY_DONE_STAGE : !activation.activatedAt)) {
    return <ActivationChecklist activation={activation} greeting={greeting} />;
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="overflow-hidden rounded-2xl glass-hero-band text-white"
      aria-labelledby="home-greeting"
      data-coach="home-hero"
    >
      {/* Greeting + the one next step — the focal point of Home */}
      <div className="flex flex-col gap-4 border-b border-white/10 px-6 pb-6 pt-7 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 id="home-greeting" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            <AccentGreeting text={greeting} />
          </h1>
          {next && (
            <p className="mt-2 max-w-2xl text-base leading-relaxed text-white/75">
              <span className="font-semibold text-white">Your next step:</span> {next.title}
              {next.minutes ? <span className="text-white/60"> · about {next.minutes} min</span> : null}
            </p>
          )}
        </div>
        {next && (
          <Link
            href={next.href}
            onClick={next.onClick}
            data-coach="home-next-step"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-white px-5 text-sm font-semibold text-[#181e25] shadow-lg shadow-black/10 transition-colors hover:bg-[#e3f4ea] lg:self-auto"
          >
            Start now <ArrowRight className="h-4 w-4 text-[#23864f]" />
          </Link>
        )}
      </div>

      <div className="grid gap-6 px-6 py-7 sm:px-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.3fr)] lg:gap-8">
        {/* Score */}
        <div className="lg:self-center">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
            <Sparkles className="h-3.5 w-3.5" /> Practice Growth Score
          </div>
          <div className="flex items-end gap-3">
            <span className="text-6xl font-bold leading-none tabular-nums">{score}</span>
            <span className="pb-1 text-lg text-white/50">/100</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#23864f] px-2.5 py-0.5 text-xs font-semibold">
              {summary?.scorePhase ?? 'Getting started'}
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1 text-xs font-medium',
                delta > 0 && 'text-emerald-200',
                delta < 0 && 'text-rose-200',
                delta === 0 && 'text-white/60',
              )}
            >
              <DeltaIcon className="h-3.5 w-3.5" />
              {delta > 0 ? '+' : ''}
              {delta} this week
            </span>
            {summary?.isPersonalBest && score > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-200">
                <Trophy className="h-3.5 w-3.5" /> Personal best
              </span>
            )}
          </div>
          <p className="mt-3 max-w-xs text-sm text-white/65">
            One number for how findable, referable and consistent your practice is right now.
          </p>
        </div>

        {/* Outcomes */}
        <div className="grid content-start gap-3 lg:self-center">
          <div className="rounded-xl glass-on-dark p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-white/70">
              <Users className="h-3.5 w-3.5" /> Patients attributed · {results?.month ?? 'this month'}
            </div>
            <div className="mt-1 text-3xl font-bold tabular-nums">{results?.thisMonth.patients ?? 0}</div>
            <div className="mt-1.5">
              <DeltaPill value={noHistory ? null : results?.deltas.patients} />
            </div>
          </div>
          <Link
            href="/lead-attribution"
            className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-white/80 hover:text-white"
          >
            Log a new patient <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Today's Plan — first on phones, where it is the reason to open the app */}
        <div className="order-first rounded-xl bg-white p-4 text-[#181e25] shadow-lg shadow-black/10 lg:order-none">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Today&apos;s Plan</h2>
            <span className="rounded-md bg-[#e3f4ea] px-2 py-0.5 text-xs font-medium text-[#23864f]">
              top 3 moves this week
            </span>
          </div>

          {showPath && path && (
            <div className="mb-3 rounded-lg bg-[#e3f4ea] px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#23864f]">
                  {path.done === path.total ? (
                    <>
                      <PartyPopper className="h-3.5 w-3.5" /> First branded intro sent — replies usually land within 48 hours
                    </>
                  ) : (
                    <>
                      <Timer className="h-3.5 w-3.5" /> First referral path · {path.done}/{path.total} done · about{' '}
                      {path.minutesLeft} min left
                    </>
                  )}
                </span>
                {path.done < path.total && (
                  <button
                    type="button"
                    onClick={hidePath}
                    className="-my-2.5 -mr-2 min-h-[44px] shrink-0 rounded-md px-2 text-xs font-medium text-[#181e25]/55 hover:text-[#181e25]"
                  >
                    Hide
                  </button>
                )}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                <div
                  className="h-full rounded-full bg-[#23864f] transition-all"
                  style={{ width: `${(path.done / path.total) * 100}%` }}
                />
              </div>
            </div>
          )}

          <ol className="space-y-2">
            {actions.map((a, i) => (
              <li key={a.key}>
                <Link
                  href={a.href}
                  onClick={a.onClick}
                  className={cn(
                    'group flex min-h-[44px] items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors hover:border-[#23864f]/40 hover:bg-[#e3f4ea]/60',
                    i === 0 ? 'border-[#23864f]/40' : 'border-black/5',
                  )}
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#23864f] text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-tight">{a.title}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-[#181e25]/60">{a.why}</span>
                  </span>
                  {a.minutes ? (
                    <span className="shrink-0 text-xs font-medium text-[#181e25]/45">{a.minutes} min</span>
                  ) : (
                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#23864f] opacity-0 transition-opacity group-hover:opacity-100" />
                  )}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </motion.section>
  );
}

export default PracticePulseHero;
