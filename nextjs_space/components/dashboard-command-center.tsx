'use client';

import { useState, useEffect, useCallback } from 'react';
import { useHomeData } from '@/hooks/use-home-data';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Flame, GraduationCap, Users, AlertTriangle, ArrowRight, Loader2, BookOpen,
  Star, Eye, UserPlus, Palette, Shield
} from 'lucide-react';
import { useReferralPool, poolAreaLabel } from '@/hooks/use-referral-pool';
import { StreakDisplay } from '@/components/streak-system';
import { TransformationProgress } from '@/components/transformation-progress';
import Link from 'next/link';

interface GoalInsight {
  label: string;
  value: string;
  subtext: string;
  href: string;
  actionLabel: string;
}

interface DashboardSummary {
  streak: number;
  totalPoints: number;
  nextLesson: { title: string; courseSlug: string; lessonSlug: string } | null;
  academyProgress: { completed: number; total: number };
  followUpsDue: number;
  staleContacts: number;
  todayMoves: { total: number; completed: number };
  preferredGoal: string | null;
  goalInsight: GoalInsight | null;
  streakFreezes: number;
  canRepairStreak: boolean;
  transformationScore: number;
  nextMilestoneLabel: string;
  nextMilestoneWeight: number;
  scoreDelta?: number;
  isPersonalBest?: boolean;
}

const GOAL_ICON_MAP: Record<string, { icon: any; bg: string; color: string }> = {
  referrals: { icon: Users, bg: 'bg-blue-100 dark:bg-blue-950/30', color: 'text-blue-600' },
  visibility: { icon: Eye, bg: 'bg-green-100 dark:bg-green-950/30', color: 'text-green-600' },
  patients: { icon: UserPlus, bg: 'bg-amber-100 dark:bg-amber-950/30', color: 'text-amber-600' },
  brand: { icon: Palette, bg: 'bg-purple-100 dark:bg-purple-950/30', color: 'text-purple-600' },
};

export function DashboardCommandCenter() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const home = useHomeData();
  const pool = useReferralPool();

  const fetchSummary = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard-summary');
      if (res.ok) {
        setData(await res.json());
      }
    } catch (err) {
      console.error('Dashboard summary error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Shared /api/home payload first; the direct route only when no provider is mounted.
  useEffect(() => {
    if (home.available) {
      if (home.loading) return;
      setData((home.data?.summary as DashboardSummary | null) ?? null);
      setLoading(false);
      return;
    }
    fetchSummary();
  }, [fetchSummary, home.available, home.loading, home.data]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map(i => (
          <Card key={i}>
            <CardContent className="pt-4 pb-4">
              <div className="h-16 animate-pulse bg-muted rounded-lg" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!data) return null;

  const academyPct = data.academyProgress.total > 0
    ? Math.round((data.academyProgress.completed / data.academyProgress.total) * 100)
    : 0;

  const cards = [
    // Next Academy Lesson
    data.nextLesson ? {
      icon: GraduationCap,
      iconBg: 'bg-indigo-100 dark:bg-indigo-950/30',
      iconColor: 'text-indigo-600',
      label: 'Next Lesson',
      value: data.nextLesson.title,
      subtext: `${academyPct}% of Academy complete`,
      href: `/learning/${data.nextLesson.courseSlug}/${data.nextLesson.lessonSlug}`,
      actionLabel: 'Continue',
    } : {
      icon: GraduationCap,
      iconBg: 'bg-green-100 dark:bg-green-950/30',
      iconColor: 'text-green-600',
      label: 'Growth Academy',
      value: 'All lessons complete!',
      subtext: `${data.academyProgress.completed} lessons finished`,
      href: '/learning',
      actionLabel: 'View',
    },
    // Follow-ups Due
    {
      icon: Users,
      iconBg: data.followUpsDue > 0 ? 'bg-blue-100 dark:bg-blue-950/30' : 'bg-gray-100 dark:bg-gray-950/30',
      iconColor: data.followUpsDue > 0 ? 'text-blue-600' : 'text-gray-400',
      label: 'Follow-ups Due',
      value: data.followUpsDue > 0 ? `${data.followUpsDue} contact${data.followUpsDue !== 1 ? 's' : ''}` : 'All caught up',
      subtext: data.followUpsDue > 0 ? 'Scroll down to see the queue' : 'No pending outreach',
      href: undefined,
      actionLabel: undefined,
    },
    // Goal-specific insight card (personalized based on onboarding challenge)
    data.goalInsight && data.preferredGoal ? {
      icon: GOAL_ICON_MAP[data.preferredGoal]?.icon || Star,
      iconBg: GOAL_ICON_MAP[data.preferredGoal]?.bg || 'bg-gray-100 dark:bg-gray-950/30',
      iconColor: GOAL_ICON_MAP[data.preferredGoal]?.color || 'text-gray-600',
      label: data.goalInsight.label,
      value: data.goalInsight.value,
      subtext: data.goalInsight.subtext,
      href: data.goalInsight.href,
      actionLabel: data.goalInsight.actionLabel,
    } : null,
    // Local referral pool (only when the market API returns usable data — no empty state here)
    pool.data?.ok && pool.data.pool ? {
      icon: Shield,
      iconBg: 'bg-emerald-100 dark:bg-emerald-950/30',
      iconColor: 'text-emerald-600',
      label: 'Referral Pool',
      value: pool.data.pool.bandLabel,
      subtext: pool.data.pool.therapistsPerPrescriber !== null
        ? `${pool.data.pool.therapistsPerPrescriber} therapists per prescriber · ${poolAreaLabel(pool.data)}`
        : pool.data.pool.mentalDistressPct !== null
          ? `${Math.round(pool.data.pool.mentalDistressPct * 10) / 10}% report frequent distress · ${poolAreaLabel(pool.data)}`
          : poolAreaLabel(pool.data),
      href: '/referrals',
      actionLabel: 'View',
    } : null,
    // Stale Pipeline
    data.staleContacts > 0 ? {
      icon: AlertTriangle,
      iconBg: 'bg-amber-100 dark:bg-amber-950/30',
      iconColor: 'text-amber-600',
      label: 'Needs Attention',
      value: `${data.staleContacts} stale contact${data.staleContacts !== 1 ? 's' : ''}`,
      subtext: 'No activity in 14+ days',
      href: '/referrals',
      actionLabel: 'View',
    } : null,
  ].filter(Boolean) as Array<{
    icon: any;
    iconBg: string;
    iconColor: string;
    label: string;
    value: string;
    subtext: string;
    href?: string;
    actionLabel?: string;
  }>;

  return (
    <div className="space-y-3">
      {/* Progress + Streak row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <TransformationProgress
          score={data.transformationScore}
          nextMilestoneLabel={data.nextMilestoneLabel}
          nextMilestoneWeight={data.nextMilestoneWeight}
          scoreDelta={data.scoreDelta}
          isPersonalBest={data.isPersonalBest}
        />
        <StreakDisplay streak={data.streak} freezes={data.streakFreezes} />
      </div>

      {/* Info cards */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${cards.length >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-3`}>
        {cards.map((card, i) => (
          <Card key={i} className="group hover:shadow-md transition-shadow">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-start gap-3">
                <div className={`w-9 h-9 rounded-lg ${card.iconBg} flex items-center justify-center flex-shrink-0`}>
                  <card.icon className={`w-5 h-5 ${card.iconColor}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] sm:text-xs text-muted-foreground font-medium uppercase tracking-wide">{card.label}</p>
                  <p className="text-sm font-semibold truncate mt-0.5">{card.value}</p>
                  <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5">{card.subtext}</p>
                </div>
                {card.href && card.actionLabel && (
                  <Link href={card.href} className="flex-shrink-0">
                    <Button variant="ghost" size="sm" className="h-7 text-xs px-2 opacity-70 group-hover:opacity-100">
                      {card.actionLabel} <ArrowRight className="w-3 h-3 ml-1" />
                    </Button>
                  </Link>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
