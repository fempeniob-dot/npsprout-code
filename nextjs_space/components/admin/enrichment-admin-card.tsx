'use client';

/**
 * Admin card for the contact-details (enrichment) feature: on/off switches,
 * monthly spend cap + warning threshold, this month's spend vs cap, queue
 * counts and results (this month / all time).
 */

import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Progress } from '@/components/ui/progress';
import { Search, Save, RefreshCw, AlertTriangle, CheckCircle2, XCircle, Network, MailCheck, Ban, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { LeadQualityPanel, type LeadKpis, type TopupLastRun } from './lead-quality-panel';

interface Settings { enabled: boolean; monthlyCapUsd: number; autoNewContacts: boolean; warnAtPct: number; endatoCapUsd?: number }
interface Results {
  runsDone: number; runsPartial: number; runsFailed: number; runsSkipped: number;
  contactsChecked: number; contactsWithWebsite: number;
  emailsFound: number; contactsWithEmailFound: number; personalEmailsFound: number; emailsAutoFilled: number;
  suggestionsAccepted: number; suggestionsRejected: number; waitingForReview: number;
  acceptanceRatePct: number | null; searches: number; costUsd: number;
}
interface DiscoverBaseline {
  searches: number; providersReturned: number; avgPerSearch: number;
  withEmailPct: number | null; withPhonePct: number | null; withAddressPct: number | null;
  emailsFound: number; preEnriched: number; serperSearches: number; phonesAdded: number; addressesAdded: number;
  hiddenLowConfidence: number; servedFromCachePct: number | null; since: string | null;
}
interface GraphStats {
  poolRows: number; rowsWithFacts: number; identities: number; facts: number;
  factsByField: Record<string, number>; visibleContacts: number;
  mergedRows: number; groups: number; worksAt: number; conflicts: number;
}
interface RebuildStats { rows: number; identities: number; factsCreated: number; factsUpdated: number; merges: number; worksAt: number; conflicts: number; filled: number }
interface VerificationStats {
  reacher: boolean; emails: number; byStatus: Record<string, number>; due: number;
  inferred: number; inferredConfirmed: number; globalSuppressions: number;
}
interface Snapshot {
  settings: Settings;
  webSearchAvailable: boolean;
  spend: { month: string; searches: number; costUsd: number; capUsedPct: number; costPerSearchUsd: number; overWarning: boolean; creditsLeft?: number; remainingUsd?: number };
  counts: { queued: number; waitingForTomorrow: number; running: number; doneLast24h: number; failedLast24h: number };
  results: { thisMonth: Results; allTime: Results };
  discover?: { thisMonth: DiscoverBaseline; allTime: DiscoverBaseline };
  graph?: GraphStats;
  verification?: VerificationStats;
  kpis?: LeadKpis;
  topup?: { lastRun: TopupLastRun | null };
}

const money = (n: number) => `$${n.toFixed(2)}`;

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-gray-50 p-2.5">
      <div className="text-lg font-semibold text-gray-900 leading-tight">{value}</div>
      <div className="text-[11px] text-gray-500">{label}</div>
    </div>
  );
}

function ResultsGrid({ r }: { r: Results }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      <Stat label="Contacts checked" value={r.contactsChecked} />
      <Stat label="With a website found" value={r.contactsWithWebsite} />
      <Stat label="Emails found" value={r.emailsFound} />
      <Stat label="Personal emails" value={r.personalEmailsFound} />
      <Stat label="Emails auto-filled" value={r.emailsAutoFilled} />
      <Stat label="Accepted / rejected" value={`${r.suggestionsAccepted} / ${r.suggestionsRejected}`} />
      <Stat label="Acceptance rate" value={r.acceptanceRatePct === null ? '—' : `${r.acceptanceRatePct}%`} />
      <Stat label="Waiting for review" value={r.waitingForReview} />
      <Stat label="Finished / partial" value={`${r.runsDone} / ${r.runsPartial}`} />
      <Stat label="Failed / skipped" value={`${r.runsFailed} / ${r.runsSkipped}`} />
      <Stat label="Web searches" value={r.searches} />
      <Stat label="Search cost" value={money(r.costUsd)} />
    </div>
  );
}

const pctLabel = (v: number | null) => (v === null ? '—' : `${v}%`);

function DiscoverGrid({ d }: { d: DiscoverBaseline }) {
  if (d.searches === 0) {
    return <p className="text-xs text-gray-500 rounded-lg bg-gray-50 p-3">No Discover searches recorded in this period yet. Coverage is logged from each new member search.</p>;
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      <Stat label="Discover searches" value={d.searches} />
      <Stat label="Providers shown" value={`${d.providersReturned} (avg ${d.avgPerSearch})`} />
      <Stat label="With an email" value={pctLabel(d.withEmailPct)} />
      <Stat label="With a phone" value={pctLabel(d.withPhonePct)} />
      <Stat label="With an address" value={pctLabel(d.withAddressPct)} />
      <Stat label="Emails found" value={d.emailsFound} />
      <Stat label="Pre-enriched" value={d.preEnriched} />
      <Stat label="Web searches used" value={d.serperSearches} />
      <Stat label="Phones added" value={d.phonesAdded} />
      <Stat label="Addresses added" value={d.addressesAdded} />
      <Stat label="Held back (<60 confidence)" value={d.hiddenLowConfidence} />
      <Stat label="Served from cache" value={pctLabel(d.servedFromCachePct)} />
    </div>
  );
}

function GraphGrid({ g }: { g: GraphStats }) {
  const f = (k: string) => g.factsByField[k] ?? 0;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      <Stat label="Leads in pool" value={g.poolRows} />
      <Stat label="Leads with contact facts" value={g.rowsWithFacts} />
      <Stat label="Emails / phones" value={`${f('email')} / ${f('phone')}`} />
      <Stat label="Addresses / websites" value={`${f('address')} / ${f('website')}`} />
      <Stat label="Shown to members (60+)" value={g.visibleContacts} />
      <Stat label="Identity keys" value={g.identities} />
      <Stat label="Merged duplicates (groups)" value={`${g.mergedRows} (${g.groups})`} />
      <Stat label="Clinician → practice links" value={g.worksAt} />
      {g.conflicts > 0 && <Stat label="Unclear matches (kept apart)" value={g.conflicts} />}
    </div>
  );
}

function VerificationGrid({ v }: { v: VerificationStats }) {
  const n = (k: string) => v.byStatus[k] ?? 0;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      <Stat label="Lead emails" value={v.emails} />
      <Stat label="Mailbox confirmed / risky" value={`${n('safe')} / ${n('risky')}`} />
      <Stat label="Domain takes mail" value={n('mx_ok')} />
      <Stat label="Not checked yet" value={n('unchecked') + n('unknown')} />
      <Stat label="Undeliverable" value={n('invalid') + n('no_mx')} />
      <Stat label="Bounced / complained" value={`${n('bounced')} / ${n('complained')}`} />
      <Stat label="Do-not-email (global)" value={`${n('suppressed')} (${v.globalSuppressions} on list)`} />
      <Stat label="Guessed (confirmed)" value={`${v.inferred} (${v.inferredConfirmed})`} />
      <Stat label="Due for a check" value={v.due} />
    </div>
  );
}

export function EnrichmentAdminCard() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cap, setCap] = useState('25');
  const [warn, setWarn] = useState('80');
  const [endatoCap, setEndatoCap] = useState('25');
  const [period, setPeriod] = useState<'thisMonth' | 'allTime'>('thisMonth');
  const [rebuilding, setRebuilding] = useState(false);
  const [busy, setBusy] = useState<null | 'verify_emails' | 'infer_patterns' | 'sync_suppressions'>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/enrichment', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d: Snapshot = await res.json();
      setSnap(d);
      setCap(String(d.settings.monthlyCapUsd));
      setWarn(String(d.settings.warnAtPct));
      setEndatoCap(String(d.settings.endatoCapUsd ?? 25));
    } catch (err) {
      console.error('[enrichment-admin] load failed', err);
      toast.error('Could not load contact-details settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (patch: Partial<Settings>) => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/enrichment', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(body?.error || 'Failed to save'); return; }
      setSnap(body);
      setCap(String(body.settings.monthlyCapUsd));
      setWarn(String(body.settings.warnAtPct));
      setEndatoCap(String(body.settings.endatoCapUsd ?? 25));
      toast.success('Setting saved');
    } catch (err) {
      console.error('[enrichment-admin] save failed', err);
      toast.error('Error saving');
    } finally {
      setSaving(false);
    }
  };

  const rebuildGraph = async () => {
    setRebuilding(true);
    const total: RebuildStats = { rows: 0, identities: 0, factsCreated: 0, factsUpdated: 0, merges: 0, worksAt: 0, conflicts: 0, filled: 0 };
    let cursor: string | null = null;
    try {
      for (let slice = 0; slice < 40; slice++) {
        const res = await fetch('/api/admin/enrichment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'rebuild_graph', cursor }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) { toast.error(body?.error || 'Rebuild failed'); return; }
        const s = body.result?.stats as RebuildStats | undefined;
        if (s) (Object.keys(total) as (keyof RebuildStats)[]).forEach((k) => { total[k] += s[k] ?? 0; });
        if (body.result?.done) {
          if (body.graph) setSnap((prev) => (prev ? { ...prev, graph: body.graph } : prev));
          toast.success(`Graph rebuilt: ${total.rows} leads checked, ${total.factsCreated} new facts, ${total.merges} duplicates merged, ${total.worksAt} practice links`);
          return;
        }
        cursor = body.result?.cursor ?? null;
        if (!cursor) break;
      }
      toast.message('Rebuild paused partway — run it again to continue');
    } catch (err) {
      console.error('[enrichment-admin] rebuild graph failed', err);
      toast.error('Error rebuilding the identity graph');
    } finally {
      setRebuilding(false);
    }
  };

  const verifyEmails = async () => {
    setBusy('verify_emails');
    const total = { checked: 0, safe: 0, risky: 0, invalid: 0, noMx: 0, mxOk: 0, inferred: 0, unknown: 0 };
    let cursor: string | null = null;
    try {
      for (let slice = 0; slice < 40; slice++) {
        const res = await fetch('/api/admin/enrichment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'verify_emails', cursor }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) { toast.error(body?.error || 'Email check failed'); return; }
        const r = body.result ?? {};
        (Object.keys(total) as (keyof typeof total)[]).forEach((k) => { total[k] += Number(r[k] ?? 0); });
        if (r.done) {
          if (body.verification) setSnap((prev) => (prev ? { ...prev, verification: body.verification } : prev));
          toast.success(`Checked ${total.checked} emails: ${total.safe + total.mxOk} look deliverable, ${total.invalid + total.noMx} undeliverable, ${total.unknown} could not be checked`);
          return;
        }
        cursor = r.cursor ?? null;
      }
      toast.message('Check paused partway — run it again to continue');
    } catch (err) {
      console.error('[enrichment-admin] verify emails failed', err);
      toast.error('Error checking emails');
    } finally {
      setBusy(null);
    }
  };

  const runSimple = async (action: 'infer_patterns' | 'sync_suppressions') => {
    setBusy(action);
    try {
      const res = await fetch('/api/admin/enrichment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(body?.error || 'Action failed'); return; }
      if (body.verification) setSnap((prev) => (prev ? { ...prev, verification: body.verification } : prev));
      const r = body.result ?? {};
      toast.success(action === 'infer_patterns'
        ? `Found ${r.patterns ?? 0} practice email patterns and guessed ${r.inferred ?? 0} clinician emails (hidden until confirmed)`
        : `Applied ${r.suppressions ?? 0} do-not-email entries and ${r.bounces ?? 0} bounces to ${r.updated ?? 0} lead emails`);
    } catch (err) {
      console.error('[enrichment-admin] action failed', action, err);
      toast.error('Action failed');
    } finally {
      setBusy(null);
    }
  };

  const saveNumbers = () => {
    const capNum = Number(cap);
    const warnNum = Number(warn);
    if (!Number.isFinite(capNum) || capNum < 0) { toast.error('Cap must be 0 or more'); return; }
    if (!Number.isFinite(warnNum) || warnNum < 1 || warnNum > 100) { toast.error('Warn % must be between 1 and 100'); return; }
    const endatoNum = Number(endatoCap);
    if (!Number.isFinite(endatoNum) || endatoNum < 1) { toast.error('Endato cap must be 1 or more'); return; }
    save({ monthlyCapUsd: capNum, warnAtPct: warnNum, endatoCapUsd: endatoNum });
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Search className="h-4 w-4 text-[#23864f]" /> Find Contact Details (enrichment)
          </CardTitle>
          <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs" onClick={load} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
        <p className="text-xs text-gray-500">Looks up emails, phones, websites, addresses and NPI numbers for members&apos; referral contacts.</p>
      </CardHeader>
      <CardContent className="space-y-5">
        {loading && !snap ? (
          <div className="py-6 text-center text-sm text-gray-400">Loading…</div>
        ) : !snap ? (
          <div className="py-6 text-center text-sm text-gray-400">Failed to load</div>
        ) : (
          <>
            {/* Switches */}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 p-3 cursor-pointer">
                <div>
                  <div className="text-sm font-medium">Feature on</div>
                  <div className="text-xs text-gray-500">Members can run &ldquo;Find contact details&rdquo;.</div>
                </div>
                <Switch checked={snap.settings.enabled} disabled={saving} onCheckedChange={(v) => save({ enabled: v })} />
              </label>
              <label className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 p-3 cursor-pointer">
                <div>
                  <div className="text-sm font-medium">Auto-search new contacts</div>
                  <div className="text-xs text-gray-500">Newly added contacts are searched automatically.</div>
                </div>
                <Switch checked={snap.settings.autoNewContacts} disabled={saving} onCheckedChange={(v) => save({ autoNewContacts: v })} />
              </label>
            </div>

            {/* Web search status */}
            <div className="flex items-center gap-2 rounded-lg bg-gray-50 p-3">
              {snap.webSearchAvailable
                ? <CheckCircle2 className="h-4 w-4 text-green-500" />
                : <XCircle className="h-4 w-4 text-red-400" />}
              <div>
                <div className="text-sm font-medium">Web search (Serper)</div>
                <div className="text-xs text-gray-500">
                  {snap.webSearchAvailable
                    ? `Connected · about ${money(snap.spend.costPerSearchUsd)} per search`
                    : 'Not configured — only saved websites and the NPI Registry are checked until the key is added.'}
                </div>
              </div>
            </div>

            {/* Cap + spend */}
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] items-end">
                <div>
                  <label className="text-xs text-gray-500">Monthly search spend cap (USD)</label>
                  <Input type="number" min={0} step="1" value={cap} onChange={(e) => setCap(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Warn at % of cap</label>
                  <Input type="number" min={1} max={100} step="1" value={warn} onChange={(e) => setWarn(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Endato monthly cap (USD)</label>
                  <Input type="number" min={1} step="1" value={endatoCap} onChange={(e) => setEndatoCap(e.target.value)} className="mt-1" />
                </div>
                <Button size="sm" className="gap-1 bg-[#23864f] hover:bg-[#1c6d41] text-white" onClick={saveNumbers} disabled={saving}>
                  <Save className="h-3.5 w-3.5" /> Save
                </Button>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                  <span>Spent in {snap.spend.month}: <strong>{money(snap.spend.costUsd)}</strong> of {money(snap.settings.monthlyCapUsd)} · {snap.spend.searches} searches</span>
                  <span>{Math.min(100, snap.spend.capUsedPct)}%</span>
                </div>
                <Progress value={Math.min(100, snap.spend.capUsedPct)} className="h-2" />
                {typeof snap.spend.creditsLeft === 'number' && (
                  <p className="mt-1.5 text-xs text-gray-600">
                    Credits left this month: <strong>{snap.spend.creditsLeft.toLocaleString('en-US')}</strong> searches (~{money(snap.spend.remainingUsd ?? 0)}). Admins get one email at {snap.settings.warnAtPct}% and one at 100% each month.
                  </p>
                )}
                {snap.spend.overWarning && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5" /> Past the {snap.settings.warnAtPct}% warning line. Web search stops at the cap; website and NPI checks keep running.
                  </p>
                )}
              </div>
            </div>

            {/* Queue */}
            <div>
              <div className="text-xs font-medium text-gray-700 mb-2">Queue (all members)</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <Stat label="Running" value={snap.counts.running} />
                <Stat label="Waiting" value={snap.counts.queued} />
                <Stat label="Waiting for tomorrow" value={snap.counts.waitingForTomorrow} />
                <Stat label="Done (24h)" value={snap.counts.doneLast24h} />
                <Stat label="Failed (24h)" value={snap.counts.failedLast24h} />
              </div>
            </div>

            {/* Results */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-medium text-gray-700">Results</div>
                <div className="flex rounded-lg bg-gray-100 p-0.5">
                  {(['thisMonth', 'allTime'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      className={`px-2.5 py-1 text-xs rounded-md ${period === p ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'}`}
                    >
                      {p === 'thisMonth' ? 'This month' : 'All time'}
                    </button>
                  ))}
                </div>
              </div>
              <ResultsGrid r={snap.results[period]} />
            </div>

            {/* Discover coverage baseline */}
            {snap.discover && (
              <div>
                <div className="text-xs font-medium text-gray-700">Discover coverage (baseline · {period === 'thisMonth' ? 'this month' : 'all time'})</div>
                <p className="text-[11px] text-gray-500 mb-2">Share of providers shown to members in My Referral Network Discover that came back with each contact detail. Held-back values stay in the lead pool.</p>
                <DiscoverGrid d={snap.discover[period]} />
              </div>
            )}

            {snap.kpis && <LeadQualityPanel kpis={snap.kpis} lastRun={snap.topup?.lastRun ?? null} />}

            {/* Identity graph */}
            {snap.graph && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="text-xs font-medium text-gray-700 flex items-center gap-1.5">
                    <Network className="h-3.5 w-3.5 text-[#23864f]" /> Lead identity graph
                  </div>
                  <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={rebuildGraph} disabled={rebuilding}>
                    <RefreshCw className={`h-3 w-3 ${rebuilding ? 'animate-spin' : ''}`} /> {rebuilding ? 'Rebuilding…' : 'Rebuild graph'}
                  </Button>
                </div>
                <p className="text-[11px] text-gray-500 mb-2">Every email, phone, address and website ever found for a lead is kept as a graded fact. Duplicate records of the same clinician or practice are linked, so Discover shows the combined details. Nothing stored is overwritten.</p>
                <GraphGrid g={snap.graph} />
              </div>
            )}

            {/* Email verification */}
            {snap.verification && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <div className="text-xs font-medium text-gray-700 flex items-center gap-1.5">
                    <MailCheck className="h-3.5 w-3.5 text-[#23864f]" /> Email verification
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => runSimple('sync_suppressions')} disabled={busy !== null}>
                      <Ban className="h-3 w-3" /> {busy === 'sync_suppressions' ? 'Applying…' : 'Apply bounces'}
                    </Button>
                    <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => runSimple('infer_patterns')} disabled={busy !== null}>
                      <Wand2 className="h-3 w-3" /> {busy === 'infer_patterns' ? 'Guessing…' : 'Guess from patterns'}
                    </Button>
                    <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={verifyEmails} disabled={busy !== null}>
                      <RefreshCw className={`h-3 w-3 ${busy === 'verify_emails' ? 'animate-spin' : ''}`} /> {busy === 'verify_emails' ? 'Checking…' : 'Check emails'}
                    </Button>
                  </div>
                </div>
                <p className="text-[11px] text-gray-500 mb-2">
                  Every lead email is checked for a valid format and a working mail server{snap.verification.reacher ? ', then the mailbox itself (catch-all domains count as risky)' : ''}. Bounces and spam complaints block the address everywhere. Guessed emails stay hidden from members until a mailbox check confirms them. Outreach re-checks an address before sending if it was not checked in the last 30 days.
                </p>
                <VerificationGrid v={snap.verification} />
                <p className="mt-1.5 text-[11px] text-gray-500">
                  {snap.verification.reacher
                    ? 'Mailbox checks (Reacher) are on.'
                    : 'Mailbox checks (Reacher) are off: only format and mail-server checks run. Set REACHER_URL to turn on mailbox checks.'}
                </p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
