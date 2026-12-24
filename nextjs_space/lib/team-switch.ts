import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Admin "Sign in as rep" and the way back. Short-lived HMAC-signed tokens (NEXTAUTH_SECRET):
 *  - as_rep  (2 min, in the admin's response)  → credentials sign-in as an active rep
 *  - return  (8 h, httpOnly cookie only)        → proves this browser switched from that admin to that rep
 *  - back    (2 min, issued only to that rep session holding the return cookie) → sign-in as the admin again
 * authorize() accepts only as_rep and back; every sign-in re-checks roles in the database.
 */
export const TEAM_RETURN_COOKIE = 'np_team_return';
export const SWITCH_TTL_MS = 2 * 60_000;
export const RETURN_TTL_MS = 8 * 3600_000;

export type SwitchKind = 'as_rep' | 'return' | 'back';
export type SwitchPayload = { k: SwitchKind; sub: string; adm: string; rep: string; exp: number };

function sign(body: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('Sign-in secret is not configured');
  return createHmac('sha256', secret).update(`team-switch:${body}`).digest('base64url');
}

export function makeSwitchToken(p: Omit<SwitchPayload, 'exp'>, ttlMs: number): string {
  const body = Buffer.from(JSON.stringify({ ...p, exp: Date.now() + ttlMs })).toString('base64url');
  return `${body}.${sign(body)}`;
}

export function readSwitchToken(token: unknown, kind: SwitchKind): SwitchPayload | null {
  try {
    if (typeof token !== 'string' || token.length > 2000) return null;
    const [body, sig] = token.split('.');
    if (!body || !sig) return null;
    const a = Buffer.from(sig);
    const b = Buffer.from(sign(body));
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SwitchPayload;
    if (p?.k !== kind || typeof p.exp !== 'number' || p.exp < Date.now() || !p.sub || !p.adm || !p.rep) return null;
    return p;
  } catch {
    return null;
  }
}

export function returnCookieOptions(maxAgeSec: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: (process.env.NEXTAUTH_URL || '').startsWith('https://'),
    path: '/',
    maxAge: maxAgeSec,
  };
}
