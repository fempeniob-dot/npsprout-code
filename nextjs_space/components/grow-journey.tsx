'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  CheckCircle2, Circle, ArrowRight, Flame, GraduationCap,
  Rocket, Trophy, BookOpen, Loader2, Target, Share2, Compass,
  ChevronRight, Lock, Check, Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShareMoment } from '@/components/share-moment';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Pillar {
  id: string;
  label: string;
  toolHref: string;
  toolLabel: string;
  courseSlug: string;
  courseTitle: string;
  courseHref: string;
  learned: boolean;
  inProgress: boolean;
  acted: boolean;
  lessonsCompleted: number;
  lessonsTotal: number;
  state: 'mastered' | 'apply' | 'level_up' | 'start';
  cta: { label: string; href: string; kind: 'act' | 'learn' | 'done' };
  hint: string;
  live: boolean;
  task: { moveId: string | null; text: string; chat: boolean } | null;
  position: number;
  status: 'done' | 'current' | 'upcoming';
}

interface Persona {
  goal: string | null;
  label: string;
  headline: string;
}

interface WeeklyFocus {
  mode: 'learn' | 'do';
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  href: string;
}

interface GrowJourneyData {
  journey: Pillar[];
  persona: Persona;
  currentPillarId: string | null;
  pillarsMastered: number;
  totalPillars: number;
  academyProgress: { completed: number; total: number };
  streak: number;
  weeklyFocus: WeeklyFocus | null;
}

const GOAL_OPTIONS: { id: string; label: string; blurb: string }[] = [
  { id: 'patients', label: 'Get patients to book', blurb: 'Fill your schedule' },
  { id: 'visibility', label: 'Get found online', blurb: 'Own local search' },
  { id: 'referrals', label: 'Get more referrals', blurb: 'Build your network' },
  { id: 'brand', label: 'Build trust & credibility', blurb: 'Establish your brand' },
];

function StepIcon({ pillar }: { pillar: Pillar }) {
  if (pillar.status === 'done') return <Trophy className="w-4 h-4 text-emerald-600" />;
  if (pillar.cta.kind === 'learn') return <GraduationCap className="w-4 h-4 text-primary-foreground" />;
  return <Rocket className="w-4 h-4 text-primary-foreground" />;
}

export function GrowJourney() {
  const { data: session } = useSession() || {};
  const [data, setData] = useState<GrowJourneyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [goalPickerOpen, setGoalPickerOpen] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);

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

  const loadReferral = useCallback(async () => {
    try {
      const res = await fetch('/api/referrals');
      if (res.ok) {
        const r = await res.json();
        if (r?.referralCode) setReferralCode(r.referralCode);
      }
    } catch {
      // fail silently
    }
  }, []);

  useEffect(() => {
    if (session) {
      load();
      loadReferral();
    } else setLoading(false);
  }, [session, load, loadReferral]);

  const changeGoal = useCallback(async (goalId: string) => {
    setSavingGoal(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferredGoal: goalId }),
      });
      if (!res.ok) throw new Error('failed');
      toast.success('Path updated to match your goal');
      setGoalPickerOpen(false);
      setLoading(true);
      await load();
    } catch {
      toast.error('Could not update your goal. Please try again.');
    } finally {
      setSavingGoal(false);
    }
  }, [load]);

  if (loading) {
    return (
      <Card className="border-2 border-primary/15">
        <CardContent className="p-6 flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Building your journey...</span>
        </CardContent>
      </Card>
    );
  }

  if (!data || !data.journey?.length) return null;

  const { journey, persona, pillarsMastered, totalPillars, academyProgress, streak, weeklyFocus } = data;
  const pct = Math.round((pillarsMastered / totalPillars) * 100);
  const allDone = pillarsMastered >= totalPillars;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = `${origin}/academy${referralCode ? `?ref=${encodeURIComponent(referralCode)}` : ''}`;
  const masteredLabel = pillarsMastered === 1 ? '1 pillar' : `${pillarsMastered} pillars`;
  const shareMessages = {
    facebook: `I just mastered ${masteredLabel} of my practice-growth system with NP Marketing Academy — free marketing training built specifically for PMHNPs 🎓 If you're a psychiatric NP growing a private practice, come learn with me →`,
    linkedin: `Milestone: I've mastered ${masteredLabel} of my marketing growth system through NP Marketing Academy, a free program designed specifically for psychiatric nurse practitioners in private practice. Highly recommend it to fellow PMHNPs focused on sustainable practice growth.`,
    twitter: `Just mastered ${masteredLabel} of my practice-growth system with @NPMarketingHub 🎓 Free marketing training built for PMHNPs. #PMHNP #PrivatePractice #PracticeGrowth`,
  };

  return (
    <>
      <ShareMoment
        open={shareOpen}
        onOpenChange={setShareOpen}
        headline="Share your progress 🎉"
        subline="Invite fellow PMHNPs to learn alongside you — growing the community grows every practice."
        shareUrl={shareUrl}
        messages={shareMessages}
        shareType="pillar_share"
        entityTitle={`${pillarsMastered} pillars mastered`}
        metadata={{ pillarsMastered, source: 'grow_journey' }}
      />

      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
        {/* ===== Header: persona + progress ===== */}
        <Card data-coach="gj-header" className="border-2 border-primary/15 overflow-hidden">
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Compass className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-base sm:text-lg">Grow My Practice</h3>
                  <button
                    data-coach="gj-goal"
                    onClick={() => setGoalPickerOpen((v) => !v)}
                    className="text-xs font-semibold text-primary bg-primary/10 rounded-full px-2.5 py-0.5 inline-flex items-center gap-1 hover:bg-primary/20 transition-colors"
                  >
                    <Target className="w-3 h-3" /> {persona.label}
                    <ChevronRight className={cn('w-3 h-3 transition-transform', goalPickerOpen && 'rotate-90')} />
                  </button>
                  {streak > 0 && (
                    <span className="text-xs font-semibold text-orange-600 bg-orange-100 dark:bg-orange-950/40 rounded-full px-2 py-0.5 inline-flex items-center gap-1">
                      <Flame className="w-3 h-3" /> {streak}-day streak
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">{persona.headline}</p>
              </div>
              {pillarsMastered >= 1 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShareOpen(true)}
                  className="gap-1.5 h-8 flex-shrink-0 border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/50 dark:text-emerald-400 hidden sm:inline-flex"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share
                </Button>
              )}
            </div>

            {/* Goal picker (inline, collapsible) */}
            <AnimatePresence>
              {goalPickerOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-3 pt-3 border-t">
                    <p className="text-xs font-semibold text-muted-foreground mb-2">What matters most right now? We'll reorder your path.</p>
                    <div className="grid grid-cols-2 gap-2">
                      {GOAL_OPTIONS.map((g) => {
                        const active = persona.goal === g.id;
                        return (
                          <button
                            key={g.id}
                            disabled={savingGoal}
                            onClick={() => changeGoal(g.id)}
                            className={cn(
                              'text-left rounded-lg border p-2.5 transition-colors disabled:opacity-60',
                              active ? 'border-primary bg-primary/[0.06]' : 'border-border hover:border-primary/40 hover:bg-muted/40',
                            )}
                          >
                            <div className="flex items-center gap-1.5">
                              {active ? <Check className="w-3.5 h-3.5 text-primary" /> : <Circle className="w-3.5 h-3.5 text-muted-foreground/40" />}
                              <span className="text-xs font-semibold leading-tight">{g.label}</span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5 pl-5">{g.blurb}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Progress bar */}
            <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-primary"
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{pillarsMastered} of {totalPillars} steps mastered</span>
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                {academyProgress.completed}/{academyProgress.total} lessons
              </span>
            </div>
          </CardContent>
        </Card>

        {/* ===== This week's focus (alternating learn / do) ===== */}
        {weeklyFocus && !allDone && (
          <Link href={weeklyFocus.href} className="block">
            <div className={cn(
              'flex items-center gap-3 rounded-xl border p-3 sm:p-3.5 transition-colors',
              weeklyFocus.mode === 'learn'
                ? 'border-blue-200 bg-blue-50/60 hover:bg-blue-50 dark:border-blue-900/40 dark:bg-blue-950/10'
                : 'border-amber-200 bg-amber-50/60 hover:bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/10',
            )}>
              <div className={cn(
                'w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0',
                weeklyFocus.mode === 'learn' ? 'bg-blue-100 dark:bg-blue-950/40' : 'bg-amber-100 dark:bg-amber-950/40',
              )}>
                {weeklyFocus.mode === 'learn'
                  ? <BookOpen className="w-4 h-4 text-blue-600" />
                  : <Rocket className="w-4 h-4 text-amber-600" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className={cn(
                  'text-xs font-bold uppercase tracking-wide',
                  weeklyFocus.mode === 'learn' ? 'text-blue-600' : 'text-amber-600',
                )}>{weeklyFocus.eyebrow}</p>
                <p className="text-sm font-semibold text-foreground truncate">{weeklyFocus.title}</p>
                <p className="text-xs text-muted-foreground truncate">{weeklyFocus.subtitle}</p>
              </div>
              <div className="flex items-center gap-1 text-xs font-medium text-foreground/70 flex-shrink-0">
                <span className="hidden sm:inline">{weeklyFocus.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </Link>
        )}

        {/* ===== The journey stepper ===== */}
        {allDone ? (
          <Card data-coach="gj-steps" className="border-2 border-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/10 overflow-hidden">
            <CardContent className="p-5 text-center">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center mx-auto">
                <Trophy className="w-6 h-6 text-white" />
              </div>
              <h4 className="font-bold text-base mt-3">All 5 steps mastered 🎉</h4>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
                You've learned and activated every growth channel. Go for your Master NP Marketing Strategist certificate.
              </p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center mt-4">
                <Link href="/academy"><Button size="sm" className="gap-1.5 w-full sm:w-auto">Open the Academy <ArrowRight className="w-4 h-4" /></Button></Link>
                <Button size="sm" variant="outline" onClick={() => setShareOpen(true)} className="gap-1.5 w-full sm:w-auto"><Share2 className="w-3.5 h-3.5" /> Share your win</Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div data-coach="gj-steps" className="relative">
            {/* vertical connector line */}
            <div className="absolute left-[19px] top-3 bottom-3 w-px bg-border" aria-hidden />
            <div className="space-y-2.5">
              {journey.map((p) => (
                <JourneyStep key={p.id} pillar={p} onDone={load} />
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </>
  );
}

/** Marks the task behind a step as done, with the same route as on Home, and says so only once it is read back. */
function MarkDone({ moveId, onDone }: { moveId: string; onDone: () => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const mark = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/daily-moves/complete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ moveId }) });
      if (!res.ok || !(await res.json()).success) throw new Error('not saved');
      await onDone();
    } catch {
      toast.error('This was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Button size="sm" variant="outline" disabled={saving} onClick={mark} className="gap-1.5 h-10 mt-3 w-full sm:w-auto sm:ml-2 px-5">
      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Mark as done
    </Button>
  );
}

function JourneyStep({ pillar, onDone }: { pillar: Pillar; onDone: () => Promise<void> }) {
  if (pillar.status === 'current') {
    const secondary =
      pillar.cta.kind === 'act'
        ? { label: `Or learn it first: ${pillar.courseTitle}`, href: pillar.courseHref, icon: 'learn' as const }
        : pillar.cta.kind === 'learn'
          ? pillar.task && !pillar.task.chat ? null : { label: pillar.task ? `Open ${pillar.toolLabel}` : `Skip ahead to the ${pillar.toolLabel}`, href: pillar.toolHref, icon: 'act' as const }
          : null;
    return (
      <div className="relative pl-11">
        <div className="absolute left-0 top-3 w-10 h-10 rounded-xl bg-primary flex items-center justify-center ring-4 ring-primary/15 z-10">
          <StepIcon pillar={pillar} />
        </div>
        <Card className="border-2 border-primary/30 bg-primary/[0.04] overflow-hidden">
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-primary bg-primary/10 rounded-full px-2 py-0.5">Do this next</span>
              <span className="text-xs text-muted-foreground">Step {pillar.position} of 5</span>
            </div>
            <h4 className="font-bold text-base mt-2 leading-snug">{pillar.label}</h4>

            {/* Learn + Act signals */}
            <div className="mt-2 flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                {pillar.learned ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Circle className="w-4 h-4 text-muted-foreground/40" />}
                <span className={pillar.learned ? 'font-medium' : 'text-muted-foreground'}>
                  {pillar.learned ? 'Learned' : pillar.inProgress ? `Learning ${pillar.lessonsCompleted}/${pillar.lessonsTotal}` : 'Learn'}
                </span>
              </div>
              <span className="text-muted-foreground/30">•</span>
              <div className="flex items-center gap-1.5 text-xs">
                {pillar.acted ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Circle className="w-4 h-4 text-muted-foreground/40" />}
                <span className={pillar.acted ? 'font-medium' : 'text-muted-foreground'}>{!pillar.acted ? 'Act' : pillar.task ? 'Done' : pillar.live ? 'Live' : 'Not live'}</span>
              </div>
            </div>

            <p className="mt-2 text-sm text-muted-foreground leading-snug">{pillar.hint}</p>

            {(!pillar.task || pillar.task.chat || pillar.cta.kind === 'learn') && <Link href={pillar.cta.href} className="inline-block mt-3 w-full sm:w-auto">
              <Button size="sm" className="gap-1.5 h-10 w-full sm:w-auto px-5">
                {pillar.cta.kind === 'learn' && <GraduationCap className="w-4 h-4" />}
                {pillar.cta.kind === 'act' && <Rocket className="w-4 h-4" />}
                {pillar.cta.kind === 'done' && <CheckCircle2 className="w-4 h-4" />}
                {pillar.cta.label}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>}
            {pillar.task?.moveId && <MarkDone moveId={pillar.task.moveId} onDone={onDone} />}
            {secondary && (
              <Link href={secondary.href} className="block mt-2">
                <span className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1">
                  {secondary.icon === 'learn' ? <GraduationCap className="w-3.5 h-3.5" /> : <Rocket className="w-3.5 h-3.5" />}
                  {secondary.label}
                </span>
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (pillar.status === 'done') {
    return (
      <div className="relative pl-11">
        <div className="absolute left-0 top-2.5 w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center z-10">
          <Check className="w-5 h-5 text-white" />
        </div>
        <Link href={pillar.toolHref} className="block">
          <Card className="border border-emerald-200/70 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/10 hover:bg-emerald-50/80 transition-colors">
            <CardContent className="p-3 flex items-center gap-2">
              <span className="text-sm font-semibold flex-1 min-w-0 truncate">{pillar.label}</span>
              <span className="text-xs font-semibold rounded-full px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">Mastered</span>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            </CardContent>
          </Card>
        </Link>
      </div>
    );
  }

  // upcoming
  return (
    <div className="relative pl-11">
      <div className="absolute left-0 top-2.5 w-10 h-10 rounded-xl bg-muted border border-border flex items-center justify-center z-10">
        <span className="text-xs font-bold text-muted-foreground">{pillar.position}</span>
      </div>
      <div className="rounded-lg border border-dashed border-border bg-muted/20 p-3 flex items-center gap-2">
        <Lock className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0" />
        <span className="text-sm font-medium text-muted-foreground flex-1 min-w-0 truncate">{pillar.label}</span>
        <span className="text-xs text-muted-foreground/70">Up next</span>
      </div>
    </div>
  );
}
