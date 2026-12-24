'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Rocket, HeartPulse, BarChart3, Search, ExternalLink, Users, CheckCircle2, Clock } from 'lucide-react';
import { AdminUsersClient } from '@/components/admin/users-client';
import { AdminAnalyticsClient } from '@/components/admin/analytics-client';
import { AdminUserDetailClient } from '@/components/admin/user-detail-client';
import { OnboardingFunnelClient } from '@/app/admin/funnel/funnel-client';

type PeopleTab = 'activation' | 'health' | 'engagement';
const TABS: Array<{ id: PeopleTab; label: string; icon: any; hint: string }> = [
  { id: 'activation', label: 'Activation', icon: Rocket, hint: 'Who has finished the 5-step checklist, who is stuck' },
  { id: 'health', label: 'Health', icon: HeartPulse, hint: 'Health scores, lifecycle stages, at-risk members' },
  { id: 'engagement', label: 'Engagement', icon: BarChart3, hint: 'Platform-wide usage, retention and feature adoption' },
];
function isTab(v: string | null): v is PeopleTab {
  return v === 'activation' || v === 'health' || v === 'engagement';
}

export function AdminPeopleClient() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-gray-400">Loading people...</div>}>
      <PeopleShell />
    </Suspense>
  );
}

function PeopleShell() {
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.get('tab');
  const tab: PeopleTab = isTab(raw) ? raw : 'activation';
  const userId = params.get('user');

  const navigate = useCallback((next: { tab?: PeopleTab; user?: string | null }) => {
    const sp = new URLSearchParams(params.toString());
    if (next.tab !== undefined) {
      if (next.tab === 'activation') sp.delete('tab'); else sp.set('tab', next.tab);
    }
    if (next.user !== undefined) {
      if (next.user) sp.set('user', next.user); else sp.delete('user');
    }
    const qs = sp.toString();
    router.replace(`/admin/people${qs ? `?${qs}` : ''}`, { scroll: false });
  }, [params, router]);

  const openUser = useCallback((id: string) => navigate({ user: id }), [navigate]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">People</h1>
        <p className="text-sm text-gray-500 mt-1">Every member in one place: where they are on activation, how healthy their account is, and how the whole base is engaging.</p>
      </div>

      <div role="tablist" aria-label="People sections" className="flex flex-wrap gap-1 rounded-xl bg-gray-100 p-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              id={`people-tab-${t.id}`}
              aria-selected={active}
              aria-controls={`people-panel-${t.id}`}
              title={t.hint}
              onClick={() => navigate({ tab: t.id })}
              className={`flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors ${
                active ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:bg-white/60 hover:text-gray-900'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-[#23864f]' : 'text-gray-400'}`} aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`people-panel-${tab}`} aria-labelledby={`people-tab-${tab}`}>
        {tab === 'activation' && <ActivationPanel onOpenUser={openUser} />}
        {tab === 'health' && <AdminUsersClient embedded onOpenUser={openUser} />}
        {tab === 'engagement' && <AdminAnalyticsClient embedded />}
      </div>

      <Sheet open={!!userId} onOpenChange={(open) => { if (!open) navigate({ user: null }); }}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-3xl">
          <SheetHeader className="text-left">
            <SheetTitle>Member detail</SheetTitle>
            <SheetDescription>Health score, activity timeline, courses and referral pipeline for this member.</SheetDescription>
          </SheetHeader>
          <div className="mt-4">
            {userId && <AdminUserDetailClient userId={userId} embedded />}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

interface Member {
  id: string;
  name: string | null;
  email: string;
  plan: string;
  role: string;
  practiceName: string | null;
  completed: number;
  total: number;
  nextStep: string | null;
  activatedAt: string | null;
  lastActiveAt: string | null;
  createdAt: string;
}

interface PeopleData {
  summary: { totalUsers: number; activated: number; activationRate: number; stuckOver7Days: number; stepLabels: string[] };
  funnel: any;
  activation: { totalUsers: number; steps: Array<{ name: string; label: string; users: number; pctOfUsers: number; medianDaysFromSignup: number | null }> };
  members: Member[];
}

function timeAgo(dateStr: string | null) {
  if (!dateStr) return 'Never';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function ActivationPanel({ onOpenUser }: { onOpenUser: (id: string) => void }) {
  const [data, setData] = useState<PeopleData | null>(null);
  const [loadedAt, setLoadedAt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<'all' | 'activating' | 'activated' | 'stuck'>('all');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/people')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => { if (!cancelled) { setLoadedAt(Date.now()); setData(d); } })
      .catch((e) => { console.error('people failed', e); if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, []);

  if (failed) return <p className="py-16 text-center text-sm text-gray-500">Could not load people data right now.</p>;
  if (!data) return <div className="py-16 text-center text-sm text-gray-400">Loading activation data…</div>;

  const { summary, members, activation } = data;
  const needle = q.trim().toLowerCase();
  const rows = members.filter((m) => {
    if (only === 'activated' && !m.activatedAt) return false;
    if (only === 'activating' && m.activatedAt) return false;
    if (only === 'stuck') {
      const idle = m.lastActiveAt ? loadedAt - new Date(m.lastActiveAt).getTime() > 7 * 86400000 : true;
      if (m.activatedAt || !idle) return false;
    }
    if (!needle) return true;
    return [m.name, m.email, m.practiceName].some((v) => (v || '').toLowerCase().includes(needle));
  });

  const kpis = [
    { label: 'Members', value: summary.totalUsers, icon: Users, tone: 'text-gray-900' },
    { label: 'Activated', value: `${summary.activated} (${summary.activationRate}%)`, icon: CheckCircle2, tone: 'text-emerald-700' },
    { label: 'Stuck > 7 days', value: summary.stuckOver7Days, icon: Clock, tone: summary.stuckOver7Days > 0 ? 'text-amber-700' : 'text-gray-900' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label}>
              <CardContent className="flex items-center gap-3 pt-5">
                <div className="rounded-lg bg-[#23864f]/10 p-2"><Icon className="h-5 w-5 text-[#23864f]" aria-hidden="true" /></div>
                <div>
                  <div className={`text-xl font-bold ${k.tone}`}>{k.value}</div>
                  <div className="text-xs text-gray-500">{k.label}</div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-sm font-medium">Activation checklist by member</CardTitle>
              <p className="mt-1 text-xs text-gray-500">The 5 steps every member sees on Home. Open a member to see their full history.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="people-filter">Show</label>
              <select id="people-filter" value={only} onChange={(e) => setOnly(e.target.value as any)} className="h-11 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700">
                <option value="all">Everyone</option>
                <option value="activating">Still activating</option>
                <option value="stuck">Stuck &gt; 7 days</option>
                <option value="activated">Activated</option>
              </select>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                <label className="sr-only" htmlFor="people-search">Search members</label>
                <Input id="people-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, practice" className="h-11 w-60 pl-9 text-sm" />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <div className="py-12 text-center">
              <Users className="mx-auto h-8 w-8 text-gray-300" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-gray-700">{members.length === 0 ? 'No members yet.' : 'No members match this view.'}</p>
              <p className="mt-1 text-xs text-gray-500">{members.length === 0 ? 'New signups appear here with their activation progress.' : 'Try another filter or clear the search.'}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-gray-500">
                    <th className="py-2 pr-4 font-medium">Member</th>
                    <th className="py-2 pr-4 font-medium">Progress</th>
                    <th className="py-2 pr-4 font-medium">Next step</th>
                    <th className="hidden py-2 pr-4 font-medium md:table-cell">Last active</th>
                    <th className="hidden py-2 pr-4 font-medium lg:table-cell">Joined</th>
                    <th className="py-2 font-medium"><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((m) => {
                    const pct = Math.round((m.completed / m.total) * 100);
                    return (
                      <tr key={m.id} className="border-b border-gray-100">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-gray-900">{m.name || m.email}</div>
                          <div className="text-xs text-gray-500">{m.practiceName || m.email} · <span className="capitalize">{m.plan}</span>{m.role === 'admin' ? ' · admin' : ''}</div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-gray-200" role="progressbar" aria-valuenow={m.completed} aria-valuemin={0} aria-valuemax={m.total} aria-label={`${m.completed} of ${m.total} steps`}>
                              <div className="h-full rounded-full bg-[#23864f]" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-xs font-medium text-gray-700">{m.completed}/{m.total}</span>
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          {m.activatedAt
                            ? <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Activated {timeAgo(m.activatedAt)}</Badge>
                            : <span className="text-gray-700">{m.nextStep}</span>}
                        </td>
                        <td className="hidden py-3 pr-4 text-xs text-gray-500 md:table-cell">{timeAgo(m.lastActiveAt)}</td>
                        <td className="hidden py-3 pr-4 text-xs text-gray-500 lg:table-cell">{new Date(m.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Bangkok' })}</td>
                        <td className="py-3">
                          <Button variant="ghost" size="sm" className="min-h-[44px] min-w-[44px] text-[#23864f]" aria-label={`Open ${m.name || m.email}`} title="Open member" onClick={() => onOpenUser(m.id)}>
                            <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {activation.steps.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Milestones reached (all time)</CardTitle>
            <p className="mt-1 text-xs text-gray-500">How many members have hit each milestone at least once, and the median days from signup.</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {activation.steps.map((s) => (
                <div key={s.name} className="flex items-center gap-3">
                  <span className="w-44 shrink-0 truncate text-xs text-gray-600">{s.label}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
                    <div className="h-full rounded-full bg-[#23864f]" style={{ width: `${s.pctOfUsers}%` }} />
                  </div>
                  <span className="w-32 shrink-0 text-right text-xs text-gray-600">{s.users} ({s.pctOfUsers}%){s.medianDaysFromSignup !== null ? ` · ${s.medianDaysFromSignup}d` : ''}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <OnboardingFunnelClient data={data.funnel} embedded />
    </div>
  );
}
