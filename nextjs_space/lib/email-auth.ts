import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { configuredValue } from '@/lib/auth-providers';
import { provisionMailboxForUser } from '@/lib/outreach-mailbox/provision';

export const EMAIL_BROWSER_COOKIE = 'np_email_browser';
const LIFETIME = 10 * 60_000;
const MAX_ATTEMPTS = 5;
const invalid = 'This code or link is invalid, expired, or already used. Please request a new one.';
export class EmailAuthError extends Error {}
export type EmailMethod = 'link' | 'code';

export function emailAuthConfigured() {
  return [process.env.ABACUSAI_API_KEY, process.env.WEB_APP_ID, process.env.NOTIF_ID_ACCOUNT_VERIFICATION, process.env.NEXTAUTH_SECRET].every(configuredValue);
}
export function emailDigest(value: string) {
  if (!process.env.NEXTAUTH_SECRET) throw new EmailAuthError('Email sign-in is unavailable. Please use your password.');
  return createHmac('sha256', process.env.NEXTAUTH_SECRET).update(value).digest('hex');
}
const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const validBrowser = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export function normalizeEmail(input: unknown) {
  if (typeof input !== 'string') throw new EmailAuthError('Enter a valid email address.');
  const email = input.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new EmailAuthError('Enter a valid email address.');
  return email;
}

/** Fixed windows use atomic database increments so all app processes share the limits. */
export async function limitEmailAuth(scope: string, value: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = Math.floor(now / windowMs);
  const row = await prisma.emailAuthRateLimit.upsert({
    where: { id: emailDigest(`${scope}:${value}:${bucket}`) },
    create: { id: emailDigest(`${scope}:${value}:${bucket}`), count: 1, expiresAt: new Date((bucket + 1) * windowMs) },
    update: { count: { increment: 1 } },
  });
  if (row.count > limit) throw new EmailAuthError('Too many requests. Please wait a few minutes before trying again.');
}

export async function requestEmailChallenge(emailInput: unknown, method: EmailMethod, browser: string, ip: string, origin: string) {
  if (!emailAuthConfigured()) throw new EmailAuthError('Email links and codes are awaiting setup. Please use your password.');
  const email = normalizeEmail(emailInput);
  if (!['code', 'link'].includes(method) || !validBrowser(browser)) throw new EmailAuthError('Please reload and try again.');
  const now = new Date();
  // Only these dedicated, indexed, expired auth rows are removed. User records are never pruned.
  await prisma.emailAuthChallenge.deleteMany({ where: { expiresAt: { lt: now } } });
  await prisma.emailAuthRateLimit.deleteMany({ where: { expiresAt: { lt: now } } });
  await limitEmailAuth('send-ip', ip, 20, 60 * 60_000);
  await limitEmailAuth('send-email', email, 5, 15 * 60_000);
  await limitEmailAuth('send-cooldown', email, 1, 60_000);
  await limitEmailAuth('send-total', 'app', 200, 60 * 60_000);
  const id = randomBytes(16).toString('hex');
  const secret = method === 'code' ? String(randomInt(0, 1_000_000)).padStart(6, '0') : randomBytes(32).toString('hex');
  await prisma.emailAuthChallenge.create({ data: {
    id, email, method, secretHash: emailDigest(`${id}:${secret}`), browserHash: emailDigest(browser),
    expiresAt: new Date(Date.now() + LIFETIME),
  } });
  try {
    await sendVerificationEmail(email, method, id, secret, origin);
  } catch {
    await prisma.emailAuthChallenge.deleteMany({ where: { id } });
    console.error('[Email authentication] Verification email could not be sent.');
    throw new EmailAuthError('We could not send the email. Please try again later or use your password.');
  }
  return { challengeId: id, method, expiresInSeconds: LIFETIME / 1000 };
}

async function sendVerificationEmail(email: string, method: EmailMethod, id: string, secret: string, origin: string) {
  const appUrl = new URL(origin);
  // The one-time proof is a fragment, not a query: browsers do not send it in HTTP URLs/referrers.
  const link = new URL('/auth/email', appUrl);
  link.hash = `${id}.${secret}`;
  const content = method === 'code'
    ? `<p>Your one-time code is:</p><p style="font-size:32px;font-weight:bold;letter-spacing:8px">${secret}</p><p>Enter it in the browser where you requested it.</p>`
    : `<p><a href="${link.href}" style="display:inline-block;padding:14px 22px;background:#1e40af;color:white;border-radius:8px;text-decoration:none">Confirm and continue to NP Sprout</a></p><p>Opening the link will ask you to confirm before signing in.</p>`;
  const response = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}` },
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({ app_id: process.env.WEB_APP_ID, notification_id: process.env.NOTIF_ID_ACCOUNT_VERIFICATION,
      recipient_email: email, sender_email: `noreply@${new URL(process.env.NEXTAUTH_URL || origin).hostname}`, sender_alias: 'NP Sprout',
      subject: method === 'code' ? 'Your NP Sprout verification code' : 'Your NP Sprout sign-in link', is_html: true,
      body: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0f172a"><h2>Sign in or create your account</h2>${content}<p>This ${method === 'code' ? 'code' : 'link'} expires in 10 minutes and can be used once. Do not share it with anyone.</p><p>If you did not request this email, ignore it. No account is created until you verify.</p></div>`,
    }),
  });
  const result = await response.json();
  if (!response.ok || result.success !== true || result.notification_disabled) throw new Error('Verification delivery failed');
}

async function acceptChallenge(tx: Prisma.TransactionClient, id: string, secret: string, browser: string, methods: string[]) {
  const record = await tx.emailAuthChallenge.findUnique({ where: { id } });
  if (!record || !methods.includes(record.method) || record.consumedAt || record.expiresAt <= new Date() || record.attempts >= MAX_ATTEMPTS) return null;
  if (record.method !== 'link' && !sameHash(record.browserHash, emailDigest(browser))) return null;
  const attempt = await tx.emailAuthChallenge.updateMany({
    where: { id, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: MAX_ATTEMPTS } }, data: { attempts: { increment: 1 } },
  });
  if (attempt.count !== 1 || !sameHash(record.secretHash, emailDigest(`${id}:${secret}`))) return null;
  const used = await tx.emailAuthChallenge.updateMany({ where: { id, consumedAt: null }, data: { consumedAt: new Date() } });
  return used.count === 1 ? record : null;
}

/** Only called from /api/signup after same-origin verification. Never creates accounts in authorize(). */
export async function completePasswordlessSignup(id: unknown, secret: unknown, browser: string) {
  if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id) || typeof secret !== 'string' || !/^(?:[0-9]{6}|[a-f0-9]{64})$/.test(secret) || !validBrowser(browser)) throw new EmailAuthError(invalid);
  let newUserId: string | null = null;
  const result = await prisma.$transaction(async tx => {
    const proof = await acceptChallenge(tx, id, secret, browser, ['code', 'link']);
    if (!proof) return null;
    const existing = await tx.user.findUnique({ where: { email: proof.email } });
    if (existing?.role === 'fulfillment_disabled') return null;
    const user = await tx.user.upsert({ where: { email: proof.email },
      create: { email: proof.email, emailVerified: new Date(), signupSource: proof.method === 'code' ? 'email_code' : 'email_link' },
      update: { emailVerified: new Date() },
    });
    if (!existing) newUserId = user.id;
    const ticketId = randomBytes(16).toString('hex');
    const ticketSecret = randomBytes(32).toString('hex');
    await tx.emailAuthChallenge.create({ data: { id: ticketId, email: user.email, method: 'ticket',
      secretHash: emailDigest(`${ticketId}:${ticketSecret}`), browserHash: emailDigest(browser), expiresAt: new Date(Date.now() + 60_000),
    } });
    const grantId = randomBytes(16).toString('hex');
    const grantSecret = randomBytes(32).toString('hex');
    await tx.emailAuthChallenge.create({ data: { id: grantId, email: user.email, method: 'oauth-link',
      secretHash: emailDigest(`${grantId}:${grantSecret}`), browserHash: emailDigest(browser), expiresAt: new Date(Date.now() + LIFETIME),
    } });
    return { ticket: `${ticketId}.${ticketSecret}`, oauthLinkGrant: `${grantId}.${grantSecret}` };
  });
  if (!result) throw new EmailAuthError(invalid);
  // Auto-provision an Outreach mailbox for brand-new passwordless accounts
  // (best-effort, post-commit; never blocks the signup response).
  if (newUserId) {
    try {
      await provisionMailboxForUser(newUserId, { actor: 'system' });
    } catch (e) {
      console.error('outreach mailbox provisioning failed (passwordless)', e);
    }
  }
  return result;
}

/** A proof can establish a session exactly once, and only in the confirming browser. */
export async function consumeEmailLoginTicket(ticket: unknown, browser: unknown) {
  if (typeof ticket !== 'string' || !/^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(ticket) || !validBrowser(browser)) return null;
  const [id, secret] = ticket.split('.');
  return prisma.$transaction(async tx => {
    const proof = await acceptChallenge(tx, id, secret, browser, ['ticket']);
    if (!proof) return null;
    const user = await tx.user.findUnique({ where: { email: proof.email } });
    return user && user.role !== 'fulfillment_disabled' ? user : null;
  });
}

/** Fresh mailbox proof permits one same-email OAuth link, never a different identity. */
export async function consumeOAuthLinkGrant(grant: unknown, browser: unknown, email: string) {
  if (typeof grant !== 'string' || !/^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(grant) || !validBrowser(browser)) return false;
  const [id, secret] = grant.split('.');
  return prisma.$transaction(async tx => {
    const record = await tx.emailAuthChallenge.findUnique({ where: { id } });
    if (record?.email !== email) return false;
    return !!(await acceptChallenge(tx, id, secret, browser, ['oauth-link']));
  });
}

export async function describeEmailLink(id: string, secret: string) {
  if (!/^[a-f0-9]{32}$/.test(id) || !/^[a-f0-9]{64}$/.test(secret)) throw new EmailAuthError(invalid);
  const proof = await prisma.emailAuthChallenge.findUnique({ where: { id } });
  if (!proof || proof.method !== 'link' || proof.consumedAt || proof.expiresAt <= new Date() || !sameHash(proof.secretHash, emailDigest(`${id}:${secret}`))) throw new EmailAuthError(invalid);
  return { email: proof.email };
}
