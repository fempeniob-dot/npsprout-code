'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ToolHeader } from '@/components/tool-header';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
  BarChart3, Users, Target, TrendingUp, Mail, Phone, FileText, Zap, Loader2,
  Sparkles, AlertCircle, PartyPopper, Lightbulb, ArrowUp, ArrowDown, Settings2,
  CheckCircle2, Flag, AlertTriangle, ChevronDown, ChevronUp
} from 'lucide-react';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import dynamic from 'next/dynamic';
import { FirstTimeExperience } from '@/components/first-time-experience';

const ActivityChart = dynamic(() => import('@/components/activity-chart'), { ssr: false, loading: () => <div className="h-64 animate-pulse bg-muted rounded-lg" /> });
const PipelineChart = dynamic(() => import('@/components/pipeline-chart'), { ssr: false, loading: () => <div className="h-64 animate-pulse bg-muted rounded-lg" /> });

interface AnalyticsData {
  totalActions: number;
  completedActions: number;
  totalContacts: number;
  totalLeads: number;
  totalPoints: number;
  pipeline: { to_contact: number; contacted: number; warm: number; referring: number };
  chartData: Array<{ date: string; actions: number }>;
  leadsBySource: { form: number; call: number; email: number; referral: number };
}

const INSIGHT_ICONS: Record<string, any> = {
  trending_up: TrendingUp,
  alert: AlertCircle,
  celebration: PartyPopper,
  tip: Lightbulb,
  target: Target,
};

export function AnalyticsClient() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [insights, setInsights] = useState<any[]>([]);
  const [insightHeadline, setInsightHeadline] = useState('');
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/analytics');
      if (res.ok) {
        const result = await res.json();
        setData(result ?? null);
      }
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const hasActivity = (data?.totalActions ?? 0) > 0 || (data?.totalContacts ?? 0) > 0;

  const stats = [
    { label: 'Total Actions', value: data?.totalActions ?? 0, icon: Target, color: 'text-primary', bg: 'bg-primary/10' },
    { label: 'Completed', value: data?.completedActions ?? 0, icon: Zap, color: 'text-primary', bg: 'bg-[#E6F1EA] dark:bg-green-950/30' },
    { label: 'Contacts', value: data?.totalContacts ?? 0, icon: Users, color: 'text-forest', bg: 'bg-mist dark:bg-green-950/30' },
    { label: 'Leads', value: data?.totalLeads ?? 0, icon: TrendingUp, color: 'text-clay', bg: 'bg-clay-soft dark:bg-orange-950/30' },
  ];

  return (
    <div className="space-y-6">
      <ToolHeader
        title="My Results"
        description="Track your marketing progress and growth metrics."
        icon={BarChart3}
        tourId="analytics"
        learnHref="/learning"
        learnLabel="Learn how to turn these numbers into more patients"
        eduSlug="analytics"
      />

      {/* Stats Grid */}
      <div className="grid grid-cols-2 border-y border-line md:grid-cols-4 md:divide-x md:divide-line">
        {stats.map((stat: any, i: number) => (
          <motion.div key={stat?.label ?? i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }} className="px-4 py-5 sm:px-6">
            <div className="flex flex-col gap-3">
              <div className={`w-9 h-9 rounded-xl ${stat?.bg} flex items-center justify-center`}>
                <stat.icon className={`w-4 h-4 ${stat?.color}`} />
              </div>
              <div className="min-w-0">
                <p className="font-display text-[32px] sm:text-[36px] font-medium tracking-[-0.02em] text-forest leading-none">{stat?.value ?? 0}</p>
                <p className="mt-1.5 text-[13.5px] text-ink-muted truncate">{stat?.label}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {!hasActivity && (
        <FirstTimeExperience
          icon={BarChart3}
          iconBg="bg-[#E6F1EA]"
          iconColor="text-primary"
          title="Your Marketing Command Center"
          whatDescription="Track every marketing action, visualize your referral pipeline, set weekly goals, and spot anomalies. This dashboard becomes more powerful with every move you complete."
          communityCounter="1,200+"
          communityCounterLabel="PMHNPs tracking their marketing"
          socialProofStat="23% more referrals"
          socialProofLabel="for PMHNPs who track their marketing weekly"
          ctaLabel="Complete Your First Move"
          ctaHref="/dashboard"
          secondaryLabel="Learn Marketing Strategy"
          secondaryHref="/learning"
          quickSteps={[
            { icon: BarChart3, label: '30-Day Activity Chart', description: 'See your daily marketing actions visualized over the past month' },
            { icon: Target, label: 'Weekly Goals', description: 'Set and track targets for contacts, actions, and leads' },
            { icon: TrendingUp, label: 'AI Insights', description: 'Get AI-generated strategic recommendations based on your data' },
          ]}
          timeEstimate="Your first chart data appears after 1 completed move"
        />
      )}

      {hasActivity && (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={() => setShowDetails((v) => !v)} className="h-9 gap-2 rounded-full border-line bg-white px-4 text-[13px] text-ink">
            {showDetails ? (<><ChevronUp className="w-4 h-4" /> Hide details</>) : (<><ChevronDown className="w-4 h-4" /> See details (charts, AI insights & goals)</>)}
          </Button>
        </div>
      )}

      {showDetails && (
      <div className="space-y-6">
      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" /> Daily Activity (30 Days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ActivityChart data={data?.chartData ?? []} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" /> Referral Pipeline
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <PipelineChart data={data?.pipeline ?? { to_contact: 0, contacted: 0, warm: 0, referring: 0 }} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI Insights */}
      <Card className="bg-[#F1F7F3] dark:bg-green-950/20 border-line-sage dark:border-green-900">
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              <div>
                <p className="text-sm font-medium text-ink dark:text-green-100">AI Marketing Coach</p>
                <p className="text-xs text-ink-muted dark:text-green-200/70">Get personalized insights and recommendations based on your activity.</p>
              </div>
            </div>
            <button
              onClick={async () => {
                setInsightsLoading(true);
                try {
                  const res = await fetch('/api/ai-automate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'analytics_insights', analyticsData: data }),
                  });
                  if (res.ok) {
                    const result = await res.json();
                    setInsights(result?.insights || []);
                    setInsightHeadline(result?.headline || '');
                  }
                } catch {
                  // silent
                } finally {
                  setInsightsLoading(false);
                }
              }}
              disabled={insightsLoading}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-brand-700 text-white rounded-full text-sm font-medium transition-colors disabled:opacity-50"
            >
              {insightsLoading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing...</>
              ) : (
                <><Sparkles className="w-4 h-4" /> Get AI Insights</>
              )}
            </button>
          </div>

          {insightHeadline && (
            <p className="text-sm font-medium text-ink dark:text-green-100 mt-3">{insightHeadline}</p>
          )}

          {insights.length > 0 && (
            <div className="mt-3 space-y-2">
              {insights.map((insight: any, i: number) => {
                const Icon = INSIGHT_ICONS[insight.icon] || Lightbulb;
                return (
                  <div key={i} className="flex items-start gap-2 p-2.5 rounded-lg bg-white/60 dark:bg-card border">
                    <Icon className="w-4 h-4 text-purple-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-foreground">{insight.text}</p>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Goal Tracking & Anomaly Alerts */}
      <GoalTracker />
      </div>
      )}

      {/* Points */}
      <Card>
        <CardContent className="pt-6 pb-6">
          <div className="text-center">
            <p className="text-4xl font-bold text-primary">{data?.totalPoints ?? 0}</p>
            <p className="text-sm text-muted-foreground mt-1">Total Points Earned</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ─── Goal Tracker + Anomaly Alerts ─── */
function GoalTracker() {
  const [goalData, setGoalData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editGoals, setEditGoals] = useState({ newContacts: 5, emailsSent: 10, callsMade: 5, referralsGained: 2 });
  const [saving, setSaving] = useState(false);

  const fetchGoals = useCallback(async () => {
    try {
      const res = await fetch('/api/goals');
      if (res.ok) {
        const data = await res.json();
        setGoalData(data);
        if (data?.goals) {
          setEditGoals({
            newContacts: data.goals.newContacts,
            emailsSent: data.goals.emailsSent,
            callsMade: data.goals.callsMade,
            referralsGained: data.goals.referralsGained,
          });
        }
      }
    } catch (err) {
      console.error('Failed to load goals:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchGoals(); }, [fetchGoals]);

  const saveGoals = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/goals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editGoals),
      });
      if (res.ok) {
        toast.success('Goals updated!');
        setEditing(false);
        fetchGoals();
      }
    } catch {
      toast.error('Failed to save goals');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;
  if (!goalData) return null;

  const { goals, progress, anomalies, month, year } = goalData;
  const monthName = new Date(year, month - 1).toLocaleString('en-US', { month: 'long' });

  const goalMetrics = [
    { label: 'New Contacts', goal: goals.newContacts, actual: progress.newContacts, icon: Users, color: 'text-blue-600', bg: 'bg-blue-500' },
    { label: 'Completed Actions', goal: goals.emailsSent + goals.callsMade, actual: progress.completedActions, icon: Zap, color: 'text-green-600', bg: 'bg-green-500' },
    { label: 'Leads Generated', goal: goals.referralsGained, actual: progress.leads, icon: TrendingUp, color: 'text-orange-600', bg: 'bg-orange-500' },
  ];

  return (
    <>
      {/* Anomaly Alerts */}
      {anomalies?.length > 0 && (
        <Card className="border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              <p className="font-medium text-sm text-red-800 dark:text-red-300">Activity Alerts</p>
            </div>
            <div className="space-y-2">
              {anomalies.map((a: any, i: number) => (
                <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg bg-white/60 dark:bg-card border border-red-200">
                  <ArrowDown className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-red-800 dark:text-red-300">
                      {a.metric}: {a.change}% pace vs. last month
                    </p>
                    <p className="text-xs text-red-600 dark:text-red-400">
                      This month: {a.current} · Last month: {a.previous}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Goal Tracking */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Flag className="w-4 h-4 text-primary" />
              {monthName} Goals
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEditing(!editing)}
              className="text-xs h-7"
            >
              <Settings2 className="w-3 h-3 mr-1" />
              {editing ? 'Cancel' : 'Edit Goals'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {editing ? (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  { key: 'newContacts', label: 'New Contacts Target' },
                  { key: 'emailsSent', label: 'Emails Sent Target' },
                  { key: 'callsMade', label: 'Calls Made Target' },
                  { key: 'referralsGained', label: 'Referrals Gained Target' },
                ].map(field => (
                  <div key={field.key} className="space-y-1">
                    <Label className="text-xs">{field.label}</Label>
                    <Input
                      type="number"
                      min={1}
                      value={(editGoals as any)[field.key]}
                      onChange={e => setEditGoals(g => ({ ...g, [field.key]: parseInt(e.target.value) || 1 }))}
                      className="h-8 text-sm"
                    />
                  </div>
                ))}
              </div>
              <Button onClick={saveGoals} disabled={saving} size="sm" className="w-full">
                {saving ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1" />}
                Save Goals
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {goalMetrics.map((m, i) => {
                const pct = m.goal > 0 ? Math.min(Math.round((m.actual / m.goal) * 100), 100) : 0;
                const isComplete = m.actual >= m.goal;
                return (
                  <div key={i} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <m.icon className={`w-4 h-4 ${m.color}`} />
                        <span className="text-sm font-medium">{m.label}</span>
                      </div>
                      <span className={`text-sm font-bold ${isComplete ? 'text-green-600' : ''}`}>
                        {m.actual} / {m.goal}
                        {isComplete && <CheckCircle2 className="w-3.5 h-3.5 inline ml-1 -mt-0.5" />}
                      </span>
                    </div>
                    <Progress value={pct} className="h-2" />
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
