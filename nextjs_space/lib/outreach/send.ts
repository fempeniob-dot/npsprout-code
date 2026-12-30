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
  resolveFormat,
  DEFAULT_SKIP_RECENT_DAYS,
  type SkipReason,
  type EmailFormat,
  type EmailLayout,
} from '@/lib/outreach/rules';
import { renderOutreachEmail, lintEmail, type RenderedEmail } from '@/lib/outreach/render';
import { inboundMailLive, replyToFor, taggedAddress } from '@/lib/outreach/reply-address';
import { getNpMailbox } from '@/lib/np-inbox/mailbox';
import { resolveSendingDomainForUser } from '@/lib/outreach-mailbox/provision';
import { sendMailgunMessage, formatFrom } from '@/lib/outreach-mailbox/send-mailgun';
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

export async function sendViaPlatform(a: PlatformSendArgs): Promise<{ ok: boolean; error?: string; disabled?: boolean }> {
  const notificationId = process.env.NOTIF_ID_REFERRAL_OUTREACH_EMAIL;
  if (!notificationId) return { ok: false, error: 'Outreach email notification is not configured.' };
  if (!process.env.ABACUSAI_API_KEY) return { ok: false, error: 'Email service key is not configured.' };
  let host = '';
  try { host = new URL(a.baseUrl).hostname; } catch { host = ''; }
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
  if (host && !/^(localhost|127\.|0\.0\.0\.0)/.test(host)) payload.sender_email = `noreply@${host}`;
  try {
    const res = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}` },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({} as Record<string, unknown>));
    if (data?.success) return { ok: true };
    if (data?.notification_disabled) return { ok: false, disabled: true, error: 'Recipient has disabled this notification.' };
    return { ok: false, error: (data?.message as string) || (data?.error as string) || `Email service returned HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Email service unreachable' };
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
  /** Approved follow-ups: send only when a reply comes back to the app, because a reply must stop the rest. */
  requireAppReply?: boolean;
}

/** True when a reply to this member's outreach email arrives in the app, not only in the member's own mail. */
export async function appReplyReady(userId: string): Promise<boolean> {
  if ((await resolveSendingDomainForUser(userId)).ok) return Boolean((await getNpMailbox(userId))?.live);
  return inboundMailLive();
}

export type DeliverOutcome =
  | { kind: 'sent'; emailId: string; status: string; format: EmailFormat; layout: EmailLayout; downgraded: boolean; downgradeReason?: string; sandboxTarget?: string }
  | { kind: 'skipped'; reason: SkipReason; detail?: string; emailId?: string }
  | { kind: 'failed'; error: string; emailId: string };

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
export async function deliverToContact(a: DeliverArgs): Promise<DeliverOutcome> {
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
  if (a.requireAppReply && !(await appReplyReady(user.id))) return { kind: 'skipped', reason: 'no_reply_address' };
  if (await emailDomainCannotReceive(contact.id, email)) {
    return { kind: 'skipped', reason: 'invalid_email', detail: 'This email’s domain cannot receive mail. Check the address and try again.' };
  }
  // Lead graph: global bounces/complaints/invalid mailboxes block; stale or guessed addresses get re-checked.
  const verified = await verifyEmailForSend(email);
  if (!verified.ok) return { kind: 'skipped', reason: verified.reason, detail: verified.detail };
  if (a.remaining <= 0) return { kind: 'skipped', reason: 'daily_cap' };

  // Idempotency (§7.6)
  if (a.requestId) {
    const dup = await prisma.outreachEmail.findFirst({ where: { requestId: a.requestId, contactId: contact.id, status: { notIn: ['skipped', 'failed'] } }, select: { id: true } });
    if (dup) return { kind: 'skipped', reason: 'duplicate', emailId: dup.id };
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
  // Reserve a recipient send under an account row lock: concurrent tabs, scheduled
  // sends and sequence workers cannot spend the same monthly allowance.
  const record = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    const account = await tx.user.findUnique({ where: { id: user.id }, select: { plan: true } });
    const limit = getPlanLimits(account?.plan).brandedEmailsPerMonth;
    if (decision.format === 'branded' && limit >= 0) {
      const used = await tx.outreachEmail.count({ where: brandedUsageWhere(user.id) });
      if (used >= limit) return null;
    }
    if (a.requestId) {
      const duplicate = await tx.outreachEmail.findFirst({ where: { userId: user.id, requestId: a.requestId, contactId: contact.id, status: { notIn: ['failed', 'skipped'] }, ...(a.reuseEmailId ? { id: { not: a.reuseEmailId } } : {}) } });
      if (duplicate) return 'duplicate' as const;
    }
    // Last look before the email leaves: the checks above can take seconds, and the member may have pressed
    // Stop, Pause or Cancel meanwhile.
    if (a.sequenceRunId) {
      const run = await tx.followUpSequenceRun.findUnique({ where: { id: a.sequenceRunId }, select: { status: true } });
      if (run?.status !== 'active') return 'stopped' as const;
    }
    if (a.reuseEmailId) {
      const claimed = await tx.outreachEmail.updateMany({ where: { id: a.reuseEmailId, status: 'scheduled' }, data: { ...recordData, createdAt: new Date() } });
      return claimed.count ? { id: a.reuseEmailId } : ('stopped' as const);
    }
    return tx.outreachEmail.create({ data: recordData });
  });
  if (record === 'stopped') return { kind: 'skipped', reason: 'stopped' };
  if (record === 'duplicate') return { kind: 'skipped', reason: 'duplicate' };
  if (!record) return { kind: 'skipped', reason: 'monthly_cap', detail: 'Your branded email credits reset next month. Choose plain email or upgrade to Pro.' };

  const viaPlatform = async (): Promise<{ ok: boolean; error?: string; disabled?: boolean }> => {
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
  let result: { ok: boolean; error?: string; disabled?: boolean };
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
    } else {
      // Mailgun send failed — fall back to the platform transport so the message
      // still goes out (reply routing then uses the legacy reply address).
      console.error('[outreach] mailgun send failed, falling back to platform', mgRes.error);
      result = await viaPlatform();
    }
  } else {
    result = await viaPlatform();
  }

  if (!result.ok) {
    await prisma.outreachEmail.update({ where: { id: record.id }, data: { status: 'failed', bounceReason: result.error?.slice(0, 500) } });
    return { kind: 'failed', error: result.error || 'Send failed', emailId: record.id };
  }

  const now = new Date();
  const status = a.sandbox ? 'test' : 'sent';
  await prisma.outreachEmail.update({ where: { id: record.id }, data: { status, sentAt: now, provider: providerUsed, providerMessageId } });
  await prisma.contactActivity.create({
    data: {
      contactId: contact.id,
      type: 'email',
      description: a.sandbox ? `Sandbox email “${rendered.subject}” (would go to ${email})` : `Emailed “${rendered.subject}”`,
      metadata: { emailId: record.id, format: decision.format, layout: decision.layout, sandbox: a.sandbox, sequenceRunId: a.sequenceRunId ?? null, stepIndex: a.stepIndex ?? null },
    },
  });
  const contactData: Record<string, unknown> = { lastContactedAt: now };
  if (!a.sandbox && contact.stage === 'to_contact') contactData.stage = 'contacted';
  await prisma.referralContact.update({ where: { id: contact.id }, data: contactData });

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
  let result: { ok: boolean; error?: string; disabled?: boolean };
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
    else { console.error('[outreach] mailgun test send failed, falling back to platform', mgRes.error); result = await sendViaPlatform({ to: a.user.email, subject: rendered.subject, html: rendered.html, replyTo: a.user.email, alias: a.identity.senderName, baseUrl: a.baseUrl }); }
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
      status: result.ok ? 'test' : 'failed',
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
