'use server';

import { randomBytes } from 'crypto';
import { cookies, headers } from 'next/headers';
import { EMAIL_BROWSER_COOKIE, EmailAuthError, requestEmailChallenge, describeEmailLink, validBrowser } from '@/lib/email-auth';
import type { EmailMethod } from '@/lib/email-auth';

async function browserContext() {
  const jar = await cookies();
  const current = jar.get(EMAIL_BROWSER_COOKIE)?.value;
  const browser = validBrowser(current) ? current : randomBytes(32).toString('hex');
  const h = await headers();
  // Server Actions validate Origin vs forwarded Host before invoking this function.
  const rawOrigin = h.get('origin');
  const fallback = process.env.NEXTAUTH_URL;
  const origin = new URL(rawOrigin || fallback || 'http://localhost:3000');
  if (!['https:', 'http:'].includes(origin.protocol) || (origin.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(origin.hostname))) throw new EmailAuthError('Please use the secure app address.');
  jar.set(EMAIL_BROWSER_COOKIE, browser, { httpOnly: true, sameSite: 'lax', secure: origin.protocol === 'https:', path: '/', maxAge: 20 * 60 });
  return { browser, origin: origin.origin, ip: h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown' };
}

export async function sendEmailAccess(email: string, method: EmailMethod) {
  try {
    const context = await browserContext();
    const result = await requestEmailChallenge(email, method, context.browser, context.ip, context.origin);
    return { ok: true as const, ...result };
  } catch (error) {
    console.error('[Email authentication] Access request failed.');
    return { ok: false as const, error: error instanceof EmailAuthError ? error.message : 'Email access is temporarily unavailable. Please use your password.' };
  }
}

export async function prepareEmailLink(id: string, secret: string) {
  try {
    await browserContext();
    return { ok: true as const, ...(await describeEmailLink(id, secret)) };
  } catch (error) {
    return { ok: false as const, error: error instanceof EmailAuthError ? error.message : 'Unable to check this link. Please request a new one.' };
  }
}
