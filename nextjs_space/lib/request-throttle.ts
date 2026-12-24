import { EmailAuthError, limitEmailAuth } from '@/lib/email-auth';

/** Best-effort client IP: the edge-set Cloudflare header first (clients cannot spoof it through the edge). */
export function clientIp(req: Request): string {
  return req.headers.get('cf-connecting-ip')?.trim() || req.headers.get('x-real-ip')?.trim() || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

/**
 * Shared fixed-window limiter (same database-backed counters as email sign-in).
 * Returns true only when the limit is exceeded; limiter infrastructure errors fail open
 * so a database hiccup never blocks legitimate users.
 */
export async function isThrottled(scope: string, key: string, limit: number, windowMs: number): Promise<boolean> {
  try {
    await limitEmailAuth(scope, key, limit, windowMs);
    return false;
  } catch (error) {
    return error instanceof EmailAuthError && error.message.startsWith('Too many');
  }
}
