'use client';

/**
 * Admin → Integrations → Mailgun → Inbound Email.
 * Monitors the Mailgun inbound webhook: overview stats + charts, a searchable /
 * filterable email log with server-side pagination & CSV export, a per-message
 * detail viewer (sanitized HTML in a sandboxed iframe, attachments, headers,
 * processing timeline), a technical monitoring log, a health panel, and a safe
 * manual retry for stuck/failed messages. All data comes from real DB records
 * via admin-gated APIs.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Inbox, RefreshCw, Download, Search, Mail, Paperclip, AlertTriangle, CheckCircle2,
  Clock, X, FileText, Activity, HeartPulse, ChevronLeft, ChevronRight, ShieldCheck,
  Copy, RotateCw, Loader2, ExternalLink, Code2,
} from 'lucide-react';
import { VolumeChart, FailureChart } from '@/components/admin/mailgun-inbound-charts';

const ACCENT = '#23864f';
const INK = '#14362a';

type Stats = {
  total: number; processed: number; pending: number; failed: number; rejected: number;
  duplicate: number; today: number; attachmentCount: number;
  lastSuccessAt: string | null; lastFailAt: string | null; avgLatencyMs: number | null;
};
type Series = Array<{ date: string; received: number; failed: number }>;
type Row = {
  id: string; receivedAt: string; senderEmail: string; senderName: string | null;
  recipientEmail: string; subject: string; processingStatus: string; attachmentCount: number;
  providerMessageId: string | null; processingError: string | null;
};
type Attachment = { id: string; filename: string; mimeType: string; fileSize: number; scanStatus: string };
type MessageDetail = Row & {
  bodyText: string; bodyHtml: string | null; bodyHtmlSanitized: string | null;
  strippedText: string | null; messageHeaders: unknown; inReplyTo: string | null;
  references: string | null; correlationId: string; mailgunTimestamp: number | null;
  originalRecipient: string | null; attachmentTotalBytes: number; processedAt: string | null;
  attachments: Attachment[];
};
type EventRow = {
  id: string; eventType: string; stage: string; status: string; meta: unknown;
  errorCode: string | null; errorMessage: string | null; createdAt: string; correlationId: string;
};
type Health = {
  healthy: boolean; maxSizeMb: number; lastSuccessAt: string | null; lastFailureAt: string | null; note: string;
  checks: { key: string; label: string; ok: boolean; detail: string }[];
};

const STATUS_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
  processed: { bg: 'rgba(34,163,74,0.12)', fg: '#1a8043', label: 'Processed' },
  received: { bg: 'rgba(35,134,79,0.12)', fg: ACCENT, label: 'Pending' },
  failed: { bg: 'rgba(226,66,66,0.12)', fg: '#c62f2f', label: 'Failed' },
  rejected: { bg: 'rgba(120,120,120,0.14)', fg: '#555', label: 'Rejected' },
  duplicate: { bg: 'rgba(180,120,20,0.14)', fg: '#9a6a00', label: 'Duplicate' },
};

function StatusPill({ status }: { status: string }) {
  const s = STATUS_STYLE[status] ?? { bg: 'rgba(0,0,0,0.06)', fg: '#444', label: status };
  return <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: s.bg, color: s.fg }}>{s.label}</span>;
}

function fmtBytes(n: number) {
  if (!n) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(n) / Math.log(1024));
  return `${(n / Math.pow(1024, i)).toFixed(i ? 1 : 0)} ${u[i]}`;
}
function fmtDate(s: string | null) {
  if (!s) return '—';
  try { return new Date(s).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }); } catch { return s; }
}

type Tab = 'overview' | 'log' | 'monitoring' | 'health';

export default function MailgunInboundClient() {
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<Stats | null>(null);
  const [series, setSeries] = useState<Series>([]);
  const [loadingSummary, setLoadingSummary] = useState(true);

  // Log table state.
  const [rows, setRows] = useState<Row[]>([]);
  const [loadingRows, setLoadingRows] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const pageSize = 25;

  // Detail viewer.
  const [detail, setDetail] = useState<MessageDetail | null>(null);
  const [detailEvents, setDetailEvents] = useState<EventRow[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [showHtml, setShowHtml] = useState(true);
  const [retrying, setRetrying] = useState(false);

  // Monitoring.
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  // Health.
  const [health, setHealth] = useState<Health | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(false);

  const webhookUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/api/webhooks/mailgun/inbound';
    return `${window.location.origin}/api/webhooks/mailgun/inbound`;
  }, []);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const res = await fetch('/api/admin/mailgun/inbound/summary');
      if (!res.ok) throw new Error();
      const data = await res.json();
      setStats(data.stats);
      setSeries(data.series ?? []);
    } catch { toast.error('Could not load summary.'); }
    finally { setLoadingSummary(false); }
  }, []);

  const loadRows = useCallback(async () => {
    setLoadingRows(true);
    try {
      const sp = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (q) sp.set('q', q);
      if (statusFilter) sp.set('status', statusFilter);
      if (fromDate) sp.set('from', fromDate);
      if (toDate) sp.set('to', toDate);
      const res = await fetch(`/api/admin/mailgun/inbound/messages?${sp.toString()}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setRows(data.rows ?? []);
      setTotal(data.total ?? 0);
      setPages(data.pages ?? 1);
    } catch { toast.error('Could not load email log.'); }
    finally { setLoadingRows(false); }
  }, [page, q, statusFilter, fromDate, toDate]);

  const loadEvents = useCallback(async () => {
    setLoadingEvents(true);
    try {
      const res = await fetch('/api/admin/mailgun/inbound/events?pageSize=100');
      if (!res.ok) throw new Error();
      const data = await res.json();
      setEvents(data.rows ?? []);
    } catch { toast.error('Could not load monitoring log.'); }
    finally { setLoadingEvents(false); }
  }, []);

  const loadHealth = useCallback(async () => {
    setLoadingHealth(true);
    try {
      const res = await fetch('/api/admin/mailgun/inbound/health');
      if (!res.ok) throw new Error();
      setHealth(await res.json());
    } catch { toast.error('Could not load health.'); }
    finally { setLoadingHealth(false); }
  }, []);

  useEffect(() => { void loadSummary(); }, [loadSummary]);
  useEffect(() => { void loadRows(); }, [loadRows]);
  useEffect(() => { if (tab === 'monitoring') void loadEvents(); }, [tab, loadEvents]);
  useEffect(() => { if (tab === 'health') void loadHealth(); }, [tab, loadHealth]);

  const openDetail = useCallback(async (id: string) => {
    setLoadingDetail(true);
    setDetail(null);
    setDetailEvents([]);
    setShowHtml(true);
    try {
      const [mRes, eRes] = await Promise.all([
        fetch(`/api/admin/mailgun/inbound/messages/${id}`),
        fetch(`/api/admin/mailgun/inbound/messages/${id}/events`),
      ]);
      if (!mRes.ok) throw new Error();
      const mData = await mRes.json();
      setDetail(mData.message);
      if (eRes.ok) { const eData = await eRes.json(); setDetailEvents(eData.events ?? []); }
    } catch { toast.error('Could not load message.'); }
    finally { setLoadingDetail(false); }
  }, []);

  const downloadAttachment = useCallback(async (messageId: string, att: Attachment) => {
    try {
      const res = await fetch(`/api/admin/mailgun/inbound/messages/${messageId}/attachments/${att.id}`);
      if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error || 'failed'); }
      const data = await res.json();
      const a = document.createElement('a');
      a.href = data.url;
      a.download = data.filename || att.filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Download failed.'); }
  }, []);

  const retry = useCallback(async (id: string) => {
    setRetrying(true);
    try {
      const res = await fetch(`/api/admin/mailgun/inbound/messages/${id}/retry`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Retry failed');
      toast.success(`Reprocessed — status: ${data.status}`);
      await Promise.all([loadRows(), loadSummary(), openDetail(id)]);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Retry failed.'); }
    finally { setRetrying(false); }
  }, [loadRows, loadSummary, openDetail]);

  const exportCsv = useCallback(() => {
    const sp = new URLSearchParams({ format: 'csv' });
    if (q) sp.set('q', q);
    if (statusFilter) sp.set('status', statusFilter);
    if (fromDate) sp.set('from', fromDate);
    if (toDate) sp.set('to', toDate);
    const a = document.createElement('a');
    a.href = `/api/admin/mailgun/inbound/messages?${sp.toString()}`;
    a.download = '';
    document.body.appendChild(a); a.click(); a.remove();
  }, [q, statusFilter, fromDate, toDate]);

  const copy = (text: string) => { navigator.clipboard?.writeText(text); toast.success('Copied'); };

  const refreshAll = () => { void loadSummary(); void loadRows(); if (tab === 'monitoring') void loadEvents(); if (tab === 'health') void loadHealth(); };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: 'rgba(35,134,79,0.12)' }}>
            <Inbox className="h-5 w-5" style={{ color: ACCENT }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ color: INK }}>Mailgun — Inbound Email</h1>
            <p className="text-sm text-muted-foreground">Monitor emails Mailgun delivers to the inbound webhook.</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={refreshAll}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
      </div>

      {/* Webhook URL banner */}
      <div className="mb-6 rounded-xl border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Production inbound webhook URL</div>
            <code className="mt-1 block truncate text-sm font-medium" style={{ color: INK }}>{webhookUrl}</code>
          </div>
          <Button variant="outline" size="sm" onClick={() => copy(webhookUrl)}><Copy className="mr-2 h-4 w-4" />Copy</Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-5 flex gap-1 border-b">
        {([['overview', 'Overview', Activity], ['log', 'Email Log', Mail], ['monitoring', 'Monitoring', Code2], ['health', 'Health', HeartPulse]] as [Tab, string, typeof Activity][]).map(([key, label, Icon]) => (
          <button key={key} onClick={() => setTab(key)}
            className="flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors"
            style={tab === key ? { borderColor: ACCENT, color: ACCENT } : { borderColor: 'transparent', color: '#6b7280' }}>
            <Icon className="h-4 w-4" />{label}
          </button>
        ))}
      </div>

      {tab === 'overview' && <OverviewTab stats={stats} series={series} loading={loadingSummary} />}
      {tab === 'log' && (
        <LogTab
          rows={rows} loading={loadingRows} total={total} page={page} pages={pages} pageSize={pageSize}
          q={q} setQ={setQ} statusFilter={statusFilter} setStatusFilter={setStatusFilter}
          fromDate={fromDate} setFromDate={setFromDate} toDate={toDate} setToDate={setToDate}
          setPage={setPage} onSearch={() => { setPage(1); void loadRows(); }} onExport={exportCsv} onOpen={openDetail}
        />
      )}
      {tab === 'monitoring' && <MonitoringTab events={events} loading={loadingEvents} onRefresh={loadEvents} />}
      {tab === 'health' && <HealthTab health={health} loading={loadingHealth} webhookUrl={webhookUrl} onRefresh={loadHealth} />}

      {/* Detail drawer */}
      {(detail || loadingDetail) && (
        <DetailDrawer
          detail={detail} events={detailEvents} loading={loadingDetail} showHtml={showHtml} setShowHtml={setShowHtml}
          retrying={retrying} onClose={() => { setDetail(null); setDetailEvents([]); }} onDownload={downloadAttachment} onRetry={retry} onCopy={copy}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: string | number; tone?: string }) {
  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold" style={{ color: tone || INK }}>{value}</div>
    </div>
  );
}

function OverviewTab({ stats, series, loading }: { stats: Stats | null; series: Series; loading: boolean }) {
  if (loading && !stats) return <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>;
  if (!stats) return null;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Total received" value={stats.total} />
        <StatCard label="Processed" value={stats.processed} tone="#1a8043" />
        <StatCard label="Pending" value={stats.pending} tone={ACCENT} />
        <StatCard label="Failed" value={stats.failed} tone="#c62f2f" />
        <StatCard label="Rejected" value={stats.rejected} tone="#555" />
        <StatCard label="Duplicates" value={stats.duplicate} tone="#9a6a00" />
        <StatCard label="Today" value={stats.today} />
        <StatCard label="Attachments" value={stats.attachmentCount} />
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <StatCard label="Last successful ingest" value={stats.lastSuccessAt ? fmtDate(stats.lastSuccessAt) : '—'} />
        <StatCard label="Last failure" value={stats.lastFailAt ? fmtDate(stats.lastFailAt) : '—'} />
        <StatCard label="Avg processing latency" value={stats.avgLatencyMs != null ? `${stats.avgLatencyMs} ms` : '—'} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <div className="mb-2 text-sm font-semibold" style={{ color: INK }}>Inbound volume (14 days)</div>
          <div className="h-56"><VolumeChart data={series} /></div>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <div className="mb-2 text-sm font-semibold" style={{ color: INK }}>Failures (14 days)</div>
          <div className="h-56"><FailureChart data={series} /></div>
        </div>
      </div>
    </div>
  );
}

const STATUS_OPTIONS = ['', 'processed', 'received', 'failed', 'rejected', 'duplicate'];

function LogTab(p: {
  rows: Row[]; loading: boolean; total: number; page: number; pages: number; pageSize: number;
  q: string; setQ: (s: string) => void; statusFilter: string; setStatusFilter: (s: string) => void;
  fromDate: string; setFromDate: (s: string) => void; toDate: string; setToDate: (s: string) => void;
  setPage: (n: number) => void; onSearch: () => void; onExport: () => void; onOpen: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2 rounded-xl border bg-white p-3 shadow-sm">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Search subject, sender, recipient, message id" value={p.q}
            onChange={(e) => p.setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') p.onSearch(); }} />
        </div>
        <select className="h-10 rounded-md border bg-white px-2 text-sm" value={p.statusFilter} onChange={(e) => { p.setStatusFilter(e.target.value); p.setPage(1); }}>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s ? (STATUS_STYLE[s]?.label ?? s) : 'All statuses'}</option>)}
        </select>
        <div className="flex items-center gap-1">
          <Input type="date" className="w-[150px]" value={p.fromDate} onChange={(e) => { p.setFromDate(e.target.value); p.setPage(1); }} />
          <span className="text-xs text-muted-foreground">to</span>
          <Input type="date" className="w-[150px]" value={p.toDate} onChange={(e) => { p.setToDate(e.target.value); p.setPage(1); }} />
        </div>
        <Button size="sm" onClick={p.onSearch} style={{ background: ACCENT }}><Search className="mr-2 h-4 w-4" />Search</Button>
        <Button size="sm" variant="outline" onClick={p.onExport}><Download className="mr-2 h-4 w-4" />CSV</Button>
      </div>

      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2.5 font-semibold">Received</th>
                <th className="px-3 py-2.5 font-semibold">From</th>
                <th className="px-3 py-2.5 font-semibold">To</th>
                <th className="px-3 py-2.5 font-semibold">Subject</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 text-center font-semibold"><Paperclip className="inline h-3.5 w-3.5" /></th>
                <th className="px-3 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {p.loading && Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} className="border-b"><td colSpan={7} className="px-3 py-3"><Skeleton className="h-5 w-full" /></td></tr>
              ))}
              {!p.loading && p.rows.length === 0 && (
                <tr><td colSpan={7} className="px-3 py-12 text-center text-muted-foreground">
                  <Mail className="mx-auto mb-2 h-8 w-8 opacity-40" />No inbound emails recorded yet.
                </td></tr>
              )}
              {!p.loading && p.rows.map((r) => (
                <tr key={r.id} className="border-b transition-colors hover:bg-gray-50">
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">{fmtDate(r.receivedAt)}</td>
                  <td className="px-3 py-2.5"><div className="font-medium" style={{ color: INK }}>{r.senderName || r.senderEmail}</div>{r.senderName && <div className="text-xs text-muted-foreground">{r.senderEmail}</div>}</td>
                  <td className="px-3 py-2.5 text-xs">{r.recipientEmail}</td>
                  <td className="max-w-[220px] truncate px-3 py-2.5">{r.subject || <span className="text-muted-foreground">(no subject)</span>}</td>
                  <td className="px-3 py-2.5"><StatusPill status={r.processingStatus} /></td>
                  <td className="px-3 py-2.5 text-center text-xs">{r.attachmentCount || ''}</td>
                  <td className="px-3 py-2.5"><Button size="sm" variant="ghost" onClick={() => p.onOpen(r.id)}>View</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t px-3 py-2.5 text-sm">
          <span className="text-muted-foreground">{p.total} message{p.total === 1 ? '' : 's'}</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={p.page <= 1} onClick={() => p.setPage(p.page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
            <span className="text-xs text-muted-foreground">Page {p.page} / {p.pages || 1}</span>
            <Button size="sm" variant="outline" disabled={p.page >= p.pages} onClick={() => p.setPage(p.page + 1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
      </div>
    </div>
  );
}

const EVENT_STATUS_COLOR: Record<string, string> = { success: '#1a8043', error: '#c62f2f', warning: '#9a6a00', info: '#6b7280' };

function MonitoringTab({ events, loading, onRefresh }: { events: EventRow[]; loading: boolean; onRefresh: () => void }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Technical processing events across all inbound requests (newest first).</p>
        <Button size="sm" variant="outline" onClick={onRefresh}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
      </div>
      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2.5 font-semibold">Time</th>
                <th className="px-3 py-2.5 font-semibold">Event</th>
                <th className="px-3 py-2.5 font-semibold">Stage</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 font-semibold">Detail</th>
              </tr>
            </thead>
            <tbody>
              {loading && Array.from({ length: 6 }).map((_, i) => <tr key={i} className="border-b"><td colSpan={5} className="px-3 py-3"><Skeleton className="h-5 w-full" /></td></tr>)}
              {!loading && events.length === 0 && <tr><td colSpan={5} className="px-3 py-12 text-center text-muted-foreground">No events recorded yet.</td></tr>}
              {!loading && events.map((e) => (
                <tr key={e.id} className="border-b align-top">
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">{fmtDate(e.createdAt)}</td>
                  <td className="px-3 py-2.5 font-medium" style={{ color: INK }}>{e.eventType}</td>
                  <td className="px-3 py-2.5 text-xs">{e.stage || '—'}</td>
                  <td className="px-3 py-2.5"><span className="text-xs font-semibold" style={{ color: EVENT_STATUS_COLOR[e.status] || '#6b7280' }}>{e.status}</span></td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{e.errorMessage || e.errorCode || (e.meta ? JSON.stringify(e.meta) : '—')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function HealthTab({ health, loading, webhookUrl, onRefresh }: { health: Health | null; loading: boolean; webhookUrl: string; onRefresh: () => void }) {
  if (loading && !health) return <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>;
  if (!health) return null;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          {health.healthy ? <CheckCircle2 className="h-6 w-6" style={{ color: '#1a8043' }} /> : <AlertTriangle className="h-6 w-6" style={{ color: '#c62f2f' }} />}
          <div>
            <div className="font-semibold" style={{ color: INK }}>{health.healthy ? 'All systems operational' : 'Attention needed'}</div>
            <div className="text-xs text-muted-foreground">Max attachment size: {health.maxSizeMb} MB</div>
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={onRefresh}><RefreshCw className="mr-2 h-4 w-4" />Re-check</Button>
      </div>
      <div className="space-y-2">
        {health.checks.map((c) => (
          <div key={c.key} className="flex items-start gap-3 rounded-xl border bg-white p-3 shadow-sm">
            {c.ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" style={{ color: '#1a8043' }} /> : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" style={{ color: '#c62f2f' }} />}
            <div><div className="text-sm font-medium" style={{ color: INK }}>{c.label}</div><div className="text-xs text-muted-foreground">{c.detail}</div></div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <StatCard label="Last successful ingest" value={fmtDate(health.lastSuccessAt)} />
        <StatCard label="Last failure" value={fmtDate(health.lastFailureAt)} />
      </div>
      <div className="flex items-start gap-2 rounded-xl border bg-amber-50 p-3 text-xs text-amber-800">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{health.note}</span>
      </div>
    </div>
  );
}

function DetailDrawer(p: {
  detail: MessageDetail | null; events: EventRow[]; loading: boolean; showHtml: boolean; setShowHtml: (b: boolean) => void;
  retrying: boolean; onClose: () => void; onDownload: (mid: string, a: Attachment) => void; onRetry: (id: string) => void; onCopy: (s: string) => void;
}) {
  const d = p.detail;
  const canRetry = d && ['received', 'failed'].includes(d.processingStatus);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={p.onClose}>
      <div className="h-full w-full max-w-2xl overflow-y-auto bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-5 py-3">
          <div className="font-semibold" style={{ color: INK }}>Inbound email</div>
          <button onClick={p.onClose} className="rounded-md p-1 hover:bg-gray-100"><X className="h-5 w-5" /></button>
        </div>
        {p.loading && <div className="space-y-3 p-5">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-6 w-full" />)}</div>}
        {d && (
          <div className="space-y-5 p-5">
            <div className="flex items-center justify-between gap-2">
              <StatusPill status={d.processingStatus} />
              {canRetry && (
                <Button size="sm" variant="outline" disabled={p.retrying} onClick={() => p.onRetry(d.id)}>
                  {p.retrying ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCw className="mr-2 h-4 w-4" />}Retry processing
                </Button>
              )}
            </div>
            {d.processingError && <div className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{d.processingError}</div>}

            <div className="space-y-1.5 rounded-xl border p-3 text-sm">
              <Field label="Subject" value={d.subject || '(no subject)'} />
              <Field label="From" value={`${d.senderName ? d.senderName + ' ' : ''}<${d.senderEmail}>`} />
              <Field label="To" value={d.recipientEmail} />
              <Field label="Received" value={fmtDate(d.receivedAt)} />
              <Field label="Message ID" value={d.providerMessageId || '—'} mono onCopy={d.providerMessageId ? () => p.onCopy(d.providerMessageId!) : undefined} />
              <Field label="Correlation ID" value={d.correlationId} mono onCopy={() => p.onCopy(d.correlationId)} />
            </div>

            {/* Body */}
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Message body</span>
                {d.bodyHtmlSanitized && (
                  <div className="flex gap-1">
                    <button onClick={() => p.setShowHtml(true)} className="rounded px-2 py-0.5 text-xs" style={p.showHtml ? { background: 'rgba(35,134,79,0.12)', color: ACCENT } : { color: '#6b7280' }}>HTML</button>
                    <button onClick={() => p.setShowHtml(false)} className="rounded px-2 py-0.5 text-xs" style={!p.showHtml ? { background: 'rgba(35,134,79,0.12)', color: ACCENT } : { color: '#6b7280' }}>Plain text</button>
                  </div>
                )}
              </div>
              {p.showHtml && d.bodyHtmlSanitized ? (
                <iframe
                  title="email-body"
                  sandbox=""
                  className="h-80 w-full rounded-lg border bg-white"
                  srcDoc={`<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>body{font-family:system-ui,sans-serif;font-size:14px;color:#111;padding:12px;margin:0}img{max-width:100%}</style></head><body>${d.bodyHtmlSanitized}</body></html>`}
                />
              ) : (
                <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg border bg-gray-50 p-3 text-xs" style={{ color: INK }}>{d.bodyText || '(empty)'}</pre>
              )}
            </div>

            {/* Attachments */}
            {d.attachments.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Attachments ({d.attachments.length})</div>
                <div className="space-y-2">
                  {d.attachments.map((a) => (
                    <div key={a.id} className="flex items-center justify-between rounded-lg border p-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0"><div className="truncate text-sm font-medium" style={{ color: INK }}>{a.filename}</div><div className="text-xs text-muted-foreground">{a.mimeType} · {fmtBytes(a.fileSize)} · {a.scanStatus}</div></div>
                      </div>
                      <Button size="sm" variant="outline" disabled={a.scanStatus !== 'stored'} onClick={() => p.onDownload(d.id, a)}><Download className="mr-2 h-4 w-4" />Download</Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Timeline */}
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Processing timeline</div>
              <div className="space-y-2">
                {p.events.length === 0 && <div className="text-xs text-muted-foreground">No events.</div>}
                {p.events.map((e) => (
                  <div key={e.id} className="flex items-start gap-2 text-xs">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: EVENT_STATUS_COLOR[e.status] || '#6b7280' }} />
                    <div><span className="font-medium" style={{ color: INK }}>{e.eventType}</span> <span className="text-muted-foreground">· {e.stage} · {fmtDate(e.createdAt)}</span>{(e.errorMessage || e.errorCode) && <div className="text-red-600">{e.errorMessage || e.errorCode}</div>}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Headers */}
            {d.messageHeaders != null && (
              <details className="rounded-lg border">
                <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-muted-foreground">Technical headers</summary>
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap p-3 text-[11px]" style={{ color: INK }}>{JSON.stringify(d.messageHeaders, null, 2)}</pre>
              </details>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, mono, onCopy }: { label: string; value: string; mono?: boolean; onCopy?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span className="shrink-0 text-xs font-semibold text-muted-foreground">{label}</span>
      <span className={`text-right ${mono ? 'font-mono text-xs' : 'text-sm'}`} style={{ color: INK }}>
        {value}
        {onCopy && <button onClick={onCopy} className="ml-1 inline-flex align-middle text-muted-foreground hover:text-foreground"><Copy className="inline h-3 w-3" /></button>}
      </span>
    </div>
  );
}
