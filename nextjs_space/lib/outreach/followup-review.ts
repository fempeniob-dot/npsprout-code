/**
 * The server side of reviewing one partner's follow-ups: a separate first email that is sent once, a review the member
 * can read and approve, and the reasons why started follow-ups may not go on.
 * Nothing here approves or starts follow-ups. That happens only in /api/ai-team/actions/confirm.
 */
import { createHash, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { currentExecution } from '@/lib/ai-team/execution-context';
import { saveTeamMessage } from '@/lib/ai-team/execution-ledger';
import { DEFAULT_MODEL } from '@/lib/copilot/models';
import { Refused, requireMember } from '@/lib/outreach/allow-again-save';
import { approvedOf, ENDED_REASONS, followupTestMode, prepareFollowups, prepareRemaining, refreshPreview, runHold, type ApprovedFollowups, type FollowupPreview } from '@/lib/outreach/followups';
import { inboundMailLive } from '@/lib/outreach/reply-address';
import { isValidEmail, normalizeEmail, SKIP_LABELS } from '@/lib/outreach/rules';
import { appReplyReady, deliverToContact, identityFor, isEmailSandbox, loadSender, publicBaseUrl, remainingFor, type DeliverOutcome } from '@/lib/outreach/send';
import { parseSteps, withCurrentWording, type SequenceStep } from '@/lib/outreach/sequences';

type Row = Record<string, any>;
type Tx = Prisma.TransactionClient;

// ---------------------------------------------------------------------------
// Answers and access
// ---------------------------------------------------------------------------

/** Every refusal has this shape. */
export const fail = (status: number, code: string, error: string, extra: Row = {}) => NextResponse.json({ code, error, ...extra }, { status });

/** Only a short code. The full error can repeat names, addresses and the text of an email. */
export function logFailure(part: string, e: unknown, ids: Record<string, string> = {}) {
  const { code, name } = (e ?? {}) as { code?: unknown; name?: unknown };
  const short = [code, name].find((v) => typeof v === 'string' && /^[\w-]{1,40}$/.test(v));
  console.error('[follow-up review] one part failed:', { part, ...ids, error: short ?? 'error' });
}

/** Runs a route. Anything unexpected becomes one plain sentence, and only its code is logged. */
export async function respond(part: string, fallback: string, work: () => Promise<Response>): Promise<Response> {
  try { return await work(); } catch (e) {
    if (e instanceof Refused) return fail(e.status, e.code, e.message);
    logFailure(part, e);
    return fail(500, 'failed', fallback);
  }
}

/** The member's own browser session. Refuses staff signed in as the member, previews, tokens, other sites and agents' tools. */
export async function requireOwnSession(req: Request): Promise<string> {
  const userId = await requireMember(req);
  if (currentExecution(userId)) throw new Refused(403, 'member_only', 'Only the member can do this.');
  return userId;
}

const hash = (...parts: unknown[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const badInput = () => new Refused(400, 'bad_input', 'This request could not be read, so nothing was changed. Reload the page and try again.');
const requestChanged = () => new Refused(409, 'request_changed', 'This request was already used for something else. Reload the page and check before you try again.');
const text = (v: unknown, max = 200): string => { if (typeof v !== 'string' || !v.trim() || v.length > max) throw badInput(); return v.trim(); };
/** Without ":", so a request can never take the id of a planned follow-up ("seq:<run>:<step>"). */
const requestIdOf = (v: unknown): string => { if (typeof v !== 'string' || !/^[\w-]{8,80}$/.test(v)) throw badInput(); return v; };
const lockMember = (tx: Tx, userId: string) => tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;

// ---------------------------------------------------------------------------
// What a send result proves
// ---------------------------------------------------------------------------

/** An unclear attempt younger than this may still be on its way. */
export const UNCLEAR_MS = 15 * 60_000;
const SENT = ['sent', 'test', 'delivered', 'opened', 'clicked', 'replied', 'bounced'];
export const wasSent = (row: { status: string; sentAt?: Date | null } | null | undefined): boolean => Boolean(row?.sentAt && SENT.includes(row.status));

/** 'failed' is a proven "not accepted". 'uncertain' covers everything that proves nothing, also results added later. */
export function resultOf(outcome: DeliverOutcome): 'sent' | 'skipped' | 'duplicate' | 'failed' | 'uncertain' {
  if (outcome.kind === 'sent') return 'sent';
  if (outcome.kind === 'skipped') return outcome.reason === 'duplicate' ? 'duplicate' : 'skipped';
  return outcome.kind === 'failed' ? 'failed' : 'uncertain';
}

// ---------------------------------------------------------------------------
// Holds
// ---------------------------------------------------------------------------

export type HoldReason = 'approval_missing' | 'email_changed' | 'review_changed' | 'send_uncertain' | 'send_failed';
type RunState = { status: string; pausedReason: string | null; stepHistory: unknown };

/**
 * Why these follow-ups may not go on. The member can stop them, never resume them. The send engine can also pause a run
 * for a reason that runHold cannot see, such as a changed sender, so a saved reason counts too.
 */
export function holdOf(run: RunState, contactEmail: string | null): HoldReason | null {
  const saved = run.status === 'paused' && Object.keys(HOLD_TEXT).includes(run.pausedReason ?? '') ? (run.pausedReason as HoldReason) : null;
  if (saved && saved !== 'approval_missing' && saved !== 'email_changed') return saved;
  return runHold(run, contactEmail) ?? saved;
}

export const HOLD_TEXT: Record<HoldReason, string> = {
  approval_missing: 'We could not verify the approval for these emails. Stop this sequence, then review the emails that were not sent.',
  email_changed: 'The email address changed after you approved these emails. Stop this sequence under Templates & sequences, then approve new emails.',
  review_changed: 'The sender, your practice details or test mode changed after you approved these emails. Stop this sequence, then review the emails that were not sent.',
  send_uncertain: 'We could not confirm whether the last email was sent. Stop this sequence, then review the emails that were not sent.',
  send_failed: 'The last email was not sent. Stop this sequence, then review the emails that were not sent.',
};

/** For Resume: the refusal, or null when nothing holds these follow-ups. */
export async function resumeRefusal(run: RunState & { contactId: string; userId: string }): Promise<Response | null> {
  const contact = await prisma.referralContact.findFirst({ where: { id: run.contactId, userId: run.userId }, select: { email: true } });
  const hold = holdOf(run, contact?.email ?? null);
  return hold ? fail(409, hold, HOLD_TEXT[hold]) : null;
}

type StoppedRun = RunState & { id: string; currentStep: number; stoppedReason: string | null; createdAt: Date };
type SentRow = { sequenceRunId: string | null; stepIndex: number | null; status: string; isTest: boolean; firstClickAt: Date | null };
/**
 * Whether "Review remaining emails" can be offered. It only decides about the button: prepareRemaining checks everything
 * again. `steps` are the approved emails, or the ones of the saved sequence when the run has no approval. `emails` are the
 * partner's emails.
 */
export function canReviewRemaining(run: StoppedRun, contact: { stage: string; repliedAt: Date | null } | null, steps: SequenceStep[], emails: SentRow[]): boolean {
  if (run.status !== 'stopped' || !contact || ENDED_REASONS.includes(run.stoppedReason ?? '')) return false;
  const since = (at: Date | null) => Boolean(at && at >= run.createdAt);
  if (since(contact.repliedAt) || emails.some((e) => !e.isTest && since(e.firstClickAt))) return false;
  if (!['to_contact', 'contacted'].includes(contact.stage) && contact.stage !== approvedOf(run.stepHistory)?.stage) return false;
  // An email that was sent, or may have arrived, is never offered again.
  const history = Array.isArray(run.stepHistory) ? (run.stepHistory as Row[]) : [];
  const out = new Set([
    ...history.filter((h) => h?.emailId || h?.result === 'task_created').map((h) => h.stepIndex),
    ...emails.filter((e) => e.sequenceRunId === run.id && !['failed', 'skipped', 'scheduled'].includes(e.status)).map((e) => e.stepIndex),
  ]);
  return steps.some((s, i) => i >= run.currentStep && s.channel === 'email' && !out.has(i));
}

// ---------------------------------------------------------------------------
// The separate first email
// ---------------------------------------------------------------------------

const CONTACT_SELECT = { id: true, name: true, email: true, practiceName: true, practiceType: true, specialty: true, city: true, zipCode: true, stage: true, isSample: true, phone: true, website: true, address: true, state: true } as const;

/**
 * The receipt of one request, saved before anything is sent. Its id comes from the member and the request, so the same
 * request can exist only once. Members can write other rows into this table themselves, but they cannot choose an id.
 * It is not a line of the partner's history: only an email that went out belongs there, and the send engine adds that.
 */
interface Claim {
  requestId: string; input: string; reviewAfter: boolean; deliveryTo: string; intendedTo: string; sandbox: boolean;
  state: 'sending' | 'sent' | 'uncertain' | 'refused';
  emailId?: string; replyReady?: boolean; refusal?: { status: number; body: { code: string; error: string } & Row };
}
type SavedClaim = { id: string; contactId: string; createdAt: Date; claim: Claim };
const claimId = (userId: string, requestId: string) => `first-email-${hash(userId, requestId)}`;

/** Always all four together: an id alone, or a row that only looks like a receipt, proves nothing. */
const receiptKey = (userId: string, requestId: string) => ({ id: claimId(userId, requestId), userId, agentId: 'member', tool: 'first_email_receipt' });

async function findClaim(db: Tx | typeof prisma, userId: string, requestId: string): Promise<SavedClaim | null> {
  const row = await db.copilotActionLog.findFirst({ where: receiptKey(userId, requestId) });
  if (!row) return null;
  const { contactId, ...claim } = row.params as unknown as Claim & { contactId: string };
  return { id: row.id, contactId, createdAt: row.createdAt, claim };
}
const receiptData = (contactId: string, claim: Claim) => ({ outcome: claim.state, params: { ...claim, contactId } as unknown as Prisma.InputJsonValue });
async function saveClaim(db: Tx | typeof prisma, userId: string, contactId: string, claim: Claim): Promise<void> {
  const saved = await db.copilotActionLog.updateMany({ where: receiptKey(userId, claim.requestId), data: receiptData(contactId, claim) });
  if (!saved.count) throw Object.assign(new Error('The receipt is gone.'), { code: 'receipt_missing' });
}

/** The answer for a request, from what was saved. `status: 'queued'` means that nobody knows yet whether it was sent. */
async function receiptOf(userId: string, saved: SavedClaim) {
  const { claim } = saved;
  // A deleted partner leaves the email behind without a contact.
  const row = await prisma.outreachEmail.findFirst({ where: { userId, OR: [{ contactId: saved.contactId }, { contactId: null }], requestId: claim.requestId, ...(claim.emailId ? { id: claim.emailId } : {}) }, orderBy: { createdAt: 'desc' } });
  const sent = wasSent(row);
  return {
    success: sent, emailId: row?.id ?? claim.emailId ?? null, status: !sent ? 'queued' : row!.isTest ? 'test' : 'sent',
    sandbox: claim.sandbox, intendedTo: claim.intendedTo, deliveryTo: claim.deliveryTo, sentAt: sent ? row!.sentAt!.toISOString() : null, replyReady: sent && claim.replyReady === true,
    format: row?.format ?? null, downgraded: Boolean(row?.downgradeReason), downgradeReason: row?.downgradeReason ?? null, sandboxTarget: claim.sandbox ? claim.intendedTo : null,
  };
}

/** GET with a request id: what happened to it. */
export async function readReceipt(userId: string, requestId: unknown): Promise<Response> {
  const saved = await findClaim(prisma, userId, requestIdOf(requestId));
  if (!saved) return fail(404, 'not_found', 'No email was found for this request.');
  if (saved.claim.refusal) return NextResponse.json(saved.claim.refusal.body, { status: saved.claim.refusal.status });
  return NextResponse.json(await receiptOf(userId, saved));
}

/** Where a first email goes right now. Without test mode it goes to the partner address in the form. */
export async function deliveryNow(userId: string) {
  const [user, sandbox] = await Promise.all([loadSender({ id: userId }), isEmailSandbox()]);
  if (!user) throw new Refused(404, 'no_account', 'Your account could not be loaded.');
  return { user, sandbox, deliveryTo: sandbox ? user.email : null };
}

function readEmailInput(b: Row | null) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw badInput();
  const saved = b.expectedSavedEmail;
  if ((saved !== null && typeof saved !== 'string') || typeof b.expectedSandbox !== 'boolean' || typeof b.reviewAfter !== 'boolean') throw badInput();
  if (b.format !== undefined && b.format !== null && b.format !== 'plain' && b.format !== 'branded') throw badInput();
  const input = {
    contactId: text(b.contactId), subject: text(b.subject, 500), message: text(b.message, 20_000), format: (b.format ?? null) as 'plain' | 'branded' | null, requestId: requestIdOf(b.requestId),
    expectedSavedEmail: normalizeEmail(saved ?? ''), expectedDeliveryTo: normalizeEmail(text(b.expectedDeliveryTo, 320)), expectedSandbox: b.expectedSandbox as boolean, reviewAfter: b.reviewAfter as boolean,
  };
  // Never fall back to the address on file: the member meant this one.
  if (typeof b.recipientEmail !== 'string' || !isValidEmail(b.recipientEmail.trim())) throw new Refused(400, 'invalid_email', 'Enter a valid email address. Check the address before sending.');
  return { ...input, to: normalizeEmail(b.recipientEmail) };
}

const uncertainSend = () => fail(409, 'send_uncertain', 'We cannot confirm whether this email was sent. Check the result before you try again.');

/** How long a second click waits for the first one to finish. */
export const SECOND_CLICK = { waitMs: 10_000, stepMs: 250 };
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The same request again: the first answer, never a second email. */
async function answerAgain(userId: string, requestId: string, input: string, first: SavedClaim): Promise<Response> {
  if (first.claim.input !== input) throw requestChanged();
  const until = Date.now() + SECOND_CLICK.waitMs;
  for (let saved: SavedClaim | null = first; saved; saved = await findClaim(prisma, userId, requestId)) {
    if (saved.claim.refusal) return NextResponse.json(saved.claim.refusal.body, { status: saved.claim.refusal.status });
    if (saved.claim.state !== 'sending' || Date.now() - saved.createdAt.getTime() > UNCLEAR_MS || Date.now() >= until) {
      const receipt = await receiptOf(userId, saved);
      return receipt.success ? NextResponse.json(receipt) : uncertainSend();
    }
    await pause(SECOND_CLICK.stepMs);
  }
  return uncertainSend();
}

/** Sends one email that the member wrote and checked, at most once for each request. */
export async function sendFirstEmail(userId: string, req: Request, body: Row | null): Promise<Response> {
  const input = readEmailInput(body);
  const { requestId, to } = input;
  const print = hash(input);
  const earlier = await findClaim(prisma, userId, requestId);
  if (earlier) return answerAgain(userId, requestId, print, earlier);

  const { user, sandbox } = await deliveryNow(userId);
  if (sandbox !== input.expectedSandbox) throw new Refused(409, 'mode_changed', 'Test mode changed since you opened this email. Check where it goes, then send it again.');
  const deliveryTo = sandbox ? user.email : to;
  if (normalizeEmail(deliveryTo) !== input.expectedDeliveryTo) throw new Refused(409, 'destination_changed', 'This email would go to a different address than the one you saw. Check where it goes, then send it again.');
  const baseUrl = publicBaseUrl(req);
  const identity = identityFor(user, baseUrl);
  const remaining = await remainingFor(user);

  // The last check, the new address and the request are saved together, one request of a member at a time.
  const claim: Claim = { requestId, input: print, reviewAfter: input.reviewAfter, deliveryTo, intendedTo: to, sandbox, state: 'sending' };
  const started = await prisma.$transaction(async (tx) => {
    await lockMember(tx, userId);
    const again = await findClaim(tx, userId, requestId);
    if (again) return { again };
    if (await tx.outreachEmail.findFirst({ where: { userId, requestId }, select: { id: true } })) throw requestChanged();
    const contact = await tx.referralContact.findFirst({ where: { id: input.contactId, userId }, select: CONTACT_SELECT });
    if (!contact) throw new Refused(404, 'not_found', 'Partner not found.');
    if (contact.isSample) throw new Refused(422, 'sample', 'This is a sample contact, so it cannot be emailed.');
    if (normalizeEmail(contact.email ?? '') !== input.expectedSavedEmail) throw new Refused(409, 'saved_email_changed', 'The saved email address changed since you opened this email. Check the address, then send it again.');
    if (input.expectedSavedEmail !== to) await tx.referralContact.update({ where: { id: contact.id }, data: { email: to } });
    const key = receiptKey(userId, requestId);
    await tx.copilotActionLog.create({ data: { ...key, conversationId: null, ...receiptData(contact.id, claim) } });
    return { id: key.id, before: contact.email, contact: { ...contact, email: to } };
  });
  if ('again' in started) return answerAgain(userId, requestId, print, started.again!);

  const { id, contact, before } = started;
  /** Nothing left the app: keep the answer for this request, and put the saved address back as it was. */
  const refuse = async (status: number, body: { code: string; error: string } & Row) => {
    await prisma.$transaction(async (tx) => {
      await saveClaim(tx, userId, contact.id, { ...claim, state: 'refused', refusal: { status, body } });
      if (before !== to) await tx.referralContact.updateMany({ where: { id: contact.id, userId, email: to }, data: { email: before } });
    }).catch((e) => logFailure('saving a refused email', e, { claim: id }));
    return NextResponse.json(body, { status });
  };
  const hold = async (emailId?: string) => {
    await saveClaim(prisma, userId, contact.id, { ...claim, state: 'uncertain', ...(emailId ? { emailId } : {}) }).catch((e) => logFailure('saving an unclear email', e, { claim: id }));
    return uncertainSend();
  };

  let outcome: DeliverOutcome | null = null, emailId = '';
  try {
    outcome = await deliverToContact({ user, identity, contact, subject: input.subject, body: input.message, requestedFormat: input.format, requestedLayout: null, baseUrl, sandbox, requestId, remaining });
  } catch (e) {
    logFailure('sending', e, { claim: id });
    // The engine saves the email before it contacts a provider. No saved email proves that nothing was sent.
    const row = await prisma.outreachEmail.findFirst({ where: { userId, requestId }, select: { id: true, status: true, sentAt: true } }).catch(() => undefined);
    if (row === null) return refuse(500, { code: 'failed', error: 'Something went wrong, and this email was not sent.' });
    if (!row || !wasSent(row)) return hold(row?.id);
    emailId = row.id;
  }
  if (outcome) {
    const result = resultOf(outcome);
    if (result === 'skipped' && outcome.kind === 'skipped') {
      const { reason, detail } = outcome;
      return refuse(reason === 'daily_cap' || reason === 'monthly_cap' ? 429 : 422, { code: reason, error: `${SKIP_LABELS[reason]}${detail ? ` ${detail}` : ''}`, reason });
    }
    if (result === 'failed') return refuse(422, { code: 'send_failed', error: 'This email was not sent. Check it, then send it again.' });
    if (outcome.kind !== 'sent') return hold(outcome.emailId);
    emailId = outcome.emailId;
  }

  // It is sent. If something below fails, the member reads the result back; it is never sent again.
  try {
    const done: Claim = { ...claim, state: 'sent', emailId, replyReady: await repliesArrive(userId, emailId) };
    await saveClaim(prisma, userId, contact.id, done);
    const receipt = await receiptOf(userId, { id, contactId: contact.id, createdAt: new Date(), claim: done });
    return receipt.success ? NextResponse.json(receipt) : uncertainSend();
  } catch (e) {
    logFailure('saving a sent email', e, { claim: id });
    return uncertainSend();
  }
}

/** Whether an answer to this email comes back to the app. The platform sender uses its own reply address. */
async function repliesArrive(userId: string, emailId: string): Promise<boolean> {
  const row = await prisma.outreachEmail.findFirst({ where: { id: emailId, userId }, select: { provider: true } });
  if (!row || !(await appReplyReady(userId))) return false;
  return row.provider === 'mailgun' || inboundMailLive();
}

// ---------------------------------------------------------------------------
// Preparing a review
// ---------------------------------------------------------------------------

/** The one active system default, or null when it is missing or not clear. Never creates one. */
export async function activeDefaultSequence() {
  const found = await prisma.outreachSequence.findMany({ where: { isSystem: true, isDefault: true, isActive: true }, select: { id: true, name: true }, take: 2 });
  return found.length === 1 ? found[0] : null;
}

const SOURCES = ['picker', 'contact', 'coach'] as const;
function readReviewInput(b: Row | null) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw badInput();
  // Only these fields. Steps, dates or other choices from the caller are refused, not ignored.
  const only = (...allowed: string[]) => { if (Object.keys(b).some((key) => !allowed.includes(key))) throw badInput(); };
  const requestId = requestIdOf(b.requestId);
  if (b.source === 'remaining') { only('source', 'fromRunId', 'requestId'); return { source: 'remaining' as const, fromRunId: text(b.fromRunId), requestId }; }
  only('source', 'contactId', 'sequenceId', 'requestId', 'initialEmailId');
  if (!SOURCES.includes(b.source)) throw badInput();
  const source = b.source as (typeof SOURCES)[number];
  const first = b.initialEmailId ?? null;
  if (source === 'picker' && first !== null) throw badInput();
  return { source, contactId: text(b.contactId), sequenceId: text(b.sequenceId), initialEmailId: source === 'picker' ? null : text(first), requestId };
}

/** The later emails may follow only an email that was really sent, to this address, with the box ticked, and that can be answered. */
async function checkFirstEmail(userId: string, contactId: string, emailId: string) {
  const row = await prisma.outreachEmail.findFirst({ where: { id: emailId, userId, contactId, sequenceRunId: null } });
  const saved = row?.requestId ? await findClaim(prisma, userId, row.requestId) : null;
  if (!row || !saved || saved.contactId !== contactId) throw new Refused(404, 'not_found', 'The first email was not found.');
  if (!wasSent(row)) {
    if (saved.claim.refusal) throw new Refused(422, 'send_failed', 'The first email was not sent, so there is nothing to follow up on.');
    throw new Refused(409, 'send_uncertain', 'We cannot confirm whether the first email was sent. Follow-ups wait until that is clear.');
  }
  if (!saved.claim.reviewAfter) throw new Refused(422, 'review_not_requested', 'Follow-ups were not chosen for this email.');
  if (!saved.claim.replyReady) throw new Refused(422, 'no_reply_address', 'Answers to the first email do not arrive in the app, so follow-ups could not stop by themselves.');
  const contact = await prisma.referralContact.findFirst({ where: { id: contactId, userId }, select: { email: true, repliedAt: true } });
  if (!contact) throw new Refused(404, 'not_found', 'Partner not found.');
  if (normalizeEmail(contact.email ?? '') !== normalizeEmail(row.recipientEmail)) throw new Refused(409, 'email_changed', 'The email address changed after the first email was sent.');
  const sentAt = row.sentAt!;
  // A test email is opened and clicked by the member, not by the partner.
  if ((!row.isTest && (row.repliedAt || row.firstClickAt || row.unsubscribedAt)) || (contact.repliedAt && contact.repliedAt >= sentAt)) throw new Refused(422, 'ended', 'This partner already responded to the first email.');
  const newer = await prisma.outreachEmail.findFirst({ where: { userId, contactId, sequenceRunId: null, recipientEmail: row.recipientEmail, isTest: row.isTest, sentAt: { gt: sentAt } }, select: { id: true } });
  if (newer) throw new Refused(409, 'newer_email', 'You sent this partner another email since then.');
  if (row.isTest && !(await followupTestMode())) throw new Refused(409, 'mode_changed', 'The first email was a test and never reached this partner. Send it again before you review follow-ups.');
  return { id: row.id, sentAt, sandbox: row.isTest };
}

/** Every code of prepareFollowups and prepareRemaining. Their sentences go to the member as they are. */
const PROBLEM_STATUS: Record<string, number> = {
  no_sender: 404, no_contact: 404, no_run: 404, already_running: 409, not_stopped: 409, send_uncertain: 409, plan_limit: 429,
  no_sequence: 422, unsupported_sequence: 422, no_sender_name: 422, steps: 422, merge_fields: 422, compliance: 422, sample: 422, missing_email: 422, opted_out: 422,
  invalid_email: 422, bounced: 422, recently_emailed: 422, ended: 422, nothing_left: 422,
};
/** A code added later is refused as well, with a sentence in every case. */
const cannotPrepare = ({ code, error }: { code: string; error: string }) =>
  fail(Object.keys(PROBLEM_STATUS).includes(code) ? PROBLEM_STATUS[code] : 422, code || 'failed', error || 'These emails could not be prepared, and nothing was sent. Reload the page and try again.');
const reviewId = (userId: string, requestId: string) => `followup-review-${hash(userId, requestId)}`;
const reviewAnswer = (messageId: string, action: Row) => NextResponse.json({ messageId, status: String(action.status), preview: action.preview });

/** Puts the emails for one partner in front of the member. Nothing starts and no date is planned. */
export async function prepareReview(userId: string, req: Request, body: Row | null): Promise<Response> {
  const input = readReviewInput(body);
  const print = hash(input);
  const id = reviewId(userId, input.requestId);
  const again = async (db: Tx | typeof prisma) => {
    const row = await db.copilotMessage.findFirst({ where: { id, conversation: { userId } }, select: { meta: true } });
    const action = (row?.meta as Row | undefined)?.pendingAction as Row | undefined;
    if (!row) return null;
    if (action?.payload?.request !== print) throw requestChanged();
    return action!;
  };
  const earlier = await again(prisma);
  if (earlier) return reviewAnswer(id, earlier);

  const baseUrl = publicBaseUrl(req);
  let receipt: Awaited<ReturnType<typeof checkFirstEmail>> | null = null;
  let ready: Awaited<ReturnType<typeof prepareFollowups>>;
  if (input.source === 'remaining') {
    const run = await prisma.followUpSequenceRun.findFirst({ where: { id: input.fromRunId, userId }, select: { id: true, contactId: true, createdAt: true } });
    if (!run) throw new Refused(404, 'not_found', 'This sequence was not found.');
    // What was left is already part of the newer follow-ups.
    if (await prisma.followUpSequenceRun.findFirst({ where: { userId, contactId: run.contactId, createdAt: { gt: run.createdAt } }, select: { id: true } })) throw new Refused(422, 'nothing_left', 'Newer follow-ups were started for this partner, so nothing is left to review here.');
    ready = await prepareRemaining({ userId, runId: run.id, baseUrl });
  } else {
    if (!(await prisma.referralContact.findFirst({ where: { id: input.contactId, userId }, select: { id: true } }))) throw new Refused(404, 'not_found', 'Partner not found.');
    if (input.initialEmailId) {
      receipt = await checkFirstEmail(userId, input.contactId, input.initialEmailId);
      if ((await activeDefaultSequence())?.id !== input.sequenceId) throw new Refused(422, 'no_sequence', 'These follow-ups are not available right now. Reload the page and try again.');
    }
    ready = await prepareFollowups({ userId, contactId: input.contactId, sequenceId: input.sequenceId, baseUrl, ...(receipt ? { afterEmail: { id: receipt.id, sentAt: receipt.sentAt } } : {}) });
  }
  if (!ready.ok) return cannotPrepare(ready);

  const { plan, preview } = ready;
  const emails = preview.emails.filter((e) => e.channel === 'email').length;
  const action = {
    id: randomUUID(), tool: 'np_start_followups', risk: 'CRITICAL', title: `${emails} ${emails === 1 ? 'email' : 'emails'} to ${plan.contactName}`, summary: 'Nothing is sent until you approve.', preview,
    payload: { plan, request: print, source: input.source, ...(receipt ? { receipt: { ...receipt, sentAt: receipt.sentAt.toISOString() } } : {}), ...(input.source === 'remaining' ? { fromRunId: input.fromRunId } : {}) },
    status: 'pending', createdAt: Date.now(),
  };
  const saved = await prisma.$transaction(async (tx) => {
    await lockMember(tx, userId);
    const first = await again(tx);
    if (first) return first;
    const talk = (await tx.copilotConversation.findFirst({ where: { userId, agentId: 'team-maildred' }, orderBy: { updatedAt: 'desc' }, select: { id: true } }))
      ?? (await tx.copilotConversation.create({ data: { userId, agentId: 'team-maildred', model: DEFAULT_MODEL, title: 'Follow-up emails to review' }, select: { id: true } }));
    await saveTeamMessage({ data: { id, conversationId: talk.id, role: 'assistant', content: action.title, meta: JSON.parse(JSON.stringify({ kind: 'say', pendingAction: action })) }, select: { id: true } }, tx);
    return action as Row;
  });
  return reviewAnswer(id, saved);
}

// ---------------------------------------------------------------------------
// Reading reviews
// ---------------------------------------------------------------------------

/** One review of this member. While it waits, only what still has to be set up is today's; the text and dates never change. */
export async function readReview(userId: string, messageId: string, baseUrl: string): Promise<Response> {
  const msg = await prisma.copilotMessage.findFirst({ where: { id: messageId, conversation: { userId } }, select: { meta: true } });
  const action = (msg?.meta as Row | null | undefined)?.pendingAction as Row | undefined;
  const preview: FollowupPreview | null = action?.tool !== 'np_start_followups' ? null
    : action.status === 'pending' ? await refreshPreview(userId, action.payload?.plan as ApprovedFollowups, baseUrl) : action.preview ?? null;
  if (!action || !preview) return fail(404, 'not_found', 'Not found.');
  return NextResponse.json({ status: String(action.status), ...(typeof action.runId === 'string' ? { runId: action.runId } : {}), preview });
}

/** The member's runs with what holds each one and which review started it, and the reviews that never started. */
export async function listRuns(userId: string, status: string | null) {
  const [all, messages] = await Promise.all([
    prisma.followUpSequenceRun.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    prisma.copilotMessage.findMany({
      where: { role: 'assistant', conversation: { userId }, meta: { path: ['pendingAction', 'tool'], equals: 'np_start_followups' } },
      orderBy: { createdAt: 'desc' }, take: 500, select: { id: true, createdAt: true, meta: true },
    }),
  ]);
  const saved = messages.map((m) => {
    const action = (m.meta as Row).pendingAction as Row;
    return { id: m.id, createdAt: m.createdAt, action, plan: action.payload?.plan as ApprovedFollowups | undefined };
  });
  const ids = [...new Set([...all.map((r) => r.contactId), ...saved.flatMap((m) => (m.plan ? [m.plan.contactId] : []))])];
  const contacts = new Map((await prisma.referralContact.findMany({ where: { id: { in: ids }, userId }, select: { id: true, name: true, email: true, practiceName: true, stage: true, repliedAt: true } })).map((c) => [c.id, c]));
  const startedBy = new Map(saved.flatMap((m) => (typeof m.action.runId === 'string' ? [[m.action.runId, m.id] as const] : [])));
  const stopped = all.filter((r) => r.status === 'stopped');
  const [emails, sequences] = !stopped.length ? [[], []] : await Promise.all([
    prisma.outreachEmail.findMany({ where: { userId, contactId: { in: stopped.map((r) => r.contactId) } }, select: { contactId: true, sequenceRunId: true, stepIndex: true, status: true, isTest: true, firstClickAt: true } }),
    prisma.outreachSequence.findMany({ where: { id: { in: stopped.map((r) => r.sequenceId) }, isActive: true, OR: [{ userId }, { isSystem: true }] } }),
  ]);
  const stepsOf = (run: (typeof all)[number]): SequenceStep[] => {
    const plan = approvedOf(run.stepHistory), sequence = plan ? null : sequences.find((x) => x.id === run.sequenceId);
    return plan?.steps ?? (sequence ? parseSteps(withCurrentWording(sequence).steps).filter((x) => x.enabled) : []);
  };
  const newerThan = (contactId: string, at: Date) => all.some((r) => r.contactId === contactId && r.createdAt > at);

  const seen = new Set<string>();
  const reviews = saved.flatMap(({ id, createdAt, action, plan }) => {
    const contact = plan && contacts.get(plan.contactId);
    // Newest first, so an older review for the same partner has been replaced.
    if (!contact || seen.has(contact.id)) return [];
    seen.add(contact.id);
    if (action.runId || !['pending', 'cancelled'].includes(action.status)) return [];
    const busy = all.some((r) => r.contactId === contact.id && ['active', 'paused'].includes(r.status));
    if (busy || newerThan(contact.id, createdAt) || normalizeEmail(contact.email ?? '') !== plan.email) return [];
    return [{ messageId: id, contactId: contact.id, contactName: contact.name, practiceName: contact.practiceName, status: action.status === 'pending' ? 'pending' : 'kept' }];
  });

  const runs = all.filter((r) => !status || r.status === status).map((run) => {
    const { repliedAt: _, ...contact } = contacts.get(run.contactId) ?? { repliedAt: null, id: '', email: null };
    const holdReason = ['active', 'paused'].includes(run.status) ? holdOf(run, contact.email) : null;
    return {
      ...run, ...(holdReason ? { nextSendAt: null } : {}), contact: contact.id ? contact : null,
      holdReason, canResume: run.status === 'paused' && !holdReason, reviewMessageId: startedBy.get(run.id) ?? null,
      canReviewRemaining: !newerThan(run.contactId, run.createdAt) && canReviewRemaining(run, contacts.get(run.contactId) ?? null, stepsOf(run), emails.filter((e) => e.contactId === run.contactId)),
    };
  });
  return { runs, reviews };
}
