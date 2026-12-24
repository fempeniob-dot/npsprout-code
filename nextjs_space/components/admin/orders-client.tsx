'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { downloadCsv } from '@/lib/admin/csv';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { toast } from 'sonner';
import {
  AlertTriangle, ChevronRight, CreditCard, Download, History, Inbox, LayoutDashboard, Mail, MessageSquareText, RefreshCw, ShieldCheck, Sparkles, Undo2,
} from 'lucide-react';
import { ORDER_STATUSES, MAIL_STATUSES, LEAD_STATUSES, ORDER_STATUS_LABEL, LEAD_STATUS_LABEL } from '@/lib/admin/orders-constants';
import { MAIL_STATUS_LABELS } from '@/lib/postcards';
import { AUDIT_ACTION_LABEL } from '@/lib/admin/audit';
import { EmailOutreachPanel } from '@/components/admin/email-outreach-panel';
import { ForwardEmailPanel } from '@/components/admin/forward-email-panel';

// ---------- types ----------
type Order = { id: string; userId: string; userName: string; userEmail: string; practiceName: string | null; plan: string; service: string; tier: string; cardType: string; recipientName: string; status: string; creditsUsed: number; trackingInfo: string | null; errorMessage: string | null; serviceOrderId: string | null; proofImageUrl: string | null; message: string; refunded: boolean; createdAt: string; updatedAt: string };
type MailRow = { id: string; userId: string; userName: string; userEmail: string; practiceName: string | null; provider: string; type: string; size: string | null; status: string; recipientName: string; creditsUsed: number | null; batchId: string | null; externalId: string | null; trackingNumber: string | null; content: string; createdAt: string; submittedAt: string | null; deliveredAt: string | null };
type Ledger = { id: string; userId: string; userName: string; userEmail: string; amount: number; type: string; description: string; balanceAfter: number; orderId: string | null; createdAt: string };
type Balance = { userId: string; name: string; email: string; plan: string; practiceName: string | null; cardCredits: number };
type Lead = { id: string; name: string; email: string; phone: string | null; interest: string | null; source: string; status: string; notes: string | null; hasTranscript: boolean; createdAt: string };
type Audit = { id: string; adminEmail: string; action: string; targetType: string; targetId: string | null; summary: string; createdAt: string };
type Stats = { pendingOrders: number; failedOrders: number; ordersAttention: number; mailAttention: number; mailDrafts: number; creditsOutstanding: number; creditsSpent30: number; creditsPurchased30: number; newLeads: number; orders30: number; mail30: number };
type Data = { stats: Stats; orders: Order[]; mail: MailRow[]; ledger: Ledger[]; balances: Balance[]; leads: Lead[]; audit: Audit[]; generatedAt: string };
type Tab = 'overview' | 'orders' | 'mail' | 'ledger' | 'leads' | 'audit';

// ---------- helpers ----------
const fmtDT = (d: string | null | undefined) => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) : '—');
const fmtD = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' }) : '—');
const ageDays = (d: string) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
const ORDER_TONE: Record<string, string> = { pending: 'bg-amber-100 text-amber-900', processing: 'bg-[#23864f]/10 text-[#23864f]', written: 'bg-[#23864f]/10 text-[#23864f]', mailed: 'bg-sky-100 text-sky-900', delivered: 'bg-emerald-100 text-emerald-800', failed: 'bg-red-100 text-red-800', cancelled: 'bg-[#181e25]/5 text-[#181e25]/60' };
const MAIL_TONE: Record<string, string> = { muted: 'bg-[#181e25]/5 text-[#181e25]/60', info: 'bg-[#23864f]/10 text-[#23864f]', success: 'bg-emerald-100 text-emerald-800', warn: 'bg-red-100 text-red-800' };
const LEAD_TONE: Record<string, string> = { new: 'bg-[#23864f] text-white', contacted: 'bg-[#23864f]/10 text-[#23864f]', qualified: 'bg-amber-100 text-amber-900', converted: 'bg-emerald-100 text-emerald-800', closed: 'bg-[#181e25]/5 text-[#181e25]/60' };
const LEDGER_TONE: Record<string, string> = { purchase: 'text-emerald-700', bonus: 'text-emerald-700', refund: 'text-emerald-700', spend: 'text-[#181e25]', adjustment: 'text-red-700' };
const cardTypeLabel = (t: string) => t.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>{children}</span>;
}
function OrderChip({ status }: { status: string }) { return <Chip tone={ORDER_TONE[status] || ORDER_TONE.cancelled}>{ORDER_STATUS_LABEL[status] || status}</Chip>; }
function MailChip({ status }: { status: string }) { const m = MAIL_STATUS_LABELS[status]; return <Chip tone={MAIL_TONE[m?.tone || 'muted']}>{m?.label || status}</Chip>; }
function LeadChip({ status }: { status: string }) { return <Chip tone={LEAD_TONE[status] || LEAD_TONE.closed}>{LEAD_STATUS_LABEL[status] || status}</Chip>; }

async function api(method: 'PATCH' | 'POST', body: Record<string, unknown>) {
  const res = await fetch('/api/admin/orders', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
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

function FilterBar({ search, onSearch, status, onStatus, statuses, labels, extra, placeholder }: { placeholder?: string; search: string; onSearch: (v: string) => void; status: string; onStatus: (v: string) => void; statuses: readonly string[]; labels: (s: string) => string; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-[#181e25]/5 px-5 py-3">
      <Input value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Search practice, recipient, email…" className="h-8 w-full text-sm sm:w-64" />
      <Select value={status} onValueChange={onStatus}>
        <SelectTrigger className="h-8 w-44 text-sm"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          <SelectItem value="attention">Needs attention</SelectItem>
          {statuses.map((s) => <SelectItem key={s} value={s}>{labels(s)}</SelectItem>)}
        </SelectContent>
      </Select>
      {extra}
    </div>
  );
}

// ---------- deep links (/admin/orders?tab=orders&open=<id>) ----------
const TABS: Tab[] = ['overview', 'orders', 'mail', 'ledger', 'leads', 'audit'];
function readDeepLink(sp: { get(name: string): string | null }): { tab: Tab; open: string | null } {
  const t = sp.get('tab') as Tab | null;
  return { tab: t && TABS.includes(t) ? t : 'overview', open: sp.get('open') };
}

// ---------- main ----------
export default function OrdersClient() {
  const searchParams = useSearchParams();
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(() => readDeepLink(searchParams).tab);
  const [orderId, setOrderId] = useState<string | null>(() => { const d = readDeepLink(searchParams); return d.tab === 'orders' ? d.open : null; });
  const [mailId, setMailId] = useState<string | null>(() => { const d = readDeepLink(searchParams); return d.tab === 'mail' ? d.open : null; });
  const [leadId, setLeadId] = useState<string | null>(() => { const d = readDeepLink(searchParams); return d.tab === 'leads' ? d.open : null; });
  const [grantFor, setGrantFor] = useState<Balance | { userId: string; name: string; email: string; cardCredits: number | null } | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/admin/orders', { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status === 403 ? 'Admin access required' : (await res.json().catch(() => ({})))?.error || 'Could not load');
      setData(await res.json()); setError(null);
    } catch (e: any) {
      console.error('[admin/orders] load failed', e);
      setError(e?.message || 'Could not load');
      if (!silent) toast.error('Could not load Money');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(true); }, [load]);
  const refresh = useCallback(() => load(true), [load]);

  const s = data?.stats;
  const tabs: { key: Tab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number; alert?: boolean }[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'orders', label: 'Card orders', icon: Inbox, badge: s?.ordersAttention, alert: !!s?.failedOrders },
    { key: 'mail', label: 'Postcards & mail', icon: Mail, badge: s?.mailAttention, alert: !!s?.mailAttention },
    { key: 'ledger', label: 'Credit ledger', icon: CreditCard },
    { key: 'leads', label: 'Concierge leads', icon: MessageSquareText, badge: s?.newLeads },
    { key: 'audit', label: 'Admin log', icon: ShieldCheck },
  ];

  const openOrder = data && orderId ? data.orders.find((o) => o.id === orderId) || null : null;
  const openMail = data && mailId ? data.mail.find((m) => m.id === mailId) || null : null;
  const openLead = data && leadId ? data.leads.find((l) => l.id === leadId) || null : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#181e25]">Money</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#181e25]/60">Everything a practice paid for or is waiting on: handwritten cards, postcards, the credit ledger and inbound concierge leads. Every change here is logged.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data && <span className="text-xs text-[#181e25]/45">Updated {fmtDT(data.generatedAt)}</span>}
          <Button variant="outline" size="sm" onClick={() => load()} disabled={loading} className="gap-1.5 border-[#181e25]/15"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</Button>
        </div>
      </div>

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
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center"><AlertTriangle className="mx-auto h-7 w-7 text-red-600" /><h2 className="mt-2 text-sm font-semibold text-red-900">Could not load Money</h2><p className="mt-1 text-xs text-red-800/80">{error}</p><Button type="button" size="sm" variant="outline" className="mt-4 border-red-300" onClick={() => load()}>Try again</Button></div>
      ) : data ? (
        <>
          {tab === 'overview' && <OverviewTab data={data} go={setTab} onOpenOrder={(id) => { setTab('orders'); setOrderId(id); }} onOpenLead={(id) => { setTab('leads'); setLeadId(id); }} />}
          {tab === 'orders' && <OrdersTab rows={data.orders} onOpen={setOrderId} />}
          {tab === 'mail' && <><QuarterlyRunsPanel /><ForwardEmailPanel /><EmailOutreachPanel /><MailTab rows={data.mail} onOpen={setMailId} /></>}
          {tab === 'ledger' && <LedgerTab ledger={data.ledger} balances={data.balances} stats={data.stats} onGrant={setGrantFor} />}
          {tab === 'leads' && <LeadsTab rows={data.leads} onOpen={setLeadId} />}
          {tab === 'audit' && <AuditTab rows={data.audit} />}
          <OrderDrawer order={openOrder} onClose={() => setOrderId(null)} onSaved={refresh} onGrant={(o) => setGrantFor({ userId: o.userId, name: o.userName, email: o.userEmail, cardCredits: null })} />
          <MailDrawer row={openMail} onClose={() => setMailId(null)} onSaved={refresh} />
          <LeadDrawer lead={openLead} onClose={() => setLeadId(null)} onSaved={refresh} />
          <GrantDialog target={grantFor} onClose={() => setGrantFor(null)} onSaved={refresh} />
        </>
      ) : null}
    </div>
  );
}

// ---------- Overview ----------
function OverviewTab({ data, go, onOpenOrder, onOpenLead }: { data: Data; go: (t: Tab) => void; onOpenOrder: (id: string) => void; onOpenLead: (id: string) => void }) {
  const { stats } = data;
  const attention = [
    ...data.orders.filter((o) => o.status === 'failed').map((o) => ({ key: `o-${o.id}`, tone: 'red', title: `Card to ${o.recipientName} failed`, sub: `${o.userName} · ${o.creditsUsed} credit${o.creditsUsed === 1 ? '' : 's'}${o.refunded ? ' · refunded' : ' · not refunded'}`, when: o.updatedAt, onClick: () => onOpenOrder(o.id) })),
    ...data.orders.filter((o) => o.status === 'pending' && ageDays(o.createdAt) >= 2).map((o) => ({ key: `p-${o.id}`, tone: 'amber', title: `Card to ${o.recipientName} still pending`, sub: `${o.userName} · ${ageDays(o.createdAt)}d without provider confirmation`, when: o.createdAt, onClick: () => onOpenOrder(o.id) })),
    ...data.mail.filter((m) => ['problem', 'failed', 'review_required', 'reserved'].includes(m.status)).map((m) => ({ key: `m-${m.id}`, tone: 'red', title: `Mail to ${m.recipientName} needs attention`, sub: `${m.userName} · ${m.provider}`, when: m.createdAt, onClick: () => go('mail') })),
    ...data.leads.filter((l) => l.status === 'new').map((l) => ({ key: `l-${l.id}`, tone: 'purple', title: `New concierge lead: ${l.name}`, sub: `${l.interest || l.source} · ${ageDays(l.createdAt) === 0 ? 'today' : `${ageDays(l.createdAt)}d ago`}`, when: l.createdAt, onClick: () => onOpenLead(l.id) })),
  ].sort((a, b) => new Date(b.when).getTime() - new Date(a.when).getTime());

  const cards = [
    { label: 'Needs attention', value: attention.length, sub: 'failed, stalled or new', tone: attention.length ? 'text-red-700' : 'text-[#181e25]', onClick: () => undefined },
    { label: 'Cards ordered (30d)', value: stats.orders30, sub: `${stats.pendingOrders} pending`, tone: 'text-[#181e25]', onClick: () => go('orders') },
    { label: 'Mail pieces (30d)', value: stats.mail30, sub: `${stats.mailDrafts} drafts waiting for a provider key`, tone: 'text-[#181e25]', onClick: () => go('mail') },
    { label: 'Credits outstanding', value: stats.creditsOutstanding, sub: `${stats.creditsPurchased30} bought · ${stats.creditsSpent30} spent (30d)`, tone: 'text-[#23864f]', onClick: () => go('ledger') },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <button key={c.label} type="button" onClick={c.onClick} className="rounded-xl border border-[#181e25]/10 bg-white px-4 py-4 text-left shadow-sm transition hover:border-[#23864f]/40">
            <div className="text-xs font-medium uppercase tracking-wide text-[#181e25]/50">{c.label}</div>
            <div className={`mt-1 text-2xl font-semibold tabular-nums ${c.tone}`}>{c.value}</div>
            <div className="mt-0.5 text-xs text-[#181e25]/55">{c.sub}</div>
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Panel title="What needs you today" sub="Oldest problems first — clear this list and every practice is either served or told why not." className="lg:col-span-3">
          {attention.length === 0 ? <Empty icon={Sparkles} text="Nothing waiting. Every order is moving and every lead has been touched." /> : (
            <ul className="divide-y divide-[#181e25]/5">
              {attention.slice(0, 12).map((a) => (
                <li key={a.key}>
                  <button type="button" onClick={a.onClick} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-[#f6f3ee]/60">
                    <span className={`h-2 w-2 flex-shrink-0 rounded-full ${a.tone === 'red' ? 'bg-red-500' : a.tone === 'amber' ? 'bg-amber-500' : 'bg-[#23864f]'}`} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-[#181e25]">{a.title}</span><span className="block truncate text-xs text-[#181e25]/55">{a.sub}</span></span>
                    <ChevronRight className="h-4 w-4 flex-shrink-0 text-[#181e25]/30" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Top credit balances" sub="Who has prepaid and not yet used it — a nudge here turns credits into mailed cards." className="lg:col-span-2">
          {data.balances.length === 0 ? <Empty icon={CreditCard} text="No practice holds credits yet." /> : (
            <ul className="divide-y divide-[#181e25]/5">
              {data.balances.slice(0, 8).map((b) => (
                <li key={b.userId} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="min-w-0 flex-1"><Link href={`/admin/users/${b.userId}`} className="block truncate text-sm font-medium text-[#181e25] hover:text-[#23864f]">{b.practiceName || b.name}</Link><span className="block truncate text-xs text-[#181e25]/55">{b.email}</span></span>
                  <span className="text-sm font-semibold tabular-nums text-[#23864f]">{b.cardCredits}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

// ---------- Card orders ----------
function OrdersTab({ rows, onOpen }: { rows: Order[]; onOpen: (id: string) => void }) {
  const [q, setQ] = useState(''); const [st, setSt] = useState('attention');
  const list = useMemo(() => rows.filter((o) => {
    if (st === 'attention' ? !['pending', 'failed'].includes(o.status) : st !== 'all' && o.status !== st) return false;
    const t = q.trim().toLowerCase(); if (!t) return true;
    return [o.userName, o.userEmail, o.practiceName, o.recipientName, o.cardType].some((v) => v?.toLowerCase().includes(t));
  }), [rows, q, st]);
  const csv = () => downloadCsv('card-orders.csv', ['Created', 'Practice', 'Email', 'Recipient', 'Card type', 'Tier', 'Status', 'Credits', 'Provider order', 'Tracking'], list.map((o) => [fmtD(o.createdAt), o.practiceName || o.userName, o.userEmail, o.recipientName, o.cardType, o.tier, o.status, o.creditsUsed, o.serviceOrderId, o.trackingInfo]));
  return (
    <Panel title="Handwritten card orders" sub="Card Creator orders sent to Handwrite.io / Thanks.io. Refund credits for anything that failed." action={<Button variant="outline" size="sm" className="gap-1.5 border-[#181e25]/15" onClick={csv} disabled={!list.length}><Download className="h-3.5 w-3.5" /> CSV</Button>}>
      <FilterBar search={q} onSearch={setQ} status={st} onStatus={setSt} statuses={ORDER_STATUSES} labels={(s) => ORDER_STATUS_LABEL[s] || s} />
      {list.length === 0 ? <Empty icon={Inbox} text={st === 'attention' ? 'No card orders need attention.' : 'No orders match.'} /> : (
        <ul className="divide-y divide-[#181e25]/5">
          {list.map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => onOpen(o.id)} className="grid w-full grid-cols-[1fr_auto] items-center gap-3 px-5 py-3 text-left hover:bg-[#f6f3ee]/60 sm:grid-cols-[1.4fr_1fr_auto_auto_auto]">
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-[#181e25]">To {o.recipientName}</span><span className="block truncate text-xs text-[#181e25]/55">{o.practiceName || o.userName} · {cardTypeLabel(o.cardType)}</span></span>
                <span className="hidden text-xs text-[#181e25]/55 sm:block">{o.tier === 'premium' ? 'Premium · real pen' : 'Smart · printed'}{o.refunded && <span className="ml-1 text-emerald-700">· refunded</span>}</span>
                <span className="hidden text-xs tabular-nums text-[#181e25]/55 sm:block">{o.creditsUsed} cr</span>
                <span className="hidden text-xs text-[#181e25]/45 sm:block">{fmtD(o.createdAt)}</span>
                <span className="flex items-center gap-2"><OrderChip status={o.status} /><ChevronRight className="h-4 w-4 text-[#181e25]/30" /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function OrderDrawer({ order, onClose, onSaved, onGrant }: { order: Order | null; onClose: () => void; onSaved: () => void; onGrant: (o: Order) => void }) {
  const [status, setStatus] = useState(''); const [tracking, setTracking] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (order) { setStatus(order.status); setTracking(order.trackingInfo || ''); } }, [order]);
  if (!order) return null;
  const save = async () => {
    setBusy(true);
    try { await api('PATCH', { kind: 'order', id: order.id, status, trackingInfo: tracking }); toast.success('Order updated'); onSaved(); onClose(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };
  const refund = async () => {
    if (!confirm(`Refund ${order.creditsUsed} credit${order.creditsUsed === 1 ? '' : 's'} to ${order.userName}? The order will be marked cancelled unless it already failed.`)) return;
    setBusy(true);
    try { const r = await api('POST', { action: 'refund', orderId: order.id }); toast.success(`Refunded — new balance ${r.balance}`); onSaved(); onClose(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-[#181e25]/10 px-6 py-4 text-left">
          <div className="flex items-center gap-2"><OrderChip status={order.status} />{order.refunded && <Chip tone="bg-emerald-100 text-emerald-800">Refunded</Chip>}</div>
          <SheetTitle className="mt-1 text-lg">Card to {order.recipientName}</SheetTitle>
          <SheetDescription>{cardTypeLabel(order.cardType)} · {order.tier === 'premium' ? 'Premium (real pen)' : 'Smart (printed)'} · {order.creditsUsed} credit{order.creditsUsed === 1 ? '' : 's'} · ordered {fmtDT(order.createdAt)}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="rounded-lg bg-[#f6f3ee] px-4 py-3 text-sm">
            <div className="font-medium text-[#181e25]">{order.practiceName || order.userName}</div>
            <div className="text-xs text-[#181e25]/60">{order.userEmail} · {order.plan} plan · <Link href={`/admin/users/${order.userId}`} className="text-[#23864f] hover:underline">open user</Link></div>
          </div>
          {order.errorMessage && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"><span className="font-semibold">Provider error:</span> {order.errorMessage}</div>}
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div><dt className="text-[#181e25]/50">Provider</dt><dd className="font-medium text-[#181e25]">{order.service}</dd></div>
            <div><dt className="text-[#181e25]/50">Provider order id</dt><dd className="break-all font-medium text-[#181e25]">{order.serviceOrderId || '—'}</dd></div>
            <div><dt className="text-[#181e25]/50">Last update</dt><dd className="font-medium text-[#181e25]">{fmtDT(order.updatedAt)}</dd></div>
            {order.proofImageUrl && <div><dt className="text-[#181e25]/50">Proof</dt><dd><a href={order.proofImageUrl} target="_blank" rel="noreferrer" className="text-[#23864f] hover:underline">View proof</a></dd></div>}
          </dl>
          <div><div className="mb-1 text-xs font-medium text-[#181e25]/60">Message</div><p className="whitespace-pre-wrap rounded-lg border border-[#181e25]/10 px-3 py-2 text-sm text-[#181e25]">{order.message}</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-[#181e25]/70">Status
              <Select value={status} onValueChange={setStatus}><SelectTrigger className="mt-1 h-9"><SelectValue /></SelectTrigger><SelectContent>{ORDER_STATUSES.map((s) => <SelectItem key={s} value={s}>{ORDER_STATUS_LABEL[s]}</SelectItem>)}</SelectContent></Select>
            </label>
            <label className="block text-xs font-medium text-[#181e25]/70">Tracking / note<Input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="USPS number or note" className="mt-1 h-9" /></label>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#181e25]/10 py-3 pl-6 pr-6 sm:pr-24">
          <div className="flex gap-2">
            {order.creditsUsed > 0 && !order.refunded && <Button type="button" variant="outline" size="sm" onClick={refund} disabled={busy} className="gap-1.5 border-[#181e25]/15"><Undo2 className="h-3.5 w-3.5" /> Refund credits</Button>}
            <Button type="button" variant="outline" size="sm" onClick={() => onGrant(order)} disabled={busy} className="gap-1.5 border-[#181e25]/15"><CreditCard className="h-3.5 w-3.5" /> Adjust credits</Button>
          </div>
          <div className="flex gap-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Close</Button><Button type="button" size="sm" onClick={save} disabled={busy} className="bg-[#23864f] hover:bg-[#1c6d41]">Save changes</Button></div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ---------- Postcards & mail ----------
type QuarterlyBatch = { id: string; quarter: string; status: string; rows: number; adminNote: string | null; createdAt: string; user: { id: string; email: string; name: string | null; plan: string } };

/** Quarterly handwritten-introduction runs (MailBatch): staff approve/skip before the member sees them. Sandbox toggle lives here too. */
function QuarterlyRunsPanel() {
  const [batches, setBatches] = useState<QuarterlyBatch[]>([]);
  const [sandbox, setSandbox] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/mail-batches', { cache: 'no-store' });
      if (!res.ok) return;
      const d = await res.json();
      setBatches(Array.isArray(d.batches) ? d.batches : []);
      setSandbox(Boolean(d.sandbox));
    } catch (e) { console.error('[admin/mail-batches] load failed', e); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const act = async (payload: Record<string, unknown>, key: string) => {
    setBusy(key);
    try {
      const res = await fetch('/api/admin/mail-batches', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(d.error || 'Action failed'); return; }
      if (payload.action === 'approve') toast.success(d.emailed ? 'Approved and member emailed.' : 'Approved (email not sent).');
      await load();
    } finally { setBusy(null); }
  };
  const open = batches.filter((b) => b.status === 'proposed');
  const recent = batches.filter((b) => b.status !== 'proposed').slice(0, 6);
  return (
    <Panel title="Quarterly introductions" sub="Pro members get a proposed list of nearby practices each quarter. Approve it here first; the member then approves and sends from Postcard Studio."
      action={sandbox !== null ? (
        <Button type="button" size="sm" variant="outline" className="gap-1.5 border-[#181e25]/15" disabled={busy === 'sandbox'} onClick={() => act({ action: 'sandbox', enabled: !sandbox }, 'sandbox')}>
          {sandbox ? 'Sandbox on — switch live' : 'Live — switch to sandbox'}
        </Button>
      ) : undefined}>
      {sandbox && <p className="mx-5 mb-2 mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Sandbox mode: every card is sent to the provider test environment, nothing is mailed, no credits charged. A test-prefixed provider key forces sandbox regardless of this switch.</p>}
      {open.length === 0 && recent.length === 0 ? <Empty icon={Mail} text="No quarterly runs yet. Runs are proposed by the quarterly job or from a member page." /> : (
        <ul className="divide-y divide-[#181e25]/5 px-5 pb-2 pt-1">
          {[...open, ...recent].map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-[#181e25]">{b.user.name || b.user.email} <span className="text-[#181e25]/60">· {b.quarter} · {b.rows} recipient{b.rows === 1 ? '' : 's'}</span></p>
                <p className="text-xs text-[#181e25]/60">{b.user.email} · {b.status.replace('_', ' ')} · {fmtD(b.createdAt)}</p>
              </div>
              {b.status === 'proposed' && (
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" className="border-[#181e25]/15" disabled={busy === b.id} onClick={() => act({ action: 'skip', id: b.id }, b.id)}>Skip</Button>
                  <Button type="button" size="sm" disabled={busy === b.id} onClick={() => act({ action: 'approve', id: b.id }, b.id)}>Approve &amp; notify</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function MailTab({ rows, onOpen }: { rows: MailRow[]; onOpen: (id: string) => void }) {
  const [q, setQ] = useState(''); const [st, setSt] = useState('all');
  const list = useMemo(() => rows.filter((m) => {
    if (st === 'attention' ? !['problem', 'failed'].includes(m.status) : st !== 'all' && m.status !== st) return false;
    const t = q.trim().toLowerCase(); if (!t) return true;
    return [m.userName, m.userEmail, m.practiceName, m.recipientName, m.batchId].some((v) => v?.toLowerCase().includes(t));
  }), [rows, q, st]);
  const csv = () => downloadCsv('mail-campaigns.csv', ['Created', 'Practice', 'Email', 'Recipient', 'Provider', 'Type', 'Size', 'Status', 'Credits', 'Batch', 'External id'], list.map((m) => [fmtD(m.createdAt), m.practiceName || m.userName, m.userEmail, m.recipientName, m.provider, m.type, m.size, m.status, m.creditsUsed, m.batchId, m.externalId]));
  return (
    <Panel title="Postcard Studio & mail campaigns" sub="Bulk postcards and premium note cards sent from the Postcard Studio. Drafts mean the provider key is not configured yet." action={<Button variant="outline" size="sm" className="gap-1.5 border-[#181e25]/15" onClick={csv} disabled={!list.length}><Download className="h-3.5 w-3.5" /> CSV</Button>}>
      <FilterBar search={q} onSearch={setQ} status={st} onStatus={setSt} statuses={MAIL_STATUSES} labels={(s) => MAIL_STATUS_LABELS[s]?.label || s} />
      {list.length === 0 ? <Empty icon={Mail} text="No mail pieces match." /> : (
        <ul className="divide-y divide-[#181e25]/5">
          {list.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => onOpen(m.id)} className="grid w-full grid-cols-[1fr_auto] items-center gap-3 px-5 py-3 text-left hover:bg-[#f6f3ee]/60 sm:grid-cols-[1.4fr_1fr_auto_auto_auto]">
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-[#181e25]">To {m.recipientName}</span><span className="block truncate text-xs text-[#181e25]/55">{m.practiceName || m.userName}{m.batchId ? ` · batch ${m.batchId.slice(-6)}` : ''}</span></span>
                <span className="hidden text-xs text-[#181e25]/55 sm:block">{m.provider === 'handwriteio' ? 'Premium note card' : `Postcard ${m.size || ''}`}</span>
                <span className="hidden text-xs tabular-nums text-[#181e25]/55 sm:block">{m.creditsUsed ?? 0} cr</span>
                <span className="hidden text-xs text-[#181e25]/45 sm:block">{fmtD(m.createdAt)}</span>
                <span className="flex items-center gap-2"><MailChip status={m.status} /><ChevronRight className="h-4 w-4 text-[#181e25]/30" /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function MailDrawer({ row, onClose, onSaved }: { row: MailRow | null; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState(''); const [tracking, setTracking] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (row) { setStatus(row.status); setTracking(row.trackingNumber || ''); } }, [row]);
  if (!row) return null;
  const save = async () => {
    setBusy(true);
    try { await api('PATCH', { kind: 'mail', id: row.id, status, trackingNumber: tracking }); toast.success('Mail piece updated'); onSaved(); onClose(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-[#181e25]/10 px-6 py-4 text-left">
          <MailChip status={row.status} />
          <SheetTitle className="mt-1 text-lg">Mail to {row.recipientName}</SheetTitle>
          <SheetDescription>{row.provider === 'handwriteio' ? 'Premium note card (Handwrite.io)' : `Postcard ${row.size || ''} (Thanks.io)`} · {row.creditsUsed ?? 0} credits · created {fmtDT(row.createdAt)}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="rounded-lg bg-[#f6f3ee] px-4 py-3 text-sm"><div className="font-medium text-[#181e25]">{row.practiceName || row.userName}</div><div className="text-xs text-[#181e25]/60">{row.userEmail} · <Link href={`/admin/users/${row.userId}`} className="text-[#23864f] hover:underline">open user</Link></div></div>
          {row.status === 'draft' && <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">Saved as a draft because the {row.provider === 'handwriteio' ? 'Handwrite.io' : 'Thanks.io'} key was not configured when the practice pressed send. No credits were charged.</div>}
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div><dt className="text-[#181e25]/50">External id</dt><dd className="break-all font-medium text-[#181e25]">{row.externalId || '—'}</dd></div>
            <div><dt className="text-[#181e25]/50">Batch</dt><dd className="break-all font-medium text-[#181e25]">{row.batchId || '—'}</dd></div>
            <div><dt className="text-[#181e25]/50">Submitted</dt><dd className="font-medium text-[#181e25]">{fmtDT(row.submittedAt)}</dd></div>
            <div><dt className="text-[#181e25]/50">Delivered</dt><dd className="font-medium text-[#181e25]">{fmtDT(row.deliveredAt)}</dd></div>
          </dl>
          <div><div className="mb-1 text-xs font-medium text-[#181e25]/60">Message</div><p className="whitespace-pre-wrap rounded-lg border border-[#181e25]/10 px-3 py-2 text-sm text-[#181e25]">{row.content}</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-[#181e25]/70">Status<Select value={status} onValueChange={setStatus}><SelectTrigger className="mt-1 h-9"><SelectValue /></SelectTrigger><SelectContent>{MAIL_STATUSES.map((s) => <SelectItem key={s} value={s}>{MAIL_STATUS_LABELS[s]?.label || s}</SelectItem>)}</SelectContent></Select></label>
            <label className="block text-xs font-medium text-[#181e25]/70">Tracking number<Input value={tracking} onChange={(e) => setTracking(e.target.value)} className="mt-1 h-9" /></label>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-[#181e25]/10 py-3 pl-6 pr-6 sm:pr-24"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Close</Button><Button type="button" size="sm" onClick={save} disabled={busy} className="bg-[#23864f] hover:bg-[#1c6d41]">Save changes</Button></div>
      </SheetContent>
    </Sheet>
  );
}

// ---------- Ledger ----------
function LedgerTab({ ledger, balances, stats, onGrant }: { ledger: Ledger[]; balances: Balance[]; stats: Stats; onGrant: (b: Balance) => void }) {
  const [q, setQ] = useState('');
  const t = q.trim().toLowerCase();
  const rows = ledger.filter((l) => !t || [l.userName, l.userEmail, l.description, l.type].some((v) => v.toLowerCase().includes(t)));
  const bals = balances.filter((b) => !t || [b.name, b.email, b.practiceName].some((v) => v?.toLowerCase().includes(t)));
  const csv = () => downloadCsv('credit-ledger.csv', ['When', 'Practice', 'Email', 'Type', 'Amount', 'Balance after', 'Description'], rows.map((l) => [fmtDT(l.createdAt), l.userName, l.userEmail, l.type, l.amount, l.balanceAfter, l.description]));
  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <Panel title="Credit ledger" sub={`${stats.creditsOutstanding} credits outstanding across all practices · ${stats.creditsPurchased30} bought and ${stats.creditsSpent30} spent in the last 30 days.`} className="lg:col-span-3" action={<Button variant="outline" size="sm" className="gap-1.5 border-[#181e25]/15" onClick={csv} disabled={!rows.length}><Download className="h-3.5 w-3.5" /> CSV</Button>}>
        <div className="border-b border-[#181e25]/5 px-5 py-3"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search practice, email, description…" className="h-8 w-full text-sm sm:w-72" /></div>
        {rows.length === 0 ? <Empty icon={History} text="No credit movements yet." /> : (
          <ul className="divide-y divide-[#181e25]/5">
            {rows.slice(0, 150).map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-5 py-2.5">
                <span className="min-w-0 flex-1"><span className="block truncate text-sm text-[#181e25]">{l.description}</span><span className="block truncate text-xs text-[#181e25]/55">{l.userName} · {fmtDT(l.createdAt)}</span></span>
                <span className={`text-sm font-semibold tabular-nums ${LEDGER_TONE[l.type] || 'text-[#181e25]'}`}>{l.amount > 0 ? '+' : ''}{l.amount}</span>
                <span className="w-14 text-right text-xs tabular-nums text-[#181e25]/45">= {l.balanceAfter}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Balances" sub="Grant goodwill credits or correct a balance. Every adjustment needs a reason the practice will see." className="lg:col-span-2">
        <UserLookup onPick={onGrant} />
        {bals.length === 0 ? <Empty icon={CreditCard} text="No practice holds credits yet. Look a practice up above to grant the first ones." /> : (
          <ul className="divide-y divide-[#181e25]/5">
            {bals.map((b) => (
              <li key={b.userId} className="flex items-center gap-3 px-5 py-2.5">
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-[#181e25]">{b.practiceName || b.name}</span><span className="block truncate text-xs text-[#181e25]/55">{b.email}</span></span>
                <span className="text-sm font-semibold tabular-nums text-[#23864f]">{b.cardCredits}</span>
                <Button type="button" variant="outline" size="sm" className="h-7 border-[#181e25]/15 text-xs" onClick={() => onGrant(b)}>Adjust</Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function UserLookup({ onPick }: { onPick: (b: Balance) => void }) {
  const [q, setQ] = useState(''); const [hits, setHits] = useState<Balance[]>([]); const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setHits([]); return; }
    let live = true; setBusy(true);
    const h = setTimeout(async () => {
      try { const r = await fetch(`/api/admin/orders?userSearch=${encodeURIComponent(t)}`); const j = await r.json(); if (live) setHits(j.users || []); }
      catch { if (live) setHits([]); } finally { if (live) setBusy(false); }
    }, 250);
    return () => { live = false; clearTimeout(h); };
  }, [q]);
  return (
    <div className="border-b border-[#181e25]/5 px-5 py-3">
      <label className="block text-xs font-medium text-[#181e25]/70">Grant or adjust credits for any practice<Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by practice, name or email…" className="mt-1 h-8 text-sm" /></label>
      {q.trim().length >= 2 && (
        <ul className="mt-2 divide-y divide-[#181e25]/5 rounded-md border border-[#181e25]/10">
          {busy && hits.length === 0 && <li className="px-3 py-2 text-xs text-[#181e25]/50">Searching…</li>}
          {!busy && hits.length === 0 && <li className="px-3 py-2 text-xs text-[#181e25]/50">No practice matches.</li>}
          {hits.map((u) => (
            <li key={u.userId} className="flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-[#181e25]">{u.practiceName || u.name}</span><span className="block truncate text-xs text-[#181e25]/55">{u.email} · {u.cardCredits} credits</span></span>
              <Button type="button" variant="outline" size="sm" className="h-7 border-[#181e25]/15 text-xs" onClick={() => { onPick(u); setQ(''); }}>Adjust</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GrantDialog({ target, onClose, onSaved }: { target: { userId: string; name: string; email: string; cardCredits: number | null } | null; onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState('1'); const [reason, setReason] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (target) { setAmount('1'); setReason(''); } }, [target]);
  if (!target) return null;
  const submit = async () => {
    setBusy(true);
    try { const r = await api('POST', { action: 'adjust', userId: target.userId, amount: Number(amount), reason }); toast.success(`Done — new balance ${r.balance}`); onSaved(); onClose(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
        <SheetHeader className="border-b border-[#181e25]/10 px-6 py-4 text-left"><SheetTitle className="text-lg">Adjust credits</SheetTitle><SheetDescription>{target.name} · {target.email}{target.cardCredits != null ? ` · balance ${target.cardCredits}` : ''}</SheetDescription></SheetHeader>
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <label className="block text-xs font-medium text-[#181e25]/70">Amount (positive to grant, negative to deduct)<Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} min={-1000} max={1000} className="mt-1 h-9" /></label>
          <label className="block text-xs font-medium text-[#181e25]/70">Reason (shown in the practice&apos;s credit history)<Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="e.g. Goodwill credit for the delayed card in September" className="mt-1" />{!reason.trim() && <span className="mt-1 block text-[11px] text-[#181e25]/55">Required — Apply stays disabled until you add a reason.</span>}</label>
          <p className="text-xs text-[#181e25]/55">Grants are recorded as a bonus, deductions as an adjustment. The change is applied immediately and logged under your admin account.</p>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-[#181e25]/10 py-3 pl-6 pr-6 sm:pr-24"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button type="button" size="sm" onClick={submit} disabled={busy || !reason.trim() || !Number(amount)} className="bg-[#23864f] hover:bg-[#1c6d41]">Apply</Button></div>
      </SheetContent>
    </Sheet>
  );
}

// ---------- Concierge leads ----------
function LeadsTab({ rows, onOpen }: { rows: Lead[]; onOpen: (id: string) => void }) {
  const [q, setQ] = useState(''); const [st, setSt] = useState('all');
  const list = useMemo(() => rows.filter((l) => {
    if (st === 'attention' ? l.status !== 'new' : st !== 'all' && l.status !== st) return false;
    const t = q.trim().toLowerCase(); if (!t) return true;
    return [l.name, l.email, l.phone, l.interest, l.source].some((v) => v?.toLowerCase().includes(t));
  }), [rows, q, st]);
  const csv = () => downloadCsv('concierge-leads.csv', ['Created', 'Name', 'Email', 'Phone', 'Interest', 'Source', 'Status', 'Notes'], list.map((l) => [fmtD(l.createdAt), l.name, l.email, l.phone, l.interest, l.source, l.status, l.notes]));
  return (
    <Panel title="Concierge leads" sub="People who left their details with the landing-page concierge. Reply within a day — lead value halves after 24h." action={<Button variant="outline" size="sm" className="gap-1.5 border-[#181e25]/15" onClick={csv} disabled={!list.length}><Download className="h-3.5 w-3.5" /> CSV</Button>}>
      <FilterBar search={q} onSearch={setQ} status={st} onStatus={setSt} statuses={LEAD_STATUSES} labels={(s) => LEAD_STATUS_LABEL[s] || s} placeholder="Search name, email, phone, interest..." />
      {list.length === 0 ? <Empty icon={MessageSquareText} text="No leads match." /> : (
        <ul className="divide-y divide-[#181e25]/5">
          {list.map((l) => (
            <li key={l.id}>
              <button type="button" onClick={() => onOpen(l.id)} className="grid w-full grid-cols-[1fr_auto] items-center gap-3 px-5 py-3 text-left hover:bg-[#f6f3ee]/60 sm:grid-cols-[1.4fr_1fr_auto_auto]">
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-[#181e25]">{l.name}</span><span className="block truncate text-xs text-[#181e25]/55">{l.email}{l.phone ? ` · ${l.phone}` : ''}</span></span>
                <span className="hidden truncate text-xs text-[#181e25]/55 sm:block">{l.interest || l.source}</span>
                <span className="hidden text-xs text-[#181e25]/45 sm:block">{fmtD(l.createdAt)}</span>
                <span className="flex items-center gap-2"><LeadChip status={l.status} /><ChevronRight className="h-4 w-4 text-[#181e25]/30" /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function LeadDrawer({ lead, onClose, onSaved }: { lead: Lead | null; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState(''); const [notes, setNotes] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (lead) { setStatus(lead.status); setNotes(lead.notes || ''); } }, [lead]);
  if (!lead) return null;
  const save = async () => {
    setBusy(true);
    try { await api('PATCH', { kind: 'lead', id: lead.id, status, notes }); toast.success('Lead updated'); onSaved(); onClose(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-[#181e25]/10 px-6 py-4 text-left"><LeadChip status={lead.status} /><SheetTitle className="mt-1 text-lg">{lead.name}</SheetTitle><SheetDescription>{lead.source.replace(/_/g, ' ')} · arrived {fmtDT(lead.createdAt)}</SheetDescription></SheetHeader>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div><dt className="text-[#181e25]/50">Email</dt><dd className="break-all font-medium text-[#181e25]"><a href={`mailto:${lead.email}`} className="text-[#23864f] hover:underline">{lead.email}</a></dd></div>
            <div><dt className="text-[#181e25]/50">Phone</dt><dd className="font-medium text-[#181e25]">{lead.phone ? <a href={`tel:${lead.phone}`} className="text-[#23864f] hover:underline">{lead.phone}</a> : '—'}</dd></div>
            <div className="col-span-2"><dt className="text-[#181e25]/50">Interest</dt><dd className="font-medium text-[#181e25]">{lead.interest || '—'}</dd></div>
          </dl>
          {lead.hasTranscript && <p className="text-xs text-[#181e25]/55">A concierge chat transcript is attached to this lead.</p>}
          <label className="block text-xs font-medium text-[#181e25]/70">Status<Select value={status} onValueChange={setStatus}><SelectTrigger className="mt-1 h-9"><SelectValue /></SelectTrigger><SelectContent>{LEAD_STATUSES.map((s) => <SelectItem key={s} value={s}>{LEAD_STATUS_LABEL[s]}</SelectItem>)}</SelectContent></Select></label>
          <label className="block text-xs font-medium text-[#181e25]/70">Internal notes<Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={5} placeholder="Call outcome, next step, objections…" className="mt-1" /></label>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-[#181e25]/10 py-3 pl-6 pr-6 sm:pr-24"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Close</Button><Button type="button" size="sm" onClick={save} disabled={busy} className="bg-[#23864f] hover:bg-[#1c6d41]">Save changes</Button></div>
      </SheetContent>
    </Sheet>
  );
}

// ---------- Admin log ----------
function AuditTab({ rows }: { rows: Audit[] }) {
  return (
    <Panel title="Admin action log" sub="Who changed what across the Admin Hub. Newest first, last 100 entries.">
      {rows.length === 0 ? <Empty icon={ShieldCheck} text="No admin actions logged yet. Credit grants, refunds, order/lead updates, role changes and config edits will appear here." /> : (
        <ul className="divide-y divide-[#181e25]/5">
          {rows.map((a) => (
            <li key={a.id} className="flex items-start gap-3 px-5 py-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#23864f]" />
              <span className="min-w-0 flex-1"><span className="block text-sm text-[#181e25]"><span className="font-medium">{a.adminEmail}</span> {AUDIT_ACTION_LABEL[a.action] || a.action}</span><span className="block text-xs text-[#181e25]/60">{a.summary}</span></span>
              <span className="whitespace-nowrap text-xs text-[#181e25]/45">{fmtDT(a.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
