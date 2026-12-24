'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Users, TrendingUp, Target, ArrowDown, ArrowRight,
  UserCheck, BookOpen, Wrench, Calendar, Percent
} from 'lucide-react';

interface FunnelStage {
  stage: string;
  count: number;
  color: string;
}

interface FunnelData {
  funnel: FunnelStage[];
  retention: {
    day7: { retained: number; total: number };
    day14: { retained: number; total: number };
    day30: { retained: number; total: number };
  };
  weeklySignups: number[];
  stageDistribution: Array<{ stage: string; count: number }>;
  planDistribution: Array<{ plan: string; count: number }>;
  totalUsers: number;
}

const stageLabels: Record<string, string> = {
  not_started: 'Not Started',
  profile_setup: 'Profile Setup',
  goals_selected: 'Goals Selected',
  tour_completed: 'Tour Completed',
  completed: 'Completed',
};

const planLabels: Record<string, { label: string; color: string }> = {
  free: { label: 'Free', color: 'bg-gray-100 text-gray-700' },
  pro: { label: 'Pro', color: 'bg-primary/10 text-primary' },
  team: { label: 'Team', color: 'bg-purple-100 text-purple-700' },
};

export function OnboardingFunnelClient({ data, embedded = false }: { data: FunnelData; embedded?: boolean }) {
  const maxCount = Math.max(...data.funnel.map(f => f.count), 1);

  return (
    <div className="space-y-6">
      {!embedded && (
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Onboarding Funnel</h1>
          <p className="text-muted-foreground mt-1">
            Track how users progress from signup through activation and retention.
          </p>
        </div>
      )}

      {/* Funnel Visualization */}
      <Card>
        <CardContent className="pt-6">
          <h3 className="text-sm font-semibold mb-6 flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" />
            Activation Funnel
          </h3>
          <div className="space-y-3">
            {data.funnel.map((stage, i) => {
              const prevCount = i > 0 ? data.funnel[i - 1].count : stage.count;
              const conversionRate = prevCount > 0 ? Math.round((stage.count / prevCount) * 100) : 100;
              const barWidth = maxCount > 0 ? Math.max(8, Math.round((stage.count / maxCount) * 100)) : 8;

              return (
                <div key={stage.stage}>
                  {i > 0 && (
                    <div className="flex items-center gap-2 py-1 pl-4">
                      <ArrowDown className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">
                        {conversionRate}% conversion
                      </span>
                      {conversionRate < 50 && (
                        <Badge variant="destructive" className="text-[10px] h-4">
                          Drop-off
                        </Badge>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-4">
                    <div className="w-32 text-sm font-medium text-right flex-shrink-0">
                      {stage.stage}
                    </div>
                    <div className="flex-1">
                      <div className="relative h-10 rounded-lg overflow-hidden bg-muted/30">
                        <div
                          className="absolute inset-y-0 left-0 rounded-lg transition-all duration-700 flex items-center justify-end pr-3"
                          style={{ width: `${barWidth}%`, backgroundColor: stage.color }}
                        >
                          <span className="text-sm font-bold text-white drop-shadow-sm">
                            {stage.count}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="w-16 text-right text-xs text-muted-foreground flex-shrink-0">
                      {data.totalUsers > 0 ? Math.round((stage.count / data.totalUsers) * 100) : 0}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Overall conversion */}
          <div className="mt-6 pt-4 border-t flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Overall activation rate (Signup → First Tool Use)</span>
            <span className="text-lg font-bold text-primary">
              {data.totalUsers > 0
                ? Math.round((data.funnel[data.funnel.length - 1].count / data.totalUsers) * 100)
                : 0
              }%
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Retention Cohorts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: '7-Day Retention', data: data.retention.day7, icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-950/30' },
          { label: '14-Day Retention', data: data.retention.day14, icon: TrendingUp, color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-950/30' },
          { label: '30-Day Retention', data: data.retention.day30, icon: UserCheck, color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-950/30' },
        ].map(({ label, data: retData, icon: Icon, color, bg }) => {
          const rate = retData.total > 0 ? Math.round((retData.retained / retData.total) * 100) : 0;
          return (
            <Card key={label}>
              <CardContent className="pt-5 pb-5">
                <div className="flex items-center gap-3 mb-3">
                  <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center`}>
                    <Icon className={`w-5 h-5 ${color}`} />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs text-muted-foreground">
                      {retData.retained} of {retData.total} eligible users
                    </p>
                  </div>
                </div>
                <div className="flex items-end gap-2">
                  <span className="text-3xl font-bold">{rate}%</span>
                  <span className="text-xs text-muted-foreground mb-1">retained</span>
                </div>
                <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${rate}%`,
                      backgroundColor: rate >= 60 ? '#059669' : rate >= 30 ? '#d97706' : '#dc2626',
                    }}
                  />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Weekly Signups + Stage/Plan Distribution */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Weekly Signups */}
        <Card>
          <CardContent className="pt-5">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              Weekly Signups (Last 4 Weeks)
            </h3>
            <div className="space-y-3">
              {['This week', 'Last week', '2 weeks ago', '3 weeks ago'].map((label, i) => {
                const count = data.weeklySignups[i] || 0;
                const maxSignup = Math.max(...data.weeklySignups, 1);
                const barW = Math.max(4, Math.round((count / maxSignup) * 100));
                return (
                  <div key={label} className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-24 text-right flex-shrink-0">{label}</span>
                    <div className="flex-1 h-7 bg-muted/30 rounded overflow-hidden">
                      <div
                        className="h-full bg-primary/80 rounded flex items-center justify-end pr-2"
                        style={{ width: `${barW}%` }}
                      >
                        <span className="text-xs font-medium text-white">{count}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Stage + Plan Distribution */}
        <Card>
          <CardContent className="pt-5">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Percent className="w-4 h-4 text-primary" />
              User Distribution
            </h3>
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">By Onboarding Stage</p>
                <div className="flex flex-wrap gap-2">
                  {data.stageDistribution.map(({ stage, count }) => (
                    <Badge key={stage} variant="outline" className="text-xs">
                      {stageLabels[stage] || stage}: {count}
                    </Badge>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">By Plan</p>
                <div className="flex flex-wrap gap-2">
                  {data.planDistribution.map(({ plan, count }) => {
                    const cfg = planLabels[plan] || { label: plan, color: 'bg-gray-100 text-gray-700' };
                    return (
                      <Badge key={plan} className={`text-xs ${cfg.color}`}>
                        {cfg.label}: {count}
                      </Badge>
                    );
                  })}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Key Insights */}
      <Card className="bg-gradient-to-r from-primary/5 to-blue-500/5 border-primary/20">
        <CardContent className="pt-5 pb-5">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            Quick Insights
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {generateInsights(data).map((insight, i) => (
              <div key={i} className="flex items-start gap-2 p-3 rounded-lg bg-white/60 dark:bg-card/60">
                <span className="text-sm">{insight.emoji}</span>
                <p className="text-xs text-foreground/80 leading-relaxed">{insight.text}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function generateInsights(data: FunnelData): Array<{ emoji: string; text: string }> {
  const insights: Array<{ emoji: string; text: string }> = [];
  const funnel = data.funnel;

  // Find biggest drop-off
  let biggestDrop = 0;
  let dropStage = '';
  for (let i = 1; i < funnel.length; i++) {
    if (funnel[i - 1].count > 0) {
      const dropRate = 1 - (funnel[i].count / funnel[i - 1].count);
      if (dropRate > biggestDrop) {
        biggestDrop = dropRate;
        dropStage = `${funnel[i - 1].stage} → ${funnel[i].stage}`;
      }
    }
  }
  if (dropStage) {
    insights.push({
      emoji: '⚠️',
      text: `Biggest drop-off: ${dropStage} (${Math.round(biggestDrop * 100)}% lost). Consider adding nudges or simplifying this step.`,
    });
  }

  // Retention insight
  const r7 = data.retention.day7;
  if (r7.total > 0) {
    const rate = Math.round((r7.retained / r7.total) * 100);
    insights.push({
      emoji: rate >= 50 ? '✅' : '📉',
      text: rate >= 50
        ? `7-day retention is healthy at ${rate}%. Users are finding value.`
        : `7-day retention is ${rate}%. Focus on first-week activation to improve.`,
    });
  }

  // Signup trend
  const thisWeek = data.weeklySignups[0] || 0;
  const lastWeek = data.weeklySignups[1] || 0;
  if (lastWeek > 0) {
    const growth = Math.round(((thisWeek - lastWeek) / lastWeek) * 100);
    insights.push({
      emoji: growth > 0 ? '📈' : growth < 0 ? '📉' : '➡️',
      text: growth > 0
        ? `Signups are up ${growth}% vs last week (${thisWeek} vs ${lastWeek}).`
        : growth < 0
          ? `Signups dropped ${Math.abs(growth)}% vs last week (${thisWeek} vs ${lastWeek}).`
          : `Signups are flat at ${thisWeek} per week.`,
    });
  }

  // Plan distribution
  const proUsers = data.planDistribution.find(p => p.plan === 'pro')?.count || 0;
  if (data.totalUsers > 0) {
    const proRate = Math.round((proUsers / data.totalUsers) * 100);
    insights.push({
      emoji: '💎',
      text: `${proRate}% of users are on Pro (${proUsers} of ${data.totalUsers}). ${proRate < 10 ? 'Upgrade triggers could help.' : 'Good conversion rate.'}`,
    });
  }

  return insights;
}
