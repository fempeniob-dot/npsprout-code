'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  CheckCircle2, Circle, ArrowRight, Flame, GraduationCap,
  Rocket, Trophy, BookOpen, Sparkles, Loader2, Target, Share2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { ShareMoment } from '@/components/share-moment';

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
}

interface NextStep {
  pillarId: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  href: string;
  kind: 'act' | 'learn' | 'done';
}

interface GrowthOSData {
  pillars: Pillar[];
  pillarsMastered: number;
  totalPillars: number;
  nextStep: NextStep | null;
  academyProgress: { completed: number; total: number };
  streak: number;
}

const STATE_STYLES: Record<Pillar['state'], { ring: string; chip: string; chipText: string; label: string }> = {
  mastered: { ring: 'border-emerald-200/70 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/10', chip: 'bg-emerald-100 dark:bg-emerald-950/40', chipText: 'text-emerald-700 dark:text-emerald-400', label: 'Mastered' },
  apply: { ring: 'border-primary/40 bg-primary/[0.04]', chip: 'bg-primary/10', chipText: 'text-primary', label: 'Ready to apply' },
  level_up: { ring: 'border-amber-200/70 dark:border-amber-900/40 bg-amber-50/40 dark:bg-amber-950/10', chip: 'bg-amber-100 dark:bg-amber-950/40', chipText: 'text-amber-700 dark:text-amber-500', label: 'Level up' },
  start: { ring: 'border-border bg-muted/20', chip: 'bg-muted', chipText: 'text-muted-foreground', label: 'Start here' },
};

function PillarIcon({ state }: { state: Pillar['state'] }) {
  if (state === 'mastered') return <Trophy className="w-4 h-4 text-emerald-600" />;
  if (state === 'apply') return <Rocket className="w-4 h-4 text-primary" />;
  if (state === 'level_up') return <GraduationCap className="w-4 h-4 text-amber-600" />;
  return <Target className="w-4 h-4 text-muted-foreground" />;
}

export function GrowthOS() {
  const { data: session } = useSession() || {};
  const [data, setData] = useState<GrowthOSData | null>(null);
  const [loading, setLoading] = useState(true);
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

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

  if (loading) {
    return (
      <Card className="border-2 border-primary/15">
        <CardContent className="p-6 flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Loading your growth system…</span>
        </CardContent>
      </Card>
    );
  }

  if (!data || !data.pillars?.length) return null;

  const { pillars, pillarsMastered, totalPillars, nextStep, academyProgress, streak } = data;
  const pct = Math.round((pillarsMastered / totalPillars) * 100);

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
      metadata={{ pillarsMastered, source: 'growth_os' }}
    />
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
      {/* ===== Header: the system + progress ===== */}
      <Card className="border-2 border-primary/15 overflow-hidden">
        <CardContent className="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base">Your Growth System</h3>
                <span className="text-xs font-semibold text-primary bg-primary/10 rounded-full px-2 py-0.5">
                  {pillarsMastered} of {totalPillars} pillars mastered
                </span>
                {streak > 0 && (
                  <span className="text-xs font-semibold text-orange-600 bg-orange-100 dark:bg-orange-950/40 rounded-full px-2 py-0.5 inline-flex items-center gap-1">
                    <Flame className="w-3 h-3" /> {streak}-day streak
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Learn it, then put it live — each pillar you master compounds how patients find you.
              </p>
            </div>
            {pillarsMastered >= 1 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShareOpen(true)}
                className="gap-1.5 h-8 flex-shrink-0 border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/50 dark:text-emerald-400"
              >
                <Share2 className="w-3.5 h-3.5" /> Share your win
              </Button>
            )}
          </div>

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
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              {academyProgress.completed}/{academyProgress.total} lessons complete
            </span>
            <Link href="/academy" className="font-medium text-primary hover:underline inline-flex items-center gap-1">
              Academy <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* ===== Your next move ===== */}
      {nextStep && (
        <Card className="border-2 border-primary/30 bg-primary/[0.04] overflow-hidden">
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
                {nextStep.kind === 'learn'
                  ? <GraduationCap className="w-5 h-5 text-primary-foreground" />
                  : nextStep.kind === 'done'
                    ? <Trophy className="w-5 h-5 text-primary-foreground" />
                    : <Rocket className="w-5 h-5 text-primary-foreground" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary/80">Your next move</p>
                <h4 className="font-bold text-sm sm:text-base leading-snug mt-0.5">{nextStep.title}</h4>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">{nextStep.subtitle}</p>
                <Link href={nextStep.href} className="inline-block mt-3">
                  <Button size="sm" className="gap-1.5 h-9">
                    {nextStep.ctaLabel} <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ===== The 5 pillars ===== */}
      <div className="grid gap-3 sm:grid-cols-2">
        {pillars.map((p) => {
          const s = STATE_STYLES[p.state];
          return (
            <Card key={p.id} className={`border ${s.ring} overflow-hidden`}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <PillarIcon state={p.state} />
                  <h4 className="font-bold text-sm flex-1 min-w-0 truncate">{p.label}</h4>
                  <span className={`text-[10px] font-semibold rounded-full px-2 py-0.5 ${s.chip} ${s.chipText}`}>
                    {s.label}
                  </span>
                </div>

                {/* Learn + Act signals */}
                <div className="mt-3 flex items-center gap-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    {p.learned
                      ? <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      : <Circle className="w-4 h-4 text-muted-foreground/40" />}
                    <span className={p.learned ? 'font-medium' : 'text-muted-foreground'}>
                      {p.learned
                        ? 'Learned'
                        : p.inProgress
                          ? `Learning ${p.lessonsCompleted}/${p.lessonsTotal}`
                          : 'Learn'}
                    </span>
                  </div>
                  <span className="text-muted-foreground/30">•</span>
                  <div className="flex items-center gap-1.5 text-xs">
                    {p.acted
                      ? <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      : <Circle className="w-4 h-4 text-muted-foreground/40" />}
                    <span className={p.acted ? 'font-medium' : 'text-muted-foreground'}>
                      {p.acted ? 'Live' : 'Act'}
                    </span>
                  </div>
                </div>

                <p className="mt-2 text-xs text-muted-foreground leading-snug min-h-[2rem]">{p.hint}</p>

                {/* Contextual CTA */}
                <Link href={p.cta.href} className="inline-block mt-2 w-full">
                  <Button
                    size="sm"
                    variant={p.cta.kind === 'act' ? 'default' : 'outline'}
                    className="gap-1.5 h-8 w-full text-xs"
                  >
                    {p.cta.kind === 'learn' && <GraduationCap className="w-3.5 h-3.5" />}
                    {p.cta.kind === 'act' && <Rocket className="w-3.5 h-3.5" />}
                    {p.cta.kind === 'done' && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {p.cta.label}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </motion.div>
    </>
  );
}
