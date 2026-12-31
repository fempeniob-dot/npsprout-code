/**
 * Email Outreach send engine. Used by the composer send route, scheduled
 * sends and the sequence runner so every path applies the same rules:
 * eligibility → daily cap → format entitlement → render → lint → deliver → record.
 */
import { randomBytes } from 'crypto';
import { getPlanLimits } from '@/lib/plan-limits';
import { brandedUsageWhere } from '@/lib/outreach/quota';
import { prisma } from '@/lib/db';
import { loadOutreachIdentity, IDENTITY_INCLUDE, type OutreachIdentity } from '@/lib/outreach/brand';
import {
  checkEligibility,
  emailHash,
  normalizeEmail,
  remainingToday,
  SKIP_LABELS,
  resolveFormat,
  DEFAULT_SKIP_RECENT_DAYS,
  type RefusalReason,
  type EmailFormat,
  type EmailLayout,
} from '@/lib/outreach/rules';
import { emailClosing, renderOutreachEmail, lintEmail, type RenderedEmail } from '@/lib/outreach/render';
import { inboundMailLive, replyToFor, taggedAddress } from '@/lib/outreach/reply-address';
import { getNpMailbox } from '@/lib/np-inbox/mailbox';
import { resolveSendingDomainForUser } from '@/lib/outreach-mailbox/provision';
import { clearlyRefused, sendMailgunMessage, formatFrom } from '@/lib/outreach-mailbox/send-mailgun';
import { verifyEmailForSend } from '@/lib/coref/verify';
import { isAllowedAgain } from '@/lib/outreach/allow-again';

export const SANDBOX_KEY = 'email_outreach_sandbox';

// The scheduled sequence runner is a SEPARATE feature from interactive Mailgun
// outreach and has its OWN sandbox gate, so taking the interactive composer live
// never silently starts sending automated sequence/follow-up emails.
export const SEQUENCE_SANDBOX_KEY = 'email_outreach_sequence_sandbox';

function readSandboxValue(v: unknown): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return v !== 'false' && v !== '0';
  return Boolean(v);
}

export async function isEmailSandbox(): Promise<boolean> {
  try {
    const cfg = await prisma.adminConfig.findUnique({ where: { key: SANDBOX_KEY } });
    if (!cfg) return true;
    return readSandboxValue(cfg.value as unknown);
  } catch {
    return true;
  }
}

/**
 * Sandbox gate for the scheduled sequence/follow-up job only. Independent of the
 * interactive composer switch: when its own key is absent it falls back to the
 * interactive value, so the scheduled job never goes live on its own — an admin
 * must explicitly turn this one off.
 */
export async function isSequenceSandbox(): Promise<boolean> {
  try {
    const cfg = await prisma.adminConfig.findUnique({ where: { key: SEQUENCE_SANDBOX_KEY } });
    if (!cfg) return isEmailSandbox();
    return readSandboxValue(cfg.value as unknown);
  } catch {
    return true;
  }
}

export function newTrackingToken(): string {
  return randomBytes(12).toString('base64url');
}

export function publicBaseUrl(req?: Request): string {
  const fromEnv = process.env.NEXTAUTH_URL?.replace(/\/$/, '');
  if (fromEnv) return fromEnv;
  const host = req?.headers.get('x-forwarded-host') || req?.headers.get('host') || 'localhost:3000';
  const proto = req?.headers.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export type SenderUser = NonNullable<Awaited<ReturnType<typeof loadSender>>>;

export async function loadSender(where: { id?: string; email?: string }) {
  const user = where.id
    ? await prisma.user.findUnique({ where: { id: where.id }, include: { ...IDENTITY_INCLUDE, outreachPreference: true } })
    : await prisma.user.findUnique({ where: { email: where.email! }, include: { ...IDENTITY_INCLUDE, outreachPreference: true } });
  return user;
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Sends today against the daily cap. "Test to me" sends never count; sandbox sends do
 * (stored with isTest + a "[SANDBOX → …]" subject), so quotas behave the same before go-live.
 */
export async function sentTodayCount(userId: string): Promise<number> {
  return prisma.outreachEmail.count({
    where: {
      userId,
      OR: [{ isTest: false }, { isTest: true, subject: { startsWith: '[SANDBOX' } }],
      status: { in: ['sent', 'delivered', 'test', 'opened', 'clicked', 'replied'] },
      sentAt: { gte: startOfToday() },
    },
  });
}

export async function isSuppressed(userId: string, email: string): Promise<boolean> {
  const hash = emailHash(email);
  // Blocked for every member: a partner's request to one member does not lift it.
  if (await prisma.emailSuppression.findFirst({ where: { emailHash: hash, userId: null }, select: { id: true } })) return true;
  const own = await prisma.emailSuppression.findFirst({ where: { emailHash: hash, userId }, select: { id: true } });
  return Boolean(own) && !(await isAllowedAgain({ userId, email }));
}

/**
 * True once any of these partners opted out, by link or by reply. The opt-out belongs to the person, so it
 * holds when their saved address changes later or when they wrote from another one. A saved written request lifts it.
 */
export async function contactsOptedOut(contactIds: string[]): Promise<boolean> {
  if (!contactIds.length) return false;
  const byLink = await prisma.outreachEmail.findFirst({ where: { contactId: { in: contactIds }, unsubscribedAt: { not: null }, isTest: false }, select: { id: true } });
  if (byLink) return !(await isAllowedAgain({ contactIds }));
  const byReply = await prisma.outreachReply.findMany({
    where: { contactId: { in: contactIds }, intent: 'opt_out', source: { not: 'demo' } },
    select: { outreachEmail: { select: { isTest: true } } },
  });
  return byReply.some((r) => !r.outreachEmail?.isTest) && !(await isAllowedAgain({ contactIds }));
}

/** For mail written by hand: true when this address, or the partner it belongs to, opted out of this member's email. */
export async function addressOptedOut(userId: string, email: string): Promise<boolean> {
  // A past bounce is not an opt-out: answering someone who just wrote stays possible.
  const hash = emailHash(email);
  if (await prisma.emailSuppression.findFirst({ where: { emailHash: hash, userId: null, reason: { not: 'bounce' } }, select: { id: true } })) return true;
  const own = await prisma.emailSuppression.findFirst({ where: { emailHash: hash, userId, reason: { not: 'bounce' } }, select: { id: true } });
  if (own && !(await isAllowedAgain({ userId, email }))) return true;
  const contacts = await prisma.referralContact.findMany({ where: { userId, email: { equals: normalizeEmail(email), mode: 'insensitive' } }, select: { id: true } });
  return contactsOptedOut(contacts.map((c) => c.id));
}

export async function contactEmailState(contactId: string, email: string): Promise<{ hardBounced: boolean; lastEmailedAt: Date | null }> {
  const [bounced, last] = await Promise.all([
    prisma.outreachEmail.findFirst({ where: { recipientEmail: normalizeEmail(email), status: 'bounced' }, select: { id: true } }),
    prisma.outreachEmail.findFirst({ where: { contactId, isTest: false, status: { notIn: ['skipped', 'failed', 'scheduled', 'queued'] } }, orderBy: { sentAt: 'desc' }, select: { sentAt: true } }),
  ]);
  return { hardBounced: Boolean(bounced), lastEmailedAt: last?.sentAt ?? null };
}

// ---------------------------------------------------------------------------
// Platform delivery
// ---------------------------------------------------------------------------

export interface PlatformSendArgs {
  to: string;
  subject: string;
  html: string;
  replyTo?: string | null;
  alias?: string | null;
  baseUrl: string;
}

/** What the member reads when nobody can tell whether an email left. Never the provider's own words. */
export const UNCLEAR_SEND = 'We could not confirm whether this email was sent. It may have arrived, so it will not be sent again.';
const PLATFORM_TIMEOUT_MS = 30_000;

/** `uncertain`: the email may have been accepted, so nobody may send it again. */
export type SendResult = { ok: boolean; error?: string; disabled?: boolean; uncertain?: boolean };

/** The address the platform sends from, or null on a computer without a public address. */
function platformAddress(baseUrl: string): string | null {
  let host = '';
  try { host = new URL(baseUrl).hostname; } catch { host = ''; }
  return host && !/^(localhost|127\.|0\.0\.0\.0)/.test(host) ? `noreply@${host}` : null;
}

/** Who a partner sees as the sender. `mailbox` is the member's own address, or null when the platform sends. */
export async function senderFor(userId: string, senderName: string, baseUrl: string): Promise<{ mailbox: string | null; sender: string }> {
  const mg = await resolveSendingDomainForUser(userId);
  const mailbox = mg.ok ? mg.fromAddress : null;
  const address = mailbox ?? platformAddress(baseUrl);
  return { mailbox, sender: address ? formatFrom(senderName, address) : senderName };
}

export async function sendViaPlatform(a: PlatformSendArgs): Promise<SendResult> {
  const notificationId = process.env.NOTIF_ID_REFERRAL_OUTREACH_EMAIL;
  if (!notificationId) return { ok: false, error: 'Outreach email notification is not configured.' };
  if (!process.env.ABACUSAI_API_KEY) return { ok: false, error: 'Email service key is not configured.' };
  const senderEmail = platformAddress(a.baseUrl);
  const payload: Record<string, unknown> = {
    app_id: process.env.WEB_APP_ID,
    notification_id: notificationId,
    subject: a.subject,
    body: a.html,
    is_html: true,
    recipient_email: a.to,
  };
  if (a.replyTo) payload.reply_to = a.replyTo;
  if (a.alias) payload.sender_alias = a.alias.slice(0, 64);
  if (senderEmail) payload.sender_email = senderEmail;
  try {
    const res = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(PLATFORM_TIMEOUT_MS),
    });
    const data = await res.json().catch(() => ({} as Record<string, unknown>));
    if (data?.success === true) return { ok: true };
    if (data?.notification_disabled) return { ok: false, disabled: true, error: 'Recipient has disabled this notification.' };
    // A readable "no" proves that nothing was accepted. A server error or an answer without a result does not.
    if (!clearlyRefused(res.status) && !(res.ok && data?.success === false)) return { ok: false, uncertain: true, error: UNCLEAR_SEND };
    return { ok: false, error: (data?.message as string) || (data?.error as string) || `Email service returned HTTP ${res.status}` };
  } catch {
    return { ok: false, uncertain: true, error: UNCLEAR_SEND };
  }
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------

export interface ContactRow {
  id: string;
  name: string;
  email: string | null;
  practiceName: string | null;
  practiceType: string | null;
  specialty: string | null;
  city: string | null;
  zipCode: string | null;
  stage: string;
  isSample: boolean;
  /** Found-and-confirmed contact details (optional so older callers still type-check). */
  phone?: string | null;
  website?: string | null;
  address?: string | null;
  state?: string | null;
}

/**
 * Contact-detail finder guard: if the address we are about to send to was
 * found by the finder and its domain cannot receive mail (MX check failed),
 * block the send so the member is not burned by a guaranteed bounce.
 */
export async function emailDomainCannotReceive(contactId: string, email: string): Promise<boolean> {
  if (!email) return false;
  try {
    const hit = await prisma.contactEnrichmentField.findFirst({
      where: { contactId, field: 'email', value: { equals: email, mode: 'insensitive' }, mxValid: false },
      select: { id: true },
    });
    return Boolean(hit);
  } catch {
    return false;
  }
}

export interface DeliverArgs {
  user: SenderUser;
  identity: OutreachIdentity;
  contact: ContactRow;
  subject: string;
  body: string;
  requestedFormat?: string | null;
  requestedLayout?: string | null;
  baseUrl: string;
  sandbox: boolean;
  requestId?: string | null;
  sequenceRunId?: string | null;
  stepIndex?: number | null;
  templateId?: string | null;
  overrideRecent?: boolean;
  /** Pre-computed remaining daily quota (caller decrements as it loops). */
  remaining: number;
  /** Scheduled sends: update this existing OutreachEmail row instead of creating a new one. */
  reuseEmailId?: string | null;
  /** Inbox: this email answers a stored doctor reply. */
  inReplyToReplyId?: string | null;
  /**
   * Approved follow-ups. Sends only when a reply comes back to the app, because a reply must stop the rest, and only
   * exactly what the member approved: the saved approval of the run is read again right before the send.
   */
  requireAppReply?: boolean;
}

/** True when a reply to this member's outreach email arrives in the app, not only in the member's own mail. */
export async function appReplyReady(userId: string): Promise<boolean> {
  if ((await resolveSendingDomainForUser(userId)).ok) return Boolean((await getNpMailbox(userId))?.live);
  return inboundMailLive();
}

export type DeliverOutcome =
  | { kind: 'sent'; emailId: string; status: string; format: EmailFormat; layout: EmailLayout; downgraded: boolean; downgradeReason?: string; sandboxTarget?: string }
  /** An email with this request id exists. `queued` means that nobody knows yet whether it was sent. */
  | { kind: 'skipped'; reason: 'duplicate'; detail?: string; emailId: string; emailStatus: string }
  | { kind: 'skipped'; reason: RefusalReason; detail?: string; emailId?: string }
  /** Clearly not accepted, or never handed to a sender. */
  | { kind: 'failed'; error: string; emailId: string }
  /** The email may have been sent. Its row stays `queued`. Never send it again and never use another sender. */
  | { kind: 'uncertain'; error: string; emailId: string };

type Hold = { hold: string; why: string };

/** What reserving a send led to: a row to send, an earlier email with the same request id, or a reason not to send. */
type Reserved = { id: string } | { duplicate: { id: string; status: string } } | 'stopped' | 'moved' | null;

/** What the saved approval of a run says about one step. Follow-ups never leave without it. */
function approvedStep(stepHistory: unknown, stepIndex: number | null | undefined) {
  const plan = Array.isArray(stepHistory) ? stepHistory[0]?.approved : null;
  const step = plan?.approvedAt && Array.isArray(plan.steps) ? plan.steps[stepIndex ?? -1] : null;
  return step?.channel === 'email' ? { plan, step } : null;
}

/** Pauses a run that no longer matches its approval. A run the member stopped or paused stays as it is. */
async function holdRun(a: DeliverArgs, h: Hold): Promise<DeliverOutcome> {
  const held = await prisma.followUpSequenceRun.updateMany({ where: { id: a.sequenceRunId!, status: 'active' }, data: { status: 'paused', pausedAt: new Date(), pausedReason: h.hold, nextSendAt: null } });
  if (held.count) {
    await prisma.referralContact.update({ where: { id: a.contact.id }, data: { nextFollowUpAt: null } }).catch(logged('contact date'));
    await prisma.contactActivity.create({ data: { contactId: a.contact.id, type: 'sequence_paused', description: `Follow-ups paused. ${h.why}`, metadata: { reason: h.hold, runId: a.sequenceRunId } } }).catch(logged('history'));
  }
  return { kind: 'skipped', reason: 'stopped', detail: h.why };
}

/** The email is settled by now, so a failure here is only logged. Only the code: the full error can repeat addresses. */
const logged = (part: string) => (e: unknown) => {
  const { code, name } = (e ?? {}) as { code?: unknown; name?: unknown };
  console.error('[outreach] saved, but one part was not:', { part, error: code ?? name });
  return null;
};
const CHANGED = 'The sender, your practice details or test mode changed after you approved these emails.';

export function decideFormat(user: SenderUser, requestedFormat?: string | null, requestedLayout?: string | null) {
  return resolveFormat({
    requested: requestedFormat,
    memberDefault: user.outreachPreference?.defaultFormat,
    layout: requestedLayout,
    memberDefaultLayout: user.outreachPreference?.defaultLayout,
    plan: user.plan,
  });
}

/**
 * Runs the full pipeline for ONE contact and records the result. Never throws
 * for business-rule outcomes; only infrastructure errors propagate.
 */
export async function deliverToContact(args: DeliverArgs): Promise<DeliverOutcome> {
  let a = args;
  let plan: Record<string, any> | null = null;
  if (a.requireAppReply && a.sequenceRunId) {
    // The caller may have read these a while ago, so everything an approval depends on is read again.
    const [run, freshUser, freshContact] = await Promise.all([
      prisma.followUpSequenceRun.findFirst({ where: { id: a.sequenceRunId, userId: a.user.id, contactId: a.contact.id }, select: { stepHistory: true } }),
      loadSender({ id: a.user.id }),
      prisma.referralContact.findFirst({ where: { id: a.contact.id, userId: a.user.id }, select: { email: true, stage: true } }),
    ]);
    if (!run || !freshUser || !freshContact) return { kind: 'skipped', reason: 'stopped' };
    a = { ...a, user: freshUser, identity: identityFor(freshUser, a.baseUrl), contact: { ...a.contact, ...freshContact } };
    const approved = approvedStep(run.stepHistory, a.stepIndex);
    if (!approved || approved.plan.contactId !== a.contact.id || approved.step.subject !== a.subject || approved.step.body !== a.body) return holdRun(a, { hold: 'approval_missing', why: 'There is no saved approval for this email.' });
    if (!a.contact.email || normalizeEmail(a.contact.email) !== approved.plan.email) return holdRun(a, { hold: 'email_changed', why: 'The email address changed after you approved these emails.' });
    plan = approved.plan;
    if (approved.plan.test) a.sandbox = true;
  }
  const { user, contact } = a;
  const email = contact.email ? normalizeEmail(contact.email) : '';

  if (contact.isSample) return { kind: 'skipped', reason: 'invalid_email', detail: 'Sample contacts cannot be emailed.' };

  // Eligibility (§7.2)
  const suppressed = email ? (await isSuppressed(user.id, email)) || (await contactsOptedOut([contact.id])) : false;
  const state = email ? await contactEmailState(contact.id, email) : { hardBounced: false, lastEmailedAt: null };
  const skip = checkEligibility({
    email,
    suppressed,
    hardBounced: state.hardBounced,
    lastEmailedAt: state.lastEmailedAt,
    skipRecentDays: user.outreachPreference?.skipRecentDays ?? DEFAULT_SKIP_RECENT_DAYS,
    overrideRecent: a.overrideRecent,
  });
  if (skip) return { kind: 'skipped', reason: skip };
  if (!a.identity.postalAddress) return { kind: 'skipped', reason: 'no_address' };
  if (!a.identity.senderName) return plan ? holdRun(a, { hold: 'no_sender_name', why: SKIP_LABELS.no_sender_name }) : { kind: 'skipped', reason: 'no_sender_name' };
  if (a.requireAppReply && !(await appReplyReady(user.id))) return { kind: 'skipped', reason: 'no_reply_address' };
  if (await emailDomainCannotReceive(contact.id, email)) {
    return { kind: 'skipped', reason: 'invalid_email', detail: 'This email’s domain cannot receive mail. Check the address and try again.' };
  }
  // Lead graph: global bounces/complaints/invalid mailboxes block; stale or guessed addresses get re-checked.
  const verified = await verifyEmailForSend(email);
  // Its type also allows `duplicate`, which it never answers.
  if (!verified.ok) return { kind: 'skipped', reason: verified.reason === 'duplicate' ? 'invalid_email' : verified.reason, detail: verified.detail };
  if (a.remaining <= 0) return { kind: 'skipped', reason: 'daily_cap' };

  // Idempotency (§7.6)
  if (a.requestId) {
    const dup = await prisma.outreachEmail.findFirst({ where: { requestId: a.requestId, contactId: contact.id, status: { notIn: ['skipped', 'failed'] }, ...(a.reuseEmailId ? { id: { not: a.reuseEmailId } } : {}) }, select: { id: true, status: true } });
    if (dup) return { kind: 'skipped', reason: 'duplicate', emailId: dup.id, emailStatus: dup.status };
  }

  // Format entitlement (§7.1)
  const decision = decideFormat(user, a.requestedFormat, a.requestedLayout);
  const trackingToken = newTrackingToken();
  const sandboxTarget = a.sandbox ? email : null;

  const rendered: RenderedEmail = renderOutreachEmail({
    identity: a.identity,
    contact,
    subject: a.subject,
    body: a.body,
    format: decision.format,
    layout: decision.layout,
    baseUrl: a.baseUrl,
    trackingToken,
    includeTracking: true,
    sandboxTarget,
  });
  if (rendered.unresolved.length) return { kind: 'skipped', reason: 'merge_fields', detail: rendered.unresolved.join(', ') };
  const lint = lintEmail({ subject: rendered.subject, body: rendered.text, links: rendered.links, postalAddress: a.identity.postalAddress });
  if (lint.errors.length) return { kind: 'skipped', reason: 'compliance', detail: lint.errors.join(' ') };

  const to = a.sandbox ? user.email : email;
  const recordData = {
      userId: user.id,
      contactId: contact.id,
      sequenceRunId: a.sequenceRunId ?? null,
      stepIndex: a.stepIndex ?? null,
      templateId: a.templateId ?? null,
      format: decision.format,
      layout: decision.format === 'branded' ? decision.layout : null,
      requestedFormat: decision.requested,
      downgradeReason: decision.downgraded ? decision.reason : null,
      subject: rendered.subject,
      bodyText: rendered.text,
      bodyHtml: rendered.html,
      recipientEmail: email,
      status: 'queued',
      trackingToken,
      requestId: a.requestId ?? null,
      links: rendered.links,
      isTest: a.sandbox,
      inReplyToReplyId: a.inReplyToReplyId ?? null,
  };
  if (plan) {
    // Last look at the sender, the footer and test mode: the partner must get what the member read, where they expect it.
    const [{ mailbox }, emailTest, sequenceTest] = await Promise.all([senderFor(user.id, a.identity.senderName, a.baseUrl), isEmailSandbox(), isSequenceSandbox()]);
    const review = plan.review, closing = emailClosing(a.identity);
    const moved = !plan.test && (a.sandbox || emailTest || sequenceTest);
    const differs = review && (review.mailbox !== mailbox || review.signature !== closing.signature || review.footer !== closing.footer || (plan.test && review.deliveryTo !== user.email));
    if (moved || differs) return holdRun(a, { hold: 'review_changed', why: CHANGED });
  }

  // Reserve a recipient send under an account row lock: concurrent tabs, scheduled
  // sends and sequence workers cannot spend the same monthly allowance.
  const record = await prisma.$transaction(async (tx): Promise<Reserved> => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    const account = await tx.user.findUnique({ where: { id: user.id }, select: { plan: true } });
    const limit = getPlanLimits(account?.plan).brandedEmailsPerMonth;
    if (decision.format === 'branded' && limit >= 0) {
      const used = await tx.outreachEmail.count({ where: brandedUsageWhere(user.id) });
      if (used >= limit) return null;
    }
    if (a.requestId) {
      const duplicate = await tx.outreachEmail.findFirst({ where: { userId: user.id, requestId: a.requestId, contactId: contact.id, status: { notIn: ['failed', 'skipped'] }, ...(a.reuseEmailId ? { id: { not: a.reuseEmailId } } : {}) } });
      if (duplicate) return { duplicate };
    }
    // Last look before the email leaves: the checks above can take seconds, and the member may have pressed
    // Stop, Pause or Cancel meanwhile.
    if (a.sequenceRunId) {
      const run = await tx.followUpSequenceRun.findUnique({ where: { id: a.sequenceRunId }, select: { status: true, currentStep: true } });
      if (run?.status !== 'active') return 'stopped';
      if (plan) {
        if (run.currentStep !== a.stepIndex) return 'stopped';
        const now = await tx.referralContact.findUnique({ where: { id: contact.id }, select: { email: true } });
        if (!now?.email || normalizeEmail(now.email) !== email) return 'moved';
      }
    }
    if (a.reuseEmailId) {
      const claimed = await tx.outreachEmail.updateMany({ where: { id: a.reuseEmailId, status: 'scheduled' }, data: { ...recordData, createdAt: new Date() } });
      return claimed.count ? { id: a.reuseEmailId } : 'stopped';
    }
    return tx.outreachEmail.create({ data: recordData });
  });
  if (record === 'stopped') return { kind: 'skipped', reason: 'stopped' };
  if (record === 'moved') return holdRun(a, { hold: 'email_changed', why: 'The email address changed after you approved these emails.' });
  if (!record) return { kind: 'skipped', reason: 'monthly_cap', detail: 'Your branded email credits reset next month. Choose plain email or upgrade to Pro.' };

  if ('duplicate' in record) return { kind: 'skipped', reason: 'duplicate', emailId: record.duplicate.id, emailStatus: record.duplicate.status };

  const viaPlatform = async (): Promise<SendResult> => {
    const own = user.outreachPreference?.replyToEmail || user.email;
    const replyTo = await replyToFor(user.id, record.id, own);
    if (a.requireAppReply && replyTo === own) return { ok: false, error: 'No reply address in the app.' };
    return sendViaPlatform({ to, subject: rendered.subject, html: rendered.html, replyTo, alias: a.identity.senderName, baseUrl: a.baseUrl });
  };

  // Prefer the member's OWN provisioned Mailgun mailbox when active: the email
  // is sent FROM their real address and Reply-To is tagged with this email's id
  // so office replies route back into their Inbox (matched by tag). Members
  // without an active mailbox keep the existing platform transport unchanged.
  const mg = await resolveSendingDomainForUser(user.id);
  let result: SendResult;
  let providerUsed: 'mailgun' | 'platform' = 'platform';
  let providerMessageId: string | null = null;
  if (mg.ok) {
    const mgRes = await sendMailgunMessage({
      apiBaseUrl: mg.apiBaseUrl,
      mailgunDomain: mg.mailgunDomain,
      from: formatFrom(a.identity.senderName, mg.fromAddress),
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      // Reply-To is the member's clean provisioned address (e.g. vince@lynkaro.com),
      // not a +tagged variant: replies thread back via the standard In-Reply-To /
      // References headers (we store the Mailgun Message-Id as providerMessageId)
      // and sender matching, so the contact sees a normal mailbox to reply to.
      replyTo: mg.fromAddress,
      tags: ['outreach'],
    });
    if (mgRes.ok) {
      result = { ok: true };
      providerUsed = 'mailgun';
      providerMessageId = mgRes.id;
    } else if (mgRes.uncertain) {
      result = { ok: false, uncertain: true };
    } else {
      console.error('[outreach] mailgun send failed', { status: mgRes.status ?? null });
      // Clearly refused, so the platform transport may still send it (reply routing then uses the legacy reply
      // address). Approved follow-ups never change their sender: the member approved the one they saw.
      result = plan ? { ok: false, error: 'The sending service did not accept this email.' } : await viaPlatform();
    }
  } else {
    result = await viaPlatform();
  }

  if (result.uncertain) return { kind: 'uncertain', emailId: record.id, error: UNCLEAR_SEND };
  if (!result.ok) {
    await prisma.outreachEmail.update({ where: { id: record.id }, data: { status: 'failed', bounceReason: result.error?.slice(0, 500) } });
    return { kind: 'failed', error: result.error || 'Send failed', emailId: record.id };
  }

  const now = new Date();
  const status = a.sandbox ? 'test' : 'sent';
  try {
    await prisma.outreachEmail.update({ where: { id: record.id }, data: { status, sentAt: now, provider: providerUsed, providerMessageId } });
  } catch (e) {
    logged('sent status')(e);
    return { kind: 'uncertain', emailId: record.id, error: UNCLEAR_SEND };
  }
  await prisma.contactActivity.create({
    data: {
      contactId: contact.id,
      type: 'email',
      description: a.sandbox ? `Sandbox email “${rendered.subject}” (would go to ${email})` : `Emailed “${rendered.subject}”`,
      metadata: { emailId: record.id, format: decision.format, layout: decision.layout, sandbox: a.sandbox, sequenceRunId: a.sequenceRunId ?? null, stepIndex: a.stepIndex ?? null },
    },
  }).catch(logged('history'));
  const contactData: Record<string, unknown> = { lastContactedAt: now };
  if (!a.sandbox && contact.stage === 'to_contact') contactData.stage = 'contacted';
  await prisma.referralContact.update({ where: { id: contact.id }, data: contactData }).catch(logged('contact'));

  return {
    kind: 'sent',
    emailId: record.id,
    status,
    format: decision.format,
    layout: decision.layout,
    downgraded: decision.downgraded,
    downgradeReason: decision.reason,
    sandboxTarget: sandboxTarget ?? undefined,
  };
}

/** Test send: to the member only, no tracking, never counts against the cap. */
export async function sendTestToMe(a: { user: SenderUser; identity: OutreachIdentity; contact: ContactRow | null; subject: string; body: string; requestedFormat?: string | null; requestedLayout?: string | null; baseUrl: string }) {
  const decision = decideFormat(a.user, a.requestedFormat, a.requestedLayout);
  const rendered = renderOutreachEmail({
    identity: a.identity,
    contact: a.contact,
    subject: a.subject,
    body: a.body,
    format: decision.format,
    layout: decision.layout,
    baseUrl: a.baseUrl,
    isTest: true,
    testTarget: a.user.email,
  });
  if (rendered.unresolved.length) return { ok: false as const, error: `Missing merge fields: ${rendered.unresolved.join(', ')}`, decision };
  // Test-to-me also goes through the member's provisioned Mailgun mailbox when
  // active, so the preview shows the real sending identity. Reply-To is their
  // own login email (a test send is not tied to a contact/thread).
  const mg = await resolveSendingDomainForUser(a.user.id);
  let result: SendResult;
  let providerUsed: 'mailgun' | 'platform' = 'platform';
  let providerMessageId: string | null = null;
  if (mg.ok) {
    const mgRes = await sendMailgunMessage({
      apiBaseUrl: mg.apiBaseUrl,
      mailgunDomain: mg.mailgunDomain,
      from: formatFrom(a.identity.senderName, mg.fromAddress),
      to: a.user.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      replyTo: a.user.email,
      tags: ['outreach', 'test'],
    });
    if (mgRes.ok) { result = { ok: true }; providerUsed = 'mailgun'; providerMessageId = mgRes.id; }
    else if (mgRes.uncertain) result = { ok: false, uncertain: true, error: UNCLEAR_SEND };
    else { console.error('[outreach] mailgun test send failed, falling back to platform', { status: mgRes.status ?? null }); result = await sendViaPlatform({ to: a.user.email, subject: rendered.subject, html: rendered.html, replyTo: a.user.email, alias: a.identity.senderName, baseUrl: a.baseUrl }); }
  } else {
    result = await sendViaPlatform({ to: a.user.email, subject: rendered.subject, html: rendered.html, replyTo: a.user.email, alias: a.identity.senderName, baseUrl: a.baseUrl });
  }
  const record = await prisma.outreachEmail.create({
    data: {
      userId: a.user.id,
      contactId: a.contact?.id ?? null,
      format: decision.format,
      layout: decision.format === 'branded' ? decision.layout : null,
      requestedFormat: decision.requested,
      downgradeReason: decision.downgraded ? decision.reason : null,
      subject: rendered.subject,
      bodyText: rendered.text,
      bodyHtml: rendered.html,
      recipientEmail: a.user.email,
      status: result.ok ? 'test' : result.uncertain ? 'queued' : 'failed',
      provider: providerUsed,
      providerMessageId,
      sentAt: result.ok ? new Date() : null,
      bounceReason: result.ok ? null : result.error?.slice(0, 500),
      trackingToken: newTrackingToken(),
      isTest: true,
      links: rendered.links,
    },
  });
  if (a.contact && result.ok) {
    await prisma.contactActivity.create({ data: { contactId: a.contact.id, type: 'email_test', description: `Test email sent to you: “${rendered.subject}”`, metadata: { emailId: record.id } } });
  }
  return { ok: result.ok, error: result.error, decision, emailId: record.id };
}

/** Stops every active/paused sequence run for a contact (reply, click, opt-out, bounce, stage move). */
export async function stopActiveRuns(contactId: string, reason: string): Promise<number> {
  const runs = await prisma.followUpSequenceRun.findMany({ where: { contactId, status: { in: ['active', 'paused'] } }, select: { id: true } });
  if (!runs.length) return 0;
  await prisma.followUpSequenceRun.updateMany({ where: { id: { in: runs.map((r) => r.id) } }, data: { status: 'stopped', stoppedReason: reason, nextSendAt: null } });
  await prisma.referralContact.update({ where: { id: contactId }, data: { enrolledSequenceId: null, nextFollowUpAt: null } }).catch(() => undefined);
  await prisma.contactActivity.create({ data: { contactId, type: 'sequence_stopped', description: `Follow-up sequence stopped (${reason.replace(/_/g, ' ')})`, metadata: { reason, runs: runs.length } } });
  return runs.length;
}

export async function remainingFor(user: SenderUser): Promise<number> {
  return remainingToday(user.plan, await sentTodayCount(user.id));
}

export function identityFor(user: SenderUser, baseUrl: string): OutreachIdentity {
  return loadOutreachIdentity(user, baseUrl);
}
