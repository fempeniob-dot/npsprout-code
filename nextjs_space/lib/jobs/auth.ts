/**
 * Shared guard for the /api/jobs/* routes called by the platform scheduler.
 * Accepts the `x-jobs-secret` header (preferred) or `?secret=` as a fallback
 * for schedulers that cannot set headers. Constant-time comparison.
 */
import { siteUrl } from '@/lib/site-url';
import { timingSafeEqual } from 'crypto';

export function isJobAuthorized(req: Request): boolean {
  const expected = process.env.JOBS_SECRET;
  if (!expected) return false;
  const url = new URL(req.url);
  const provided = req.headers.get('x-jobs-secret') ?? url.searchParams.get('secret') ?? '';
  if (provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}

export function senderEmail(): string {
  const appUrl = process.env.NEXTAUTH_URL;
  try {
    return `noreply@${appUrl ? new URL(appUrl).hostname : 'mail.abacusai.app'}`;
  } catch {
    return 'noreply@mail.abacusai.app';
  }
}

export function appUrl(): string {
  return siteUrl();
}

export async function sendEmail(args: {
  notificationId: string | undefined;
  to: string;
  subject: string;
  html: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!args.notificationId) return { ok: false, error: 'notification id not configured' };
  try {
    const res = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deployment_token: process.env.ABACUSAI_API_KEY,
        app_id: process.env.WEB_APP_ID,
        notification_id: args.notificationId,
        subject: args.subject,
        body: args.html,
        is_html: true,
        recipient_email: args.to,
        sender_email: senderEmail(),
        sender_alias: 'NP Sprout',
      }),
    });
    const data = await res.json().catch(() => ({}));
    return data?.success ? { ok: true } : { ok: false, error: data?.message || `HTTP ${res.status}` };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'send failed' };
  }
}
