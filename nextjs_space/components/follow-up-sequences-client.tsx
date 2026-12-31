'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Mail, Play, Pause, XCircle, CheckCircle2, AlertCircle, Loader2, Zap, Square
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';
import { agentAbout } from '@/lib/browser-vision/send-actions';
import { TEAM_CHANGED } from '@/components/ai-team/team-api';
import { EnrollPartners, PartnerReview, ReviewDialog } from '@/components/ai-team/followups/followup-review';
import type { ReviewOf } from '@/components/ai-team/followups/use-followups';
import { APPROVED, OPEN, REVIEW } from '@/components/ai-team/followups/words';

interface Contact {
  id: string;
  name: string;
  email: string | null;
  practiceName: string | null;
  stage: string;
}

interface SequenceRun {
  id: string;
  contactId: string;
  sequenceName: string;
  currentStep: number;
  totalSteps: number;
  status: string;
  nextSendAt: string | null;
  lastSentAt: string | null;
  completedAt: string | null;
  createdAt: string;
  contact: Contact | null;
  stepHistory: Array<{ step: number; sentAt: string }>;
  pausedReason?: string | null;
  canResume?: boolean;
  /** Why these emails may not go out until the member stops them and reviews what is left. */
  holdReason?: string | null;
  canReviewRemaining?: boolean;
}

/** Emails that wait for the member's OK. They have no run, so nothing goes out. */
interface WaitingReview { messageId: string; contactId: string; contactName: string; practiceName: string | null; status: 'pending' | 'kept' }
interface PageData { runs: SequenceRun[]; sequence: { sequenceId: string; name: string } | null; /** Null when the server does not list them. */ reviews: WaitingReview[] | null }

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  active: { label: 'Active', color: 'text-green-600 bg-green-50 dark:bg-green-950/30', icon: Play },
  paused: { label: 'Paused', color: 'text-yellow-600 bg-yellow-50 dark:bg-yellow-950/30', icon: Pause },
  completed: { label: 'Completed', color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/30', icon: CheckCircle2 },
  stopped: { label: 'Stopped', color: 'text-slate-600 bg-slate-100 dark:text-slate-300 dark:bg-slate-800', icon: Square },
  // Saved as "cancelled", shown in US spelling.
  cancelled: { label: 'Canceled', color: 'text-red-600 bg-red-50 dark:bg-red-950/30', icon: XCircle },
};
const HELD = { label: REVIEW.heldRow, color: 'text-red-700 bg-red-50 dark:text-red-300 dark:bg-red-950/30', icon: AlertCircle };
const UNKNOWN_STATUS = { label: 'Unknown', color: 'text-muted-foreground bg-muted', icon: AlertCircle };

const DONE = { pause: 'Sequence paused', resume: 'Sequence resumed', cancel: 'Sequence canceled' };
/** No answer, or one we can't read: the change may or may not be saved. */
const UNSURE = 'We could not tell if this worked. Emails may still go out. Reload the page to check.';

/** What Resume would do, for the question an on-screen agent asks before it presses it. */
const aboutResume = (run: SequenceRun) => agentAbout(run.contact?.email ? `Follow-ups to ${run.contact.name} (${run.contact.email})` : '', [run.id, run.contact, run.sequenceName, run.currentStep, run.totalSteps, run.nextSendAt]);

/** showGuide: standalone page only — inside Referrals the hub header already has this Guide me. */
export function FollowUpSequencesClient({ showGuide = false }: { showGuide?: boolean } = {}) {
  const [data, setData] = useState<PageData | null>(null);
  const [failed, setFailed] = useState(false);
  const [showEnroll, setShowEnroll] = useState(false);
  const [review, setReview] = useState<{ of: ReviewOf; name: string; practiceName: string | null; unclear?: boolean } | null>(null);
  /** Kept while this page is open, for a server that does not list them. */
  const [keptHere, setKeptHere] = useState<WaitingReview[]>([]);
  const [busyRun, setBusyRun] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [expandedRun, setExpandedRun] = useState<string | null>(null);
  const latest = useRef(0);
  /** Runs that were on hold because one email may have arrived. Stopping them can clear that reason. */
  const unclear = useRef(new Set<string>());

  const fetchData = useCallback(async () => {
    const mine = ++latest.current;
    let next: PageData | null = null;
    try {
      const res = await fetch('/api/follow-up-sequences', { cache: 'no-store' });
      const body = res.ok ? await res.json() : null;
      if (Array.isArray(body?.runs)) next = { runs: body.runs, sequence: body.defaultSequence?.sequenceId ? body.defaultSequence : null, reviews: Array.isArray(body.reviews) ? body.reviews : null };
    } catch { /* Shown as a failed load. */ }
    if (mine !== latest.current) return;
    setFailed(!next);
    // What was on screen stays, with the message above it.
    if (next) setData(next);
  }, []);

  useEffect(() => {
    void fetchData();
    // An approval here, or in the agent panel, changes this list.
    const again = () => void fetchData();
    if (typeof window !== 'undefined') window.addEventListener(TEAM_CHANGED, again);
    return () => { latest.current += 1; if (typeof window !== 'undefined') window.removeEventListener(TEAM_CHANGED, again); };
  }, [fetchData]);

  const retry = () => { setFailed(false); void fetchData(); };
  const runs = data?.runs ?? [], loading = !data && !failed;
  const reviews = data?.reviews ?? keptHere;
  const forget = (messageId: string) => setKeptHere(old => old.filter(one => one.messageId !== messageId));
  const keep = (contact: { id: string; name: string; practiceName: string | null }, messageId: string) =>
    setKeptHere(old => [{ messageId, contactId: contact.id, contactName: contact.name, practiceName: contact.practiceName, status: 'kept' as const }, ...old.filter(one => one.messageId !== messageId)]);

  /** The button that was pressed is gone afterwards, so keyboard users go back to that row. */
  const backToRow = (runId: string) => { if (typeof document !== 'undefined') document.getElementById?.(`follow-up-${runId}`)?.focus(); };

  const stopRun = async (run: SequenceRun) => {
    if (busyRun) return;
    if ((run.holdReason ?? run.pausedReason) === 'send_uncertain') unclear.current.add(run.id);
    setBusyRun(run.id);
    try {
      const res = await fetch(`/api/outreach/sequences/runs/${encodeURIComponent(run.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'stop' }) });
      const answer = await res.json().catch(() => null);
      if (res.ok && answer) { toast.success(`${APPROVED.stopped}. ${REVIEW.stopped}`); backToRow(run.id); }
      else toast.error(typeof answer?.error === 'string' && answer.error ? answer.error : UNSURE);
    } catch { toast.error(UNSURE); }
    setBusyRun(null);
    void fetchData();
  };

  const updateRun = async (runId: string, action: keyof typeof DONE) => {
    if (busyRun) return;
    setBusyRun(runId);
    try {
      const res = await fetch('/api/follow-up-sequences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId, action }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) { toast.success(DONE[action]); backToRow(runId); }
      else toast.error(typeof data?.error === 'string' && data.error ? data.error : UNSURE);
      void fetchData();
    } catch {
      toast.error(UNSURE);
    } finally {
      setBusyRun(null);
    }
  };

  const filteredRuns = filter === 'all' ? runs : runs.filter(r => r.status === filter);
  const activeCount = runs.filter(r => r.status === 'active').length;
  const completedCount = runs.filter(r => r.status === 'completed').length;

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">Follow-Up Sequences</h1>
          <p className="text-sm text-muted-foreground">Email sequences for referral contacts. You approve them for one partner at a time.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showGuide && <GuideMeButton tourId="referrals-follow-ups" />}
          {showGuide && <CoachTour tourId="referrals-follow-ups" />}
          <Button
            data-coach="fu-enroll"
            onClick={() => setShowEnroll(true)}
            size="sm"
            className="min-h-[44px]"
          >
            <Zap className="h-4 w-4 mr-1" /> Enroll Contacts
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3" data-coach="fu-stats">
        <Card className="border-none shadow-sm">
          <CardContent className="p-3 text-center">
            <p className="text-2xl font-bold text-primary">{activeCount}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Active</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-3 text-center">
            <p className="text-2xl font-bold text-green-600">{completedCount}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Completed</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-3 text-center">
            <p className="text-2xl font-bold">{runs.length}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total</p>
          </CardContent>
        </Card>
      </div>

      {failed && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
          <span className="min-w-0 flex-1">{REVIEW.pageFailed}</span>
          <Button size="sm" variant="outline" className="min-h-[44px]" onClick={retry}>{REVIEW.tryAgain}</Button>
        </div>
      )}

      {/* The sequence new reviews use */}
      <Card className="border-none shadow-sm" data-coach="fu-sequence">
        <CardContent className="flex items-start gap-2 p-4">
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="text-sm font-semibold break-words">{data?.sequence ? REVIEW.sequenceCard(data.sequence.name) : data ? REVIEW.noSequence : 'Follow-up sequence'}</p>
            <p className="text-sm text-muted-foreground">{data && !data.sequence ? REVIEW.noSequenceMore : REVIEW.sequenceMore}</p>
          </div>
        </CardContent>
      </Card>

      {/* Emails that wait for an answer */}
      {reviews.length > 0 && (
        <section aria-labelledby="follow-ups-waiting" className="space-y-2">
          <h2 id="follow-ups-waiting" className="text-base font-semibold">{REVIEW.waiting}</h2>
          <p className="text-sm text-muted-foreground">{REVIEW.waitingMore}</p>
          <ul className="space-y-2">
            {reviews.map(one => (
              <li key={one.messageId}>
                <Card className="border-none shadow-sm">
                  <CardContent className="flex flex-wrap items-center gap-3 p-3">
                    <div className="min-w-0 flex-1 basis-48 break-words">
                      <p className="text-sm font-medium">{one.contactName}</p>
                      <p className="text-xs text-muted-foreground">{[one.practiceName, one.status === 'kept' ? REVIEW.kept : REVIEW.pendingRow].filter(Boolean).join(' · ')}</p>
                    </div>
                    <Button size="sm" variant="outline" className="min-h-[44px]" aria-label={`${REVIEW.review} ${one.contactName}`} onClick={() => setReview({ of: { source: 'saved', messageId: one.messageId }, name: one.contactName, practiceName: one.practiceName })}>{REVIEW.review}</Button>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Filter */}
      <div className="flex gap-2 overflow-x-auto pb-1" data-coach="fu-filter">
        {['all', 'active', 'paused', 'completed', 'stopped', 'cancelled'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              'px-3 py-1.5 text-xs rounded-full whitespace-nowrap border transition-all',
              filter === f ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:border-primary/30'
            )}
          >
            {f === 'all' ? 'All' : (STATUS_CONFIG[f]?.label || f)} ({f === 'all' ? runs.length : runs.filter(r => r.status === f).length})
          </button>
        ))}
      </div>

      {/* Runs List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !data ? null : filteredRuns.length === 0 ? (
        <div className="text-center py-12">
          <Mail className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No sequences yet</p>
          <p className="text-xs text-muted-foreground mt-1">Enroll contacts to review their follow-up emails. Nothing goes out until you approve.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredRuns.map(run => {
            const open = run.status === 'active' || run.status === 'paused';
            const held = open && !!run.holdReason;
            const statusCfg = held ? HELD : STATUS_CONFIG[run.status] || UNKNOWN_STATUS;
            const busy = busyRun === run.id;
            const StatusIcon = statusCfg.icon;
            const isExpanded = expandedRun === run.id;
            const progress = ((run.currentStep) / run.totalSteps) * 100;

            return (
              <Card key={run.id} className="border-none shadow-sm">
                <CardContent className="p-3">
                  <button
                    id={`follow-up-${run.id}`}
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedRun(isExpanded ? null : run.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn('p-1.5 rounded-lg', statusCfg.color.split(' ').slice(1).join(' '))}>
                        <StatusIcon className={cn('h-4 w-4', statusCfg.color.split(' ')[0])} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{run.contact?.name || 'Unknown Contact'}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {run.contact?.practiceName || 'No practice'} · Step {run.currentStep + 1}/{run.totalSteps}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-medium', statusCfg.color)}>
                          {statusCfg.label}
                        </span>
                      </div>
                    </div>
                    {/* Progress bar */}
                    <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-border space-y-2">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <p className="text-muted-foreground">Email</p>
                          <p className="font-medium">{run.contact?.email || 'N/A'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Next Send</p>
                          <p className="font-medium">
                            {run.nextSendAt && open && !held
                              ? new Date(run.nextSendAt).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
                              : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Enrolled</p>
                          <p className="font-medium">
                            {new Date(run.createdAt).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Sequence</p>
                          <p className="font-medium truncate">{run.sequenceName}</p>
                        </div>
                      </div>
                      {held && <p className="text-sm">{REVIEW.held[run.holdReason!] ?? OPEN.pausedOther} {REVIEW.heldHelp}</p>}
                      {run.status === 'active' && !held && (
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => updateRun(run.id, 'pause')} disabled={busy} className="min-h-[44px] flex-1 text-xs">
                            <Pause className="h-3 w-3 mr-1" /> Pause
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => updateRun(run.id, 'cancel')} disabled={busy} className="min-h-[44px] flex-1 text-xs">
                            <XCircle className="h-3 w-3 mr-1" /> Cancel
                          </Button>
                        </div>
                      )}
                      {run.status === 'paused' && !held && (OPEN.pausedBecause[run.pausedReason ?? ''] || run.canResume === false) && (
                        <p className="text-sm">{OPEN.pausedBecause[run.pausedReason ?? ''] ?? REVIEW.resumeOff}</p>
                      )}
                      {(held || run.status === 'paused') && (
                        <div className="flex flex-wrap gap-2">
                          {!held && run.canResume !== false && (
                            <Button size="sm" data-agent-send onClick={() => updateRun(run.id, 'resume')} {...aboutResume(run)} disabled={busy} className="min-h-[44px] flex-1 text-xs">
                              <Play className="h-3 w-3 mr-1" /> Resume
                            </Button>
                          )}
                          <Button size="sm" variant="outline" onClick={() => stopRun(run)} disabled={busy} className="min-h-[44px] flex-1 text-xs">
                            {busy ? <Loader2 className="h-3 w-3 mr-1 animate-spin motion-reduce:animate-none" /> : <Square className="h-3 w-3 mr-1" />} {APPROVED.stop}
                          </Button>
                        </div>
                      )}
                      {run.status === 'stopped' && <p className="text-sm">{REVIEW.stopped}</p>}
                      {run.status === 'stopped' && run.canReviewRemaining && (
                        <Button size="sm" onClick={() => setReview({ of: { source: 'remaining', fromRunId: run.id }, name: run.contact?.name || 'Unknown Contact', practiceName: run.contact?.practiceName ?? null, unclear: unclear.current.has(run.id) || run.pausedReason === 'send_uncertain' })} className="min-h-[44px] w-full text-xs">
                          {REVIEW.reviewRemaining}
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {showEnroll && (
        <ReviewDialog label={REVIEW.enroll} onClose={() => setShowEnroll(false)}>
          <EnrollPartners
            sequence={data?.sequence ?? null}
            running={runs.filter(run => run.status === 'active' || run.status === 'paused').map(run => run.contactId)}
            page={data ? 'ready' : failed ? 'failed' : 'loading'}
            onReload={retry}
            onStage={(partner, stage) => { if (stage.at === 'kept') keep(partner, stage.messageId); if (stage.at === 'approved') forget(stage.messageId); }}
            onClose={() => setShowEnroll(false)}
          />
        </ReviewDialog>
      )}
      {review && (
        <ReviewDialog label={`${REVIEW.review} ${review.name}`} onClose={() => setReview(null)}>
          <PartnerReview
            of={review.of}
            name={review.name}
            practiceName={review.practiceName}
            unclear={review.unclear}
            onStage={stage => {
              if (stage.at === 'approved') forget(stage.messageId);
              if (stage.at === 'kept') { const run = review.of.source === 'remaining' ? runs.find(one => 'fromRunId' in review.of && one.id === review.of.fromRunId) : null; if (run?.contact) keep({ id: run.contactId, name: review.name, practiceName: review.practiceName }, stage.messageId); }
            }}
            onClose={() => setReview(null)}
            closeLabel={REVIEW.back}
          />
        </ReviewDialog>
      )}
    </div>
  );
}
