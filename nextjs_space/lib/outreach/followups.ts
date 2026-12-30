/**
 * Follow-up emails that a member approves once, for one named contact.
 *
 * The approval holds the address, the full text of every email and the planned dates. It is saved with the run
 * (stepHistory[0].approved), and the hourly job sends that text. Changing a saved sequence later changes nothing here.
 */
import { prisma } from '@/lib/db';
import { getPlanLimits } from '@/lib/plan-limits';
import { checkEligibility, DEFAULT_SKIP_RECENT_DAYS, nextSendWindow, normalizeEmail, SKIP_LABELS, timeZoneForZip, type SkipReason } from '@/lib/outreach/rules';
import { buildMergeContext, lintEmail, renderOutreachEmail, resolveMergeFields } from '@/lib/outreach/render';
import { parseSteps, validateSteps, type SequenceStep } from '@/lib/outreach/sequences';
import { appReplyReady, contactEmailState, contactsOptedOut, deliverToContact, identityFor, isEmailSandbox, isSequenceSandbox, isSuppressed, loadSender, remainingFor, type SenderUser } from '@/lib/outreach/send';

const DAY = 86_400_000;
const LIVE = ['active', 'paused'];
const CONTACT_SELECT = { id: true, name: true, email: true, practiceName: true, practiceType: true, specialty: true, city: true, zipCode: true, stage: true, isSample: true, phone: true, website: true, address: true, state: true } as const;

export interface ApprovedFollowups {
  v: 1;
  contactId: string;
  contactName: string;
  practiceName: string | null;
  email: string;
  sequenceId: string;
  sequenceName: string;
  /** Final text: names and practice details are already filled in. */
  steps: SequenceStep[];
  /** The contact's stage when the member approved. Moving on from it later ends the follow-ups. */
  stage: string;
  /** Approved while test mode was on: these emails only ever go to the member. */
  test?: boolean;
  approvedAt?: string;
}

export interface FollowupPreview {
  contactId: string;
  to: string;
  contactName: string;
  practiceName: string | null;
  test: boolean;
  /** Something the member must fix before approving. The emails are still shown. */
  blocked: { code: 'no_address' | 'no_reply_address'; message: string } | null;
  /** Practice name, postal address and opt-out line, as added to every email. */
  footer: string;
  emails: Array<{ name: string; channel: SequenceStep['channel']; subject: string; body: string; plannedFor: string; rightAway: boolean }>;
}

export type FollowupProblem = { ok: false; code: string; error: string };
const no = (code: string, error: string): FollowupProblem => ({ ok: false, code, error });

type History = Array<Record<string, any>>;
const historyOf = (raw: unknown): History => (Array.isArray(raw) ? (raw as History) : []);

/** The approved emails of a run, or null for a run that was started another way. */
export function approvedOf(stepHistory: unknown): ApprovedFollowups | null {
  const plan = historyOf(stepHistory)[0]?.approved as ApprovedFollowups | undefined;
  return plan?.v === 1 && Array.isArray(plan.steps) && plan.steps.length ? plan : null;
}

/** Real emails go out only when both test switches are off, and never for a run approved in test mode. */
export async function followupTestMode(plan?: Pick<ApprovedFollowups, 'test'> | null): Promise<boolean> {
  if (plan?.test) return true;
  const [email, sequence] = await Promise.all([isEmailSandbox(), isSequenceSandbox()]);
  return email || sequence;
}

type Hours = { sendWindowStart?: number | null; sendWindowEnd?: number | null } | null | undefined;
const windowFor = (at: Date, zip: string | null | undefined, hours: Hours) => nextSendWindow(at, timeZoneForZip(zip), hours?.sendWindowStart ?? 8, hours?.sendWindowEnd ?? 17);

/** When the next step is due. A late email or a pause never makes two emails go out close together. */
export function nextFollowupAt(a: { startedAt: Date; lastAt: Date; last: SequenceStep; next: SequenceStep; zip: string | null | undefined; hours: Hours }): Date {
  const planned = a.startedAt.getTime() + a.next.dayOffset * DAY;
  const afterLast = a.lastAt.getTime() + Math.max(1, a.next.dayOffset - a.last.dayOffset) * DAY;
  return windowFor(new Date(Math.max(planned, afterLast)), a.zip, a.hours);
}

type ContactForCheck = { id: string; name: string; email: string | null; isSample: boolean };

/** Why this contact cannot be emailed now, in words for the member. The short labels stay for lists of many contacts. */
function whyNot(reason: SkipReason, name: string, skipRecentDays: number): string {
  if (reason === 'invalid_email') return 'This email address does not look right. Check it and try again.';
  if (reason === 'bounced') return 'An earlier email to this address could not be delivered.';
  if (reason === 'recently_emailed') return `You emailed ${name} within the last ${skipRecentDays === 14 ? 'two weeks' : skipRecentDays === 1 ? 'day' : `${skipRecentDays} days`}.`;
  return `${SKIP_LABELS[reason]}.`;
}
const recentDays = (user: SenderUser) => user.outreachPreference?.skipRecentDays ?? DEFAULT_SKIP_RECENT_DAYS;

/** Everything that must be true before these emails may be approved. Checked when they are shown and again on approval. */
async function blocker(user: SenderUser, contact: ContactForCheck): Promise<FollowupProblem | null> {
  if (contact.isSample) return no('sample', 'This is a sample contact, so it cannot be emailed.');
  const email = contact.email ? normalizeEmail(contact.email) : '';
  if (!email) return no('missing_email', `${contact.name} has no email address yet.`);
  if ((await isSuppressed(user.id, email)) || (await contactsOptedOut([contact.id]))) return no('opted_out', `${contact.name} opted out of your emails.`);
  const state = await contactEmailState(contact.id, email);
  const skip = checkEligibility({ email, suppressed: false, hardBounced: state.hardBounced, lastEmailedAt: state.lastEmailedAt, skipRecentDays: recentDays(user) });
  if (skip) return no(skip, whyNot(skip, contact.name, recentDays(user)));
  if (await prisma.followUpSequenceRun.findFirst({ where: { contactId: contact.id, status: { in: LIVE } }, select: { id: true } })) return no('already_running', `${contact.name} is already getting follow-ups.`);
  const limit = getPlanLimits(user.plan).activeSequenceEnrollments;
  if (limit !== -1 && (await prisma.followUpSequenceRun.count({ where: { userId: user.id, status: 'active' } })) >= limit) return no('plan_limit', `Your plan allows ${limit} running follow-up ${limit === 1 ? 'sequence' : 'sequences'}.`);
  return null;
}

/** What the member can fix alone: the emails stay on screen, and approving waits. */
async function setupProblem(user: SenderUser, baseUrl: string): Promise<FollowupPreview['blocked']> {
  if (!identityFor(user, baseUrl).postalAddress) return { code: 'no_address', message: SKIP_LABELS.no_address };
  if (!(await appReplyReady(user.id))) return { code: 'no_reply_address', message: SKIP_LABELS.no_reply_address };
  return null;
}

/**
 * Prepares the emails for one contact to read and approve. Nothing is saved or sent.
 * The emails come from the caller (`steps`) or from one saved sequence. A missing sequence is refused; the default
 * one is never used in its place.
 */
export async function prepareFollowups(a: { userId: string; contactId: string; sequenceId?: string | null; steps?: unknown; baseUrl: string; now?: Date }): Promise<{ ok: true; plan: ApprovedFollowups; preview: FollowupPreview } | FollowupProblem> {
  const now = a.now ?? new Date();
  const user = await loadSender({ id: a.userId });
  if (!user) return no('no_sender', 'Your account could not be loaded.');
  const contact = a.contactId ? await findContact(user.id, a.contactId) : null;
  if (!contact) return no('no_contact', 'That contact was not found.');
  const problem = await blocker(user, contact);
  if (problem) return problem;

  let raw = parseSteps(a.steps);
  let sequence = { id: 'approved', name: `Follow-ups for ${contact.name}` };
  if (!raw.length) {
    const saved = a.sequenceId ? await prisma.outreachSequence.findFirst({ where: { id: a.sequenceId, isActive: true, OR: [{ userId: user.id }, { isSystem: true }] } }) : null;
    if (!saved) return no('no_sequence', 'That follow-up sequence was not found.');
    raw = parseSteps(saved.steps);
    sequence = { id: saved.id, name: saved.name };
  }
  const errors = validateSteps(raw, user.plan);
  if (errors.length) return no('steps', errors.join(' '));

  const identity = identityFor(user, a.baseUrl);
  const fields = buildMergeContext(contact, identity);
  const steps: SequenceStep[] = [];
  for (const s of raw.filter((x) => x.enabled)) {
    const r = renderOutreachEmail({ identity, contact, subject: s.subject, body: s.body, format: 'plain', baseUrl: a.baseUrl, trackingToken: 'preview' });
    if (r.unresolved.length) return no('merge_fields', `“${s.name}” is missing: ${r.unresolved.join(', ')}.`);
    const body = resolveMergeFields(s.body, fields).text.trim();
    if (s.channel === 'email') {
      const lint = lintEmail({ subject: r.subject, body: r.text, links: r.links, postalAddress: identity.postalAddress || 'missing' });
      if (lint.errors.length) return no('compliance', `“${s.name}”: ${lint.errors.join(' ')}`);
    }
    steps.push({ ...s, subject: r.subject, body, format: 'plain' });
  }
  if (steps[0].channel !== 'email') return no('steps', 'The first step must be an email.');

  const plan: ApprovedFollowups = { v: 1, contactId: contact.id, contactName: contact.name, practiceName: contact.practiceName, email: normalizeEmail(contact.email!), sequenceId: sequence.id, sequenceName: sequence.name, steps, stage: contact.stage };
  return { ok: true, plan, preview: await previewOf(user, contact, plan, a.baseUrl, now) };
}

type ContactRow = NonNullable<Awaited<ReturnType<typeof findContact>>>;
const findContact = (userId: string, id: string) => prisma.referralContact.findFirst({ where: { id, userId }, select: CONTACT_SELECT });

/** The signature and footer that sending adds to every email. */
function closingOf(user: SenderUser, contact: ContactRow, plan: ApprovedFollowups, baseUrl: string): { signature: string; footer: string } {
  const first = plan.steps[0];
  const text = renderOutreachEmail({ identity: identityFor(user, baseUrl), contact, subject: first.subject, body: first.body, format: 'plain', baseUrl, trackingToken: 'preview' }).text;
  const [signature, footer = ''] = text.slice(first.body.length).split('\n—\n');
  return { signature: signature.trimEnd(), footer: footer.replace(/ Opt out: \S+$/, ' Opt out') };
}

/** The emails as the partner will get them: the approved text, plus the signature and footer that sending adds. */
async function previewOf(user: SenderUser, contact: ContactRow, plan: ApprovedFollowups, baseUrl: string, now: Date): Promise<FollowupPreview> {
  const rightAway = plan.steps[0].dayOffset === 0 && (await remainingFor(user)) > 0;
  const dates = plannedDates(plan.steps, now, rightAway, contact.zipCode, user.outreachPreference);
  const { signature, footer } = closingOf(user, contact, plan, baseUrl);
  return {
    contactId: contact.id, to: plan.email, contactName: plan.contactName, practiceName: plan.practiceName, test: await followupTestMode(),
    blocked: await setupProblem(user, baseUrl), footer,
    emails: plan.steps.map((s, i) => ({ name: s.name, channel: s.channel, subject: s.subject, body: s.channel === 'email' ? s.body + signature : s.body, plannedFor: dates[i].toISOString(), rightAway: i === 0 && rightAway })),
  };
}

/** Today's dates, footer and open problems for emails that still wait for approval. The text never changes. */
export async function refreshPreview(userId: string, plan: ApprovedFollowups, baseUrl: string): Promise<FollowupPreview | null> {
  const user = await loadSender({ id: userId });
  const contact = user && approvedOf([{ approved: plan }]) ? await findContact(user.id, plan.contactId) : null;
  return user && contact ? previewOf(user, contact, plan, baseUrl, new Date()) : null;
}

function plannedDates(steps: SequenceStep[], start: Date, rightAway: boolean, zip: string | null | undefined, hours: Hours): Date[] {
  const first = rightAway ? start : windowFor(new Date(start.getTime() + Math.max(steps[0].dayOffset, steps[0].dayOffset === 0 ? 1 : 0) * DAY), zip, hours);
  const out = [first];
  for (let i = 1; i < steps.length; i++) out.push(nextFollowupAt({ startedAt: start, lastAt: out[i - 1], last: steps[i - 1], next: steps[i], zip, hours }));
  return out;
}

/** The member can fix these and approve the same emails afterwards. */
export const FIXABLE = ['no_address', 'no_reply_address'];

export type StartResult = { ok: true; runId: string; summary: string } | (FollowupProblem & { runId?: string });
const NOT_SENT = 'The first email was not sent. No follow-ups will go out.';

/** Starts the emails the member just approved. Every check runs again, because time passed since they were shown. */
export async function startFollowups(a: { userId: string; plan: ApprovedFollowups; baseUrl: string }): Promise<StartResult> {
  const user = await loadSender({ id: a.userId });
  if (!user) return no('no_sender', 'Your account could not be loaded.');
  if (approvedOf([{ approved: a.plan }]) === null) return no('steps', 'These emails could not be read. Ask for them again.');
  const contact = await findContact(user.id, a.plan.contactId);
  if (!contact) return no('no_contact', 'That contact was not found.');
  if (!contact.email || normalizeEmail(contact.email) !== a.plan.email) return no('email_changed', `The email address of ${contact.name} changed. Read and approve the emails again.`);
  const problem = await blocker(user, contact);
  if (problem) return problem;
  const setup = await setupProblem(user, a.baseUrl);
  if (setup) return no(setup.code, setup.message);

  const now = new Date();
  const remaining = await remainingFor(user);
  const [first, second] = a.plan.steps;
  const rightAway = first.dayOffset === 0 && remaining > 0;
  const plan: ApprovedFollowups = { ...a.plan, stage: contact.stage, test: await followupTestMode(), approvedAt: now.toISOString() };
  const firstAt = plannedDates(plan.steps, now, rightAway, contact.zipCode, user.outreachPreference)[0];
  // If the app stops while the first email goes out, the hourly job picks the run up. The same request id prevents a second copy.
  const nextSendAt = rightAway ? new Date(now.getTime() + 15 * 60_000) : firstAt;
  const limit = getPlanLimits(user.plan).activeSequenceEnrollments;
  const run = await prisma.$transaction(async (tx) => {
    // Two approvals at the same moment must not start two sequences for one person.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    if (await tx.followUpSequenceRun.findFirst({ where: { contactId: contact.id, status: { in: LIVE } }, select: { id: true } })) return null;
    if (limit !== -1 && (await tx.followUpSequenceRun.count({ where: { userId: user.id, status: 'active' } })) >= limit) return null;
    return tx.followUpSequenceRun.create({
      data: { userId: user.id, contactId: contact.id, sequenceId: plan.sequenceId, sequenceName: plan.sequenceName, currentStep: 0, totalSteps: plan.steps.length, status: 'active', nextSendAt, stepHistory: [{ approved: plan }] as unknown as object[] },
    });
  });
  if (!run) return no('already_running', `${contact.name} is already getting follow-ups, or your plan limit is reached.`);
  await prisma.referralContact.update({ where: { id: contact.id }, data: { enrolledSequenceId: plan.sequenceId, currentStepIndex: 0, nextFollowUpAt: firstAt } });
  await prisma.contactActivity.create({ data: { contactId: contact.id, type: 'sequence_enrolled', description: `You approved ${plan.steps.length} follow-up steps for ${contact.name}`, metadata: { runId: run.id, sequenceId: plan.sequenceId } } });
  if (!rightAway) return { ok: true, runId: run.id, summary: `Follow-ups for ${contact.name} are on. The first email is planned.` };

  const outcome = await deliverToContact({
    user, identity: identityFor(user, a.baseUrl), contact, subject: first.subject, body: first.body, requestedFormat: 'plain', requestedLayout: null, baseUrl: a.baseUrl, sandbox: Boolean(plan.test),
    requestId: `seq:${run.id}:0`, sequenceRunId: run.id, stepIndex: 0, remaining, requireAppReply: true,
  });
  if (outcome.kind === 'sent') {
    const sentAt = new Date();
    const nextAt = second ? nextFollowupAt({ startedAt: run.createdAt, lastAt: sentAt, last: first, next: second, zip: contact.zipCode, hours: user.outreachPreference }) : null;
    const progress = { currentStep: 1, lastSentAt: sentAt, lastEmailId: outcome.emailId, stepHistory: [{ approved: plan }, { stepIndex: 0, at: sentAt.toISOString(), channel: 'email', emailId: outcome.emailId, status: outcome.status }] as unknown as object[] };
    // The member can press Stop or Pause in another tab while the first email goes out. Their choice stays.
    const moved = await prisma.followUpSequenceRun.updateMany({ where: { id: run.id, status: 'active' }, data: { ...progress, nextSendAt: nextAt, status: second ? 'active' : 'completed', completedAt: second ? null : sentAt } });
    const paused = moved.count ? { count: 0 } : await prisma.followUpSequenceRun.updateMany({ where: { id: run.id, status: 'paused' }, data: { ...progress, nextSendAt: nextAt } });
    if (moved.count || paused.count) await prisma.referralContact.update({ where: { id: contact.id }, data: { currentStepIndex: 1, nextFollowUpAt: nextAt, ...(second ? {} : { enrolledSequenceId: null }) } });
    else await prisma.followUpSequenceRun.updateMany({ where: { id: run.id }, data: progress });
    return { ok: true, runId: run.id, summary: plan.test ? `Test mode: the first email went to your own inbox, not to ${contact.name}.` : `The first email went to ${contact.name}.` };
  }
  if (outcome.kind === 'skipped' && outcome.reason === 'stopped') return { ...no('stopped', 'You stopped the follow-ups before the first email was sent.'), runId: run.id };
  // Nothing reached the contact, so nothing may follow.
  const reason = outcome.kind === 'skipped' ? outcome.reason : 'send_failed';
  await prisma.followUpSequenceRun.updateMany({ where: { id: run.id, status: { in: LIVE } }, data: { status: 'stopped', stoppedReason: reason, nextSendAt: null } });
  await prisma.referralContact.update({ where: { id: contact.id }, data: { enrolledSequenceId: null, nextFollowUpAt: null } });
  await prisma.contactActivity.create({ data: { contactId: contact.id, type: 'sequence_stopped', description: NOT_SENT, metadata: { reason, runId: run.id } } });
  return { ...no(reason, outcome.kind === 'skipped' ? `${NOT_SENT} ${outcome.detail || whyNot(outcome.reason, contact.name, recentDays(user))}` : NOT_SENT), runId: run.id };
}

// ---------------------------------------------------------------------------
// What the screens show
// ---------------------------------------------------------------------------

const OPTED_OUT = ['asked_to_stop', 'unsubscribed', 'suppressed'];

export interface FollowupStatus {
  runId: string;
  contactId: string;
  contactName: string;
  practiceName: string | null;
  to: string;
  test: boolean;
  status: 'on' | 'paused' | 'stopped' | 'done';
  /** Why it stopped or paused, as a short code. */
  reason: string | null;
  /** Real emails that went out. In test mode this stays 0. */
  sent: number;
  /** Email steps that have not gone out. */
  left: number;
  firstEmailSent: boolean;
  seen: boolean;
  replyId: string | null;
  /** Practice name, postal address and opt-out line, as added to every email. */
  footer: string;
  steps: Array<{ name: string; channel: SequenceStep['channel']; subject: string; body: string; state: 'sent' | 'test' | 'task' | 'planned' | 'not_sent'; at: string | null }>;
}

type RunRow = { id: string; contactId: string; status: string; currentStep: number; nextSendAt: Date | null; createdAt: Date; stepHistory: unknown; stoppedReason: string | null; pausedReason: string | null };

export function describeFollowups(run: RunRow, extra: { zip?: string | null; hours?: Hours; replyId?: string | null; signature?: string; footer?: string } = {}): FollowupStatus | null {
  const plan = approvedOf(run.stepHistory);
  if (!plan) return null;
  const history = historyOf(run.stepHistory);
  const live = LIVE.includes(run.status);
  let lastAt = run.nextSendAt ?? run.createdAt;
  const steps = plan.steps.map((s, i) => {
    const done = history.find((h) => h.stepIndex === i && (h.emailId || h.result === 'task_created'));
    let state: FollowupStatus['steps'][number]['state'] = 'not_sent';
    let at: string | null = null;
    if (done) { state = done.result === 'task_created' ? 'task' : plan.test || done.test ? 'test' : 'sent'; at = String(done.at); }
    else if (live) {
      state = 'planned';
      if (i > run.currentStep) lastAt = nextFollowupAt({ startedAt: run.createdAt, lastAt, last: plan.steps[i - 1], next: s, zip: extra.zip, hours: extra.hours });
      at = lastAt.toISOString();
    }
    return { name: s.name, channel: s.channel, subject: s.subject, body: s.channel === 'email' ? s.body + (extra.signature ?? '') : s.body, state, at };
  });
  const emails = steps.filter((s) => s.channel === 'email');
  const raw = run.status === 'paused' ? run.pausedReason : live || run.status === 'completed' ? null : run.stoppedReason ?? 'member';
  return {
    runId: run.id, contactId: run.contactId, contactName: plan.contactName, practiceName: plan.practiceName, to: plan.email, test: Boolean(plan.test),
    status: run.status === 'active' ? 'on' : run.status === 'paused' ? 'paused' : run.status === 'completed' ? 'done' : 'stopped',
    reason: raw && OPTED_OUT.includes(raw) ? 'opted_out' : raw,
    sent: emails.filter((s) => s.state === 'sent').length,
    left: emails.filter((s) => s.state !== 'sent' && s.state !== 'test').length,
    firstEmailSent: steps[0].state === 'sent' || steps[0].state === 'test',
    seen: Boolean(history[0]?.seenAt),
    replyId: extra.replyId ?? null,
    footer: extra.footer ?? '',
    steps,
  };
}

/** The member's approved follow-ups, newest first. Never returns the text or subject of a partner's reply. */
export async function listFollowups(user: SenderUser, where: { runId?: string; contactId?: string; baseUrl: string }): Promise<FollowupStatus[]> {
  const runs = await prisma.followUpSequenceRun.findMany({ where: { userId: user.id, ...(where.runId ? { id: where.runId } : {}), ...(where.contactId ? { contactId: where.contactId } : {}) }, orderBy: { createdAt: 'desc' }, take: 50 });
  const mine = runs.filter((r) => approvedOf(r.stepHistory));
  if (!mine.length) return [];
  const contacts = await prisma.referralContact.findMany({ where: { id: { in: mine.map((r) => r.contactId) }, userId: user.id }, select: CONTACT_SELECT });
  const byId = new Map(contacts.map((c) => [c.id, c]));
  const out: FollowupStatus[] = [];
  for (const r of mine) {
    const reply = r.stoppedReason === 'replied'
      ? await prisma.outreachReply.findFirst({ where: { userId: user.id, contactId: r.contactId, receivedAt: { gte: r.createdAt } }, orderBy: { receivedAt: 'desc' }, select: { id: true } })
      : null;
    const contact = byId.get(r.contactId);
    const closing = contact ? closingOf(user, contact, approvedOf(r.stepHistory)!, where.baseUrl) : {};
    const status = describeFollowups(r, { zip: contact?.zipCode, hours: user.outreachPreference, replyId: reply?.id, ...closing });
    if (status) out.push(status);
  }
  return out;
}

/** Remembers that the member closed the message about a reply or an opt-out. It changes nothing else. */
export async function markFollowupSeen(userId: string, runId: string): Promise<boolean> {
  const run = await prisma.followUpSequenceRun.findFirst({ where: { id: runId, userId, status: { notIn: LIVE } } });
  if (!run || !approvedOf(run.stepHistory)) return false;
  const [head, ...rest] = historyOf(run.stepHistory);
  const saved = await prisma.followUpSequenceRun.updateMany({ where: { id: run.id, status: run.status }, data: { stepHistory: [{ ...head, seenAt: new Date().toISOString() }, ...rest] as unknown as object[] } });
  return saved.count > 0;
}
