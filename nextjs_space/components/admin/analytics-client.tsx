'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Users, TrendingUp, Crown, Activity, BarChart3,
  BookOpen, Layers, RefreshCw, Zap, ArrowUp, ArrowDown
} from 'lucide-react';
import { LIFECYCLE_CONFIG } from '@/lib/health-score';

interface AnalyticsData {
  activationFunnel?: { totalUsers: number; steps: Array<{ name: string; label: string; users: number; pctOfUsers: number; medianDaysFromSignup: number | null }> };
  overview: { totalUsers: number; proUsers: number; newUsersThisMonth: number; activeLastWeek: number; activeToday: number };
  onboardingStages: Array<{ onboardingStage: string; _count: number }>;
  signupSources: Array<{ signupSource: string; _count: number }>;
  courseStats: Array<{ title: string; slug: string; started: number; completed: number; rate: number }>;
  featureAdoption: Array<{ category: string | null; totalActions: number; uniqueUsers: number; adoptionRate: number }>;
  dauTrend: Array<{ date: string; users: number }>;
  retentionCohorts: Array<{ day: number; eligible: number; retained: number; rate: number }>;
  reengagementEffectiveness: Array<{ stage: number; sent: number; reactivated: number; rate: number }>;
  contentPlatforms: Array<{ platform: string; _count: number }>;
  plans: Array<{ plan: string; _count: number }>;
  lifecycleDist: Record<string, number>;
}

function MiniBar({ value, max, color = '#23864f' }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
    </div>
  );
}

function DauChart({ data }: { data: Array<{ date: string; users: number }> }) {
  const max = Math.max(...data.map(d => d.users), 1);
  return (
    <div className="flex items-end gap-[2px] h-28">
      {data.map((d, i) => (
        <div key={i} className="flex-1 group relative">
          <div
            className="bg-[#23864f] rounded-t-sm w-full transition-all hover:bg-[#1c6d41]"
            style={{ height: `${Math.max((d.users / max) * 100, 2)}%` }}
          />
          <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-10">
            {d.date.slice(5)}: {d.users} users
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminAnalyticsClient({ embedded = false }: { embedded?: boolean } = {}) {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/analytics')
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="py-20 text-center text-gray-400">Loading analytics...</div>;
  if (!data) return <div className="py-20 text-center text-gray-400">Failed to load</div>;

  const { overview, courseStats, featureAdoption, dauTrend, retentionCohorts, lifecycleDist, reengagementEffectiveness, contentPlatforms } = data;
  const conversionRate = overview.totalUsers > 0 ? Math.round((overview.proUsers / overview.totalUsers) * 100) : 0;
  const weeklyActiveRate = overview.totalUsers > 0 ? Math.round((overview.activeLastWeek / overview.totalUsers) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        {embedded ? (
          <h2 className="text-lg font-semibold text-gray-900">Engagement</h2>
        ) : (
          <h1 className="text-2xl font-bold text-gray-900">Engagement Analytics</h1>
        )}
        <p className="text-sm text-gray-500 mt-1">Platform-wide metrics, funnels, and feature adoption.</p>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Users', value: overview.totalUsers, icon: Users, color: '#23864f' },
          { label: 'Pro Users', value: overview.proUsers, icon: Crown, color: '#eab308', sub: `${conversionRate}% conversion` },
          { label: 'New This Month', value: overview.newUsersThisMonth, icon: TrendingUp, color: '#22c55e' },
          { label: 'Active (7d)', value: overview.activeLastWeek, icon: Activity, color: '#3b82f6', sub: `${weeklyActiveRate}% of total` },
          { label: 'Active Today', value: overview.activeToday, icon: Zap, color: '#f97316' },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center gap-2">
                <s.icon className="h-4 w-4" style={{ color: s.color }} />
                <span className="text-xs text-gray-500">{s.label}</span>
              </div>
              <div className="text-2xl font-bold mt-1">{s.value}</div>
              {s.sub && <div className="text-xs text-gray-400 mt-0.5">{s.sub}</div>}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Activation funnel */}
      {data.activationFunnel && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Zap className="h-4 w-4 text-[#23864f]" /> Activation funnel
              <span className="text-xs font-normal text-gray-400">distinct members who reached each step at least once · median days from signup</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.activationFunnel.steps.every(s => s.users === 0) ? (
              <p className="text-sm text-gray-500">No activation events yet. They are recorded server-side as members complete their profile, generate a website, request listings, add contacts, mail introductions, and finish lessons.</p>
            ) : (
              <div className="space-y-2">
                {data.activationFunnel.steps.map(s => (
                  <div key={s.name} className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[12rem_minmax(0,1fr)_5rem_6rem] items-center gap-3 text-sm">
                    <span className="text-gray-700 truncate">{s.label}</span>
                    <div className="hidden sm:block"><MiniBar value={s.users} max={Math.max(data.activationFunnel!.totalUsers, 1)} /></div>
                    <span className="text-right font-semibold tabular-nums">{s.users} <span className="text-xs font-normal text-gray-400">({s.pctOfUsers}%)</span></span>
                    <span className="hidden sm:block text-right text-xs text-gray-500 tabular-nums">{s.medianDaysFromSignup === null ? '—' : `${s.medianDaysFromSignup} d`}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* DAU Trend + Lifecycle */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Daily Active Users (30 days)</CardTitle>
          </CardHeader>
          <CardContent>
            <DauChart data={dauTrend} />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>{dauTrend[0]?.date?.slice(5)}</span>
              <span>{dauTrend[dauTrend.length - 1]?.date?.slice(5)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Lifecycle Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(LIFECYCLE_CONFIG).map(([key, cfg]) => (
                <div key={key} className="flex items-center gap-3">
                  <span className="text-sm">{cfg.icon}</span>
                  <span className="text-sm w-20">{cfg.label}</span>
                  <div className="flex-1">
                    <MiniBar value={lifecycleDist[key] || 0} max={overview.totalUsers} color={cfg.color} />
                  </div>
                  <span className="text-sm font-semibold w-8 text-right">{lifecycleDist[key] || 0}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Retention + Conversion */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Retention Rates</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4">
              {retentionCohorts.map(r => (
                <div key={r.day} className="text-center">
                  <div className="text-3xl font-bold" style={{ color: r.rate >= 50 ? '#22c55e' : r.rate >= 25 ? '#eab308' : '#ef4444' }}>
                    {r.rate}%
                  </div>
                  <div className="text-xs text-gray-500 mt-1">Day {r.day}</div>
                  <div className="text-xs text-gray-400">{r.retained}/{r.eligible} users</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Re-engagement Effectiveness</CardTitle>
          </CardHeader>
          <CardContent>
            {reengagementEffectiveness.length === 0 ? (
              <p className="text-sm text-gray-400 py-4">No re-engagement data yet</p>
            ) : (
              <div className="space-y-3">
                {reengagementEffectiveness.map(r => (
                  <div key={r.stage} className="flex items-center gap-3">
                    <span className="text-sm w-20">Day {r.stage}</span>
                    <div className="flex-1">
                      <MiniBar value={r.rate} max={100} color={r.rate >= 20 ? '#22c55e' : '#eab308'} />
                    </div>
                    <span className="text-sm font-mono w-16 text-right">{r.reactivated}/{r.sent}</span>
                    <Badge variant="outline" className="text-xs">{r.rate}%</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Course Completion + Feature Adoption */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#23864f]" /> Course Completion Rates
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {courseStats.map(c => (
                <div key={c.slug}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="truncate flex-1">{c.title}</span>
                    <span className="text-xs text-gray-500 ml-2">{c.completed}/{c.started} ({c.rate}%)</span>
                  </div>
                  <MiniBar value={c.rate} max={100} color={c.rate >= 50 ? '#22c55e' : '#eab308'} />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#23864f]" /> Feature Adoption
            </CardTitle>
          </CardHeader>
          <CardContent>
            {featureAdoption.length === 0 ? (
              <p className="text-sm text-gray-400 py-4">No feature data yet</p>
            ) : (
              <div className="space-y-3">
                {featureAdoption.slice(0, 10).map(f => (
                  <div key={f.category}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="capitalize truncate flex-1">{f.category?.replace(/_/g, ' ')}</span>
                      <span className="text-xs text-gray-500 ml-2">{f.uniqueUsers} users ({f.adoptionRate}%)</span>
                    </div>
                    <MiniBar value={f.adoptionRate} max={100} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Content Platforms */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Content Generation by Platform</CardTitle>
        </CardHeader>
        <CardContent>
          {contentPlatforms.length === 0 ? (
            <p className="text-sm text-gray-400 py-4">No content generated yet</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {contentPlatforms.map(c => (
                <div key={c.platform} className="text-center p-3 bg-gray-50 rounded-lg">
                  <div className="text-xl font-bold text-[#23864f]">{c._count}</div>
                  <div className="text-xs text-gray-500 capitalize mt-1">{c.platform?.replace(/_/g, ' ')}</div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
