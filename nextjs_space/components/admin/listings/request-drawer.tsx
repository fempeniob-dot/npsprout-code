'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { emitCoachEvent } from '@/components/coach-tour';
import { CheckCircle2, ExternalLink, Hand, MessageSquareText, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import { DirectoryLoginCard } from './directory-login-card';
import { AgeChip, CopyButton, PLAN_LABEL, STATUS_OPTIONS, StatusChip, describeEvent, fmtDate, fmtDateTime, patchListings, type QueueRow, type RepEvidence, type RepView } from './shared';

/** mode 'rep' = fulfillment-team login: no assignee picker, no reset/pause, Release instead of reassign. */
type DrawerProps = { row: QueueRow | null; sla: number; reps: string[]; onClose: () => void; onSaved: () => void; mode?: 'admin' | 'rep'; api?: string };

const REP_STATUS_VALUES = ['assist_requested', 'assist_in_progress', 'needs_np_action', 'submitted', 'live'];

/** Remounts the inner form per request so field state initialises from the row (no setState-in-effect). */
export function RequestDrawer(props: DrawerProps) {
  if (!props.row) {
    return (
      <Sheet open={false} onOpenChange={(o) => { if (!o) props.onClose(); }}>
        <SheetContent side="right" className="w-full sm:max-w-2xl" />
      </Sheet>
    );
  }
  return <RequestDrawerInner key={props.row.id} {...props} />;
}

function RequestDrawerInner({ row, sla, reps, onClose, onSaved, mode = 'admin', api = '/api/admin/listings' }: DrawerProps) {
  const isRep = mode === 'rep';
  // A rep can only work a request once it is theirs; until then the drawer is read-only with a Claim button.
  const canEdit = !isRep || !!row?.mine;
  const [status, setStatus] = useState(row?.status || '');
  const [assignee, setAssignee] = useState(row?.assistAssignee || '');
  const [notes, setNotes] = useState(row?.assistNotes || '');
  const [npUpdate, setNpUpdate] = useState(row?.npUpdate || '');
  const [profileUrl, setProfileUrl] = useState(row?.profileUrl || '');
  const [saving, setSaving] = useState(false);
  const [rep, setRep] = useState<RepView | null>(null);
  const [repLoading, setRepLoading] = useState(true);
  const [slowLoad, setSlowLoad] = useState(false);
  const [ticks, setTicks] = useState<Record<number, boolean>>({});
  const [verifying, setVerifying] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [liveConfirmed, setLiveConfirmed] = useState(false);

  // First open for a practice generates its copy pack (LLM, ~20s); explain the wait instead of showing a bare skeleton.
  useEffect(() => {
    if (!repLoading) return;
    const t = setTimeout(() => setSlowLoad(true), 2500);
    return () => clearTimeout(t);
  }, [repLoading]);

  const aliveRef = useRef(true);
  useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; }; }, []);
  const loadRep = useCallback(async (silent = false, tailored = false) => {
    if (!row) return;
    try {
      const res = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: row.id, userId: row.userId, publisher: row.publisher, tailored }) });
      if (!res.ok) throw new Error(await res.text());
      const j = await res.json();
      if (aliveRef.current) setRep(j);
    } catch (e) { console.error('[admin/listings] rep view failed', e); if (aliveRef.current && !silent) toast.error('Could not load paste-ready fields'); } finally { if (aliveRef.current) setRepLoading(false); }
  }, [row?.userId, row?.publisher, api]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void loadRep(); }, [loadRep]);

  const dirty = !!row && (status !== row.status || assignee !== (row.assistAssignee || '') || notes !== (row.assistNotes || '') || npUpdate !== (row.npUpdate || '') || profileUrl !== (row.profileUrl || ''));
  const allFieldsText = useMemo(() => (rep ? rep.fields.filter((f) => f.value).map((f) => `${f.label}:\n${f.value}`).join('\n\n') : ''), [rep]);
  const repOptions = useMemo(() => { const set = new Set(reps); if (assignee) set.add(assignee); return [...set]; }, [reps, assignee]);

  const save = async (overrides: Record<string, unknown> = {}) => {
    if (!row) return;
    setSaving(true);
    try {
      const body: Record<string, unknown> = isRep
        ? { kind: 'queue', id: row.id, status, assistNotes: notes, npUpdate, profileUrl, ...overrides }
        : { kind: 'queue', id: row.id, status, assistAssignee: assignee, assistNotes: notes, npUpdate, profileUrl, ...overrides };
      await patchListings({ ...body, liveConfirmed }, api);
      toast.success(overrides.status === 'live' ? 'Marked live — nice work' : 'Request updated');
      emitCoachEvent('listing-saved');
      if (typeof overrides.status === 'string') setStatus(overrides.status);
      onSaved();
      void loadRep(true);
    } catch (e: any) { console.error('[admin/listings] save failed', e); toast.error(e?.message || 'Save failed'); } finally { setSaving(false); }
  };

  const markLive = async () => {
    if (!profileUrl.trim() || !liveConfirmed) {
      toast.error('Paste the live profile URL and confirm you opened it and checked it belongs to this member.');
      return;
    }
    await save({ status: 'live' });
  };

  const verifyNow = async () => {
    if (!row) return;
    setVerifying(true);
    try {
      const res = await patchListings({ kind: 'verify', id: row.id }, api) as { evidence?: RepEvidence | null; row?: { profileUrl?: string | null } };
      const ev = res?.evidence;
      if (!ev || !ev.checked) toast.message(ev?.note || 'This directory could not be checked automatically');
      else if (ev.found) toast.success(`Found live${typeof ev.napScore === 'number' ? ` · NAP ${ev.napScore}%` : ''}`);
      else toast.error('Not found on the directory');
      if (res?.row?.profileUrl && !profileUrl) setProfileUrl(res.row.profileUrl);
      onSaved();
      void loadRep(true);
    } catch (e: any) { toast.error(e?.message || 'Verification failed'); } finally { setVerifying(false); }
  };

  const regenerateCopy = async () => {
    if (!row) return;
    setRegenerating(true);
    try {
      await patchListings({ kind: 'regenerate_copy', id: row.id }, api);
      toast.success(`Rewrote the ${row.publisherName} copy`);
      setRepLoading(true);
      await loadRep(true, true);
    } catch (e: any) { toast.error(e?.message || 'Could not regenerate'); } finally { setRegenerating(false); }
  };

  const claim = async () => {
    if (!row) return;
    setSaving(true);
    try {
      await patchListings({ kind: 'claim', id: row.id }, api);
      if (isRep && status === 'assist_requested') setStatus('assist_in_progress');
      toast.success('Claimed — it is yours'); onSaved(); void loadRep(true);
    } catch (e: any) { toast.error(e?.message || 'Could not claim'); } finally { setSaving(false); }
  };

  const release = async () => {
    if (!row) return;
    setSaving(true);
    try { await patchListings({ kind: 'release', id: row.id }, api); toast.success('Released back to the shared list'); onSaved(); onClose(); } catch (e: any) { toast.error(e?.message || 'Could not release'); } finally { setSaving(false); }
  };
  const statusOptions = isRep ? STATUS_OPTIONS.filter((o) => REP_STATUS_VALUES.includes(o.value) || o.value === row?.status) : STATUS_OPTIONS;

  return (
    <Sheet open={!!row} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
        // Clicks on the "Guide me" coach card live in a portal outside this sheet;
        // don't treat them as click-outside (it would close the drawer mid-guide).
        onInteractOutside={(e) => { if ((e.target as Element | null)?.closest?.('[data-coach-tour-root]')) e.preventDefault(); }}
      >
        {row && (
          <>
            <SheetHeader className="border-b border-[#181e25]/10 bg-[#fcfcfc] px-6 py-4 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle className="text-lg text-[#181e25]">{row.publisherName}</SheetTitle>
                <StatusChip status={row.status} />
                <AgeChip row={row} sla={sla} />
                {row.publisherPaused && <span className="rounded-full bg-[#181e25]/5 px-2 py-0.5 text-[11px] text-[#181e25]/60">directory paused</span>}
              </div>
              <SheetDescription className="text-sm text-[#181e25]/70">
                <span className="font-medium text-[#181e25]">{row.np.name}</span> · {row.np.practiceName || 'No practice name yet'} · {PLAN_LABEL[row.np.plan] || row.np.plan}
                {row.np.city ? ` · ${row.np.city}` : ''}{row.np.states?.length ? ` · ${row.np.states.join(', ')}` : ''}
              </SheetDescription>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#181e25]/55">
                <span>Requested {fmtDate(row.assistRequestedAt)}</span>
                <span>{row.np.email}</span>
                {row.np.phone && <span>{row.np.phone}</span>}
                {row.estMinutes && <span>~{row.estMinutes} min task</span>}
                <SeenMarker row={row} />
              </div>
            </SheetHeader>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Quick actions */}
              <div className="flex flex-wrap gap-2">
                {isRep && !row.mine && <Button type="button" size="sm" onClick={claim} disabled={saving || (isRep && !!(row.assistAssignee || row.assigneeUserId))} className="gap-1.5 bg-[#23864f] hover:bg-[#063a5a]"><Hand className="h-3.5 w-3.5" /> {isRep && (row.assistAssignee || row.assigneeUserId) ? `Assigned to ${row.assistAssignee || 'another rep'}` : 'Claim & start'}</Button>}
                {isRep && row.mine && row.status !== 'live' && <Button type="button" size="sm" variant="outline" disabled={saving} className="border-[#181e25]/15" onClick={release}>Release to shared list</Button>}
                {canEdit && row.status !== 'needs_np_action' && row.status !== 'live' && <Button type="button" size="sm" variant="outline" disabled={saving} className="border-[#181e25]/15" onClick={() => { setStatus('needs_np_action'); save({ status: 'needs_np_action' }); }}>Needs NP action</Button>}
                {canEdit && row.status === 'needs_np_action' && <Button type="button" size="sm" variant="outline" disabled={saving} className="border-[#181e25]/15" onClick={() => { setStatus('assist_in_progress'); save({ status: 'assist_in_progress' }); }}>NP replied — resume</Button>}
                {canEdit && !['live', 'submitted', 'paused'].includes(row.status) && <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => save({ status: 'submitted' })}>Confirm submitted</Button>}
                {canEdit && row.status !== 'live' && <Button type="button" size="sm" variant="outline" disabled={saving} className="gap-1.5 border-emerald-300 text-emerald-800 hover:bg-emerald-50" onClick={markLive}><CheckCircle2 className="h-3.5 w-3.5" /> Mark live</Button>}
                {rep?.claimUrl && <a href={rep.claimUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#181e25]/15 px-3 text-xs font-medium text-[#181e25] hover:bg-[#f6f3ee]">Open {row.publisherName} <ExternalLink className="h-3.5 w-3.5" /></a>}
              </div>

              {row.npNote && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"><span className="font-medium">From the practice:</span> {row.npNote}</div>
              )}

              {/* Provisioned practice email — the address to register on directory platforms. */}
              {row.accountEmail ? (
                <div className="rounded-lg border border-[#0ea5a4]/30 bg-[#0ea5a4]/10 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0b7c78]">Register directories with this email</div>
                      <div className="mt-0.5 truncate font-mono text-sm font-medium text-[#0b7c78]"><span suppressHydrationWarning>{row.accountEmail}</span></div>
                    </div>
                    <CopyButton value={row.accountEmail} label="Copy" className="shrink-0 border-[#0ea5a4]/40 text-[#0b7c78] hover:bg-[#0ea5a4]/15" />
                  </div>
                  <p className="mt-1 text-[11px] text-[#0b7c78]/80">Use this designated listings address. Verification messages are handled in the Directory login panel below; do not substitute outreach or personal email.</p>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-[#181e25]/15 bg-[#fafafa] px-3 py-2 text-xs text-[#181e25]/50">Designated listings email is not ready. Prepare it in the Directory login panel before registering; do not use the member’s personal email.</div>
              )}

              <DirectoryLoginCard rowId={row.id} publisherName={row.publisherName} memberEmail={row.accountEmail || undefined} claimed={canEdit} />

              {rep?.packet && <div className="rounded-xl bg-muted p-4 text-sm text-foreground">
                <h3 className="font-semibold">Submission packet · saved facts</h3>
                <p className="mt-1 text-xs">{rep.packet.missing.length ? `Missing information: ${rep.packet.missing.join(', ')}` : 'Core profile fields are present. Check the directory’s additional requirements before submitting.'}</p>
                <p className="mt-2 text-xs text-muted-foreground">Staff must review eligibility, authorization, fees and verification. Only click Confirm submitted after the directory has accepted the submission, not a waitlist.</p>
                <Button size="sm" variant="outline" className="mt-3" onClick={() => void loadRep()}>Refresh saved profile</Button>
              </div>}
              {/* Profile readiness */}
              <div className="rounded-lg border border-[#181e25]/10 bg-white p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#181e25]/70">Profile completeness</span>
                  <span className={`font-semibold ${row.np.completeness >= 75 ? 'text-emerald-700' : row.np.completeness >= 50 ? 'text-amber-700' : 'text-red-700'}`}>{row.np.completeness}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#f6f3ee]"><div className={`h-full rounded-full ${row.np.completeness >= 75 ? 'bg-emerald-500' : row.np.completeness >= 50 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${row.np.completeness}%` }} /></div>
                {row.np.completeness < 75 && <p className="mt-1.5 text-[11px] text-[#181e25]/55">Missing fields below are marked empty. If a directory requires them, set status to “Needs NP action” and tell the practice what to add.</p>}
              </div>

              {/* Evidence (§3.4) */}
              <section className="rounded-lg border border-[#181e25]/10 bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#181e25]/70"><ShieldCheck className="h-3.5 w-3.5 text-[#23864f]" /> Evidence</div>
                  <Button type="button" size="sm" variant="outline" disabled={verifying || repLoading || !canEdit} onClick={verifyNow} className="h-7 gap-1.5 border-[#181e25]/15 text-xs">
                    <RefreshCw className={`h-3 w-3 ${verifying ? 'animate-spin' : ''}`} /> {verifying ? 'Checking…' : 'Verify now'}
                  </Button>
                </div>
                {repLoading || !rep ? <Skeleton className="mt-2 h-8 w-full" /> : <EvidencePanel rep={rep} />}
              </section>

              {/* Paste-ready fields */}
              <section data-coach="lo-drawer-fields">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#181e25]/55">Paste-ready fields</h3>
                  <div className="flex items-center gap-1">
                    {rep && !repLoading && canEdit && (
                      <button type="button" onClick={regenerateCopy} disabled={regenerating} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] text-[#181e25]/60 hover:bg-[#f6f3ee] disabled:opacity-50" title="Rewrite this directory's copy from the current profile">
                        <RefreshCw className={`h-3 w-3 ${regenerating ? 'animate-spin' : ''}`} /> {regenerating ? 'Rewriting…' : rep.copyMeta?.tailored ? 'Rewrite' : 'Tailor copy'}
                      </button>
                    )}
                    {allFieldsText && <CopyButton value={allFieldsText} label="Copy all" />}
                  </div>
                </div>
                {rep && !repLoading && rep.copyMeta && (
                  <p className="mt-1 text-[11px] text-[#181e25]/50">
                    {rep.copyMeta.source === 'saved_facts' ? <>Saved Practice Information, with unknown fields left empty. No generated facts.</> : rep.copyMeta.tailored
                      ? <>Tailored for {row.publisherName} · fits every field limit{rep.copyMeta.postFixes.length ? ` (${rep.copyMeta.postFixes.length} auto-trimmed)` : ''}{rep.copyMeta.stale ? ' · profile changed since — click Rewrite' : ''}</>
                      : rep.copyMeta.error ? <>Generic copy shown — tailored version failed: {rep.copyMeta.error}</> : <>Generic copy shown for this directory.</>}
                  </p>
                )}
                {repLoading || !rep ? (
                  <div className="mt-2 space-y-2">
                    {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
                    {slowLoad && repLoading && <p className="text-[11px] text-[#181e25]/55">Loading this practice&rsquo;s submission details. Saved profile facts are used unless you explicitly request tailored copy.</p>}
                  </div>
                ) : (
                  <div className="mt-2 space-y-2">
                    {rep.fields.map((f) => (
                      <div key={f.label} className="rounded-lg border border-[#181e25]/10 bg-white p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-medium text-[#181e25]/70">{f.label}{f.limit ? <span className={`ml-2 ${f.over ? 'text-red-700' : 'text-[#181e25]/45'}`}>{f.value.length}/{f.limit}</span> : null}</div>
                          {f.value && <CopyButton value={f.value} />}
                        </div>
                        <div className="mt-1 whitespace-pre-wrap break-words text-sm text-[#181e25]">{f.value || <span className="italic text-[#181e25]/45">Empty — ask the practice to complete their profile</span>}</div>
                        {f.hint && <div className="mt-1 text-[11px] text-[#181e25]/50">{f.hint}</div>}
                      </div>
                    ))}
                    {row.trackedLink && (
                      <div className="rounded-lg border border-[#181e25]/10 bg-white p-3">
                        <div className="flex items-center justify-between gap-2"><div className="text-xs font-medium text-[#181e25]/70">Tracked website link (use this as the website field)</div><CopyButton value={row.trackedLink} /></div>
                        <div className="mt-1 break-all text-xs text-[#181e25]">{row.trackedLink}</div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* SOP */}
              {rep && rep.steps.length > 0 && (
                <section>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[#181e25]/55">Submission steps</h3>
                    <span className="text-xs text-[#181e25]/55">{Object.values(ticks).filter(Boolean).length}/{rep.steps.length}</span>
                  </div>
                  <ol className="mt-2 space-y-1.5">
                    {rep.steps.map((s, i) => (
                      <li key={i} className="flex items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-[#f6f3ee]">
                        <Checkbox id={`sop-${row.id}-${i}`} checked={!!ticks[i]} onCheckedChange={(v) => setTicks((t) => ({ ...t, [i]: !!v }))} className="mt-0.5" />
                        <label htmlFor={`sop-${row.id}-${i}`} className={`text-sm ${ticks[i] ? 'text-[#181e25]/45 line-through' : 'text-[#181e25]/85'}`}>{s}</label>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-1 text-[11px] text-[#181e25]/45">Tick-boxes are a working aid for this session; they are not saved.</p>
                </section>
              )}

              {/* Editable fields */}
              {!canEdit && (
                <p className="rounded-lg bg-[#f6f3ee] px-3 py-2 text-xs text-[#181e25]/70">Claim this request to update its status, write to the practice, or add notes.</p>
              )}
              {canEdit && (
              <section className="grid gap-3 rounded-xl border border-[#181e25]/10 bg-[#fcfcfc] p-4 sm:grid-cols-2">
                <label className="text-xs text-[#181e25]/60">
                  Status
                  <select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1 h-9 w-full rounded-md border border-[#181e25]/15 bg-white px-2 text-sm text-[#181e25]">
                    {statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </label>
                {isRep ? (
                  <div className="text-xs text-[#181e25]/60">
                    Assigned to
                    <div className="mt-1 flex h-9 items-center rounded-md bg-white px-2 text-sm text-[#181e25]">You</div>
                  </div>
                ) : (
                <label className="text-xs text-[#181e25]/60">
                  Assignee
                  {repOptions.length > 0 ? (
                    <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className="mt-1 h-9 w-full rounded-md border border-[#181e25]/15 bg-white px-2 text-sm text-[#181e25]">
                      <option value="">Unassigned</option>
                      {repOptions.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  ) : (
                    <Input value={assignee} onChange={(e) => setAssignee(e.target.value)} placeholder="Rep name (add reps in Settings)" className="mt-1 h-9 bg-white" />
                  )}
                </label>
                )}
                <label className="text-xs text-[#181e25]/60 sm:col-span-2">
                  Live profile URL
                  <Input value={profileUrl} onChange={(e) => { setProfileUrl(e.target.value); setLiveConfirmed(false); }} placeholder="https://… (required before Mark live)" className="mt-1 h-9 bg-white" />
                </label>
                <label className="flex items-start gap-2 text-xs text-foreground sm:col-span-2">
                  <Checkbox checked={liveConfirmed} onCheckedChange={v => setLiveConfirmed(v === true)} />
                  I opened this exact profile URL and confirmed the listing is live and belongs to this member.
                </label>
                <label data-coach="lo-np-update" className="text-xs text-[#181e25]/60 sm:col-span-2">
                  <span className="inline-flex items-center gap-1"><MessageSquareText className="h-3.5 w-3.5 text-[#23864f]" /> Update for the practice <span className="text-[#181e25]/40">— shown on their Directory Listings page and emailed to them when saved</span></span>
                  <Textarea value={npUpdate} onChange={(e) => setNpUpdate(e.target.value.slice(0, 1000))} rows={2} className="mt-1 bg-white" placeholder="e.g. Your Psychology Today profile is submitted and under review — typically approved within 3 business days." />
                  <span className="mt-0.5 block text-right text-[11px] text-[#181e25]/40">{npUpdate.length}/1000</span>
                </label>
                <label className="text-xs text-[#181e25]/60 sm:col-span-2">
                  Internal note <span className="text-[#181e25]/40">— reps only, never shown to the practice</span>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value.slice(0, 2000))} rows={2} className="mt-1 bg-white" placeholder="e.g. Verification video scheduled Thursday; suite number differs from NPI record." />
                </label>
              </section>
              )}

              {/* Timeline */}
              <section>
                <div className="flex items-center gap-2"><Sparkles className="h-3.5 w-3.5 text-[#23864f]" /><h3 className="text-xs font-semibold uppercase tracking-wide text-[#181e25]/55">Timeline</h3></div>
                {repLoading || !rep ? <Skeleton className="mt-2 h-10 w-full" /> : rep.timeline.length === 0 ? (
                  <p className="mt-2 text-xs text-[#181e25]/55">No events recorded yet for this request. Changes you save here will appear in order.</p>
                ) : (
                  <ol className="mt-2 space-y-2 border-l border-[#181e25]/10 pl-4">
                    {rep.timeline.map((e) => (
                      <li key={e.id} className="relative text-sm">
                        <span className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white ${e.actorType === 'np' ? 'bg-amber-400' : e.toStatus === 'live' ? 'bg-emerald-500' : 'bg-[#23864f]'}`} />
                        <span className="font-medium text-[#181e25]">{e.actorType === 'np' ? row.np.name : e.actor}</span> <span className="text-[#181e25]/80">{describeEvent(e)}</span>
                        {e.note && e.kind !== 'assigned' && <div className="text-xs text-[#181e25]/60">“{e.note}”</div>}
                        <div className="text-[11px] text-[#181e25]/45">{fmtDateTime(e.createdAt)}</div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#181e25]/10 bg-white px-4 pb-6 pt-3 sm:pb-3 sm:pl-6 sm:pr-24">
              <span className="text-xs text-[#181e25]/55">{!canEdit ? 'View only until you claim it' : dirty ? 'Unsaved changes' : 'All changes saved'}</span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" className="border-[#181e25]/15" onClick={onClose}>Close</Button>
                {canEdit && <Button type="button" size="sm" data-coach="lo-save" onClick={() => save()} disabled={saving || !dirty} className="bg-[#23864f] hover:bg-[#063a5a]">{saving ? 'Saving…' : 'Save changes'}</Button>}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

const MATCH_STYLE: Record<string, string> = { match: 'bg-emerald-50 text-emerald-800', mismatch: 'bg-red-50 text-red-800', unknown: 'bg-[#181e25]/5 text-[#181e25]/55' };
function MatchChip({ label, state }: { label: string; state: string }) {
  const text = state === 'match' ? 'matches' : state === 'mismatch' ? 'differs' : 'not seen';
  return <span className={`rounded-full px-2 py-0.5 text-[11px] ${MATCH_STYLE[state] || MATCH_STYLE.unknown}`}>{label}: {text}</span>;
}

/** Evidence panel (§3.4): what the last automated/staff check found, with NAP consistency chips. */
function EvidencePanel({ rep }: { rep: RepView }) {
  const ev = rep.evidence;
  if (!ev) {
    return <p className="mt-2 text-xs text-[#181e25]/55">Not verified yet. {rep.profileUrl ? 'Click Verify now to check the saved profile URL against the live directory.' : 'Paste the live profile URL below, or click Verify now to search the directory for this practice.'}</p>;
  }
  const when = fmtDateTime(ev.snapshotAt);
  const by = rep.verifiedBy === 'staff' ? 'staff check' : rep.verifiedBy === 'drift' ? 'weekly drift check' : rep.verifiedBy === 'audit' ? 'visibility audit' : 'check';
  return (
    <div className="mt-2 space-y-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        {!ev.checked ? <span className="rounded-full bg-[#181e25]/5 px-2 py-0.5 text-[11px] text-[#181e25]/60">Could not check automatically</span>
          : ev.found ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">Found live</span>
          : <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-800">Not found</span>}
        <span className="text-[#181e25]/55">{when} · {by}</span>
        {typeof ev.napScore === 'number' && ev.checked && ev.found && <span className={`rounded-full px-2 py-0.5 text-[11px] ${ev.napScore >= 80 ? 'bg-emerald-50 text-emerald-800' : ev.napScore >= 50 ? 'bg-amber-50 text-amber-900' : 'bg-red-50 text-red-800'}`}>NAP {ev.napScore}%</span>}
      </div>
      {ev.foundUrl && <a href={ev.foundUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-[#23864f] hover:underline">{ev.foundUrl} <ExternalLink className="h-3 w-3 shrink-0" /></a>}
      {ev.checked && ev.found && (
        <div className="flex flex-wrap gap-1.5">
          <MatchChip label="Name" state={ev.nameMatch} /><MatchChip label="Phone" state={ev.phoneMatch} /><MatchChip label="Address" state={ev.addressMatch} />
        </div>
      )}
      {(ev.foundName || ev.foundPhone || ev.foundAddress) && <div className="text-[#181e25]/60">Listed as: {[ev.foundName, ev.foundPhone, ev.foundAddress].filter(Boolean).join(' · ')}</div>}
      {(ev.note || ev.error) && <div className="text-[#181e25]/60">{ev.note || ev.error}</div>}
    </div>
  );
}

/**
 * "Seen by member" (§3.1): lastSeenAt is stamped when the practice opens their listings page
 * while this request is open. Amber when our latest change is newer than their last visit.
 */
function SeenMarker({ row }: { row: QueueRow }) {
  if (!row.lastSeenAt) return <span className="inline-flex items-center gap-1 rounded-full bg-[#181e25]/5 px-2 py-0.5 text-[11px] text-[#181e25]/60" title="The practice has not opened their listings page since this request was queued">Not seen by member yet</span>;
  const unseenUpdate = new Date(row.updatedAt).getTime() > new Date(row.lastSeenAt).getTime() + 60_000;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ${unseenUpdate ? 'bg-amber-100 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`} title={unseenUpdate ? 'Your latest change is newer than their last visit' : 'The practice has seen the latest state of this request'}>
      {unseenUpdate ? 'Update not seen yet' : 'Seen by member'} · {fmtDateTime(row.lastSeenAt)}
    </span>
  );
}
