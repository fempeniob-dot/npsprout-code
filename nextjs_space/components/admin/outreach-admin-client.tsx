'use client';

/**
 * Admin → Outreach Email.
 * Manages the multi-domain Outreach mailbox system end to end:
 *  - Overview: live provisioning + routing stats.
 *  - Domains: register domains, see the manual Mailgun setup checklist, mark
 *    sending/receiving verified, run an inbound delivery test, activate/disable.
 *  - Mailboxes: searchable list of provisioned addresses.
 *  - Provisioning: the real provisioning event trail.
 *  - Backfill: start / pause / resume / retry the existing-user backfill with
 *    live progress.
 * All data comes from real DB records via admin-gated APIs.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AtSign, RefreshCw, Plus, Globe, ShieldCheck, Send, Inbox, Play, Pause, RotateCw,
  CheckCircle2, AlertTriangle, Clock, Copy, Trash2, Loader2, Search, ChevronLeft, ChevronRight,
} from 'lucide-react';

const ACCENT = '#23864f';
const INK = '#14362a';

type Tab = 'overview' | 'domains' | 'mailboxes' | 'provisioning' | 'backfill';

type Overview = {
  stats: {
    domainsTotal: number; domainsActive: number; domainsProvisioningEligible: number;
    mailboxesActive: number; mailboxesPending: number; mailboxesFailed: number;
    totalUsers: number; unprovisioned: number;
    routedMatched: number; routedUnmatched: number; routingPending: number;
  };
  backfill: BackfillJob | null;
};
type Domain = {
  id: string; domainName: string; mailgunDomain: string; mailgunRegion: string;
  sendingVerified: boolean; receivingVerified: boolean; inboundRouteVerified: boolean;
  sendingEnabled: boolean; receivingEnabled: boolean; randomProvisioningEnabled: boolean;
  status: string; mailboxCount?: number; inboundTestToken: string | null; notes: string | null;
};
type ChecklistItem = { key: string; label: string; detail: string };
type Mailbox = {
  id: string; emailAddress: string | null; normalizedLocalPart: string | null; status: string;
  provisionedAt: string | null; provisioningError: string | null;
  user: { id: string; email: string; name: string | null } | null;
  domain: { id: string; domainName: string } | null;
};
type ProvEvent = {
  id: string; eventType: string; emailAddress: string | null; selectedDomainName: string | null;
  outcome: string; reason: string | null; actor: string; createdAt: string;
};
type BackfillJob = {
  id: string; status: string; totalEligible: number; processedCount: number;
  successCount: number; failureCount: number; skippedCount: number; pendingCount: number;
  checkpoint: string | null; lastError: string | null; startedAt: string | null; completedAt: string | null;
} | null;

async function jpost(url: string, body: any) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error || `Request failed (${r.status})`);
  return j;
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; fg: string }> = {
    active: { bg: '#dcfce7', fg: '#166534' },
    verified: { bg: '#dbeafe', fg: '#1e40af' },
    pending_verification: { bg: '#fef9c3', fg: '#854d0e' },
    pending_domain: { bg: '#fef9c3', fg: '#854d0e' },
    draft: { bg: '#f1f5f9', fg: '#475569' },
    disabled: { bg: '#e2e8f0', fg: '#475569' },
    failed: { bg: '#fee2e2', fg: '#991b1b' },
  };
  const c = map[status] || map.draft;
  return <span style={{ background: c.bg, color: c.fg }} className="inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold">{status.replace(/_/g, ' ')}</span>;
}

function Flag({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: ok ? '#166534' : '#94a3b8' }}>
      {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />} {label}
    </span>
  );
}

export default function OutreachAdminClient() {
  const [tab, setTab] = useState<Tab>('overview');
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: ACCENT }}>
          <AtSign className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold" style={{ color: INK }}>Outreach Email</h1>
          <p className="text-sm text-slate-500">Multi-domain mailbox provisioning, routing and backfill.</p>
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-1 border-b border-slate-200">
        {(['overview', 'domains', 'mailboxes', 'provisioning', 'backfill'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="relative px-4 py-2.5 text-sm font-semibold capitalize transition"
            style={{ color: tab === t ? ACCENT : '#64748b' }}
          >
            {t}
            {tab === t && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full" style={{ background: ACCENT }} />}
          </button>
        ))}
      </div>

      {tab === 'overview' && <OverviewTab />}
      {tab === 'domains' && <DomainsTab />}
      {tab === 'mailboxes' && <MailboxesTab />}
      {tab === 'provisioning' && <ProvisioningTab />}
      {tab === 'backfill' && <BackfillTab />}
    </div>
  );
}

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>{children}</div>;
}

function OverviewTab() {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/admin/outreach/overview');
      setData(await r.json());
    } catch { toast.error('Failed to load overview'); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (loading || !data) return <div className="grid gap-4 sm:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>;
  const s = data.stats;
  const cells: { label: string; value: number | string; hint?: string }[] = [
    { label: 'Active domains', value: s.domainsActive, hint: `${s.domainsProvisioningEligible} eligible for provisioning` },
    { label: 'Registered domains', value: s.domainsTotal },
    { label: 'Active mailboxes', value: s.mailboxesActive, hint: `${s.unprovisioned} users not yet provisioned` },
    { label: 'Pending (no domain)', value: s.mailboxesPending },
    { label: 'Failed mailboxes', value: s.mailboxesFailed },
    { label: 'Total users', value: s.totalUsers },
    { label: 'Inbound routed → mailbox', value: s.routedMatched },
    { label: 'Inbound unmatched', value: s.routedUnmatched },
    { label: 'Routing pending', value: s.routingPending },
  ];
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button variant="outline" size="sm" onClick={load}><RefreshCw className="mr-1.5 h-3.5 w-3.5" />Refresh</Button></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cells.map((c) => (
          <Card key={c.label}>
            <div className="text-sm text-slate-500">{c.label}</div>
            <div className="mt-1 text-2xl font-bold" style={{ color: INK }}>{c.value}</div>
            {c.hint && <div className="mt-1 text-xs text-slate-400">{c.hint}</div>}
          </Card>
        ))}
      </div>
      {s.domainsProvisioningEligible === 0 && (
        <Card className="border-amber-200 bg-amber-50">
          <div className="flex items-start gap-2 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>No domain is eligible for provisioning yet. Register a domain, complete the Mailgun setup, verify it, and activate it under the Domains tab. New users will wait in “pending” until then.</span>
          </div>
        </Card>
      )}
    </div>
  );
}

function DomainsTab() {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newDomain, setNewDomain] = useState('');
  const [newRegion, setNewRegion] = useState('us');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/admin/outreach/domains');
      const j = await r.json();
      setDomains(j.domains || []);
      setChecklist(j.checklist || []);
      setWebhookUrl(j.webhookUrl || '');
    } catch { toast.error('Failed to load domains'); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    setBusy('add');
    try {
      await jpost('/api/admin/outreach/domains', { domainName: newDomain, mailgunRegion: newRegion });
      toast.success('Domain registered');
      setNewDomain(''); setShowAdd(false); load();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };
  const act = async (url: string, body: any, id: string) => {
    setBusy(id);
    try {
      const j = await jpost(url, body);
      if (j?.instructions) toast.success(j.instructions, { duration: 10000 });
      else if (j?.retry) toast.success(`Activated. Provisioned ${j.retry.provisioned} waiting mailbox(es).`);
      else toast.success('Updated');
      load();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };
  const del = async (id: string) => {
    if (!confirm('Delete this domain? Only allowed if no mailboxes use it.')) return;
    setBusy(id);
    try {
      const r = await fetch(`/api/admin/outreach/domains/${id}`, { method: 'DELETE' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error || 'Delete failed');
      toast.success('Deleted'); load();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" onClick={load}><RefreshCw className="mr-1.5 h-3.5 w-3.5" />Refresh</Button>
        <Button size="sm" style={{ background: ACCENT }} onClick={() => setShowAdd((v) => !v)}><Plus className="mr-1.5 h-3.5 w-3.5" />Register domain</Button>
      </div>

      {showAdd && (
        <Card>
          <div className="mb-2 text-sm font-semibold" style={{ color: INK }}>Register a new Outreach domain</div>
          <p className="mb-3 text-xs text-slate-500">Configure the domain in Mailgun first (see the checklist below). Registering here only adds it as a draft — it won’t provision anything until verified and activated.</p>
          <div className="flex flex-wrap items-center gap-2">
            <Input placeholder="example.com" value={newDomain} onChange={(e) => setNewDomain(e.target.value)} className="max-w-xs" />
            <select value={newRegion} onChange={(e) => setNewRegion(e.target.value)} className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm">
              <option value="us">US region</option>
              <option value="eu">EU region</option>
            </select>
            <Button size="sm" style={{ background: ACCENT }} disabled={busy === 'add' || !newDomain} onClick={add}>{busy === 'add' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Add'}</Button>
          </div>
        </Card>
      )}

      <Card className="bg-slate-50">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold" style={{ color: INK }}><Globe className="h-4 w-4" />Manual Mailgun setup checklist</div>
        <ol className="ml-4 list-decimal space-y-1 text-xs text-slate-600">
          {checklist.map((c) => (<li key={c.key}><span className="font-medium">{c.label}.</span> {c.detail}</li>))}
        </ol>
        {webhookUrl && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-white p-2 text-xs">
            <span className="font-medium text-slate-500">Inbound webhook:</span>
            <code className="flex-1 truncate text-slate-700">{webhookUrl}</code>
            <button onClick={() => { navigator.clipboard.writeText(webhookUrl); toast.success('Copied'); }} className="text-slate-400 hover:text-slate-700"><Copy className="h-3.5 w-3.5" /></button>
          </div>
        )}
      </Card>

      {loading ? <Skeleton className="h-40 rounded-2xl" /> : domains.length === 0 ? (
        <Card><div className="py-8 text-center text-sm text-slate-400">No domains registered yet.</div></Card>
      ) : domains.map((d) => (
        <Card key={d.id}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold" style={{ color: INK }}>{d.domainName}</span>
              <StatusBadge status={d.status} />
              <span className="text-xs uppercase text-slate-400">{d.mailgunRegion}</span>
              {typeof d.mailboxCount === 'number' && <span className="text-xs text-slate-400">· {d.mailboxCount} mailbox(es)</span>}
            </div>
            <button onClick={() => del(d.id)} disabled={busy === d.id} className="text-slate-300 hover:text-red-500"><Trash2 className="h-4 w-4" /></button>
          </div>
          <div className="mt-3 flex flex-wrap gap-4">
            <Flag ok={d.sendingVerified} label="Sending verified" />
            <Flag ok={d.receivingVerified} label="Receiving verified" />
            <Flag ok={d.inboundRouteVerified} label="Inbound route tested" />
            <Flag ok={d.randomProvisioningEnabled} label="Provisioning on" />
          </div>
          {d.inboundTestToken && !d.inboundRouteVerified && (
            <div className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Inbound test pending — send a test email containing token <code className="font-mono">{d.inboundTestToken}</code> to any address on {d.domainName}.</div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={busy === d.id} onClick={() => act(`/api/admin/outreach/domains/${d.id}/verify`, { action: 'set_flags', sendingVerified: !d.sendingVerified }, d.id)}><Send className="mr-1.5 h-3.5 w-3.5" />{d.sendingVerified ? 'Unmark' : 'Mark'} sending</Button>
            <Button size="sm" variant="outline" disabled={busy === d.id} onClick={() => act(`/api/admin/outreach/domains/${d.id}/verify`, { action: 'set_flags', receivingVerified: !d.receivingVerified }, d.id)}><Inbox className="mr-1.5 h-3.5 w-3.5" />{d.receivingVerified ? 'Unmark' : 'Mark'} receiving</Button>
            <Button size="sm" variant="outline" disabled={busy === d.id} onClick={() => act(`/api/admin/outreach/domains/${d.id}/verify`, { action: 'request_inbound_test' }, d.id)}><ShieldCheck className="mr-1.5 h-3.5 w-3.5" />Run inbound test</Button>
            {d.status !== 'active' ? (
              <Button size="sm" style={{ background: ACCENT }} disabled={busy === d.id} onClick={() => act(`/api/admin/outreach/domains/${d.id}/activate`, {}, d.id)}><CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />Activate</Button>
            ) : (
              <Button size="sm" variant="outline" disabled={busy === d.id} onClick={() => act(`/api/admin/outreach/domains/${d.id}/disable`, {}, d.id)}>Disable</Button>
            )}
            {d.status === 'disabled' && (
              <Button size="sm" variant="outline" disabled={busy === d.id} onClick={() => act(`/api/admin/outreach/domains/${d.id}/disable`, { enable: true }, d.id)}>Re-enable</Button>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}

function MailboxesTab() {
  const [rows, setRows] = useState<Mailbox[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const pageSize = 25;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (q) p.set('q', q);
      if (status) p.set('status', status);
      const r = await fetch(`/api/admin/outreach/mailboxes?${p}`);
      const j = await r.json();
      setRows(j.mailboxes || []); setTotal(j.total || 0);
    } catch { toast.error('Failed to load mailboxes'); } finally { setLoading(false); }
  }, [page, q, status]);
  useEffect(() => { load(); }, [load]);

  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input placeholder="Search email or user…" value={q} onChange={(e) => { setPage(1); setQ(e.target.value); }} className="pl-8 w-64" />
        </div>
        <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="pending_domain">Pending (no domain)</option>
          <option value="failed">Failed</option>
          <option value="disabled">Disabled</option>
        </select>
        <Button variant="outline" size="sm" onClick={load}><RefreshCw className="mr-1.5 h-3.5 w-3.5" />Refresh</Button>
        <span className="ml-auto text-xs text-slate-400">{total} mailbox(es)</span>
      </div>

      <Card className="overflow-x-auto p-0">
        {loading ? <div className="p-5"><Skeleton className="h-40" /></div> : rows.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">No mailboxes found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-400">
              <th className="px-4 py-3">Address</th><th className="px-4 py-3">User</th><th className="px-4 py-3">Domain</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Provisioned</th>
            </tr></thead>
            <tbody>
              {rows.map((m) => {
                const clickable = !!m.user?.id;
                const open = () => { if (m.user?.id) window.location.href = `/admin/email/inbox/${m.user.id}`; };
                return (
                  <tr
                    key={m.id}
                    onClick={clickable ? open : undefined}
                    title={clickable ? 'Open inbox' : undefined}
                    className={`border-b border-slate-50 ${clickable ? 'cursor-pointer hover:bg-[#23864f]/[0.05]' : ''}`}
                  >
                    <td className="px-4 py-3 font-medium" style={{ color: INK }}>
                      <span className="inline-flex items-center gap-1.5">
                        {clickable && <Inbox className="h-3.5 w-3.5" style={{ color: ACCENT }} />}
                        {m.emailAddress || <span className="text-slate-400">— pending —</span>}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{m.user?.email || '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{m.domain?.domainName || '—'}</td>
                    <td className="px-4 py-3"><StatusBadge status={m.status} /></td>
                    <td className="px-4 py-3 text-xs text-slate-400">{m.provisionedAt ? new Date(m.provisionedAt).toLocaleDateString() : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      <div className="flex items-center justify-center gap-3">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
        <span className="text-xs text-slate-500">Page {page} of {pages}</span>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}

function ProvisioningTab() {
  const [events, setEvents] = useState<ProvEvent[]>([]);
  const [summary, setSummary] = useState<{ eventType: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/admin/outreach/provisioning');
      const j = await r.json();
      setEvents(j.events || []); setSummary(j.summary || []);
    } catch { toast.error('Failed to load events'); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {summary.map((s) => <span key={s.eventType} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">{s.eventType}: <b>{s.count}</b></span>)}
        </div>
        <Button variant="outline" size="sm" onClick={load}><RefreshCw className="mr-1.5 h-3.5 w-3.5" />Refresh</Button>
      </div>
      <Card className="overflow-x-auto p-0">
        {loading ? <div className="p-5"><Skeleton className="h-40" /></div> : events.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">No provisioning events yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-400">
              <th className="px-4 py-3">When</th><th className="px-4 py-3">Event</th><th className="px-4 py-3">Address</th><th className="px-4 py-3">Domain</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Reason</th>
            </tr></thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id} className="border-b border-slate-50">
                  <td className="px-4 py-3 text-xs text-slate-400">{new Date(e.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3"><span className="font-medium" style={{ color: e.outcome === 'failure' ? '#991b1b' : INK }}>{e.eventType}</span></td>
                  <td className="px-4 py-3 text-slate-600">{e.emailAddress || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{e.selectedDomainName || '—'}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{e.actor}</td>
                  <td className="px-4 py-3 text-xs text-slate-400">{e.reason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

function BackfillTab() {
  const [job, setJob] = useState<BackfillJob>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const runningRef = useRef(false);

  const refresh = useCallback(async () => {
    try { const r = await fetch('/api/admin/outreach/backfill'); const j = await r.json(); setJob(j.job); return j.job as BackfillJob; }
    catch { return null; }
  }, []);
  useEffect(() => { (async () => { await refresh(); setLoading(false); })(); }, [refresh]);

  // Drive the backfill in bounded batches from the client while the job is running.
  const drive = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true; setRunning(true);
    try {
      for (let i = 0; i < 1000; i++) {
        const res = await jpost('/api/admin/outreach/backfill', { action: 'run', batchSize: 25 });
        setJob(res.job);
        if (res.done || !res.job || res.job.status !== 'running') break;
        await new Promise((r) => setTimeout(r, 150));
      }
    } catch (e: any) { toast.error(e.message); } finally { runningRef.current = false; setRunning(false); refresh(); }
  }, [refresh]);

  const action = async (a: string) => {
    try {
      const res = await jpost('/api/admin/outreach/backfill', { action: a });
      if (a === 'retry') { toast.success(`Retried ${res.retry.retried}: ${res.retry.provisioned} provisioned, ${res.retry.stillPending} pending, ${res.retry.stillFailed} failed.`); refresh(); return; }
      setJob(res.job);
      toast.success(`Backfill ${a}`);
      if (a === 'start' || a === 'resume') drive();
    } catch (e: any) { toast.error(e.message); }
  };

  if (loading) return <Skeleton className="h-48 rounded-2xl" />;
  const pct = job && job.totalEligible > 0 ? Math.min(100, Math.round((job.processedCount / job.totalEligible) * 100)) : 0;
  const isRunning = job?.status === 'running' || running;

  return (
    <div className="space-y-4">
      <Card>
        <div className="mb-2 flex items-center justify-between">
          <div className="text-sm font-semibold" style={{ color: INK }}>Existing-user backfill</div>
          {job && <StatusBadge status={job.status} />}
        </div>
        <p className="mb-4 text-xs text-slate-500">Provisions a stable mailbox for every existing eligible user. Idempotent and resumable — safe to re-run. Already-provisioned addresses are never changed.</p>

        {job ? (
          <>
            <div className="mb-1 flex justify-between text-xs text-slate-500"><span>{job.processedCount} / {job.totalEligible} processed</span><span>{pct}%</span></div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: ACCENT }} /></div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div className="rounded-lg bg-green-50 p-2 text-green-700">Provisioned <b className="block text-base">{job.successCount}</b></div>
              <div className="rounded-lg bg-slate-50 p-2 text-slate-600">Skipped <b className="block text-base">{job.skippedCount}</b></div>
              <div className="rounded-lg bg-amber-50 p-2 text-amber-700">Pending <b className="block text-base">{job.pendingCount}</b></div>
              <div className="rounded-lg bg-red-50 p-2 text-red-700">Failed <b className="block text-base">{job.failureCount}</b></div>
            </div>
            {job.lastError && <div className="mt-2 text-xs text-red-500">Last error: {job.lastError}</div>}
          </>
        ) : <div className="text-sm text-slate-400">No backfill has been started yet.</div>}

        <div className="mt-4 flex flex-wrap gap-2">
          {(!job || job.status === 'completed' || job.status === 'idle' || job.status === 'failed') && (
            <Button size="sm" style={{ background: ACCENT }} disabled={running} onClick={() => action('start')}><Play className="mr-1.5 h-3.5 w-3.5" />{job?.status === 'completed' ? 'Restart' : 'Start'} backfill</Button>
          )}
          {job?.status === 'running' && <Button size="sm" variant="outline" onClick={() => action('pause')}><Pause className="mr-1.5 h-3.5 w-3.5" />Pause</Button>}
          {job?.status === 'running' && !running && <Button size="sm" variant="outline" onClick={drive}><Play className="mr-1.5 h-3.5 w-3.5" />Resume driving</Button>}
          {job?.status === 'paused' && <Button size="sm" style={{ background: ACCENT }} onClick={() => action('resume')}><Play className="mr-1.5 h-3.5 w-3.5" />Resume</Button>}
          <Button size="sm" variant="outline" disabled={isRunning} onClick={() => action('retry')}><RotateCw className="mr-1.5 h-3.5 w-3.5" />Retry pending/failed</Button>
          <Button size="sm" variant="outline" onClick={refresh}><RefreshCw className="mr-1.5 h-3.5 w-3.5" />Refresh</Button>
        </div>
      </Card>
    </div>
  );
}
