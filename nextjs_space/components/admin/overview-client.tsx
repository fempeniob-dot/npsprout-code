'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Users, TrendingUp, Crown, Activity, Zap, BarChart3,
  Settings, ArrowRight, AlertTriangle, CheckCircle2,
  Clock, Flame, BookOpen, CreditCard
} from 'lucide-react';
import { LIFECYCLE_CONFIG } from '@/lib/health-score';
import { ActionInboxCard, SystemHealthCard, UpdatedStamp, useAdminInbox } from './overview-inbox';
import { useNow } from '@/hooks/use-now';

export function AdminOverviewClient() {
  const now = useNow();
  const [analytics, setAnalytics] = useState<any>(null);
  const [atRiskUsers, setAtRiskUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedAt, setLoadedAt] = useState<string | null>(null);
  const inbox = useAdminInbox();

  useEffect(() => {
    Promise.all([
      fetch('/api/admin/analytics').then(r => r.json()),
      fetch('/api/admin/users?lifecycle=at_risk&limit=5&sort=active').then(r => r.json()),
    ]).then(([analyticsData, usersData]) => {
      setAnalytics(analyticsData);
      setAtRiskUsers(usersData.users || []);
      setLoadedAt(new Date().toISOString());
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="py-20 text-center text-gray-400">Loading dashboard...</div>;
  if (!analytics) return <div className="py-20 text-center text-gray-400">Failed to load</div>;

  const { overview, lifecycleDist, retentionCohorts, courseStats } = analytics;
  const conversionRate = overview.totalUsers > 0 ? Math.round((overview.proUsers / overview.totalUsers) * 100) : 0;
  const weeklyActiveRate = overview.totalUsers > 0 ? Math.round((overview.activeLastWeek / overview.totalUsers) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Overview</h1>
          <p className="text-sm text-gray-500 mt-1">What needs you today, then platform health at a glance.</p>
        </div>
        <UpdatedStamp at={loadedAt} now={inbox.now} />
      </div>

      {/* Action inbox + System health */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3"><ActionInboxCard data={inbox.data} loading={inbox.loading} error={inbox.error} now={inbox.now} onReload={inbox.reload} /></div>
        <div className="xl:col-span-2"><SystemHealthCard data={inbox.data} loading={inbox.loading} error={inbox.error} now={inbox.now} onReload={inbox.reload} /></div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Users', value: overview.totalUsers, icon: Users, color: '#23864f', href: '/admin/users' },
          { label: 'Pro Conversion', value: `${conversionRate}%`, sub: `${overview.proUsers} pro users`, icon: Crown, color: '#eab308', href: '/admin/analytics' },
          { label: 'Weekly Active', value: `${weeklyActiveRate}%`, sub: `${overview.activeLastWeek} users`, icon: Activity, color: '#22c55e', href: '/admin/analytics' },
          { label: 'Active Today', value: overview.activeToday, icon: Zap, color: '#f97316', href: '/admin/users?sort=active' },
        ].map(s => (
          <Link key={s.label} href={s.href}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <CardContent className="pt-4 pb-3">
                <div className="flex items-center justify-between">
                  <s.icon className="h-5 w-5" style={{ color: s.color }} />
                  <ArrowRight className="h-4 w-4 text-gray-300" />
                </div>
                <div className="text-2xl font-bold mt-2">{s.value}</div>
                <div className="text-xs text-gray-500">{s.label}</div>
                {s.sub && <div className="text-xs text-gray-400">{s.sub}</div>}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Lifecycle + At Risk */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">User Lifecycle</CardTitle>
              <Link href="/admin/users"><Button variant="ghost" size="sm" className="text-xs">View All <ArrowRight className="h-3 w-3 ml-1" /></Button></Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(LIFECYCLE_CONFIG).map(([key, cfg]) => {
                const count = lifecycleDist[key] || 0;
                const pct = overview.totalUsers > 0 ? Math.round((count / overview.totalUsers) * 100) : 0;
                return (
                  <div key={key} className="flex items-center gap-3">
                    <span className="text-lg">{cfg.icon}</span>
                    <span className="text-sm w-20">{cfg.label}</span>
                    <div className="flex-1 h-3 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: cfg.color }} />
                    </div>
                    <span className="text-sm font-bold w-8 text-right">{count}</span>
                    <span className="text-xs text-gray-400 w-10 text-right">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-orange-500" /> At-Risk Users
              </CardTitle>
              <Link href="/admin/users?lifecycle=at_risk"><Button variant="ghost" size="sm" className="text-xs">View All <ArrowRight className="h-3 w-3 ml-1" /></Button></Link>
            </div>
          </CardHeader>
          <CardContent>
            {atRiskUsers.length === 0 ? (
              <div className="py-6 text-center">
                <CheckCircle2 className="h-8 w-8 text-green-500 mx-auto mb-2" />
                <p className="text-sm text-gray-500">No at-risk users right now!</p>
              </div>
            ) : (
              <div className="space-y-2">
                {atRiskUsers.map((u: any) => (
                  <Link key={u.id} href={`/admin/users/${u.id}`} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 text-xs font-bold">
                      {u.health?.total || 0}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{u.name}</div>
                      <div className="text-xs text-gray-400">{u.email}</div>
                    </div>
                    <div className="text-xs text-gray-400">
                      {u.lastActiveAt ? `${Math.floor((now - new Date(u.lastActiveAt).getTime()) / 86400000)}d ago` : 'Never'}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Retention + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Retention Rates</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4">
              {(retentionCohorts || []).map((r: any) => (
                <div key={r.day} className="text-center p-3 bg-gray-50 rounded-lg">
                  <div className="text-3xl font-bold" style={{ color: r.rate >= 50 ? '#22c55e' : r.rate >= 25 ? '#eab308' : '#ef4444' }}>
                    {r.rate}%
                  </div>
                  <div className="text-xs text-gray-500 mt-1">Day {r.day}</div>
                  <div className="text-xs text-gray-400">{r.retained}/{r.eligible}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'User Health', href: '/admin/users', icon: Users, desc: 'Monitor all users' },
                { label: 'Engagement', href: '/admin/analytics', icon: BarChart3, desc: 'Funnels & adoption' },
                { label: 'Configuration', href: '/admin/config', icon: Settings, desc: 'System settings' },
                { label: 'Triggers', href: '/admin/triggers', icon: Zap, desc: 'Behavioral rules' },
                { label: 'Orders & Credits', href: '/admin/orders', icon: CreditCard, desc: 'Cards, mail, ledger' },
                { label: 'Knowledge Base', href: '/admin/knowledge-base', icon: BookOpen, desc: 'Technical docs' },
                { label: 'Growth Playbook', href: '/admin/playbook', icon: TrendingUp, desc: 'Strategy guide' },
              ].map(a => (
                <Link key={a.label} href={a.href}>
                  <div className="p-3 rounded-lg border hover:border-[#23864f] hover:shadow-sm transition-all cursor-pointer">
                    <a.icon className="h-5 w-5 text-[#23864f] mb-1" />
                    <div className="text-sm font-medium">{a.label}</div>
                    <div className="text-xs text-gray-400">{a.desc}</div>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Course Performance */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#23864f]" /> Course Performance
            </CardTitle>
            <Link href="/admin/analytics"><Button variant="ghost" size="sm" className="text-xs">Details <ArrowRight className="h-3 w-3 ml-1" /></Button></Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(courseStats || []).slice(0, 4).map((c: any) => (
              <div key={c.slug} className="p-3 bg-gray-50 rounded-lg">
                <div className="text-sm font-medium truncate">{c.title}</div>
                <div className="flex items-center gap-2 mt-2">
                  <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-[#23864f]" style={{ width: `${c.rate}%` }} />
                  </div>
                  <span className="text-xs font-bold">{c.rate}%</span>
                </div>
                <div className="text-xs text-gray-400 mt-1">{c.completed}/{c.started} completed</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
