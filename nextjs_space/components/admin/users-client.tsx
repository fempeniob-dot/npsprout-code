'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Search, ChevronLeft, ChevronRight, Users, Filter,
  ArrowUpDown, ExternalLink, Crown, Shield, Download, Loader2
} from 'lucide-react';
import { toast } from 'sonner';
import { LIFECYCLE_CONFIG } from '@/lib/health-score';
import { downloadCsv } from '@/lib/admin/csv';
import { CoachTour, GuideMeButton, emitCoachEvent } from '@/components/coach-tour';
import { MemberLoginButton } from '@/components/admin/member-login-button';

interface UserRow {
  id: string;
  email: string;
  name: string;
  role: string;
  plan: string;
  signupSource: string;
  onboardingStage: string;
  lastActiveAt: string | null;
  createdAt: string;
  practiceName: string | null;
  zipCode: string | null;
  health: {
    total: number;
    lifecycle: string;
    loginRecency: number;
    streakStrength: number;
    courseVelocity: number;
    referralActivity: number;
    featureBreadth: number;
    contentGeneration: number;
    profileCompleteness: number;
  };
  counts: {
    referrals: number;
    actions: number;
    content: number;
    courses: number;
    groups: number;
    streak: number;
  };
}

const lifecycleFilters = [
  { value: '', label: 'All Stages' },
  { value: 'engaged', label: 'Engaged' },
  { value: 'activated', label: 'Activated' },
  { value: 'new', label: 'New' },
  { value: 'cooling', label: 'Cooling' },
  { value: 'at_risk', label: 'At Risk' },
  { value: 'churned', label: 'Churned' },
];

function HealthBar({ score }: { score: number }) {
  const color = score >= 70 ? '#22c55e' : score >= 40 ? '#eab308' : '#ef4444';
  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${score}%`, backgroundColor: color }} />
      </div>
      <span className="text-sm font-semibold" style={{ color }}>{score}</span>
    </div>
  );
}

function LifecycleBadge({ lifecycle }: { lifecycle: string }) {
  const config = LIFECYCLE_CONFIG[lifecycle as keyof typeof LIFECYCLE_CONFIG] || LIFECYCLE_CONFIG.new;
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
      style={{ backgroundColor: config.bg, color: config.color }}
    >
      {config.icon} {config.label}
    </span>
  );
}

function timeAgo(dateStr: string | null) {
  if (!dateStr) return 'Never';
  const d = new Date(dateStr);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export function AdminUsersClient({ embedded = false, onOpenUser }: { embedded?: boolean; onOpenUser?: (id: string) => void } = {}) {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [lifecycle, setLifecycle] = useState('');
  const [plan, setPlan] = useState('');
  const [sort, setSort] = useState('health');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const [exporting, setExporting] = useState(false);

  // Export every row matching the current filters (pages through the API, 50 per call).
  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: UserRow[] = [];
      let p = 1; let pages = 1;
      do {
        const params = new URLSearchParams({ page: String(p), sort, limit: '50' });
        if (search) params.set('search', search);
        if (lifecycle) params.set('lifecycle', lifecycle);
        if (plan) params.set('plan', plan);
        const res = await fetch(`/api/admin/users?${params}`);
        if (!res.ok) throw new Error(`Export failed (${res.status})`);
        const data = await res.json();
        all.push(...(data.users || []));
        pages = data.pagination?.pages || 1;
        p += 1;
      } while (p <= pages && p <= 200);
      downloadCsv(
        `user-health-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Name', 'Email', 'Practice', 'Zip', 'Role', 'Plan', 'Stage', 'Health score', 'Streak (days)', 'Courses', 'Referrals', 'Actions', 'Content', 'Groups', 'Onboarding stage', 'Signup source', 'Last active', 'Joined'],
        all.map((u) => [u.name, u.email, u.practiceName, u.zipCode, u.role, u.plan, u.health.lifecycle, u.health.total, u.counts.streak, u.counts.courses, u.counts.referrals, u.counts.actions, u.counts.content, u.counts.groups, u.onboardingStage, u.signupSource, u.lastActiveAt || '', u.createdAt]),
      );
      toast.success(`Exported ${all.length} user${all.length === 1 ? '' : 's'}`);
    } catch (e: any) {
      console.error('[admin/users] export failed', e);
      toast.error(e?.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), sort, limit: '25' });
      if (search) params.set('search', search);
      if (lifecycle) params.set('lifecycle', lifecycle);
      if (plan) params.set('plan', plan);
      const res = await fetch(`/api/admin/users?${params}`);
      const data = await res.json();
      setUsers(data.users || []);
      setPagination(data.pagination || { total: 0, pages: 1 });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, search, lifecycle, plan, sort]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  // Lifecycle distribution from current data
  const lifecycleCounts: Record<string, number> = {};
  users.forEach(u => {
    lifecycleCounts[u.health.lifecycle] = (lifecycleCounts[u.health.lifecycle] || 0) + 1;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          {embedded ? (
            <h2 className="text-lg font-semibold text-gray-900">User Health</h2>
          ) : (
            <h1 className="text-2xl font-bold text-gray-900">User Health Dashboard</h1>
          )}
          <p className="text-sm text-gray-500 mt-1">Monitor user engagement, identify at-risk accounts, and drive retention.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <GuideMeButton tourId="users-health-review" />
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={exporting || pagination.total === 0} data-coach="uh-export">
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span className="ml-1.5">Export CSV{pagination.total ? ` (${pagination.total})` : ''}</span>
          </Button>
        </div>
      </div>
      <CoachTour tourId="users-health-review" />

      {/* Lifecycle stage summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3" data-coach="uh-stage-cards">
        {Object.entries(LIFECYCLE_CONFIG).map(([key, cfg]) => (
          <button
            key={key}
            data-coach={key === 'at_risk' ? 'uh-stage-at-risk' : undefined}
            onClick={() => { setLifecycle(lifecycle === key ? '' : key); setPage(1); }}
            className={`p-3 rounded-xl border text-left transition-all ${
              lifecycle === key ? 'ring-2 ring-[#23864f] border-[#23864f]' : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <div className="text-lg">{cfg.icon}</div>
            <div className="text-xs text-gray-500 mt-1">{cfg.label}</div>
            <div className="text-lg font-bold" style={{ color: cfg.color }}>
              {lifecycleCounts[key] || 0}
            </div>
          </button>
        ))}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by name or email..."
                className="pl-9"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <select
              className="border rounded-md px-3 py-2 text-sm bg-white"
              value={plan}
              onChange={(e) => { setPlan(e.target.value); setPage(1); }}
            >
              <option value="">All Plans</option>
              <option value="free">Free</option>
              <option value="pro">Pro</option>
            </select>
            <select
              className="border rounded-md px-3 py-2 text-sm bg-white"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                if (e.target.value === 'active') emitCoachEvent('users-sort-active');
              }}
              data-coach="uh-sort"
            >
              <option value="health">Sort: Health Score</option>
              <option value="newest">Sort: Newest First</option>
              <option value="active">Sort: Recently Active</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50">
                  <th className="text-left py-3 px-4 font-medium text-gray-600">User</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Health</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Stage</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600 hidden lg:table-cell">Plan</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600 hidden lg:table-cell">Streak</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600 hidden xl:table-cell">Courses</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600 hidden xl:table-cell">Referrals</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600 hidden md:table-cell">Last Active</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600"></th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={9} className="py-12 text-center text-gray-400">Loading users...</td></tr>
                ) : users.length === 0 ? (
                  <tr><td colSpan={9} className="py-12 text-center text-gray-400">No users found</td></tr>
                ) : (
                  users.map((user, idx) => (
                    <tr key={user.id} className="border-b hover:bg-gray-50 transition-colors" data-coach={idx === 0 ? 'uh-first-row' : undefined}>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {user.role === 'admin' && <Shield className="h-3.5 w-3.5 text-[#23864f]" />}
                          <div>
                            <div className="font-medium text-gray-900 flex items-center gap-1">
                              {user.name}
                              {user.plan === 'pro' && <Crown className="h-3 w-3 text-amber-500" />}
                            </div>
                            <div className="text-xs text-gray-500">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3" data-testid="member-health-actions">
                          <HealthBar score={user.health.total} />
                          {user.role === 'user' && <MemberLoginButton userId={user.id} name={user.name || 'this member'} />}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <LifecycleBadge lifecycle={user.health.lifecycle} />
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell">
                        <Badge variant={user.plan === 'pro' ? 'default' : 'outline'} className="text-xs">
                          {user.plan}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell">
                        <span className="font-mono text-xs">{user.counts.streak}d</span>
                      </td>
                      <td className="py-3 px-4 hidden xl:table-cell">
                        <span className="font-mono text-xs">{user.counts.courses}/7</span>
                      </td>
                      <td className="py-3 px-4 hidden xl:table-cell">
                        <span className="font-mono text-xs">{user.counts.referrals}</span>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell">
                        <span className="text-xs text-gray-500">{timeAgo(user.lastActiveAt)}</span>
                      </td>
                      <td className="py-3 px-4">
                        {onOpenUser ? (
                          <Button
                            variant="ghost" size="sm" className="min-h-[44px] min-w-[44px] text-[#23864f]"
                            aria-label={`Open ${user.name || user.email}`} title="Open member"
                            data-coach={idx === 0 ? 'uh-open-first' : undefined}
                            onClick={() => onOpenUser(user.id)}
                          >
                            <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        ) : (
                          <Link href={`/admin/people?tab=health&user=${user.id}`} data-coach={idx === 0 ? 'uh-open-first' : undefined} aria-label={`Open ${user.name || user.email}`}>
                            <Button variant="ghost" size="sm" className="min-h-[44px] min-w-[44px] text-[#23864f]" tabIndex={-1}>
                              <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t">
              <span className="text-sm text-gray-500">
                {pagination.total} users total
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline" size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(p => p - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm">Page {page} of {pagination.pages}</span>
                <Button
                  variant="outline" size="sm"
                  disabled={page >= pagination.pages}
                  onClick={() => setPage(p => p + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
