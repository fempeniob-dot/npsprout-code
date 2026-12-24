'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { downloadCsv } from '@/lib/admin/csv';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { toast } from 'sonner';
import {
  AlertTriangle, BadgeDollarSign, CheckCircle2, CreditCard, Download, LayoutDashboard, Receipt,
  RefreshCw, Repeat, ShieldCheck, TrendingUp, Users, XCircle, Clock,
} from 'lucide-react';

// ---------- types ----------
type Sub = {
  id: string; userId: string; userName: string; userEmail: string; practiceName: string | null; accountPlan: string;
  plan: string; status: string; interval: string; amountCents: number; currency: string; isMemberRate: boolean;
  currentPeriodStart: string | null; currentPeriodEnd: string | null; cancelAtPeriodEnd: boolean; canceledAt: string | null;
  startedAt: string; stripeSubscriptionId: string | null; stripeCustomerId: string | null; createdAt: string; updatedAt: string;
};
type Payment = {
  id: string; subscriptionId: string; userId: string; userName: string; userEmail: string; practiceName: string | null;
  plan: string; amountCents: number; currency: string; status: string; periodStart: string | null; periodEnd: string | null;
  paidAt: string | null; description: string | null; stripeInvoiceId: string | null; createdAt: string;
};
type TierStat = { total: number; live: number; mrrCents: number };
type Stats = {
  mrrCents: number; activeCount: number; trialingCount: number; liveCount: number; attentionCount: number; pastDueCount: number;
  canceledCount: number; cancelScheduledCount: number; memberRateCount: number; failedPayments: number; revenue30Cents: number;
  payments30: number; total: number; byTier: Record<string, TierStat>;
};
type Audit = { id: string; adminEmail: string; action: string; targetId: string | null; summary: string; createdAt: string };
type Data = { stats: Stats; subscriptions: Sub[]; payments: Payment[]; audit: Audit[]; stripeConnected: boolean; generatedAt: string };
type Tab = 'overview' | 'subscriptions' | 'payments' | 'audit';

const SUB_STATUSES = ['active', 'trialing', 'past_due', 'canceled', 'unpaid', 'incomplete'] as const;
const SUB_PLANS = ['free', 'starter', 'pro'] as const;

// ---------- helpers ----------
const fmtDT = (d: string | null | undefined) => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) : '—');
const fmtD = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' }) : '—');
const money = (cents: number, currency = 'usd') => new Intl.NumberFormat('en-US', { style: 'currency', currency: (currency || 'usd').toUpperCase(), minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);

const STATUS_LABEL: Record<string, string> = { active: 'Active', trialing: 'Trialing', past_due: 'Past due', canceled: 'Canceled', unpaid: 'Unpaid', incomplete: 'Incomplete' };
const STATUS_TONE: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-800', trialing: 'bg-[#23864f]/10 text-[#23864f]', past_due: 'bg-amber-100 text-amber-900',
  unpaid: 'bg-red-100 text-red-800', incomplete: 'bg-amber-100 text-amber-900', canceled: 'bg-[#181e25]/5 text-[#181e25]/60',
};
const PLAN_LABEL: Record<string, string> = { free: 'Free', starter: 'Starter', pro: 'Pro' };
const PLAN_TONE: Record<string, string> = { pro: 'bg-[#23864f] text-white', starter: 'bg-sky-100 text-sky-900', free: 'bg-[#181e25]/5 text-[#181e25]/60' };
const PAY_LABEL: Record<string, string> = { paid: 'Paid', failed: 'Failed', refunded: 'Refunded', pending: 'Pending' };
const PAY_TONE: Record<string, string> = { paid: 'bg-emerald-100 text-emerald-800', failed: 'bg-red-100 text-red-800', refunded: 'bg-amber-100 text-amber-900', pending: 'bg-[#181e25]/5 text-[#181e25]/60' };

function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>{children}</span>;
}

async function api(body: Record<string, unknown>) {
  const res = await fetch('/api/admin/subscriptions', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j?.error || 'Request failed');
  return j;
}

function Panel({ title, sub, action, children, className = '' }: { title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-[#181e25]/10 bg-white shadow-sm ${className}`}>
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-[#181e25]/5 px-5 py-3.5">
        <div><h2 className="text-sm font-semibold text-[#181e25]">{title}</h2>{sub && <p className="mt-0.5 text-xs text-[#181e25]/55">{sub}</p>}</div>
        {action}
      </header>
      {children}
    </section>
  );
}

function Empty({ icon: Icon, text }: { icon: React.ComponentType<{ className?: string }>; text: string }) {
  return <div className="px-5 py-10 text-center"><Icon className="mx-auto h-6 w-6 text-[#181e25]/25" /><p className="mt-2 text-sm text-[#181e25]/55">{text}</p></div>;
}

function StatCard({ icon: Icon, label, value, sub, tone = 'default' }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; sub?: string; tone?: 'default' | 'good' | 'warn' | 'brand' }) {
  const toneCls = tone === 'good' ? 'text-emerald-700' : tone === 'warn' ? 'text-red-700' : tone === 'brand' ? 'text-[#23864f]' : 'text-[#181e25]';
  return (
    <div className="rounded-xl border border-[#181e25]/10 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2 text-xs font-medium text-[#181e25]/55"><Icon className="h-4 w-4" />{label}</div>
      <div className={`mt-2 text-2xl font-semibold tracking-tight ${toneCls}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-[#181e25]/50">{sub}</div>}
    </div>
  );
}

// ---------- main ----------
export default function SubscriptionsClient() {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [manageId, setManageId] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/admin/subscriptions', { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status === 403 ? 'Admin access required' : (await res.json().catch(() => ({})))?.error || 'Could not load');
      setData(await res.json()); setError(null);
    } catch (e: any) {
      console.error('[admin/subscriptions] load failed', e);
      setError(e?.message || 'Could not load');
      if (!silent) toast.error('Could not load Subscriptions');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(true); }, [load]);
  const refresh = useCallback(() => load(true), [load]);

  const s = data?.stats;
  const tabs: { key: Tab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number; alert?: boolean }[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'subscriptions', label: 'Subscriptions', icon: Repeat, badge: s?.attentionCount, alert: !!s?.attentionCount },
    { key: 'payments', label: 'Payments', icon: Receipt, badge: s?.failedPayments, alert: !!s?.failedPayments },
    { key: 'audit', label: 'Admin log', icon: ShieldCheck },
  ];

  const openSub = data && manageId ? data.subscriptions.find((x) => x.id === manageId) || null : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#181e25]">Subscriptions</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#181e25]/60">Recurring plan revenue across Free, Starter and Pro — live subscriptions, invoice history and the plan actions your team can take. Every change here is logged.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data && <span className="text-xs text-[#181e25]/45">Updated {fmtDT(data.generatedAt)}</span>}
          <Button variant="outline" size="sm" onClick={() => load()} disabled={loading} className="gap-1.5 border-[#181e25]/15"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</Button>
        </div>
      </div>

      {data && !data.stripeConnected && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#23864f]/20 bg-[#23864f]/5 px-4 py-3 text-sm text-[#181e25]/75">
          <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" />
          <p>Live production data. Once Stripe is connected and customers complete checkout, their subscriptions and invoices populate here automatically — no manual entry needed.</p>
        </div>
      )}

      <div className="-mx-1 overflow-x-auto px-1">
        <div className="inline-flex min-w-full gap-1 rounded-xl border border-[#181e25]/10 bg-white p-1 shadow-sm sm:min-w-0">
          {tabs.map((t) => (
            <button key={t.key} type="button" onClick={() => setTab(t.key)} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition ${tab === t.key ? 'bg-[#23864f] text-white' : 'text-[#181e25]/70 hover:bg-[#f6f3ee]'}`}>
              <t.icon className="h-4 w-4" />{t.label}
              {t.badge != null && t.badge > 0 && <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${tab === t.key ? 'bg-white/20 text-white' : t.alert ? 'bg-red-100 text-red-800' : 'bg-[#f6f3ee] text-[#181e25]/70'}`}>{t.badge}</span>}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? (
        <div className="space-y-3"><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}</div><Skeleton className="h-64 w-full rounded-xl" /></div>
      ) : error && !data ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center"><AlertTriangle className="mx-auto h-7 w-7 text-red-600" /><h2 className="mt-2 text-sm font-semibold text-red-900">Could not load Subscriptions</h2><p className="mt-1 text-xs text-red-800/80">{error}</p><Button type="button" size="sm" variant="outline" className="mt-4 border-red-300" onClick={() => load()}>Try again</Button></div>
      ) : data ? (
        <>
          {tab === 'overview' && <OverviewTab data={data} go={setTab} />}
          {tab === 'subscriptions' && <SubscriptionsTab rows={data.subscriptions} onManage={setManageId} />}
          {tab === 'payments' && <PaymentsTab rows={data.payments} />}
          {tab === 'audit' && <AuditTab rows={data.audit} />}
          <ManageDrawer sub={openSub} onClose={() => setManageId(null)} onSaved={refresh} />
        </>
      ) : null}
    </div>
  );
}

// ---------- Overview ----------
function OverviewTab({ data, go }: { data: Data; go: (t: Tab) => void }) {
  const s = data.stats;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={TrendingUp} label="Monthly recurring revenue" value={money(s.mrrCents)} sub={`${s.liveCount} live subscription${s.liveCount === 1 ? '' : 's'}`} tone="brand" />
        <StatCard icon={CheckCircle2} label="Active" value={String(s.activeCount)} sub={`${s.trialingCount} trialing`} tone="good" />
        <StatCard icon={AlertTriangle} label="Needs attention" value={String(s.attentionCount)} sub={`${s.pastDueCount} past due · ${s.failedPayments} failed payment${s.failedPayments === 1 ? '' : 's'}`} tone={s.attentionCount ? 'warn' : 'default'} />
        <StatCard icon={BadgeDollarSign} label="Collected (30 days)" value={money(s.revenue30Cents)} sub={`${s.payments30} paid invoice${s.payments30 === 1 ? '' : 's'}`} tone="good" />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard icon={XCircle} label="Canceled" value={String(s.canceledCount)} sub={`${s.cancelScheduledCount} scheduled to cancel`} />
        <StatCard icon={Users} label="Member rate" value={String(s.memberRateCount)} sub="live subs on the $99 rate" />
        <StatCard icon={Repeat} label="Total records" value={String(s.total)} sub="across all tiers & statuses" />
      </div>

      <Panel title="By plan tier" sub="Revenue and counts grouped by the pricing plan each subscription is on.">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-[#181e25]/5 text-left text-xs font-medium text-[#181e25]/50">
              <th className="px-5 py-2.5">Plan</th><th className="px-5 py-2.5">Live</th><th className="px-5 py-2.5">Total</th><th className="px-5 py-2.5 text-right">Monthly revenue</th>
            </tr></thead>
            <tbody>
              {SUB_PLANS.map((p) => {
                const t = s.byTier[p] || { total: 0, live: 0, mrrCents: 0 };
                return (
                  <tr key={p} className="border-b border-[#181e25]/5 last:border-0">
                    <td className="px-5 py-3"><Chip tone={PLAN_TONE[p]}>{PLAN_LABEL[p]}</Chip></td>
                    <td className="px-5 py-3 tabular-nums text-[#181e25]">{t.live}</td>
                    <td className="px-5 py-3 tabular-nums text-[#181e25]/70">{t.total}</td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums text-[#181e25]">{money(t.mrrCents)}</td>
                  </tr>
                );
              })}
              <tr className="bg-[#f6f3ee]/60">
                <td className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-[#181e25]/60">Total MRR</td>
                <td className="px-5 py-3 tabular-nums font-medium text-[#181e25]">{s.liveCount}</td>
                <td className="px-5 py-3 tabular-nums text-[#181e25]/70">{s.total}</td>
                <td className="px-5 py-3 text-right font-semibold tabular-nums text-[#23864f]">{money(s.mrrCents)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" className="gap-1.5 border-[#181e25]/15" onClick={() => go('subscriptions')}><Repeat className="h-4 w-4" /> View all subscriptions</Button>
        <Button type="button" variant="outline" size="sm" className="gap-1.5 border-[#181e25]/15" onClick={() => go('payments')}><Receipt className="h-4 w-4" /> Invoice history</Button>
      </div>
    </div>
  );
}

// ---------- Subscriptions ----------
function SubscriptionsTab({ rows, onManage }: { rows: Sub[]; onManage: (id: string) => void }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [plan, setPlan] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (status === 'attention' ? !['past_due', 'unpaid', 'incomplete'].includes(r.status) : status !== 'all' && r.status !== status) return false;
      if (plan !== 'all' && r.plan !== plan) return false;
      if (q && !([r.userName, r.userEmail, r.practiceName].filter(Boolean).join(' ').toLowerCase().includes(q))) return false;
      return true;
    });
  }, [rows, search, status, plan]);

  const exportCsv = () => downloadCsv('subscriptions.csv',
    ['Practice', 'Name', 'Email', 'Plan', 'Status', 'Amount', 'Interval', 'Member rate', 'Started', 'Current period end', 'Cancel at period end', 'Stripe subscription'],
    filtered.map((r) => [r.practiceName || '', r.userName, r.userEmail, PLAN_LABEL[r.plan] || r.plan, STATUS_LABEL[r.status] || r.status, money(r.amountCents, r.currency), r.interval, r.isMemberRate ? 'yes' : 'no', fmtD(r.startedAt), fmtD(r.currentPeriodEnd), r.cancelAtPeriodEnd ? 'yes' : 'no', r.stripeSubscriptionId || '']));

  return (
    <Panel title="Subscriptions" sub={`${filtered.length} of ${rows.length}`} action={<Button type="button" variant="outline" size="sm" className="gap-1.5 border-[#181e25]/15" onClick={exportCsv} disabled={!filtered.length}><Download className="h-3.5 w-3.5" /> Export CSV</Button>}>
      <div className="flex flex-wrap items-center gap-2 border-b border-[#181e25]/5 px-5 py-3">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search practice, name, email..." className="h-8 w-full text-sm sm:w-64" />
        <Select value={plan} onValueChange={setPlan}>
          <SelectTrigger className="h-8 w-36 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All plans</SelectItem>{SUB_PLANS.map((p) => <SelectItem key={p} value={p}>{PLAN_LABEL[p]}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-8 w-44 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="attention">Needs attention</SelectItem>{SUB_STATUSES.map((st) => <SelectItem key={st} value={st}>{STATUS_LABEL[st]}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {filtered.length === 0 ? <Empty icon={Repeat} text="No subscriptions match these filters." /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-[#181e25]/5 text-left text-xs font-medium text-[#181e25]/50">
              <th className="px-5 py-2.5">Practice / member</th><th className="px-5 py-2.5">Plan</th><th className="px-5 py-2.5">Status</th><th className="px-5 py-2.5">Amount</th><th className="px-5 py-2.5">Renews</th><th className="px-5 py-2.5"></th>
            </tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-[#181e25]/5 last:border-0 hover:bg-[#f6f3ee]/40">
                  <td className="px-5 py-3">
                    <div className="font-medium text-[#181e25]">{r.practiceName || r.userName}</div>
                    <div className="text-xs text-[#181e25]/55">{r.userEmail}</div>
                  </td>
                  <td className="px-5 py-3"><div className="flex items-center gap-1.5"><Chip tone={PLAN_TONE[r.plan] || PLAN_TONE.free}>{PLAN_LABEL[r.plan] || r.plan}</Chip>{r.isMemberRate && <Chip tone="bg-[#23864f]/10 text-[#23864f]">Member</Chip>}</div></td>
                  <td className="px-5 py-3"><div className="flex items-center gap-1.5"><Chip tone={STATUS_TONE[r.status] || STATUS_TONE.canceled}>{STATUS_LABEL[r.status] || r.status}</Chip>{r.cancelAtPeriodEnd && r.status !== 'canceled' && <Chip tone="bg-amber-100 text-amber-900">Ending</Chip>}</div></td>
                  <td className="px-5 py-3 tabular-nums text-[#181e25]">{r.amountCents ? <>{money(r.amountCents, r.currency)}<span className="text-xs text-[#181e25]/50">/{r.interval === 'year' ? 'yr' : 'mo'}</span></> : '—'}</td>
                  <td className="px-5 py-3 text-[#181e25]/70">{r.status === 'canceled' ? <span className="text-xs text-[#181e25]/45">Canceled {fmtD(r.canceledAt)}</span> : fmtD(r.currentPeriodEnd)}</td>
                  <td className="px-5 py-3 text-right"><Button type="button" variant="outline" size="sm" className="h-7 border-[#181e25]/15 text-xs" onClick={() => onManage(r.id)}>Manage</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

// ---------- Payments ----------
function PaymentsTab({ rows }: { rows: Payment[] }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== 'all' && r.status !== status) return false;
      if (q && !([r.userName, r.userEmail, r.practiceName, r.description].filter(Boolean).join(' ').toLowerCase().includes(q))) return false;
      return true;
    });
  }, [rows, search, status]);

  const exportCsv = () => downloadCsv('subscription-payments.csv',
    ['Date', 'Practice', 'Name', 'Email', 'Plan', 'Amount', 'Status', 'Period', 'Description', 'Stripe invoice'],
    filtered.map((r) => [fmtD(r.paidAt || r.createdAt), r.practiceName || '', r.userName, r.userEmail, PLAN_LABEL[r.plan] || r.plan, money(r.amountCents, r.currency), PAY_LABEL[r.status] || r.status, r.periodStart ? `${fmtD(r.periodStart)} - ${fmtD(r.periodEnd)}` : '', r.description || '', r.stripeInvoiceId || '']));

  return (
    <Panel title="Payments & invoices" sub={`${filtered.length} of ${rows.length}`} action={<Button type="button" variant="outline" size="sm" className="gap-1.5 border-[#181e25]/15" onClick={exportCsv} disabled={!filtered.length}><Download className="h-3.5 w-3.5" /> Export CSV</Button>}>
      <div className="flex flex-wrap items-center gap-2 border-b border-[#181e25]/5 px-5 py-3">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search practice, name, email..." className="h-8 w-full text-sm sm:w-64" />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-8 w-40 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All statuses</SelectItem>{['paid', 'failed', 'refunded', 'pending'].map((st) => <SelectItem key={st} value={st}>{PAY_LABEL[st]}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {filtered.length === 0 ? <Empty icon={Receipt} text="No payments match these filters." /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-[#181e25]/5 text-left text-xs font-medium text-[#181e25]/50">
              <th className="px-5 py-2.5">Date</th><th className="px-5 py-2.5">Practice / member</th><th className="px-5 py-2.5">Plan</th><th className="px-5 py-2.5">Amount</th><th className="px-5 py-2.5">Status</th><th className="px-5 py-2.5">Period</th>
            </tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-[#181e25]/5 last:border-0 hover:bg-[#f6f3ee]/40">
                  <td className="px-5 py-3 whitespace-nowrap text-[#181e25]/70">{fmtD(r.paidAt || r.createdAt)}</td>
                  <td className="px-5 py-3"><div className="font-medium text-[#181e25]">{r.practiceName || r.userName}</div><div className="text-xs text-[#181e25]/55">{r.userEmail}</div>{r.description && <div className="mt-0.5 text-xs text-[#181e25]/45">{r.description}</div>}</td>
                  <td className="px-5 py-3"><Chip tone={PLAN_TONE[r.plan] || PLAN_TONE.free}>{PLAN_LABEL[r.plan] || r.plan}</Chip></td>
                  <td className="px-5 py-3 tabular-nums font-medium text-[#181e25]">{money(r.amountCents, r.currency)}</td>
                  <td className="px-5 py-3"><Chip tone={PAY_TONE[r.status] || PAY_TONE.pending}>{PAY_LABEL[r.status] || r.status}</Chip></td>
                  <td className="px-5 py-3 whitespace-nowrap text-xs text-[#181e25]/60">{r.periodStart ? `${fmtD(r.periodStart)} – ${fmtD(r.periodEnd)}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

// ---------- Audit ----------
function AuditTab({ rows }: { rows: Audit[] }) {
  return (
    <Panel title="Admin log" sub="Changes your team made to subscriptions.">
      {rows.length === 0 ? <Empty icon={ShieldCheck} text="No subscription changes logged yet." /> : (
        <ul className="divide-y divide-[#181e25]/5">
          {rows.map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-3 px-5 py-3">
              <div><p className="text-sm text-[#181e25]">{a.summary}</p><p className="mt-0.5 text-xs text-[#181e25]/50">{a.adminEmail}</p></div>
              <span className="whitespace-nowrap text-xs text-[#181e25]/45">{fmtDT(a.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// ---------- Manage drawer ----------
function ManageDrawer({ sub, onClose, onSaved }: { sub: Sub | null; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState('');
  const [plan, setPlan] = useState('');
  const [cancelAtEnd, setCancelAtEnd] = useState(false);
  const [memberRate, setMemberRate] = useState(false);
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (sub) {
      setStatus(sub.status); setPlan(sub.plan); setCancelAtEnd(sub.cancelAtPeriodEnd); setMemberRate(sub.isMemberRate);
      setAmount((sub.amountCents / 100).toString());
    }
  }, [sub]);

  if (!sub) return null;
  const dirty = status !== sub.status || plan !== sub.plan || cancelAtEnd !== sub.cancelAtPeriodEnd || memberRate !== sub.isMemberRate || Math.round(parseFloat(amount || '0') * 100) !== sub.amountCents;

  const save = async () => {
    const cents = Math.round(parseFloat(amount || '0') * 100);
    if (!Number.isFinite(cents) || cents < 0) { toast.error('Enter a valid amount'); return; }
    setSaving(true);
    try {
      await api({ id: sub.id, status, plan, cancelAtPeriodEnd: cancelAtEnd, isMemberRate: memberRate, amountCents: cents });
      toast.success('Subscription updated');
      onSaved(); onClose();
    } catch (e: any) { toast.error(e?.message || 'Update failed'); } finally { setSaving(false); }
  };

  return (
    <Sheet open={!!sub} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="text-[#181e25]">Manage subscription</SheetTitle>
          <SheetDescription>{sub.practiceName || sub.userName} · {sub.userEmail}</SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-4">
          <div className="rounded-lg border border-[#181e25]/10 bg-[#f6f3ee]/50 px-4 py-3 text-xs text-[#181e25]/70">
            <div className="flex justify-between py-0.5"><span>Started</span><span className="text-[#181e25]">{fmtD(sub.startedAt)}</span></div>
            <div className="flex justify-between py-0.5"><span>Current period</span><span className="text-[#181e25]">{fmtD(sub.currentPeriodStart)} – {fmtD(sub.currentPeriodEnd)}</span></div>
            <div className="flex justify-between py-0.5"><span>Stripe subscription</span><span className="text-[#181e25]">{sub.stripeSubscriptionId || 'Not linked'}</span></div>
          </div>

          <div>
            <label className="text-xs font-medium text-[#181e25]/60">Plan tier</label>
            <Select value={plan} onValueChange={setPlan}><SelectTrigger className="mt-1 h-9"><SelectValue /></SelectTrigger><SelectContent>{SUB_PLANS.map((p) => <SelectItem key={p} value={p}>{PLAN_LABEL[p]}</SelectItem>)}</SelectContent></Select>
          </div>
          <div>
            <label className="text-xs font-medium text-[#181e25]/60">Status</label>
            <Select value={status} onValueChange={setStatus}><SelectTrigger className="mt-1 h-9"><SelectValue /></SelectTrigger><SelectContent>{SUB_STATUSES.map((st) => <SelectItem key={st} value={st}>{STATUS_LABEL[st]}</SelectItem>)}</SelectContent></Select>
          </div>
          <div>
            <label className="text-xs font-medium text-[#181e25]/60">Amount per {sub.interval === 'year' ? 'year' : 'month'} (USD)</label>
            <Input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1 h-9" />
          </div>

          <label className="flex items-center justify-between rounded-lg border border-[#181e25]/10 px-4 py-3">
            <span className="text-sm text-[#181e25]">Member rate ($99)</span>
            <input type="checkbox" checked={memberRate} onChange={(e) => setMemberRate(e.target.checked)} className="h-4 w-4 accent-[#23864f]" />
          </label>
          <label className="flex items-center justify-between rounded-lg border border-[#181e25]/10 px-4 py-3">
            <span className="text-sm text-[#181e25]">Cancel at period end</span>
            <input type="checkbox" checked={cancelAtEnd} onChange={(e) => setCancelAtEnd(e.target.checked)} className="h-4 w-4 accent-[#23864f]" />
          </label>

          <div className="flex items-center gap-2 pt-2">
            <Button type="button" onClick={save} disabled={!dirty || saving} className="flex-1 bg-[#23864f] text-white hover:bg-[#1c6d41]">{saving ? 'Saving...' : 'Save changes'}</Button>
            <Button type="button" variant="outline" onClick={onClose} className="border-[#181e25]/15">Cancel</Button>
          </div>
          <p className="flex items-start gap-1.5 text-xs text-[#181e25]/45"><Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Changes here update the record in your app. They do not call the payment provider — provider-side changes sync automatically once checkout subscriptions connect.</p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
