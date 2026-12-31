'use client';
// The emails Maildred wrote to one partner, read and approved once.
import type { Ref } from 'react';
import { Action, Actions, Calm, Details, EmailList, Heading, Notice, PANEL, Problem, aboutEmails, type EmailRow } from './parts';
import { contentOf, type ReviewPreview } from './use-followups';
import { APPROVED, OPEN, REVIEW, firstNameOf, plannedAt } from './words';

export interface FollowupApprovalProps {
  preview: ReviewPreview;
  busy: boolean;
  error?: string | null;
  onApprove: () => void;
  /** Asking for a change happens in the chat box ("Tell Maildred what to change"), so no button is drawn for it. */
  onChange: () => void;
  onNotNow: () => void;
  onAddAddress: () => void;
  onSetUpReplies: () => void;
  /** The page draws the buttons in its own bar, so they are left out here. */
  bare?: boolean;
  /** Where keyboard users land when these emails open. */
  headingRef?: Ref<HTMLHeadingElement>;
}

function rowOf(email: ReviewPreview['emails'][number], footer: string, zone?: string): EmailRow {
  const byEmail = email.channel === 'email';
  const when = email.rightAway ? APPROVED.rightAway : APPROVED.plannedFor(plannedAt(email.plannedFor, zone));
  return { title: email.subject || email.name, label: byEmail ? when : `${APPROVED.task} · ${when}`, body: email.body, footer: byEmail ? footer : undefined };
}

const emailCount = (preview: ReviewPreview) => preview.emails.filter(email => email.channel === 'email').length;

function aboutPreview(preview: ReviewPreview) {
  const { contactName, to, test, emails } = preview;
  return aboutEmails({ count: emailCount(preview), contactName, to, test, now: emails.find(email => email.channel === 'email')?.rightAway && 'first' },
    contentOf(preview));
}

/** The next step for these emails, and "Not now". */
export function FollowupChoices({ preview, busy, onApprove, onNotNow, onAddAddress, onSetUpReplies }: Pick<FollowupApprovalProps, 'preview' | 'busy' | 'onApprove' | 'onNotNow' | 'onAddAddress' | 'onSetUpReplies'>) {
  const n = emailCount(preview), blocked = preview.blocked, reading = preview.reading;
  // Approving waits while the emails are checked, after a check that failed, and after a change.
  return <Actions>
    {(reading?.state === 'failed' || reading?.state === 'changed') && <Action go busy={busy} onClick={reading.again}>{REVIEW.loadFresh}</Action>}
    {!blocked && <Action go={!reading || reading.state === 'checking'} spin sends about={aboutPreview(preview)} busy={busy || reading?.state === 'checking'} off={!!reading} onClick={onApprove}>{n === 1 ? OPEN.approveOne : APPROVED.approveAll(n)}</Action>}
    {blocked?.code === 'no_address' && <Action go busy={busy} onClick={onAddAddress}>{APPROVED.addAddress}</Action>}
    {blocked?.code === 'no_reply_address' && <Action go busy={busy} onClick={onSetUpReplies}>{OPEN.setUpReplies}</Action>}
    <Action busy={busy} onClick={onNotNow}>{APPROVED.notNow}</Action>
  </Actions>;
}

export function FollowupApproval({ preview, busy, error, onApprove, onNotNow, onAddAddress, onSetUpReplies, bare, headingRef }: FollowupApprovalProps) {
  const n = emailCount(preview);
  const first = firstNameOf(preview.contactName), { blocked, reading, deliveryTo } = preview;
  const tasks = preview.emails.length - n, taskLine = tasks ? OPEN.tasks(tasks) : '';
  const later = !preview.emails.find(email => email.channel === 'email')?.rightAway;
  return <section aria-label="Follow-up emails" className={PANEL}>
    {preview.test && (deliveryTo ? <Calm lead={REVIEW.testMode}>{REVIEW.testModeMore(deliveryTo)}</Calm> : <Calm>{OPEN.testBeforeSend(n, first)}</Calm>)}
    <Heading ref={headingRef} title={preview.test ? REVIEW.askTest(n) : APPROVED.ask(n, preview.contactName)} sub={!deliveryTo ? [preview.practiceName, preview.to].filter(Boolean).join(' · ') : preview.test ? REVIEW.checkTest(preview.contactName) : REVIEW.check} />
    {deliveryTo && <Details rows={[
      { name: REVIEW.partner, value: [preview.contactName, preview.practiceName].filter(Boolean).join(' · ') }, ...(preview.sender ? [{ name: REVIEW.from, value: preview.sender }] : []),
      { name: REVIEW.partnerEmail, value: preview.to }, { name: REVIEW.deliversTo, value: deliveryTo },
    ]} />}
    <EmailList key={preview.contactId} rows={preview.emails.map(email => rowOf(email, preview.footer, preview.timeZone))} />
    {blocked && <Problem>{blocked.message}</Problem>}
    {error && <Problem>{error}</Problem>}
    {reading?.state === 'changed' && <Problem><strong>{REVIEW.changed}.</strong> {REVIEW.changedMore}</Problem>}
    {reading?.state === 'failed' && <Problem>{REVIEW.refreshFailed}</Problem>}
    {reading?.state === 'settled' && <Problem>{REVIEW.answered}</Problem>}
    {preview.test && deliveryTo ? <Notice lead={REVIEW.testNotice}>{[REVIEW.testNoticeMore, taskLine].filter(Boolean).join(' ')}</Notice>
      : n > 1 ? <Notice lead={APPROVED.noticeLead}>{APPROVED.notice(first)}</Notice>
      : later ? <Notice lead={OPEN.oneLater}>{[OPEN.oneLaterMore, taskLine].filter(Boolean).join(' ')}</Notice>
      : tasks > 0 && <Notice lead={OPEN.onlyThis}>{taskLine}</Notice>}
    {!bare && <FollowupChoices preview={preview} busy={busy} onApprove={onApprove} onNotNow={onNotNow} onAddAddress={onAddAddress} onSetUpReplies={onSetUpReplies} />}
  </section>;
}
