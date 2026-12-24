'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { refreshJourney } from '@/hooks/use-feature-access';
import {
  ListChecks, Search, Copy, Check, ExternalLink, Lock, Sparkles, Shield, Clock, ArrowRight,
  RefreshCw, MousePointerClick, Users, ChevronRight, AlertTriangle, Loader2, Info, X, Pencil,
} from 'lucide-react';
import { ToolHeader } from '@/components/tool-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { PLAN_LABELS, LISTINGS_PLAN_SUMMARY, type Plan } from '@/lib/listings/registry';
import type { ResolvedField, CopyPack } from '@/lib/listings/copy-pack';
import { IntakeForm, HandledTracker } from '@/components/listings/done-for-you';

// ---------------------------------------------------------------------------
// Types (mirror of buildListingsState output)
// ---------------------------------------------------------------------------
interface PubState {
  slug: string; name: string; short?: string; tier: 'A' | 'B' | 'C'; wave: 1 | 2; lane: 'self' | 'assisted' | 'both'; minPlan: Plan;
  claimUrl: string; claimLabel: string; cost: string; estMinutes: number; trafficWeight: number; telehealthOk: boolean;
  why: string; caution?: string; steps: string[]; acceptsLink: boolean; tosNote?: string;
  status: string; profileUrl: string | null; npNote: string | null; assistNotes: string | null;
  markedLiveAt: string | null; assistRequestedAt: string | null; lastAuditFound: boolean | null;
  history: HistoryEvent[];
  canSelfServe: boolean; canRequestAssist: boolean; trackedLink: string; fields: ResolvedField[]; clicks: number; patients: number;
}
interface HistoryEvent { id: string; kind: string; fromStatus: string | null; toStatus: string | null; actorType: string; note: string | null; createdAt: string }
interface AuditHit { publisher: string; found: boolean; url?: string; title?: string }
interface AuditResult { at?: string; score: number; hits: AuditHit[]; ownSiteFound?: boolean; ownSiteUrl?: string; otherMentions?: { title: string; url: string }[]; queries: number }
interface ListingsState {
  plan: Plan; slug: string;
  profile: { practiceName: string; phone: string; website: string; insurancePanels: string[]; displayName: string; credential: string; states: string[]; specialties: string[]; bio?: string | null; bookingLink?: string | null;
    intakeAt?: string | null; intakeNote?: string | null; npi?: string | null; city?: string | null; feeModels?: string[]; yearsExperience?: number | null; tagline?: string | null };
  profileComplete: boolean; pack: CopyPack | null; packStale: boolean; packVersion: number;
  publishers: PubState[];
  summary: { live: number; total: number; coverage: number; clicks: number; patients: number; included: number; handled: number; needsNp: number; locked: number };
  lastAudit: { at: string; score: number; results: AuditResult } | null;
  searchConfigured: boolean;
}

const NAVY = '#23864f';

const STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  not_started: { label: 'Not listed yet', tone: 'bg-[#f6f3ee] text-[#181e25]/70' },
  in_progress: { label: 'In progress', tone: 'bg-[#23864f]/8 text-[#23864f]' },
  assist_requested: { label: 'Requested · we’re on it', tone: 'bg-[#23864f]/8 text-[#23864f]' },
  assist_in_progress: { label: 'Our team is working on it', tone: 'bg-[#23864f]/12 text-[#23864f]' },
  submitted: { label: 'Submitted — awaiting directory', tone: 'bg-amber-50 text-amber-800' },
  needs_np_action: { label: 'Needs something from you', tone: 'bg-amber-50 text-amber-800' },
  live: { label: 'Live', tone: 'bg-[#23864f] text-white' },
  paused: { label: 'Paused', tone: 'bg-[#f6f3ee] text-[#181e25]/60' },
};

function fmtDate(d?: string | null) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------
function describeHistory(e: HistoryEvent): string {
  if (e.kind === 'requested') return e.actorType === 'np' ? 'You asked our team to handle this listing' : 'Our team queued this listing';
  if (e.kind === 'cancelled') return 'Request withdrawn';
  if (e.kind === 'np_update') return 'Update from our team';
  if (e.kind === 'live_url') return 'Profile link added';
  if (e.kind === 'status' && e.toStatus) return STATUS_LABEL[e.toStatus]?.label || e.toStatus.replace(/_/g, ' ');
  return e.kind.replace(/_/g, ' ');
}

/** Member-facing history of a request (§3.1): what our team did and when. Internal rep notes are never included. */
function History({ events }: { events: HistoryEvent[] }) {
  const [open, setOpen] = useState(false);
  if (!events.length) return null;
  const shown = open ? events : events.slice(0, 3);
  return (
    <section className="rounded-2xl border border-[#181e25]/10 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#23864f]"><Clock className="h-3.5 w-3.5" /> History</div>
        {events.length > 3 && (
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="min-h-[44px] px-2 text-xs text-[#181e25]/60 underline-offset-2 hover:underline">
            {open ? 'Show less' : `Show all ${events.length}`}
          </button>
        )}
      </div>
      <ol className="mt-3 space-y-3 border-l border-[#181e25]/10 pl-4">
        {shown.map((e) => (
          <li key={e.id} className="relative text-sm">
            <span className={cn('absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white', e.actorType === 'np' ? 'bg-amber-400' : e.toStatus === 'live' ? 'bg-emerald-500' : 'bg-[#23864f]')} />
            <div className="font-medium text-[#181e25]">{describeHistory(e)}</div>
            {e.note && (e.kind === 'np_update' || e.kind === 'requested') && <p className="mt-0.5 whitespace-pre-wrap text-xs text-[#181e25]/70">“{e.note}”</p>}
            <div className="mt-0.5 text-[11px] text-[#181e25]/45">{fmtDate(e.createdAt)}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function StatusChip({ status }: { status: string }) {
  const s = STATUS_LABEL[status] || STATUS_LABEL.not_started;
  return <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-wide', s.tone)}>{s.label}</span>;
}

function CopyButton({ value, label }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button" size="sm" variant="outline"
      className="h-8 gap-1.5 border-[#181e25]/15 text-xs"
      onClick={async () => {
        try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); }
        catch { toast.error('Could not copy — select the text and copy manually.'); }
      }}
    >
      {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {done ? 'Copied' : (label || 'Copy')}
    </Button>
  );
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-2xl border border-[#181e25]/10 bg-white p-4 sm:p-5">
      <div className="text-[11px] uppercase tracking-[0.14em] text-[#181e25]/55">{label}</div>
      <div className="mt-1.5 text-2xl font-semibold tracking-tight text-[#181e25] sm:text-3xl">{value}</div>
      {sub && <div className="mt-1 text-xs text-[#181e25]/60">{sub}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
export function ListingsClient() {
  const [state, setState] = useState<ListingsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [generating, setGenerating] = useState(false);
  const [packOpen, setPackOpen] = useState(false);
  const [workbench, setWorkbench] = useState(false);
  const [editingIntake, setEditingIntake] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/listings', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Failed to load');
      setState(j);
      if (j.lastAudit) setAudit({ ...(j.lastAudit.results as AuditResult), at: j.lastAudit.at });
      setError(null);
    } catch (e: any) {
      console.error('[listings] load failed', e);
      setError(e.message);
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const runAudit = async () => {
    setAuditing(true);
    try {
      const r = await fetch('/api/listings/audit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Audit failed');
      setAudit(j);
      toast.success(`Audit done — ${j.hits.filter((h: AuditHit) => h.found).length} of ${j.hits.length} directories already show you.`);
      await load();
    } catch (e: any) { toast.error(e.message); }
    finally { setAuditing(false); }
  };

  const generatePack = async (force = false) => {
    setGenerating(true);
    try {
      const r = await fetch('/api/listings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'generate-pack', force }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Could not write your copy');
      toast.success(force ? 'Copy rewritten from your latest profile.' : 'Your copy pack is ready.');
      await load();
    } catch (e: any) { toast.error(e.message); }
    finally { setGenerating(false); }
  };

  const groups = useMemo(() => {
    if (!state) return null;
    const pubs = state.publishers;
    return {
      quick: pubs.filter((p) => p.lane === 'self' && p.estMinutes <= 20),
      afternoon: pubs.filter((p) => (p.lane === 'both') || (p.lane === 'self' && p.estMinutes > 20)),
      handled: pubs.filter((p) => p.lane === 'assisted'),
    };
  }, [state]);

  const selected = state?.publishers.find((p) => p.slug === open) || null;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 pb-16 sm:px-6">
      <ToolHeader
        title="Directory Listings"
        description="Tell us about your practice once. We write, claim and publish every directory in your plan — in your name — and show you which ones send patients."
        icon={ListChecks}
        tourId="listings"
        feature="listings"
        learnHref="/learning"
      />

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
      )}
      {error && !loading && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error} <button className="ml-2 underline" onClick={load}>Retry</button></div>
      )}

      {state && groups && !state.profile.intakeAt && !workbench && !editingIntake && (
        <>
          <IntakeForm
            defaults={{
              practiceName: state.profile.practiceName, npi: state.profile.npi, phone: state.profile.phone, website: state.profile.website,
              bookingLink: state.profile.bookingLink, states: state.profile.states, city: state.profile.city, specialties: state.profile.specialties,
              insurancePanels: state.profile.insurancePanels, feeModels: state.profile.feeModels, yearsExperience: state.profile.yearsExperience,
              bio: state.profile.bio, tagline: state.profile.tagline, intakeNote: state.profile.intakeNote,
              displayName: state.profile.displayName, credential: state.profile.credential,
            }}
            plan={state.plan} includedCount={state.summary.included} totalCount={state.summary.total}
            onDone={async () => { await load(); }}
          />
          <p className="text-center text-sm text-[#181e25]/55">
            Prefer to do it yourself?{' '}
            <button onClick={() => setWorkbench(true)} className="text-[#23864f] underline-offset-2 hover:underline">Open the workbench</button>
            {' '}— your copy pack, step-by-step guides and the visibility audit.
          </p>
        </>
      )}

      {state && groups && editingIntake && (
        <>
          <IntakeForm
            editing
            defaults={{
              practiceName: state.profile.practiceName, npi: state.profile.npi, phone: state.profile.phone, website: state.profile.website,
              bookingLink: state.profile.bookingLink, states: state.profile.states, city: state.profile.city, specialties: state.profile.specialties,
              insurancePanels: state.profile.insurancePanels, feeModels: state.profile.feeModels, yearsExperience: state.profile.yearsExperience,
              bio: state.profile.bio, tagline: state.profile.tagline, intakeNote: state.profile.intakeNote,
              displayName: state.profile.displayName, credential: state.profile.credential,
            }}
            plan={state.plan} includedCount={state.summary.included} totalCount={state.summary.total}
            onDone={async () => { setEditingIntake(false); await load(); }}
          />
          <p className="text-center text-sm">
            <button onClick={() => setEditingIntake(false)} className="text-[#23864f] underline-offset-2 hover:underline">Cancel — back to my listings</button>
          </p>
        </>
      )}

      {state && groups && state.profile.intakeAt && !workbench && !editingIntake && (
        <>
          <HandledTracker
            pubs={state.publishers} plan={state.plan} intakeAt={state.profile.intakeAt} hasPack={!!state.pack}
            onOpen={setOpen} onEdit={() => setEditingIntake(true)}
          />
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Visibility coverage" value={`${state.summary.coverage}%`} sub="Share of patient-search traffic your live listings cover" />
            <Stat label="Live listings" value={`${state.summary.live} / ${state.summary.included}`} sub="Directories included in your plan that show you today" />
            <Stat label="Clicks from directories" value={state.summary.clicks} sub="Through your tracked booking links" />
            <Stat label="Patients attributed" value={state.summary.patients} sub="Logged in Lead Attribution as directory-sourced" />
          </section>
          <p className="text-center text-sm text-[#181e25]/55">
            Want to see the details?{' '}
            <button onClick={() => setWorkbench(true)} className="text-[#23864f] underline-offset-2 hover:underline">Open the workbench</button>
            {' '}— your copy pack, every directory's status, the visibility audit and attribution.
          </p>
        </>
      )}

      {state && groups && workbench && !editingIntake && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#181e25]/10 bg-white px-4 py-3 text-sm">
            <span className="text-[#181e25]/70">
              <span className="font-medium text-[#181e25]">Workbench.</span> {state.profile.intakeAt ? 'We are handling your listings — this is the detail view.' : 'Do it yourself with your copy pack and step-by-step guides.'}
            </span>
            <button onClick={() => setWorkbench(false)} className="inline-flex items-center gap-1 text-[#23864f] underline-offset-2 hover:underline">
              {state.profile.intakeAt ? 'Back to “We’re handling it”' : 'Have us do it instead'} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {/* Summary strip */}
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Visibility coverage" value={`${state.summary.coverage}%`} sub="Share of patient-search traffic your live listings cover" />
            <Stat label="Live listings" value={`${state.summary.live} / ${state.summary.total}`} sub="Directories showing you today" />
            <Stat label="Clicks from directories" value={state.summary.clicks} sub="Through your tracked booking links" />
            <Stat label="Patients attributed" value={state.summary.patients} sub="Logged in Lead Attribution as directory-sourced" />
          </section>

          {/* Audit + copy pack */}
          <section className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            {/* Audit */}
            <div className="rounded-3xl border border-[#181e25]/10 bg-white p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#23864f]"><Search className="h-3.5 w-3.5" /> Visibility audit</div>
                  <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#181e25]">Where does Google already show you?</h2>
                  <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#181e25]/65">
                    We search Google the way a patient would — your name, credential and area — and check each directory. Plain search results only; we never log in anywhere.
                  </p>
                </div>
                <Button onClick={runAudit} disabled={auditing || !state.searchConfigured} className="gap-2 bg-[#23864f] text-white hover:bg-[#063a5a]">
                  {auditing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  {audit ? 'Re-run audit' : 'Run my audit'}
                </Button>
              </div>
              {!state.searchConfigured && <p className="mt-3 text-xs text-amber-800">Search is not configured on this environment yet.</p>}

              {audit ? (
                <div className="mt-6">
                  <div className="flex items-end gap-4">
                    <div className="text-5xl font-semibold tracking-tight text-[#23864f]">{audit.score}<span className="text-2xl text-[#181e25]/40">/100</span></div>
                    <div className="pb-1.5 text-sm text-[#181e25]/65">
                      Visibility score · {audit.hits.filter((h) => h.found).length} of {audit.hits.length} directories found{audit.at ? ` · checked ${fmtDate(audit.at)}` : ''}
                    </div>
                  </div>
                  <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#f6f3ee]"><div className="h-full rounded-full bg-[#23864f] transition-all" style={{ width: `${audit.score}%` }} /></div>
                  <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                    {audit.hits.map((h) => {
                      const pub = state.publishers.find((p) => p.slug === h.publisher);
                      return (
                        <li key={h.publisher} className="flex items-center justify-between gap-3 rounded-xl border border-[#181e25]/8 bg-[#fcfcfc] px-3 py-2.5 text-sm">
                          <span className="flex items-center gap-2 text-[#181e25]">
                            <span className={cn('flex h-5 w-5 items-center justify-center rounded-full', h.found ? 'bg-[#23864f] text-white' : 'bg-[#181e25]/8 text-[#181e25]/40')}>
                              {h.found ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                            </span>
                            {pub?.name || h.publisher}
                          </span>
                          {h.found && h.url ? (
                            <a href={h.url} target="_blank" rel="noreferrer" className="text-xs text-[#23864f] underline-offset-2 hover:underline">View</a>
                          ) : (
                            <button onClick={() => pub && setOpen(pub.slug)} className="text-xs text-[#23864f] underline-offset-2 hover:underline">Fix</button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-3 text-xs text-[#181e25]/50">Reflects what Google shows today. A directory that lists you under a different name or city may not be detected — mark it live yourself if you know it’s there.</p>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl bg-[#f6f3ee] p-5 text-sm text-[#181e25]/70">
                  Takes about ten seconds. You’ll get a visibility score and a found / not-found check for every directory in your plan.
                </div>
              )}
            </div>

            {/* Copy pack */}
            <div className="rounded-3xl border border-[#181e25]/10 bg-[#23864f] p-5 text-white sm:p-7">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-white/70"><Sparkles className="h-3.5 w-3.5" /> Your copy pack</div>
              <h2 className="mt-2 text-xl font-semibold tracking-tight">Written once. Sized for every directory.</h2>
              <p className="mt-1 text-sm leading-relaxed text-white/75">
                One set of descriptions drafted from your practice profile in your voice, then trimmed to each directory’s exact character limits. You paste; nothing is posted for you.
              </p>
              <div className="mt-5 rounded-2xl bg-white/10 p-4 text-sm">
                {!state.profileComplete && (
                  <p className="mb-3 flex items-start gap-2 text-white/85"><Info className="mt-0.5 h-4 w-4 shrink-0" /> Add a short bio, specialties and licensed states in <Link href="/settings" className="underline">Settings</Link> for stronger copy.</p>
                )}
                {state.pack ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-white/80">Version {state.packVersion}{state.packStale ? ' · profile changed since' : ''}</span>
                      <button onClick={() => setPackOpen(true)} className="inline-flex items-center gap-1 text-xs underline-offset-2 hover:underline"><Pencil className="h-3 w-3" /> Review & edit</button>
                    </div>
                    <p className="mt-2 line-clamp-3 italic text-white/90">“{state.pack.tagline}” — {state.pack.short150}</p>
                  </>
                ) : (
                  <p className="text-white/85">No copy yet. Generate it once and every directory task screen fills itself in.</p>
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => generatePack(!!state.pack)} disabled={generating} className="gap-2 bg-white text-[#23864f] hover:bg-white/90">
                  {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {state.pack ? (state.packStale ? 'Rewrite from updated profile' : 'Rewrite') : 'Write my copy'}
                </Button>
                {state.pack && <Button variant="ghost" onClick={() => setPackOpen(true)} className="text-white hover:bg-white/10 hover:text-white">Open pack</Button>}
              </div>
            </div>
          </section>

          {/* Directory groups */}
          <Group
            eyebrow="Quick wins" title="Do these yourself in under 20 minutes" note="Free directories with real patient traffic. Your copy is ready to paste."
            pubs={groups.quick} plan={state.plan} onOpen={setOpen}
          />
          <Group
            eyebrow="Worth the afternoon" title="The directories patients actually compare on" note="Bigger forms, license verification, sometimes a fee paid to the directory. Do it yourself, or on Pro ask us to."
            pubs={groups.afternoon} plan={state.plan} onOpen={setOpen}
          />
          <Group
            eyebrow="We handle these" title="The hard ones — done for you on Pro" note="Google, Apple and Bing verification is genuinely difficult for telehealth practices without a public address. Our team completes them as a manager on your account; you stay the owner."
            pubs={groups.handled} plan={state.plan} onOpen={setOpen} handled
          />

          {/* Attribution + ownership */}
          <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-3xl border border-[#181e25]/10 bg-white p-5 sm:p-7">
              <div className="text-[11px] uppercase tracking-[0.14em] text-[#23864f]">Which directories send patients</div>
              <h3 className="mt-2 text-lg font-semibold tracking-tight text-[#181e25]">Clicks and patients by directory</h3>
              <p className="mt-1 text-sm text-[#181e25]/65">Every listing uses a tracked booking link (<code className="rounded bg-[#f6f3ee] px-1 text-xs">/l/{state.slug}/…</code>) so clicks land here. Patients come from Lead Attribution when you tag a new patient’s source.</p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-[11px] uppercase tracking-wider text-[#181e25]/50"><th className="py-2 font-medium">Directory</th><th className="py-2 font-medium">Status</th><th className="py-2 text-right font-medium">Clicks</th><th className="py-2 text-right font-medium">Patients</th></tr></thead>
                  <tbody className="divide-y divide-[#181e25]/8">
                    {state.publishers.filter((p) => p.status === 'live' || p.clicks || p.patients).length === 0 && (
                      <tr><td colSpan={4} className="py-6 text-center text-[#181e25]/50">No live listings yet — your first one will show here.</td></tr>
                    )}
                    {state.publishers.filter((p) => p.status === 'live' || p.clicks || p.patients).map((p) => (
                      <tr key={p.slug}><td className="py-2.5 text-[#181e25]">{p.name}</td><td className="py-2.5"><StatusChip status={p.status} /></td><td className="py-2.5 text-right tabular-nums">{p.clicks}</td><td className="py-2.5 text-right tabular-nums">{p.patients}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="rounded-3xl bg-[#f6f3ee] p-5 sm:p-7">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#23864f]"><Shield className="h-3.5 w-3.5" /> Ownership promise</div>
              <h3 className="mt-2 text-lg font-semibold tracking-tight text-[#181e25]">Every account is in your name</h3>
              <ul className="mt-3 space-y-2 text-sm text-[#181e25]/75">
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" /> You create self-serve listings with your own email and phone — no “managed by” banner.</li>
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" /> On Pro, our team is added as a <em>manager</em> on Google, Apple and Bing. You remain the owner and can remove us in one click.</li>
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" /> If you ever leave, every listing, login and review stays with you. Nothing to migrate.</li>
              </ul>
              <div className="mt-5 rounded-2xl border border-[#181e25]/10 bg-white p-4 text-sm">
                <div className="text-xs uppercase tracking-wider text-[#181e25]/50">Your plan</div>
                <div className="mt-1 font-semibold text-[#181e25]">{PLAN_LABELS[state.plan]} — {LISTINGS_PLAN_SUMMARY[state.plan].headline}</div>
                {state.plan !== 'pro' && (
                  <Link href="/settings?tab=subscription" className="mt-3 inline-flex items-center gap-1 text-sm text-[#23864f] underline-offset-2 hover:underline">
                    {state.plan === 'free' ? 'Unlock every self-serve directory on Starter' : 'Have us handle Google, Apple & Bing on Pro'} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Task sheet */}
      <Sheet open={!!selected} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {selected && state && <TaskPanel pub={selected} plan={state.plan} onChanged={load} onClose={() => setOpen(null)} />}
        </SheetContent>
      </Sheet>

      {/* Pack sheet */}
      <Sheet open={packOpen} onOpenChange={setPackOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {state?.pack && <PackEditor pack={state.pack} onSaved={async () => { await load(); }} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Group of directory cards
// ---------------------------------------------------------------------------
function Group({ eyebrow, title, note, pubs, plan, onOpen, handled }: { eyebrow: string; title: string; note: string; pubs: PubState[]; plan: Plan; onOpen: (s: string) => void; handled?: boolean }) {
  if (!pubs.length) return null;
  return (
    <section>
      <div className="mb-4 max-w-2xl">
        <div className="text-[11px] uppercase tracking-[0.14em] text-[#23864f]">{eyebrow}</div>
        <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-[#181e25] sm:text-2xl">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-[#181e25]/65">{note}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {pubs.map((p) => {
          const locked = !p.canSelfServe && !p.canRequestAssist;
          return (
            <button
              key={p.slug} onClick={() => onOpen(p.slug)}
              className={cn('group relative flex flex-col rounded-2xl border bg-white p-5 text-left transition-shadow hover:shadow-md', p.status === 'live' ? 'border-[#23864f]/30' : 'border-[#181e25]/10')}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-[#181e25]">{p.name}</div>
                {locked ? <Lock className="h-4 w-4 shrink-0 text-[#181e25]/35" /> : <ChevronRight className="h-4 w-4 shrink-0 text-[#181e25]/30 transition-transform group-hover:translate-x-0.5" />}
              </div>
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#181e25]/65">{p.why}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-[#181e25]/55">
                <StatusChip status={p.status} />
                {!handled && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> ~{p.estMinutes} min</span>}
                <span>{p.cost}</span>
                {locked && <span className="rounded-full bg-[#f6f3ee] px-2 py-0.5 text-[#181e25]/70">{p.minPlan === 'pro' ? 'Pro' : 'Starter'} plan</span>}
              </div>
              {(p.clicks > 0 || p.patients > 0) && (
                <div className="mt-3 flex gap-3 text-xs text-[#23864f]">
                  <span className="inline-flex items-center gap-1"><MousePointerClick className="h-3 w-3" /> {p.clicks} clicks</span>
                  <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" /> {p.patients} patients</span>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Task panel (inside the sheet)
// ---------------------------------------------------------------------------
function TaskPanel({ pub, plan, onChanged, onClose }: { pub: PubState; plan: Plan; onChanged: () => Promise<void>; onClose: () => void }) {
  const [url, setUrl] = useState(pub.profileUrl || '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const act = async (action: string, extra: Record<string, any> = {}, success?: string) => {
    setBusy(action);
    try {
      const r = await fetch(`/api/listings/${pub.slug}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...extra }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Failed');
      if (success) toast.success(success);
      await onChanged();
      if (action === 'request-assist' || action === 'mark-live') void refreshJourney(0, 'listing'); // setup ladder: first listing completes stage 3
      return true;
    } catch (e: any) { toast.error(e.message); return false; }
    finally { setBusy(null); }
  };

  const locked = !pub.canSelfServe && !pub.canRequestAssist;
  const assisted = pub.lane === 'assisted';
  const hasPackFields = pub.fields.some((f) => f.value);

  return (
    <div className="space-y-6 pb-8">
      <SheetHeader className="text-left">
        <div className="flex items-center gap-2"><StatusChip status={pub.status} />{pub.lastAuditFound && <span className="text-[11px] text-[#181e25]/55">Found in your last audit</span>}</div>
        <SheetTitle className="text-2xl tracking-tight">{pub.name}</SheetTitle>
        <SheetDescription className="leading-relaxed">{pub.why}</SheetDescription>
      </SheetHeader>

      <div className="flex flex-wrap gap-2 text-xs text-[#181e25]/60">
        <span className="rounded-full bg-[#f6f3ee] px-2.5 py-1">{pub.cost}</span>
        <span className="rounded-full bg-[#f6f3ee] px-2.5 py-1">~{pub.estMinutes} min</span>
        <span className="rounded-full bg-[#f6f3ee] px-2.5 py-1">{pub.telehealthOk ? 'Telehealth friendly' : 'Address needed'}</span>
      </div>

      {pub.caution && (
        <div className="flex gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><p>{pub.caution}</p></div>
      )}

      {/* Live state */}
      {pub.status === 'live' && (
        <div className="rounded-2xl border border-[#23864f]/30 bg-[#23864f]/5 p-4 text-sm">
          <div className="font-medium text-[#181e25]">Live{pub.markedLiveAt ? ` since ${fmtDate(pub.markedLiveAt)}` : ''}</div>
          {pub.profileUrl && <a href={pub.profileUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[#23864f] underline-offset-2 hover:underline">Open your profile <ExternalLink className="h-3.5 w-3.5" /></a>}
          <div className="mt-2 text-xs text-[#181e25]/60">{pub.clicks} clicks · {pub.patients} patients attributed</div>
          <button onClick={() => act('reset', {}, 'Reset.')} className="mt-3 text-xs text-[#181e25]/50 underline-offset-2 hover:underline">Not right? Reset this directory</button>
        </div>
      )}

      {/* Locked upgrade state */}
      {locked && pub.status !== 'live' && (
        <div className="rounded-2xl bg-[#23864f] p-5 text-white">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-white/70"><Lock className="h-3.5 w-3.5" /> {pub.minPlan === 'pro' ? 'Pro plan' : 'Starter plan'}</div>
          <h4 className="mt-2 text-lg font-semibold">{assisted ? 'We do this one for you on Pro.' : `Pre-written copy and the step-by-step for ${pub.name} are on ${PLAN_LABELS[pub.minPlan]}.`}</h4>
          <p className="mt-1 text-sm text-white/80">{assisted ? 'Our team creates and verifies the listing as a manager on your account — including telehealth video verification — and hands it back live, in your name.' : LISTINGS_PLAN_SUMMARY[pub.minPlan].headline + '. Copy sized to every field, tracked links, status board.'}</p>
          <Link href="/settings?tab=subscription" className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-medium text-[#23864f] hover:bg-white/90">See plans <ArrowRight className="h-4 w-4" /></Link>
          {!assisted && <p className="mt-3 text-xs text-white/60">You can still create this listing on your own at <a href={pub.claimUrl} target="_blank" rel="noreferrer" className="underline">{new URL(pub.claimUrl).hostname}</a>.</p>}
        </div>
      )}

      {/* Assisted lane */}
      {pub.canRequestAssist && pub.status !== 'live' && (
        <div className="rounded-2xl border border-[#181e25]/10 bg-white p-5">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#23864f]"><Shield className="h-3.5 w-3.5" /> Have us do it</div>
          {pub.status === 'assist_requested' || pub.status === 'assist_in_progress' || pub.status === 'needs_np_action' || pub.status === 'submitted' ? (
            <div className="mt-2 text-sm">
              <p className="font-medium text-[#181e25]">{STATUS_LABEL[pub.status].label}{pub.assistRequestedAt ? ` · requested ${fmtDate(pub.assistRequestedAt)}` : ''}</p>
              {pub.assistNotes && <div className="mt-2 rounded-xl bg-[#f6f3ee] p-3 text-[#181e25]/80"><span className="text-xs uppercase tracking-wider text-[#181e25]/50">From our team</span><p className="mt-1 whitespace-pre-wrap">{pub.assistNotes}</p></div>}
              {pub.npNote && <p className="mt-2 text-xs text-[#181e25]/55">Your note: {pub.npNote}</p>}
              {pub.status === 'assist_requested' && <button onClick={() => act('cancel-assist', {}, 'Request withdrawn.')} className="mt-3 text-xs text-[#181e25]/50 underline-offset-2 hover:underline">Withdraw request</button>}
            </div>
          ) : (
            <>
              <p className="mt-2 text-sm text-[#181e25]/70">{assisted ? 'Our team creates and verifies this listing as a manager on your account. You stay the owner.' : 'Prefer not to fill the form? Ask and our team completes it from your copy pack. You stay the owner.'} Typical turnaround is a few business days; we’ll post updates here.</p>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything we should know? (existing logins, preferred phone, a profile you started…)" className="mt-3 min-h-[80px] border-[#181e25]/15" />
              <Button onClick={() => act('request-assist', { npNote: note }, 'Request sent — our team will pick it up.')} disabled={busy === 'request-assist'} className="mt-3 gap-2 bg-[#23864f] text-white hover:bg-[#063a5a]">
                {busy === 'request-assist' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />} Request: have us do it
              </Button>
            </>
          )}
        </div>
      )}

      <History events={pub.history || []} />

      {/* Self-serve lane */}
      {pub.canSelfServe && pub.status !== 'live' && (
        <div className="space-y-5">
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-[#23864f]">Steps</div>
            <ol className="mt-2 space-y-2">
              {pub.steps.map((s, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed text-[#181e25]/80"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f6f3ee] text-xs font-semibold text-[#23864f]">{i + 1}</span><span>{s}</span></li>
              ))}
            </ol>
            {pub.tosNote && <p className="mt-3 flex gap-2 text-xs text-[#181e25]/55"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {pub.tosNote}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <div className="text-[11px] uppercase tracking-[0.14em] text-[#23864f]">Your fields — paste in order</div>
              {!hasPackFields && <span className="text-xs text-amber-800">Generate your copy pack first</span>}
            </div>
            <div className="mt-2 space-y-3">
              {pub.fields.map((f, i) => (
                <div key={i} className="rounded-2xl border border-[#181e25]/10 bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-medium text-[#181e25]">{f.label}</div>
                    <div className="flex items-center gap-2">
                      {f.limit && <span className={cn('text-[11px] tabular-nums', f.over ? 'text-red-600' : 'text-[#181e25]/45')}>{f.value.length}/{f.limit}</span>}
                      {f.value && <CopyButton value={f.value} />}
                    </div>
                  </div>
                  {f.value ? <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#181e25]/75">{f.value}</p> : <p className="mt-2 text-sm italic text-[#181e25]/40">Empty — add this in Settings or generate your copy pack.</p>}
                  {f.hint && <p className="mt-1.5 text-xs text-[#181e25]/50">{f.hint}</p>}
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a href={pub.claimUrl} target="_blank" rel="noreferrer" onClick={() => { if (pub.status === 'not_started') act('start'); }} className="inline-flex items-center gap-2 rounded-full bg-[#23864f] px-4 py-2 text-sm font-medium text-white hover:bg-[#063a5a]">
              {pub.claimLabel} <ExternalLink className="h-4 w-4" />
            </a>
          </div>

          <div className="rounded-2xl bg-[#f6f3ee] p-4">
            <div className="text-sm font-medium text-[#181e25]">Done? Mark it live</div>
            <p className="mt-1 text-xs text-[#181e25]/60">Paste the link to your public profile so we can track it and re-check it in future audits.</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={`https://${new URL(pub.claimUrl).hostname.replace('www.', '')}/…`} className="border-[#181e25]/15 bg-white" />
              <Button onClick={async () => { const ok = await act('mark-live', { profileUrl: url }, `${pub.name} marked live.`); if (ok) onClose(); }} disabled={busy === 'mark-live'} className="gap-2 bg-[#23864f] text-white hover:bg-[#063a5a]">
                {busy === 'mark-live' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Mark live
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Assisted-only directories on Pro also get their fields for reference */}
      {assisted && pub.canRequestAssist && hasPackFields && pub.status !== 'live' && (
        <details className="rounded-2xl border border-[#181e25]/10 bg-white p-4 text-sm">
          <summary className="cursor-pointer font-medium text-[#181e25]">What we’ll use from your profile</summary>
          <div className="mt-3 space-y-3">
            {pub.fields.map((f, i) => f.value ? (
              <div key={i}><div className="text-xs uppercase tracking-wider text-[#181e25]/50">{f.label}</div><p className="mt-0.5 whitespace-pre-wrap text-[#181e25]/75">{f.value}</p></div>
            ) : null)}
          </div>
        </details>
      )}

      <p className="text-xs text-[#181e25]/45">Plan: {PLAN_LABELS[plan]}. Tracked link for this directory: <span className="break-all">{pub.trackedLink}</span></p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Copy pack editor
// ---------------------------------------------------------------------------
const PACK_FIELDS: { key: keyof CopyPack; label: string; limit?: number; multi?: boolean }[] = [
  { key: 'tagline', label: 'Tagline', limit: 60 },
  { key: 'short150', label: 'Short description', limit: 150 },
  { key: 'aboutMe360', label: 'About me', limit: 360 },
  { key: 'approach360', label: 'My approach', limit: 360 },
  { key: 'whatIHelp640', label: 'What I help with', limit: 640 },
  { key: 'about500', label: 'About (500)', limit: 500 },
  { key: 'description750', label: 'Business description (750)', limit: 750 },
  { key: 'specialtyTags', label: 'Specialty tags (one per line)', multi: true },
  { key: 'conditionTags', label: 'Conditions treated (one per line)', multi: true },
  { key: 'serviceList', label: 'Services (one per line)', multi: true },
];

function PackEditor({ pack, onSaved }: { pack: CopyPack; onSaved: () => Promise<void> }) {
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(PACK_FIELDS.map((f) => [f.key, Array.isArray((pack as any)[f.key]) ? ((pack as any)[f.key] as string[]).join('\n') : ((pack as any)[f.key] || '')])));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const next: any = {};
      for (const f of PACK_FIELDS) next[f.key] = f.multi ? draft[f.key].split('\n').map((s) => s.trim()).filter(Boolean) : draft[f.key];
      const r = await fetch('/api/listings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'save-pack', pack: next }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Save failed');
      toast.success('Copy pack saved and approved.');
      await onSaved();
    } catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-5 pb-8">
      <SheetHeader className="text-left">
        <SheetTitle className="text-2xl tracking-tight">Your copy pack</SheetTitle>
        <SheetDescription>Edit anything. Each field is sized to the directories that use it — stay under the counter and it will paste cleanly everywhere.</SheetDescription>
      </SheetHeader>
      {PACK_FIELDS.map((f) => {
        const v = draft[f.key] || '';
        const over = !!f.limit && v.length > f.limit;
        return (
          <div key={f.key}>
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-[#181e25]">{f.label}</label>
              <div className="flex items-center gap-2">
                {f.limit && <span className={cn('text-[11px] tabular-nums', over ? 'text-red-600' : 'text-[#181e25]/45')}>{v.length}/{f.limit}</span>}
                {v && <CopyButton value={v} />}
              </div>
            </div>
            <Textarea value={v} onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))} className={cn('mt-1.5 border-[#181e25]/15', f.multi || (f.limit && f.limit > 200) ? 'min-h-[120px]' : 'min-h-[60px]')} />
          </div>
        );
      })}
      <Button onClick={save} disabled={saving} className="gap-2 bg-[#23864f] text-white hover:bg-[#063a5a]">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Save & approve</Button>
    </div>
  );
}
