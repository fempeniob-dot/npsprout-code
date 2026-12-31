'use client';
// What happened after the approval: what went out, what is coming, and why it stopped.
import { useEffect, useRef } from 'react';
import type { FollowupStatus } from '@/lib/outreach/followups';
import { Action, Actions, Calm, EmailList, Heading, Notice, PANEL, Problem, aboutEmails, type EmailRow } from './parts';
import { APPROVED, OPEN, firstNameOf, isToday, pastDay, plannedDay } from './words';

export interface FollowupRunProps {
  run: FollowupStatus;
  busy: boolean;
  error?: string | null;
  onStop: () => void;
  /** No pause button is drawn. A run the app paused can still be resumed. */
  onPause: () => void;
  onResume: () => void;
  onAddAddress: () => void;
  onSetUpReplies: () => void;
  onReply: () => void;
  onPlanStep: () => void;
  onSeen: () => void;
  /** Passed only when trying again is safe. Shown only while the first email has not gone out. */
  onRetry?: () => void;
}

const HELD = ['email_changed', 'approval_missing', 'review_changed', 'send_uncertain', 'send_failed'];
/** The member fixes these first. The button for it comes before Resume. */
const SETUP = ['no_address', 'no_sender_name', 'no_reply_address'];

type View = 'on' | 'paused' | 'stopped' | 'done' | 'failed' | 'replied' | 'optedOut';

function viewOf(run: FollowupStatus): View {
  if (run.reason === 'opted_out') return 'optedOut';
  if (run.reason === 'replied') return 'replied';
  // Both halves of "not sent, and nothing will follow" must be true.
  if (run.status === 'stopped' && !run.firstEmailSent) return 'failed';
  return run.status;
}

function rowOf(step: FollowupStatus['steps'][number], paused: boolean, footer: string): EmailRow {
  return { ...stateOf(step, paused), footer: step.channel === 'email' ? footer : undefined };
}

function stateOf(step: FollowupStatus['steps'][number], paused: boolean): EmailRow {
  const title = step.subject || step.name, task = step.channel !== 'email';
  const at = step.at;
  switch (step.state) {
    case 'sent': return { title, body: step.body, good: true, label: !at || isToday(at) ? APPROVED.sentToday : APPROVED.sentOn(pastDay(at)) };
    // A test copy went only to the member, so it is never called "sent".
    case 'test': return { title, body: step.body, good: true, label: !at || isToday(at) ? OPEN.testCopyToday : OPEN.testCopyOn(pastDay(at)) };
    case 'task': return { title, body: step.body, label: APPROVED.task };
    case 'planned': {
      const when = paused || !at ? OPEN.pausedRow : APPROVED.plannedFor(plannedDay(at));
      return { title, body: step.body, label: task ? `${APPROVED.task} · ${when}` : when };
    }
    default: return { title, body: step.body, off: true, label: APPROVED.willNotGo };
  }
}

const emailsOf = (run: FollowupStatus) => run.steps.filter(step => step.channel === 'email');
/** Handwritten steps. The app cannot know whether the member did them, so they always count as open. */
const tasksOf = (run: FollowupStatus) => run.steps.length - emailsOf(run).length;

/**
 * Whether the next email can go out right away. Only false when that is certain: it has a later date (Resume keeps that
 * date), or a task comes first (an email after a task is always planned at least a day later).
 */
function canGoNow(run: FollowupStatus): boolean {
  const next = run.steps.find(step => step.state === 'planned' || step.state === 'not_sent');
  return next?.channel === 'email' && !(Date.parse(next.at ?? '') > Date.now());
}

/** What starting these emails again would send, for Resume (`next`) and Try again (`first`). */
function aboutRun(run: FollowupStatus, which: 'next' | 'first') {
  const { runId, contactId, contactName, to, test, footer } = run;
  const left = emailsOf(run).filter(step => step.state !== 'sent' && step.state !== 'test');
  return aboutEmails({ count: left.length, contactName, to, test, now: canGoNow(run) && which }, [runId, contactId, contactName, to, test, footer, left.map(step => [step.subject, step.body])]);
}

function headOf(run: FollowupStatus, view: View): { title: string; sub?: string | null } {
  const who = [run.practiceName, run.to].filter(Boolean).join(' · ');
  if (view === 'replied') return { title: APPROVED.replied(run.contactName), sub: run.practiceName };
  if (view === 'optedOut') return { title: APPROVED.optedOut(run.contactName), sub: run.practiceName };
  if (view === 'failed') return { title: APPROVED.notSent, sub: APPROVED.noneWillGo };
  if (view === 'stopped') return { title: APPROVED.stopped, sub: run.test ? OPEN.testStopped : APPROVED.counts(run.sent, run.left) };
  return { title: view === 'on' ? APPROVED.on : view === 'paused' ? OPEN.paused : tasksOf(run) ? OPEN.noMore : OPEN.done, sub: who };
}

export function FollowupRun({ run, busy, error, onStop, onResume, onAddAddress, onSetUpReplies, onReply, onPlanStep, onSeen, onRetry }: FollowupRunProps) {
  const view = viewOf(run), first = firstNameOf(run.contactName), head = headOf(run, view);
  const emails = emailsOf(run), tasks = tasksOf(run), taskLine = tasks ? OPEN.tasks(tasks) : '';
  // A button that was pressed may be gone afterwards. Keyboard users then land on the new heading.
  // Changes that arrive on their own never move the focus.
  const heading = useRef<HTMLHeadingElement>(null), pressed = useRef(false);
  const press = (action: () => void) => () => { pressed.current = true; action(); };
  useEffect(() => { if (error) pressed.current = false; }, [error]);
  useEffect(() => { if (pressed.current) { pressed.current = false; heading.current?.focus(); } }, [view, run.seen]);

  return <section aria-label="Follow-up emails" className={PANEL}>
    <Heading ref={heading} title={head.title} sub={head.sub} />
    {run.test && run.left > 0 && (view === 'on' || view === 'paused') && <Calm>{OPEN.testBeforeSend(run.left, first)}</Calm>}
    {view === 'done' && emails.every(step => step.state === 'test') && <Calm>{OPEN.testDone}</Calm>}
    {error && <Problem>{error}</Problem>}

    {view === 'replied' && <>
      <Calm lead={APPROVED.stoppedLead}>{APPROVED.repliedStep(first)}</Calm>
      <Actions>
        <Action go busy={busy} onClick={onReply}>{APPROVED.reply(first)}</Action>
        {!run.seen && <Action busy={busy} onClick={press(onSeen)}>{APPROVED.notNow}</Action>}
      </Actions>
    </>}
    {view === 'optedOut' && <>
      <Calm lead={APPROVED.stoppedLead}>{APPROVED.optedOutStep(first)}</Calm>
      {/* Nothing here, or anywhere on these screens, allows emails again. */}
      <Actions>
        {!run.seen && <Action go busy={busy} onClick={press(onSeen)}>{APPROVED.ok}</Action>}
        <Action busy={busy} onClick={onPlanStep}>{APPROVED.planStep}</Action>
      </Actions>
    </>}

    {view !== 'failed' && <EmailList key={run.runId} rows={run.steps.map(step => rowOf(step, view === 'paused', run.footer))} />}

    {view === 'on' && <>
      {run.left === 0 ? <Notice lead={`${OPEN.noMore}.`}>{taskLine}</Notice>
        : emails.length > 1 ? <Notice lead={APPROVED.noticeLead}>{APPROVED.notice(first)}</Notice>
        : <Notice lead={OPEN.oneLater}>{[OPEN.oneLaterMore, taskLine].filter(Boolean).join(' ')}</Notice>}
      <Actions><Action spin busy={busy} onClick={press(onStop)}>{APPROVED.stop}</Action></Actions>
    </>}
    {view === 'paused' && <>
      <Calm>{OPEN.pausedBecause[run.reason ?? ''] ?? OPEN.pausedOther}</Calm>
      <Actions>
        {run.reason === 'no_address' && <Action go busy={busy} onClick={onAddAddress}>{APPROVED.addAddress}</Action>}
        {run.reason === 'no_sender_name' && <Action go busy={busy} onClick={onAddAddress}>{APPROVED.addName}</Action>}
        {run.reason === 'no_reply_address' && <Action go busy={busy} onClick={onSetUpReplies}>{OPEN.setUpReplies}</Action>}
        {/* These are on hold until the member stops them and reviews what is left. The server refuses to resume them. */}
        {!HELD.includes(run.reason ?? '') && <Action go={!SETUP.includes(run.reason ?? '')} sends about={aboutRun(run, 'next')} busy={busy} onClick={press(onResume)}>{OPEN.resume}</Action>}
        <Action busy={busy} onClick={press(onStop)}>{APPROVED.stop}</Action>
      </Actions>
    </>}
    {view === 'failed' && <Actions>
      {onRetry && !run.firstEmailSent && <Action go spin sends about={aboutRun(run, 'first')} busy={busy} onClick={press(onRetry)}>{APPROVED.tryAgain}</Action>}
      {!run.seen && <Action busy={busy} onClick={press(onSeen)}>{APPROVED.notNow}</Action>}
    </Actions>}
  </section>;
}
