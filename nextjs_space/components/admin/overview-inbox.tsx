'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Inbox, CheckCircle2, AlertTriangle, AlertOctagon, Info, ArrowRight, RefreshCw,
  HeartPulse, Bug, Timer, ServerCog, ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';

type Severity = 'critical' | 'warning' | 'info';
type Item = { id: string; kind: string; title: string; detail: string; href: string; at: string; severity: Severity };
type Payload = {
  generatedAt: string;
  slaDays: number;
  inbox: { items: Item[]; total: number; counts: Record<Severity, number> };
  health: {
    errors24h: { critical: number; error: number; warning: number; total: number };
    unresolvedCritical7d: number;
    recentErrors: { id: string; errorType: string; message: string; page: string | null; severity: string; createdAt: string }[];
    latestCheck: { checkType: string; status: string; failedCount: number; totalCount: number; duration: number; createdAt: string; results: { name: string; status: string; message?: string }[] | null } | null;
    jobs: { flagged: number; failing: number; stale: number };
  };
};

const KIND_LABEL: Record<string, string> = {
  listing_overdue: 'Directory request',
  order_failed: 'Card order',
  order_pending: 'Card order',
  lead_new: 'Concierge lead',
  job_failed: 'Scheduled job',
  health_drop: 'User health',
  error_spike: 'Errors',
};

const SEV: Record<Severity, { icon: React.ComponentType<{ className?: string }>; ring: string; dot: string; label: string }> = {
  critical: { icon: AlertOctagon, ring: 'border-red-200 bg-red-50/60', dot: 'bg-red-500', label: 'Critical' },
  warning: { icon: AlertTriangle, ring: 'border-amber-200 bg-amber-50/60', dot: 'bg-amber-500', label: 'Needs attention' },
  info: { icon: Info, ring: 'border-[#181e25]/10 bg-white', dot: 'bg-[#23864f]', label: 'FYI' },
};

function ago(iso: string, now: number) {
  const ms = now - new Date(iso).getTime();
  if (ms < 60000) return 'just now';
  if (ms < 3600000) return `${Math.round(ms / 60000)}m ago`;
  if (ms < 86400000) return `${Math.round(ms / 3600000)}h ago`;
  return `${Math.round(ms / 86400000)}d ago`;
}

/** "Updated 2m ago" stamp for data cards. */
export function UpdatedStamp({ at, now, className = '' }: { at: string | null; now: number; className?: string }) {
  if (!at) return null;
  return <span className={`text-xs text-[#181e25]/45 tabular-nums ${className}`} suppressHydrationWarning>Updated {ago(at, now)}</span>;
}

export function useAdminInbox() {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/inbox', { cache: 'no-store' });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error || `HTTP ${res.status}`);
      setData(await res.json());
      setError(null);
    } catch (e: any) {
      console.error('[admin/inbox] load failed', e);
      setError(e?.message || 'Could not load');
    } finally {
      setLoading(false);
      setNow(Date.now());
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);

  return { data, loading, error, now, reload: load };
}

// ---------- Action inbox ----------
export function ActionInboxCard({ data, loading, error, now, onReload }: { data: Payload | null; loading: boolean; error: string | null; now: number; onReload: () => void }) {
  const [showAll, setShowAll] = useState(false);
  const items = data?.inbox.items || [];
  const visible = showAll ? items : items.slice(0, 6);
  const counts = data?.inbox.counts;

  return (
    <Card data-coach="ov-inbox">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Inbox className="h-4 w-4 text-[#23864f]" /> What needs you today
            {data && data.inbox.total > 0 && (
              <span className="rounded-full bg-[#23864f]/10 px-2 py-0.5 text-xs font-semibold text-[#23864f] tabular-nums">{data.inbox.total}</span>
            )}
          </CardTitle>
          <div className="flex items-center gap-2">
            <UpdatedStamp at={data?.generatedAt || null} now={now} />
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={onReload} disabled={loading} aria-label="Refresh inbox">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
        {counts && data && data.inbox.total > 0 && (
          <p className="text-xs text-[#181e25]/55">
            {counts.critical > 0 && <span className="font-medium text-red-700">{counts.critical} critical</span>}
            {counts.critical > 0 && (counts.warning > 0 || counts.info > 0) && ' · '}
            {counts.warning > 0 && <span className="font-medium text-amber-700">{counts.warning} need attention</span>}
            {counts.warning > 0 && counts.info > 0 && ' · '}
            {counts.info > 0 && <span>{counts.info} FYI</span>}
            <span> · oldest first within each level · directory SLA {data.slaDays}d</span>
          </p>
        )}
      </CardHeader>
      <CardContent>
        {loading && !data ? (
          <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-[#f6f3ee]" />)}</div>
        ) : error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">Could not load the inbox: {error}</div>
        ) : items.length === 0 ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-green-500" />
            <p className="text-sm font-medium text-[#181e25]">Inbox zero.</p>
            <p className="text-xs text-[#181e25]/55">No overdue directory requests, stuck orders, new leads, failing jobs or health drops.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {visible.map((it) => {
              const sev = SEV[it.severity];
              const Icon = sev.icon;
              return (
                <li key={it.id}>
                  <Link href={it.href} className={`group flex items-start gap-3 rounded-lg border p-3 transition hover:shadow-sm ${sev.ring}`}>
                    <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${it.severity === 'critical' ? 'text-red-600' : it.severity === 'warning' ? 'text-amber-600' : 'text-[#23864f]'}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="truncate text-sm font-medium text-[#181e25]">{it.title}</span>
                        <span className="rounded bg-white/80 px-1.5 py-0.5 text-xs font-medium uppercase tracking-wide text-[#181e25]/55 ring-1 ring-[#181e25]/10">{KIND_LABEL[it.kind] || it.kind}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-[#181e25]/65">{it.detail}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-xs tabular-nums text-[#181e25]/45" suppressHydrationWarning>{ago(it.at, now)}</span>
                      <ChevronRight className="h-4 w-4 text-[#181e25]/30 transition group-hover:translate-x-0.5 group-hover:text-[#23864f]" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {items.length > 6 && (
          <Button variant="ghost" size="sm" className="mt-2 w-full text-xs" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Show fewer' : `Show all ${items.length}`} <ArrowRight className={`ml-1 h-3 w-3 transition ${showAll ? '-rotate-90' : 'rotate-90'}`} />
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

// ---------- System health ----------
const CHECK_TONE: Record<string, string> = {
  healthy: 'text-green-700 bg-green-50 border-green-200',
  degraded: 'text-amber-700 bg-amber-50 border-amber-200',
  unhealthy: 'text-red-700 bg-red-50 border-red-200',
};

export function SystemHealthCard({ data, loading, error, now, onReload }: { data: Payload | null; loading: boolean; error: string | null; now: number; onReload: () => void }) {
  const [running, setRunning] = useState(false);
  const h = data?.health;

  const runCheck = async () => {
    setRunning(true);
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) throw new Error(`Health endpoint responded ${res.status}`);
      toast[json.status === 'healthy' ? 'success' : 'warning'](`Health check: ${json.status} (${json.failedCount}/${json.totalCount} failed, ${json.duration}ms)`);
      onReload();
    } catch (e: any) {
      console.error('[admin/health] run failed', e);
      toast.error(e?.message || 'Health check failed to run');
    } finally { setRunning(false); }
  };

  const check = h?.latestCheck || null;
  const overall: 'healthy' | 'degraded' | 'unhealthy' | 'unknown' = !h ? 'unknown'
    : h.errors24h.critical > 0 || check?.status === 'unhealthy' ? 'unhealthy'
    : h.errors24h.total >= 25 || check?.status === 'degraded' || h.jobs.failing > 0 ? 'degraded'
    : 'healthy';
  const tone = CHECK_TONE[overall] || 'text-[#181e25]/60 bg-[#f6f3ee] border-[#181e25]/10';

  return (
    <Card data-coach="ov-health">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-[#23864f]" /> System health
            {h && <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${tone}`}>{overall}</span>}
          </CardTitle>
          <div className="flex items-center gap-2">
            <UpdatedStamp at={data?.generatedAt || null} now={now} />
            <Button variant="outline" size="sm" className="h-7 gap-1.5 border-[#181e25]/15 px-2 text-xs" onClick={runCheck} disabled={running || loading}>
              <ServerCog className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} /> {running ? 'Running…' : 'Run check'}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading && !data ? (
          <div className="grid grid-cols-3 gap-3">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-[#f6f3ee]" />)}</div>
        ) : error || !h ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">Could not load system health{error ? `: ${error}` : ''}.</div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-[#f6f3ee] p-3">
                <div className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-[#181e25]/55"><Bug className="h-3.5 w-3.5" /> Errors 24h</div>
                <div className={`mt-1 text-2xl font-semibold tabular-nums ${h.errors24h.critical > 0 ? 'text-red-700' : h.errors24h.total > 0 ? 'text-[#181e25]' : 'text-green-700'}`}>{h.errors24h.total}</div>
                <div className="text-xs text-[#181e25]/55 tabular-nums">{h.errors24h.critical} critical · {h.errors24h.error} error · {h.errors24h.warning} warn</div>
              </div>
              <div className="rounded-lg bg-[#f6f3ee] p-3">
                <div className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-[#181e25]/55"><Timer className="h-3.5 w-3.5" /> Jobs flagged</div>
                <div className={`mt-1 text-2xl font-semibold tabular-nums ${h.jobs.failing > 0 ? 'text-amber-700' : 'text-[#181e25]'}`}>{h.jobs.flagged}</div>
                <div className="text-xs text-[#181e25]/55 tabular-nums">{h.jobs.failing} failing · {h.jobs.stale} stale</div>
              </div>
              <div className="rounded-lg bg-[#f6f3ee] p-3">
                <div className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-[#181e25]/55"><HeartPulse className="h-3.5 w-3.5" /> Last check</div>
                {check ? (
                  <>
                    <div className={`mt-1 text-2xl font-semibold capitalize ${check.status === 'healthy' ? 'text-green-700' : check.status === 'degraded' ? 'text-amber-700' : 'text-red-700'}`}>{check.status}</div>
                    <div className="text-xs text-[#181e25]/55 tabular-nums" suppressHydrationWarning>{check.totalCount - check.failedCount}/{check.totalCount} passed · {ago(check.createdAt, now)}</div>
                  </>
                ) : (
                  <>
                    <div className="mt-1 text-lg font-semibold text-[#181e25]/60">Never run</div>
                    <div className="text-xs text-[#181e25]/55">Use “Run check” to probe DB, auth and AI.</div>
                  </>
                )}
              </div>
            </div>

            {check?.results && Array.isArray(check.results) && check.results.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {check.results.map((r) => (
                  <span key={r.name} title={r.message || ''} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${r.status === 'pass' ? 'border-green-200 bg-green-50 text-green-700' : r.status === 'warn' ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-red-200 bg-red-50 text-red-700'}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${r.status === 'pass' ? 'bg-green-500' : r.status === 'warn' ? 'bg-amber-500' : 'bg-red-500'}`} />
                    {r.name.replace(/_/g, ' ')}
                  </span>
                ))}
              </div>
            )}

            {h.recentErrors.length > 0 ? (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#181e25]/70">Latest errors</span>
                  {h.unresolvedCritical7d > 0 && <span className="text-xs text-red-700">{h.unresolvedCritical7d} unresolved critical (7d)</span>}
                </div>
                <ul className="divide-y divide-[#181e25]/8 rounded-lg border border-[#181e25]/10">
                  {h.recentErrors.map((e) => (
                    <li key={e.id} className="flex items-start gap-2 px-3 py-2">
                      <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${e.severity === 'critical' ? 'bg-red-500' : e.severity === 'warning' ? 'bg-amber-500' : 'bg-[#181e25]/40'}`} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs text-[#181e25]" title={e.message}>{e.message}</p>
                        <p className="text-xs text-[#181e25]/50">{e.errorType}{e.page ? ` · ${e.page}` : ''}</p>
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-[#181e25]/45" suppressHydrationWarning>{ago(e.createdAt, now)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-xs text-[#181e25]/55">No errors logged in the last 24 hours.</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
