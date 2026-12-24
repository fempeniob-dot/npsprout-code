'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Compass, ArrowRight, Flame, Rocket, GraduationCap, Trophy, Loader2, BookOpen } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface Pillar {
  id: string;
  label: string;
  cta: { label: string; href: string; kind: 'act' | 'learn' | 'done' };
  status: 'done' | 'current' | 'upcoming';
  position: number;
}

interface WeeklyFocus {
  mode: 'learn' | 'do';
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  href: string;
}

interface CardData {
  journey: Pillar[];
  persona: { goal: string | null; label: string; headline: string };
  currentPillarId: string | null;
  pillarsMastered: number;
  totalPillars: number;
  streak: number;
  weeklyFocus: WeeklyFocus | null;
}

export function GrowJourneyCard() {
  const { data: session } = useSession() || {};
  const [data, setData] = useState<CardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/growth-os');
      if (res.ok) setData(await res.json());
    } catch {
      // fail silently
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) load();
    else setLoading(false);
  }, [session, load]);

  if (loading) {
    return (
      <Card className="border-2 border-primary/15">
        <CardContent className="p-5 flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Loading your journey...</span>
        </CardContent>
      </Card>
    );
  }

  if (!data || !data.journey?.length) return null;

  const { journey, persona, pillarsMastered, totalPillars, streak, weeklyFocus } = data;
  const pct = Math.round((pillarsMastered / totalPillars) * 100);
  const current = journey.find((p) => p.status === 'current');
  const allDone = pillarsMastered >= totalPillars;

  if (allDone) {
    return (
      <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="border-2 border-emerald-300 dark:border-emerald-800 overflow-hidden bg-gradient-to-br from-emerald-50 to-transparent dark:from-emerald-950/30">
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center flex-shrink-0">
                <Trophy className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-sm sm:text-base">You&rsquo;re all set!</h3>
                  {streak > 0 && (
                    <span className="text-xs font-semibold text-orange-600 bg-orange-100 dark:bg-orange-950/40 rounded-full px-2 py-0.5 inline-flex items-center gap-1">
                      <Flame className="w-3 h-3" /> {streak}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                  All {totalPillars} growth steps mastered. Keep your momentum going with this week&rsquo;s focus.
                </p>
              </div>
            </div>

            {weeklyFocus && (
              <Link href={weeklyFocus.href} className="mt-3 flex items-center gap-2 rounded-lg border border-border/70 bg-background/60 px-2.5 py-2 hover:bg-muted/50 transition-colors">
                <span className={cn(
                  'w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0',
                  weeklyFocus.mode === 'learn' ? 'bg-blue-100 dark:bg-blue-950/40' : 'bg-amber-100 dark:bg-amber-950/40',
                )}>
                  {weeklyFocus.mode === 'learn'
                    ? <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                    : <Rocket className="w-3.5 h-3.5 text-amber-600" />}
                </span>
                <span className="flex-1 min-w-0">
                  <span className={cn('block text-[10px] font-bold uppercase tracking-wide', weeklyFocus.mode === 'learn' ? 'text-blue-600' : 'text-amber-600')}>{weeklyFocus.eyebrow}</span>
                  <span className="block text-xs font-medium text-foreground truncate">{weeklyFocus.title}</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              </Link>
            )}

            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" /> {totalPillars} of {totalPillars} mastered
              </span>
              <Link href="/grow">
                <Button size="sm" variant="outline" className="gap-1.5 h-9 border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400">
                  <Trophy className="w-4 h-4" /> View my journey <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="border-2 border-primary/20 overflow-hidden bg-gradient-to-br from-primary/[0.05] to-transparent">
        <CardContent className="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
              <Compass className="w-5 h-5 text-primary-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base">Grow My Practice</h3>
                <span className="text-xs font-semibold text-primary bg-primary/10 rounded-full px-2 py-0.5">{persona.label}</span>
                {streak > 0 && (
                  <span className="text-xs font-semibold text-orange-600 bg-orange-100 dark:bg-orange-950/40 rounded-full px-2 py-0.5 inline-flex items-center gap-1">
                    <Flame className="w-3 h-3" /> {streak}
                  </span>
                )}
              </div>
              {allDone ? (
                <p className="text-xs text-muted-foreground mt-1 inline-flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-emerald-600" /> All 5 steps mastered
                </p>
              ) : current ? (
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                  <span className="font-medium text-foreground">Next: {current.label}</span> — step {current.position} of {totalPillars}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground mt-1">{persona.headline}</p>
              )}
            </div>
          </div>

          <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
            <motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.5 }} />
          </div>

          {weeklyFocus && !allDone && (
            <Link href={weeklyFocus.href} className="mt-3 flex items-center gap-2 rounded-lg border border-border/70 bg-background/60 px-2.5 py-2 hover:bg-muted/50 transition-colors">
              <span className={cn(
                'w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0',
                weeklyFocus.mode === 'learn' ? 'bg-blue-100 dark:bg-blue-950/40' : 'bg-amber-100 dark:bg-amber-950/40',
              )}>
                {weeklyFocus.mode === 'learn'
                  ? <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                  : <Rocket className="w-3.5 h-3.5 text-amber-600" />}
              </span>
              <span className="flex-1 min-w-0">
                <span className={cn('block text-[10px] font-bold uppercase tracking-wide', weeklyFocus.mode === 'learn' ? 'text-blue-600' : 'text-amber-600')}>{weeklyFocus.eyebrow}</span>
                <span className="block text-xs font-medium text-foreground truncate">{weeklyFocus.title}</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
            </Link>
          )}

          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground font-medium">{pillarsMastered} of {totalPillars} mastered</span>
            <Link href="/grow">
              <Button size="sm" className="gap-1.5 h-9">
                {allDone ? <Trophy className="w-4 h-4" /> : current?.cta.kind === 'learn' ? <GraduationCap className="w-4 h-4" /> : <Rocket className="w-4 h-4" />}
                {allDone ? 'View my journey' : 'Continue my journey'}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
