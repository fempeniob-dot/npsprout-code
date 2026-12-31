'use client';
// The emails Maildred wrote to one partner, read and approved once.
import type { FollowupPreview } from '@/lib/outreach/followups';
import { Action, Actions, Calm, EmailList, Heading, Notice, PANEL, Problem, aboutEmails, type EmailRow } from './parts';
import { APPROVED, OPEN, firstNameOf, plannedDay } from './words';

export interface FollowupApprovalProps {
  preview: FollowupPreview;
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
}

function rowOf(email: FollowupPreview['emails'][number], footer: string): EmailRow {
  const byEmail = email.channel === 'email';
  const when = email.rightAway ? APPROVED.rightAway : APPROVED.plannedFor(plannedDay(email.plannedFor));
  return { title: email.subject || email.name, label: byEmail ? when : `${APPROVED.task} · ${when}`, body: email.body, footer: byEmail ? footer : undefined };
}

const emailCount = (preview: FollowupPreview) => preview.emails.filter(email => email.channel === 'email').length;

function aboutPreview(preview: FollowupPreview) {
  const { contactId, contactName, to, test, footer, emails } = preview;
  // The day, not the time: the time is worked out again on every load.
  return aboutEmails({ count: emailCount(preview), contactName, to, test, now: emails.find(email => email.channel === 'email')?.rightAway && 'first' },
    [contactId, contactName, to, test, footer, emails.map(email => [email.channel, email.subject, email.body, email.rightAway, plannedDay(email.plannedFor)])]);
}

/** The next step for these emails, and "Not now". */
export function FollowupChoices({ preview, busy, onApprove, onNotNow, onAddAddress, onSetUpReplies }: Pick<FollowupApprovalProps, 'preview' | 'busy' | 'onApprove' | 'onNotNow' | 'onAddAddress' | 'onSetUpReplies'>) {
  const n = emailCount(preview), blocked = preview.blocked;
  return <Actions>
    {!blocked && <Action go spin sends about={aboutPreview(preview)} busy={busy} onClick={onApprove}>{n === 1 ? OPEN.approveOne : APPROVED.approveAll(n)}</Action>}
    {blocked?.code === 'no_address' && <Action go busy={busy} onClick={onAddAddress}>{APPROVED.addAddress}</Action>}
    {blocked?.code === 'no_reply_address' && <Action go busy={busy} onClick={onSetUpReplies}>{OPEN.setUpReplies}</Action>}
    <Action busy={busy} onClick={onNotNow}>{APPROVED.notNow}</Action>
  </Actions>;
}

export function FollowupApproval({ preview, busy, error, onApprove, onNotNow, onAddAddress, onSetUpReplies, bare }: FollowupApprovalProps) {
  const n = emailCount(preview);
  const first = firstNameOf(preview.contactName), blocked = preview.blocked;
  const tasks = preview.emails.length - n, taskLine = tasks ? OPEN.tasks(tasks) : '';
  const later = !preview.emails.find(email => email.channel === 'email')?.rightAway;
  return <section aria-label="Follow-up emails" className={PANEL}>
    <Heading title={APPROVED.ask(n, preview.contactName)} sub={[preview.practiceName, preview.to].filter(Boolean).join(' · ')} />
    {preview.test && <Calm>{OPEN.testBeforeSend(n, first)}</Calm>}
    <EmailList key={preview.contactId} rows={preview.emails.map(email => rowOf(email, preview.footer))} />
    {blocked && <Problem>{blocked.message}</Problem>}
    {error && <Problem>{error}</Problem>}
    {n > 1 ? <Notice lead={APPROVED.noticeLead}>{APPROVED.notice(first)}</Notice>
      : later ? <Notice lead={OPEN.oneLater}>{[OPEN.oneLaterMore, taskLine].filter(Boolean).join(' ')}</Notice>
      : tasks > 0 && <Notice lead={OPEN.onlyThis}>{taskLine}</Notice>}
    {!bare && <FollowupChoices preview={preview} busy={busy} onApprove={onApprove} onNotNow={onNotNow} onAddAddress={onAddAddress} onSetUpReplies={onSetUpReplies} />}
  </section>;
}
