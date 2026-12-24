'use client';

/**
 * Lead quality KPIs (plan §8), the weekly 50-sample precision audit and the
 * nightly lead top-up control. Rendered inside the enrichment admin card.
 */

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Gauge, ClipboardCheck, Check, X, Sparkles, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface AuditPeriod { sampled: number; right: number; wrong: number; precisionPct: number | null }
export interface AuditStats { week: AuditPeriod; allTime: AuditPeriod; target: number; sampleSize: number }
export interface LeadKpis {
  month: string; searches: number;
  emailFindPct: number | null; phoneFindPct: number | null; phoneFindScope: 'members' | 'pool';
  verifiedEmailPct: number | null; verifiedEmails: number; visibleEmails: number;
  precisionPct: number | null; audit: AuditStats;
  bounce: { sends: number; bounces: number; pct: number | null; target: number; windowDays: number };
  poolReusePct: number | null; spendUsd: number;
  newVerifiedContacts: number; newVerifiedEmails: number; newVerifiedPhones: number; costPerVerifiedUsd: number | null;
  feedback: { accepts: number; rejects: number; members: number; rejectedFacts: number; confirmedFacts: number };
}
export interface TopupReport {
  dryRun: boolean; activeAreas: number; candidates: number; belowGoodEnough: number; selected: number;
  enriched: number; serperSearches: number; emailsAdded: number; phonesAdded: number; addressesAdded: number;
  written: number; searchAvailable: boolean; spendBeforeUsd: number; spendAfterUsd: number; capUsd: number;
}
export interface TopupLastRun { at: string; trigger: string; report: TopupReport }
interface AuditItem {
  entityId: string; field: string; value: string; display: string; label: string; confidence: number;
  sources: string[]; verification: string; name: string; city: string; state: string; website: string | null; npi: string | null;
}

const pct = (v: number | null) => (v === null ? '—' : `${v}%`);
const post = async (body: Record<string, unknown>) => {
  const res = await fetch('/api/admin/enrichment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
};

function Kpi({ label, value, hint, status }: { label: string; value: string; hint?: string; status?: 'good' | 'bad' | null }) {
  const tone = status === 'good' ? 'text-emerald-700' : status === 'bad' ? 'text-amber-700' : 'text-gray-900';
  return (
    <div className="rounded-lg bg-gray-50 p-2.5">
      <div className={`text-lg font-semibold leading-tight ${tone}`}>{value}</div>
      <div className="text-[11px] text-gray-500">{label}</div>
      {hint && <div className="text-[10px] text-gray-400 mt-0.5">{hint}</div>}
    </div>
  );
}

export function LeadQualityPanel({ kpis, lastRun }: { kpis: LeadKpis; lastRun: TopupLastRun | null }) {
  const [audit, setAudit] = useState<AuditStats>(kpis.audit);
  const [items, setItems] = useState<AuditItem[] | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [marking, setMarking] = useState<string | null>(null);
  const [run, setRun] = useState<TopupLastRun | null>(lastRun);
  const [toppingUp, setToppingUp] = useState(false);

  const precision = audit.week.precisionPct;
  const bouncePct = kpis.bounce.pct;

  const loadSample = async () => {
    setLoadingSample(true);
    try {
      const d = await post({ action: 'audit_sample' });
      setItems(d.items ?? []);
      if (!d.items?.length) toast.message('Nothing left to audit: every shown contact has been checked.');
    } catch (err) {
      console.error('[lead-quality] audit sample failed', err);
      toast.error('Could not load the audit sample');
    } finally {
      setLoadingSample(false);
    }
  };

  const mark = async (it: AuditItem, verdict: 'right' | 'wrong') => {
    const id = `${it.entityId}|${it.field}|${it.value}`;
    setMarking(id);
    try {
      const d = await post({ action: 'audit_mark', entityId: it.entityId, field: it.field, value: it.value, verdict });
      if (d.audit) setAudit(d.audit);
      setItems((prev) => (prev ? prev.filter((x) => `${x.entityId}|${x.field}|${x.value}` !== id) : prev));
    } catch (err) {
      console.error('[lead-quality] audit mark failed', err);
      toast.error('Could not save that answer');
    } finally {
      setMarking(null);
    }
  };

  const runTopup = async () => {
    setToppingUp(true);
    try {
      const d = await post({ action: 'run_topup' });
      const r: TopupReport = d.report;
      if (d.lastRun) setRun(d.lastRun);
      toast.success(r.activeAreas === 0
        ? 'No member searches in the last 30 days, so there was nothing to top up.'
        : `Top-up done: ${r.enriched} leads worked on, ${r.emailsAdded} emails, ${r.phonesAdded} phones and ${r.addressesAdded} addresses added, ${r.serperSearches} web searches.`);
    } catch (err) {
      console.error('[lead-quality] top-up failed', err);
      toast.error('The top-up failed. Please try again.');
    } finally {
      setToppingUp(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* KPIs */}
      <div>
        <div className="text-xs font-medium text-gray-700 flex items-center gap-1.5 mb-1">
          <Gauge className="h-3.5 w-3.5 text-[#23864f]" /> Lead quality KPIs ({kpis.month})
        </div>
        <p className="text-[11px] text-gray-500 mb-2">Find rates use what members were shown in Discover this month ({kpis.searches} searches). Verified, bounce and cost use the shared lead facts and outreach history.</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Kpi label="Email find rate" value={pct(kpis.emailFindPct)} hint="shown leads with an email" />
          <Kpi label="Phone find rate (75+)" value={pct(kpis.phoneFindPct)} hint={kpis.phoneFindScope === 'members' ? 'shown leads with a strong phone' : 'whole pool, until new searches log it'} />
          <Kpi label="Verified email rate" value={pct(kpis.verifiedEmailPct)} hint={`${kpis.verifiedEmails} of ${kpis.visibleEmails} shown emails`} />
          <Kpi label="Precision (7 days)" value={pct(precision)} hint={`target ${audit.target}%+ · ${audit.week.sampled} audited`} status={precision === null ? null : precision >= audit.target ? 'good' : 'bad'} />
          <Kpi label="Bounce rate (30 days)" value={pct(bouncePct)} hint={`target under ${kpis.bounce.target}% · ${kpis.bounce.bounces}/${kpis.bounce.sends} sends`} status={bouncePct === null ? null : bouncePct < kpis.bounce.target ? 'good' : 'bad'} />
          <Kpi label="Pool reuse" value={pct(kpis.poolReusePct)} hint="results served from the pool" />
          <Kpi label="Cost per verified contact" value={kpis.costPerVerifiedUsd === null ? '—' : `$${kpis.costPerVerifiedUsd.toFixed(3)}`} hint={`$${kpis.spendUsd.toFixed(2)} ÷ ${kpis.newVerifiedContacts} new verified`} />
          <Kpi label="Member feedback" value={`${kpis.feedback.accepts} / ${kpis.feedback.rejects}`} hint={`accepted / rejected · ${kpis.feedback.rejectedFacts} blocked by 2+ members`} />
        </div>
      </div>

      {/* Precision audit */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <div className="text-xs font-medium text-gray-700 flex items-center gap-1.5">
            <ClipboardCheck className="h-3.5 w-3.5 text-[#23864f]" /> Weekly precision audit
          </div>
          <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={loadSample} disabled={loadingSample}>
            <RefreshCw className={`h-3 w-3 ${loadingSample ? 'animate-spin' : ''}`} /> {items ? 'Load a new sample' : `Load ${audit.sampleSize} to check`}
          </Button>
        </div>
        <p className="text-[11px] text-gray-500 mb-2">
          Check a random sample of emails and phones members can see. Mark each one right or wrong (open the website or call to confirm). This week: {audit.week.right} right, {audit.week.wrong} wrong. All time: {pct(audit.allTime.precisionPct)} of {audit.allTime.sampled}.
        </p>
        {items && items.length > 0 && (
          <div className="max-h-80 overflow-y-auto rounded-lg border border-gray-100 divide-y divide-gray-100">
            {items.map((it) => {
              const id = `${it.entityId}|${it.field}|${it.value}`;
              return (
                <div key={id} className="flex flex-wrap items-center justify-between gap-2 p-2.5">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-gray-900 truncate">{it.display || it.value}</div>
                    <div className="text-[11px] text-gray-500 truncate">
                      {it.field} · {it.name}{it.city ? ` · ${it.city}, ${it.state}` : ''} · {it.confidence} confidence · {it.sources.join(', ') || 'unknown source'}
                      {it.website && <> · <a href={it.website} target="_blank" rel="noopener noreferrer" className="underline">website</a></>}
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <Button size="sm" variant="outline" className="h-7 gap-1 text-xs text-emerald-700" disabled={marking === id} onClick={() => mark(it, 'right')}>
                      <Check className="h-3 w-3" /> Right
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 gap-1 text-xs text-red-600" disabled={marking === id} onClick={() => mark(it, 'wrong')}>
                      <X className="h-3 w-3" /> Wrong
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {items && items.length === 0 && <p className="text-xs text-gray-500 rounded-lg bg-gray-50 p-3">Sample finished. Load a new one any time.</p>}
      </div>

      {/* Nightly top-up */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <div className="text-xs font-medium text-gray-700 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#23864f]" /> Nightly lead top-up
          </div>
          <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={runTopup} disabled={toppingUp}>
            <RefreshCw className={`h-3 w-3 ${toppingUp ? 'animate-spin' : ''}`} /> {toppingUp ? 'Running…' : 'Run top-up now'}
          </Button>
        </div>
        <p className="text-[11px] text-gray-500 mb-2">Each night, leads in areas members searched in the last 30 days that still lack a strong email (80+) or phone (75+) get a website crawl and one web search, within the monthly cap. Leads enriched in the last 30 days are skipped.</p>
        {run ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Kpi label="Last run" value={new Date(run.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })} hint={run.trigger === 'admin' ? 'run by an admin' : run.trigger === 'scheduler' ? 'scheduled' : 'manual run'} />
            <Kpi label="Leads worked on" value={`${run.report.enriched} / ${run.report.belowGoodEnough}`} hint={`below "good enough" in ${run.report.activeAreas} areas`} />
            <Kpi label="Emails / phones / addresses" value={`${run.report.emailsAdded} / ${run.report.phonesAdded} / ${run.report.addressesAdded}`} />
            <Kpi label="Web searches" value={String(run.report.serperSearches)} hint={`$${run.report.spendAfterUsd.toFixed(2)} of $${run.report.capUsd} used`} />
          </div>
        ) : (
          <p className="text-xs text-gray-500 rounded-lg bg-gray-50 p-3">Has not run yet.</p>
        )}
      </div>
    </div>
  );
}
