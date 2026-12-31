/**
 * Follow-up emails that a member approves once, for one named contact.
 *
 * The approval holds the address, the full text of every email and the planned dates. It is saved with the run
 * (stepHistory[0].approved), and the hourly job sends that text. Changing a saved sequence later changes nothing here.
 *
 * One review can be approved once. If anything the member read is no longer true, it is refused and a new review is needed.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getPlanLimits } from '@/lib/plan-limits';
import { checkEligibility, DEFAULT_SKIP_RECENT_DAYS, nextSendWindow, normalizeEmail, SKIP_LABELS, timeZoneForZip, type SkipReason } from '@/lib/outreach/rules';
import { buildMergeContext, emailClosing, lintEmail, renderOutreachEmail, resolveMergeFields } from '@/lib/outreach/render';
import { parseSteps, validateSteps, withCurrentWording, type SequenceStep } from '@/lib/outreach/sequences';
import { appReplyReady, contactEmailState, contactsOptedOut, deliverToContact, identityFor, isEmailSandbox, isSequenceSandbox, isSuppressed, loadSender, remainingFor, senderFor, UNCLEAR_SEND, type DeliverOutcome, type SenderUser } from '@/lib/outreach/send';

const DAY = 86_400_000;
const LIVE = ['active', 'paused'];
/** While the contact is in one of these stages, follow-ups may go out. */
const OPEN_STAGES = ['to_contact', 'contacted'];
/** An attempt younger than this may still be on its way. Older ones are unclear for good. */
const UNCLEAR_AFTER_MS = 15 * 60_000;
const CONTACT_SELECT = { id: true, name: true, email: true, practiceName: true, practiceType: true, specialty: true, city: true, zipCode: true, stage: true, isSample: true, phone: true, website: true, address: true, state: true, repliedAt: true } as const;

/** What the member saw next to the emails. Checked again on approval, and before each send. */
export interface FollowupReview {
  preparedAt: string;
  /** Where the partner is. Sending hours and dates follow this zone. */
  timeZone: string;
  deliveryTo: string;
  sender: string;
  /** The member's own sending address, or null when the platform sends. */
  mailbox: string | null;
  test: boolean;
  signature: string;
  footer: string;
  /** What was still missing. Fixing it changes the sender or footer, and that needs no new review. */
  blocked: string | null;
  plannedFor: string[];
  rightAway: boolean;
  /** The email that was already out. Its quiet period is part of the dates. */
  after?: { emailId: string | null; sentAt: string };
}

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
  /** Missing only in approvals from before reviews were saved. */
  review?: FollowupReview;
  /** These are the unsent emails of this earlier run. */
  fromRunId?: string;
  approvedAt?: string;
  approvedBy?: string;
  /** The review message that was approved. */
  messageId?: string;
}

export interface FollowupPreview {
  contactId: string;
  to: string;
  contactName: string;
  practiceName: string | null;
  /** The inbox these emails really go to: the partner's, or the member's own in test mode. */
  deliveryTo: string;
  sender: string;
  timeZone: string;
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

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/** The saved emails, or null when they are not complete enough to show or send. */
function readablePlan(raw: unknown): ApprovedFollowups | null {
  const plan = raw as ApprovedFollowups | null | undefined;
  if (plan?.v !== 1 || !isText(plan.contactId) || !isText(plan.email) || !Array.isArray(plan.steps) || !plan.steps.length) return null;
  const complete = plan.steps.every((s) => s && Number.isFinite(s.dayOffset) && isText(s.body) && (s.channel === 'handwritten' || (s.channel === 'email' && isText(s.subject))));
  return complete && plan.steps[0].channel === 'email' ? plan : null;
}

/** The approved emails of a run, or null when the run holds no proof that the member approved them. */
export function approvedOf(stepHistory: unknown): ApprovedFollowups | null {
  const plan = readablePlan(historyOf(stepHistory)[0]?.approved);
  return plan && isText(plan.approvedAt) && !Number.isNaN(Date.parse(plan.approvedAt)) ? plan : null;
}

/** Why a run may not send or resume, whatever its status. */
export function runHold(run: { stepHistory: unknown }, contactEmail: string | null): 'approval_missing' | 'email_changed' | null {
  const plan = approvedOf(run.stepHistory);
  if (!plan) return 'approval_missing';
  return contactEmail && normalizeEmail(contactEmail) === normalizeEmail(plan.email) ? null : 'email_changed';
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
  if (reason === 'recently_emailed') return `You emailed ${name} within the last ${skipRecentDays === 14 ? 'two weeks' : skipRecentDays === 1 ? 'day' : `${skipRecentDays} days`}.`;
  return SKIP_LABELS[reason].replace(/\.?$/, '.');
}
const recentDays = (user: SenderUser) => user.outreachPreference?.skipRecentDays ?? DEFAULT_SKIP_RECENT_DAYS;

/** The email that is already out: its quiet period moves the dates instead of refusing the review. */
type After = { emailId: string | null; sentAt: Date; dayOffset: number };

/** Everything that must be true before these emails may be approved. Checked when they are shown and again on approval. */
async function blocker(user: SenderUser, contact: ContactForCheck, after?: After | null): Promise<FollowupProblem | null> {
  if (contact.isSample) return no('sample', 'This is a sample contact, so it cannot be emailed.');
  const email = contact.email ? normalizeEmail(contact.email) : '';
  if (!email) return no('missing_email', `${contact.name} has no email address yet.`);
  if ((await isSuppressed(user.id, email)) || (await contactsOptedOut([contact.id]))) return no('opted_out', `${contact.name} opted out of your emails.`);
  const state = await contactEmailState(contact.id, email);
  const skip = checkEligibility({ email, suppressed: false, hardBounced: state.hardBounced, lastEmailedAt: state.lastEmailedAt, skipRecentDays: recentDays(user), overrideRecent: Boolean(after && state.lastEmailedAt && state.lastEmailedAt <= after.sentAt) });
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

type Prepared = { ok: true; plan: ApprovedFollowups; preview: FollowupPreview } | FollowupProblem;
type ContactRow = NonNullable<Awaited<ReturnType<typeof findContact>>>;
const findContact = (userId: string, id: string) => prisma.referralContact.findFirst({ where: { id, userId }, select: CONTACT_SELECT });
const findSequence = (userId: string, id: string) => prisma.outreachSequence.findFirst({ where: { id, isActive: true, OR: [{ userId }, { isSystem: true }] } });
const NO_SEQUENCE = 'That follow-up sequence was not found.';

/** A reply, a tracked click or a new stage since the member wrote to or read about this partner ends the follow-ups. */
async function endedSince(contact: ContactRow, since: Date, stage: string | null): Promise<boolean> {
  if (contact.repliedAt && contact.repliedAt >= since) return true;
  if (!OPEN_STAGES.includes(contact.stage) && contact.stage !== stage) return true;
  return Boolean(await prisma.outreachEmail.findFirst({ where: { contactId: contact.id, isTest: false, firstClickAt: { gte: since } }, select: { id: true } }));
}
const ended = (name: string) => no('ended', `${name} replied, opened a link or moved to another stage, so these follow-ups cannot be started.`);

/**
 * Prepares the emails for one contact to read and approve. Nothing is saved or sent.
 * The emails come from the caller (`steps`) or from one saved sequence. A missing sequence is refused; the default
 * one is never used in its place.
 *
 * With `afterEmail` only the emails after the introduction are prepared, because the member already sent a first email
 * on their own. The caller must have proved that this email belongs to the member, partner, address and request.
 */
export async function prepareFollowups(a: { userId: string; contactId: string; sequenceId?: string | null; steps?: unknown; baseUrl: string; now?: Date; afterEmail?: { id: string; sentAt: Date } }): Promise<Prepared> {
  const now = a.now ?? new Date();
  const user = await loadSender({ id: a.userId });
  if (!user) return no('no_sender', 'Your account could not be loaded.');
  const contact = a.contactId ? await findContact(user.id, a.contactId) : null;
  if (!contact) return no('no_contact', 'That contact was not found.');

  let raw = parseSteps(a.steps);
  let sequence = { id: 'approved', name: `Follow-ups for ${contact.name}` };
  let after: After | null = null, test = false;
  if (a.afterEmail) {
    after = { emailId: a.afterEmail.id, sentAt: a.afterEmail.sentAt, dayOffset: 0 };
    if (await endedSince(contact, after.sentAt, contact.stage)) return ended(contact.name);
    // After a test email the follow-ups stay a test too, also when test mode is turned off later.
    test = Boolean(await prisma.outreachEmail.findFirst({ where: { id: a.afterEmail.id, userId: user.id, isTest: true }, select: { id: true } }));
  }
  const problem = await blocker(user, contact, after);
  if (problem) return problem;
  if (!raw.length) {
    const saved = a.sequenceId ? await findSequence(user.id, a.sequenceId) : null;
    if (!saved) return no('no_sequence', NO_SEQUENCE);
    raw = parseSteps(withCurrentWording(saved).steps);
    sequence = { id: saved.id, name: saved.name };
    // Only the default sequence is known to start with an introduction. The first step of another list may say
    // something the partner has not read yet, so it is never dropped.
    if (after && !(saved.isSystem && saved.isDefault)) return no('unsupported_sequence', 'This sequence cannot continue from a separate email.');
  }
  if (after) raw = raw.filter((s) => s.dayOffset > 0);
  return prepare({ user, contact, raw, sequence, after, test, baseUrl: a.baseUrl, now });
}

/** Reasons a run can stop for that also end every later review of it. */
export const ENDED_REASONS = ['replied', 'clicked', 'stage_moved', 'not_interested', 'asked_to_stop', 'unsubscribed', 'suppressed'];

/**
 * Prepares the unsent emails of a stopped run for a new approval. Nothing is saved or sent, and the old run stays stopped.
 * An email that was sent, or that may have been sent, is never offered again. One that clearly failed comes first.
 */
export async function prepareRemaining(a: { userId: string; runId: string; baseUrl: string; now?: Date }): Promise<Prepared> {
  const now = a.now ?? new Date();
  const user = await loadSender({ id: a.userId });
  if (!user) return no('no_sender', 'Your account could not be loaded.');
  const run = a.runId ? await prisma.followUpSequenceRun.findFirst({ where: { id: a.runId, userId: user.id } }) : null;
  if (!run) return no('no_run', 'Those follow-ups were not found.');
  if (run.status !== 'stopped') return no('not_stopped', 'Stop these follow-ups first.');
  const emails = await prisma.outreachEmail.findMany({ where: { sequenceRunId: run.id, userId: user.id, status: { notIn: ['failed', 'skipped', 'scheduled'] } }, select: { id: true, stepIndex: true, status: true, sentAt: true, createdAt: true, isTest: true } });
  if (emails.some((e) => e.status === 'queued' && now.getTime() - e.createdAt.getTime() < UNCLEAR_AFTER_MS)) return no('send_uncertain', 'We are still checking whether the last email was sent. Try again in 15 minutes.');
  const contact = await findContact(user.id, run.contactId);
  if (!contact) return no('no_contact', 'That contact was not found.');
  const approved = approvedOf(run.stepHistory);
  if (ENDED_REASONS.includes(run.stoppedReason ?? '') || (await endedSince(contact, run.createdAt, approved?.stage ?? null))) return ended(contact.name);

  let all = approved?.steps ?? [];
  if (!approved) {
    const saved = await findSequence(user.id, run.sequenceId);
    if (!saved) return no('no_sequence', NO_SEQUENCE);
    all = parseSteps(withCurrentWording(saved).steps).filter((s) => s.enabled);
  }
  const out = new Map<number, { id: string | null; at: Date }>();
  for (const h of historyOf(run.stepHistory)) if (Number.isInteger(h.stepIndex) && (h.emailId || h.result === 'task_created')) out.set(h.stepIndex, { id: h.emailId ?? null, at: new Date(h.at) });
  for (const e of emails) if (e.stepIndex !== null) out.set(e.stepIndex, { id: e.id, at: e.sentAt ?? e.createdAt });
  const left = all.filter((_, i) => i >= run.currentStep && !out.has(i));
  // A card task before the next email is not repeated here: a review always starts with an email.
  const raw = left.slice(Math.max(0, left.findIndex((s) => s.channel === 'email')));
  if (!raw.some((s) => s.channel === 'email')) return no('nothing_left', 'Every email of these follow-ups was already sent or may have been sent.');

  const mailed = [...out].filter(([i]) => all[i]?.channel !== 'handwritten').sort(([, x], [, y]) => y.at.getTime() - x.at.getTime())[0];
  // When no email of this run went out, the email it followed still counts: the member's separate first email, or the
  // last one of an earlier run.
  const before = approved?.review?.after;
  const after: After | null = mailed ? { emailId: mailed[1].id, sentAt: mailed[1].at, dayOffset: all[mailed[0]]?.dayOffset ?? 0 }
    : before ? { emailId: before.emailId, sentAt: new Date(before.sentAt), dayOffset: 0 } : null;
  // Approved steps are counted from the first date, so that date itself says how early the first email may go.
  const notBefore = !mailed && approved?.review ? new Date(approved.review.plannedFor[0]) : null;
  const problem = await blocker(user, contact, after);
  if (problem) return problem;
  const ready = await prepare({ user, contact, raw, sequence: { id: run.sequenceId, name: run.sequenceName }, after, test: Boolean(approved?.test) || emails.some((e) => e.isTest), notBefore, baseUrl: a.baseUrl, now });
  if (ready.ok) ready.plan.fromRunId = run.id;
  return ready;
}

/** Fills in the text and freezes everything the member is about to read. */
async function prepare(a: { user: SenderUser; contact: ContactRow; raw: SequenceStep[]; sequence: { id: string; name: string }; after: After | null; test: boolean; notBefore?: Date | null; baseUrl: string; now: Date }): Promise<Prepared> {
  const { user, contact } = a;
  const errors = validateSteps(a.raw, user.plan);
  if (errors.length) return no('steps', errors.join(' '));
  const identity = identityFor(user, a.baseUrl);
  if (!identity.senderName) return no('no_sender_name', SKIP_LABELS.no_sender_name);
  const fields = buildMergeContext(contact, identity);
  const steps: SequenceStep[] = [];
  for (const s of a.raw.filter((x) => x.enabled)) {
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

  const plan: ApprovedFollowups = { v: 1, contactId: contact.id, contactName: contact.name, practiceName: contact.practiceName, email: normalizeEmail(contact.email!), sequenceId: a.sequence.id, sequenceName: a.sequence.name, steps, stage: contact.stage, ...(a.test ? { test: true } : {}) };
  const review = await reviewOf(user, contact, plan, a.baseUrl, a.now, a.after, a.notBefore);
  // The first date is fixed from here on, so later steps only keep their distance to it.
  if (!review.rightAway) plan.steps = steps.map((s) => ({ ...s, dayOffset: s.dayOffset - steps[0].dayOffset }));
  plan.review = review;
  return { ok: true, plan, preview: previewOf(plan, review, await setupProblem(user, a.baseUrl)) };
}

/** Where the emails go, who they come from, and the closing under them, as of now. */
async function surroundings(user: SenderUser, plan: ApprovedFollowups, baseUrl: string) {
  const identity = identityFor(user, baseUrl), test = await followupTestMode(plan);
  return { test, deliveryTo: test ? user.email : plan.email, ...(await senderFor(user.id, identity.senderName, baseUrl)), ...emailClosing(identity) };
}

async function reviewOf(user: SenderUser, contact: ContactRow, plan: ApprovedFollowups, baseUrl: string, now: Date, after: After | null, notBefore?: Date | null): Promise<FollowupReview> {
  const rightAway = !after && !(notBefore && notBefore > now) && plan.steps[0].dayOffset === 0 && (await remainingFor(user)) > 0;
  const dates = plannedDates(plan.steps, now, rightAway, contact.zipCode, user.outreachPreference, after, recentDays(user), notBefore);
  return {
    preparedAt: now.toISOString(), timeZone: timeZoneForZip(contact.zipCode), ...(await surroundings(user, plan, baseUrl)), blocked: (await setupProblem(user, baseUrl))?.code ?? null,
    plannedFor: dates.map((d) => d.toISOString()), rightAway, ...(after ? { after: { emailId: after.emailId, sentAt: after.sentAt.toISOString() } } : {}),
  };
}

/** The emails as the partner will get them: the approved text, plus the signature and footer that sending adds. */
function previewOf(plan: ApprovedFollowups, review: FollowupReview, blocked: FollowupPreview['blocked']): FollowupPreview {
  return {
    contactId: plan.contactId, to: plan.email, contactName: plan.contactName, practiceName: plan.practiceName,
    deliveryTo: review.deliveryTo, sender: review.sender, timeZone: review.timeZone, test: review.test, blocked, footer: review.footer,
    emails: plan.steps.map((s, i) => ({ name: s.name, channel: s.channel, subject: s.subject, body: s.channel === 'email' ? s.body + review.signature : s.body, plannedFor: review.plannedFor[i], rightAway: i === 0 && review.rightAway })),
  };
}

/**
 * The review as the member was shown it, with today's open setup problems. The text, dates and destination never change:
 * approval refuses a review that is no longer true, and a new one has to be prepared.
 */
export async function refreshPreview(userId: string, plan: ApprovedFollowups, baseUrl: string): Promise<FollowupPreview | null> {
  const user = await loadSender({ id: userId });
  const contact = user && readablePlan(plan) ? await findContact(user.id, plan.contactId) : null;
  if (!user || !contact) return null;
  const saved = plan.review;
  if (!saved) return previewOf(plan, await reviewOf(user, contact, plan, baseUrl, new Date(), null), await setupProblem(user, baseUrl));
  const { sender, signature, footer } = await surroundings(user, plan, baseUrl);
  return previewOf(plan, saved.blocked ? { ...saved, sender, signature, footer } : saved, await setupProblem(user, baseUrl));
}

function plannedDates(steps: SequenceStep[], start: Date, rightAway: boolean, zip: string | null | undefined, hours: Hours, after: After | null, quietDays: number, notBefore?: Date | null): Date[] {
  const wait = Math.max(steps[0].dayOffset, 1) * DAY;
  const earliest = after ? Math.max(start.getTime() + DAY, after.sentAt.getTime() + Math.max(1, steps[0].dayOffset - after.dayOffset, quietDays) * DAY) : start.getTime() + wait;
  const out = [rightAway ? start : windowFor(new Date(Math.max(earliest, notBefore?.getTime() ?? 0)), zip, hours)];
  for (let i = 1; i < steps.length; i++) out.push(nextFollowupAt({ startedAt: after?.sentAt ?? start, lastAt: out[i - 1], last: steps[i - 1], next: steps[i], zip, hours }));
  return out;
}

const dayIn = (at: Date, timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(at);

/** True when something the member read before pressing Approve is no longer so. */
async function outdated(user: SenderUser, plan: ApprovedFollowups, baseUrl: string, now: Date, remaining: number): Promise<boolean> {
  const seen = plan.review;
  if (!seen?.plannedFor?.length || seen.plannedFor.length !== plan.steps.length) return true;
  const first = new Date(seen.plannedFor[0]);
  if (seen.rightAway ? remaining <= 0 || dayIn(first, seen.timeZone) !== dayIn(now, seen.timeZone) : first <= now) return true;
  const is = await surroundings(user, plan, baseUrl);
  if (is.test !== seen.test || is.deliveryTo !== seen.deliveryTo) return true;
  return !seen.blocked && (is.sender !== seen.sender || is.mailbox !== seen.mailbox || is.signature !== seen.signature || is.footer !== seen.footer);
}

/** The member can fix these and approve the same emails afterwards. */
export const FIXABLE = ['no_address', 'no_reply_address'];

export interface StartProgress {
  nextSendAt?: string;
  counts?: { sent: number; test: number; remaining: number };
}
export type StartResult = ({ ok: true; runId: string; summary: string } & StartProgress) | (FollowupProblem & { runId?: string } & StartProgress);
const NOT_SENT = 'The first email was not sent. No follow-ups will go out.';
const ON_HOLD = 'The first email was not sent, and the follow-ups are paused.';

/** What is saved now, for the screen. Without a readable run it says nothing instead of guessing. */
async function progressOf(userId: string, runId: string): Promise<StartProgress> {
  const run = await prisma.followUpSequenceRun.findFirst({ where: { id: runId, userId } }).catch(() => null);
  const now = run && describeFollowups(run);
  if (!run || !now) return {};
  return {
    ...(run.status === 'active' && run.nextSendAt ? { nextSendAt: run.nextSendAt.toISOString() } : {}),
    counts: { sent: now.sent, test: now.steps.filter((s) => s.state === 'test').length, remaining: LIVE.includes(run.status) ? now.left : 0 },
  };
}

/** The run is settled by now, so a failure here must not tell the member that it did not start. Only the code is logged. */
const logged = (part: string) => (e: unknown) => {
  const { code, name } = (e ?? {}) as { code?: unknown; name?: unknown };
  console.error('[followups] started, but one part was not saved:', { part, error: code ?? name });
  return { count: 0 };
};
class AlreadyUsed extends Error {}

/**
 * Starts the emails the member just approved. Every check runs again, because time passed since they were shown.
 * `approval.link` ties the review message to the new run in the same transaction, before anything is sent. When it
 * answers false, the review was changed or used meanwhile and no run is created.
 */
export async function startFollowups(a: { userId: string; plan: ApprovedFollowups; baseUrl: string; approval: { messageId: string; link: (tx: Prisma.TransactionClient, runId: string) => Promise<boolean> } }): Promise<StartResult> {
  const user = await loadSender({ id: a.userId });
  if (!user) return no('no_sender', 'Your account could not be loaded.');
  if (!readablePlan(a.plan)) return no('steps', 'These emails could not be read. Ask for them again.');
  const contact = await findContact(user.id, a.plan.contactId);
  if (!contact) return no('no_contact', 'That contact was not found.');
  if (!contact.email || normalizeEmail(contact.email) !== a.plan.email) return no('email_changed', `The email address of ${contact.name} changed. Read and approve the emails again.`);
  const seen = a.plan.review;
  const after = seen?.after ? { emailId: seen.after.emailId, sentAt: new Date(seen.after.sentAt), dayOffset: 0 } : null;
  const problem = await blocker(user, contact, after);
  if (problem) return problem;
  const since = after?.sentAt ?? (seen ? new Date(seen.preparedAt) : null);
  if (since && (await endedSince(contact, since, a.plan.stage))) return ended(contact.name);
  const identity = identityFor(user, a.baseUrl);
  if (!identity.senderName) return no('no_sender_name', SKIP_LABELS.no_sender_name);
  const setup = await setupProblem(user, a.baseUrl);
  if (setup) return no(setup.code, setup.message);

  const now = new Date();
  const remaining = await remainingFor(user);
  if (!seen || (await outdated(user, a.plan, a.baseUrl, now, remaining))) return no('review_changed', 'The dates, sender or destination changed since these emails were prepared. Read and approve them again.');
  const [first, second] = a.plan.steps;
  const { rightAway } = seen;
  const { test, ...shown } = await surroundings(user, a.plan, a.baseUrl);
  const plan: ApprovedFollowups = { ...a.plan, stage: contact.stage, test, review: { ...seen, ...shown, blocked: null }, approvedAt: now.toISOString(), approvedBy: user.id, messageId: a.approval.messageId };
  const firstAt = rightAway ? now : new Date(seen.plannedFor[0]);
  // If the app stops while the first email goes out, the hourly job finds the run. The same request id prevents a second copy.
  const nextSendAt = rightAway ? new Date(now.getTime() + UNCLEAR_AFTER_MS) : firstAt;
  const limit = getPlanLimits(user.plan).activeSequenceEnrollments;
  const run = await prisma.$transaction(async (tx) => {
    // Two approvals at the same moment must not start two sequences for one person.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    if (await tx.followUpSequenceRun.findFirst({ where: { contactId: contact.id, status: { in: LIVE } }, select: { id: true } })) return null;
    if (limit !== -1 && (await tx.followUpSequenceRun.count({ where: { userId: user.id, status: 'active' } })) >= limit) return null;
    const created = await tx.followUpSequenceRun.create({
      data: { userId: user.id, contactId: contact.id, sequenceId: plan.sequenceId, sequenceName: plan.sequenceName, currentStep: 0, totalSteps: plan.steps.length, status: 'active', nextSendAt, stepHistory: [{ approved: plan }] as unknown as object[] },
    });
    if (!(await a.approval.link(tx, created.id))) throw new AlreadyUsed();
    return created;
  }).catch((e) => {
    if (e instanceof AlreadyUsed) return 'used' as const;
    throw e;
  });
  if (run === 'used') return no('review_changed', 'These emails changed or were already approved. Open them again to see where they stand.');
  if (!run) return no('already_running', `${contact.name} is already getting follow-ups, or your plan limit is reached.`);
  await prisma.referralContact.update({ where: { id: contact.id }, data: { enrolledSequenceId: plan.sequenceId, currentStepIndex: 0, nextFollowUpAt: firstAt } }).catch(logged('contact'));
  await prisma.contactActivity.create({ data: { contactId: contact.id, type: 'sequence_enrolled', description: `You approved ${plan.steps.length} follow-up steps for ${contact.name}`, metadata: { runId: run.id, sequenceId: plan.sequenceId } } }).catch(logged('history'));
  if (!rightAway) return { ok: true, runId: run.id, summary: `Follow-ups for ${contact.name} are on. The first email is planned.`, ...(await progressOf(user.id, run.id)) };

  const outcome = await deliverToContact({
    user, identity, contact, subject: first.subject, body: first.body, requestedFormat: 'plain', requestedLayout: null, baseUrl: a.baseUrl, sandbox: test,
    requestId: `seq:${run.id}:0`, sequenceRunId: run.id, stepIndex: 0, remaining, requireAppReply: true,
  }).catch((e): DeliverOutcome => {
    // Nobody can tell how far it got, so it counts as unclear.
    logged('first email')(e);
    return { kind: 'uncertain', emailId: '', error: UNCLEAR_SEND };
  });
  const answer = async (problem: FollowupProblem): Promise<StartResult> => ({ ...problem, runId: run.id, ...(await progressOf(user.id, run.id)) });
  /** Keeps the run for the member to look at. If they stopped or paused it meanwhile, their choice stays. */
  const pause = async (reason: string, why: string) => {
    const held = await prisma.followUpSequenceRun.updateMany({ where: { id: run.id, status: 'active' }, data: { status: 'paused', pausedAt: new Date(), pausedReason: reason, nextSendAt: null } }).catch(logged('pause'));
    if (!held.count) return;
    await prisma.referralContact.update({ where: { id: contact.id }, data: { nextFollowUpAt: null } }).catch(logged('contact'));
    await prisma.contactActivity.create({ data: { contactId: contact.id, type: 'sequence_paused', description: `Follow-ups paused. ${why}`, metadata: { reason, runId: run.id } } }).catch(logged('history'));
  };
  if (outcome.kind === 'sent') {
    const sentAt = new Date();
    const nextAt = second ? nextFollowupAt({ startedAt: run.createdAt, lastAt: sentAt, last: first, next: second, zip: contact.zipCode, hours: user.outreachPreference }) : null;
    const progress = { currentStep: 1, lastSentAt: sentAt, lastEmailId: outcome.emailId, stepHistory: [{ approved: plan }, { stepIndex: 0, at: sentAt.toISOString(), channel: 'email', emailId: outcome.emailId, status: outcome.status }] as unknown as object[] };
    try {
      // The member can press Stop or Pause in another tab while the first email goes out. Their choice stays.
      const moved = await prisma.followUpSequenceRun.updateMany({ where: { id: run.id, status: 'active' }, data: { ...progress, nextSendAt: nextAt, status: second ? 'active' : 'completed', completedAt: second ? null : sentAt } });
      const paused = moved.count ? { count: 0 } : await prisma.followUpSequenceRun.updateMany({ where: { id: run.id, status: 'paused' }, data: { ...progress, nextSendAt: nextAt } });
      if (moved.count || paused.count) await prisma.referralContact.update({ where: { id: contact.id }, data: { currentStepIndex: 1, nextFollowUpAt: nextAt, ...(second ? {} : { enrolledSequenceId: null }) } });
      else await prisma.followUpSequenceRun.updateMany({ where: { id: run.id }, data: progress });
    } catch (e) {
      // The email is out. The hourly job finds it by its request id and moves on without a second copy.
      logged('progress')(e);
    }
    return { ok: true, runId: run.id, summary: test ? `Test mode: the first email went to your own inbox, not to ${contact.name}.` : `The first email went to ${contact.name}.`, ...(await progressOf(user.id, run.id)) };
  }
  if (outcome.kind === 'uncertain' || (outcome.kind === 'skipped' && outcome.reason === 'duplicate')) {
    // The hourly job may have picked up the same email. Either way nobody sends it again.
    await pause('send_uncertain', UNCLEAR_SEND);
    return answer(no('send_uncertain', `${UNCLEAR_SEND} The follow-ups are paused.`));
  }
  if (outcome.kind === 'skipped' && outcome.reason === 'stopped') {
    const now = await prisma.followUpSequenceRun.findFirst({ where: { id: run.id, userId: user.id }, select: { status: true, pausedReason: true, stoppedReason: true } }).catch(() => null);
    const reason = now?.status === 'paused' ? now.pausedReason : now?.stoppedReason;
    if (reason === 'member') return answer(no('stopped', 'You stopped the follow-ups before the first email was sent.'));
    return answer(now?.status === 'paused' && reason ? no(reason, outcome.detail ? `${ON_HOLD} ${outcome.detail}` : ON_HOLD) : no('stopped', NOT_SENT));
  }
  if (outcome.kind === 'skipped' && (outcome.reason === 'no_address' || outcome.reason === 'no_reply_address')) {
    // Setup was lost a moment ago. The member can fix it and resume the emails they approved.
    await pause(outcome.reason, SKIP_LABELS[outcome.reason]);
    return answer(no(outcome.reason, `${ON_HOLD} ${SKIP_LABELS[outcome.reason]}`));
  }
  // Nothing reached the contact, so nothing may follow.
  const reason = outcome.kind === 'skipped' ? outcome.reason : 'send_failed';
  await prisma.followUpSequenceRun.updateMany({ where: { id: run.id, status: { in: LIVE } }, data: { status: 'stopped', stoppedReason: reason, nextSendAt: null } });
  await prisma.referralContact.update({ where: { id: contact.id }, data: { enrolledSequenceId: null, nextFollowUpAt: null } }).catch(logged('contact'));
  await prisma.contactActivity.create({ data: { contactId: contact.id, type: 'sequence_stopped', description: NOT_SENT, metadata: { reason, runId: run.id } } }).catch(logged('history'));
  return answer(no(reason, outcome.kind === 'skipped' ? `${NOT_SENT} ${outcome.detail || whyNot(outcome.reason, contact.name, recentDays(user))}` : NOT_SENT));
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
  // A held run has no next date, so none is shown.
  let lastAt = run.nextSendAt;
  const steps = plan.steps.map((s, i) => {
    const done = history.find((h) => h.stepIndex === i && (h.emailId || h.result === 'task_created'));
    let state: FollowupStatus['steps'][number]['state'] = 'not_sent';
    let at: string | null = null;
    if (done) { state = done.result === 'task_created' ? 'task' : plan.test || done.test ? 'test' : 'sent'; at = String(done.at); }
    else if (live) {
      state = 'planned';
      if (lastAt && i > run.currentStep) lastAt = nextFollowupAt({ startedAt: run.createdAt, lastAt, last: plan.steps[i - 1], next: s, zip: extra.zip, hours: extra.hours });
      at = lastAt?.toISOString() ?? null;
    }
    return { name: s.name, channel: s.channel, subject: s.subject, body: s.channel === 'email' ? s.body + (plan.review?.signature ?? extra.signature ?? '') : s.body, state, at };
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
    footer: plan.review?.footer ?? extra.footer ?? '',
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
    const closing = contact ? emailClosing(identityFor(user, where.baseUrl)) : {};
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
