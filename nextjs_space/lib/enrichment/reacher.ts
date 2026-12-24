/**
 * Phase 4 — mailbox verification through a SEPARATE Reacher service (self-hosted
 * check-if-email-exists backend or the hosted API). Env-gated: with no REACHER_URL
 * every call is a no-op, so nothing changes until the service is running.
 *   REACHER_URL     e.g. https://reacher.example.com (POST /v0/check_email)
 *   REACHER_SECRET  optional; sent as x-reacher-secret and Authorization
 */
import type { EmailEvidence } from '@/lib/lead-generation/core';

export type Reachability = 'safe' | 'risky' | 'invalid' | 'unknown';

export function reacherConfigured(): boolean {
  return Boolean(process.env.REACHER_URL?.trim());
}

export async function checkEmailReachable(email: string, timeoutMs = 15_000): Promise<Reachability | null> {
  const base = process.env.REACHER_URL?.trim().replace(/\/+$/, '');
  if (!base) return null;
  const secret = process.env.REACHER_SECRET?.trim();
  try {
    const res = await fetch(`${base}/v0/check_email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(secret ? { 'x-reacher-secret': secret, Authorization: secret } : {}) },
      body: JSON.stringify({ to_email: email }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { is_reachable?: string; smtp?: { is_catch_all?: boolean } };
    const r = data?.is_reachable;
    // A catch-all domain accepts every address, so "safe" there proves nothing → risky.
    if (r === 'safe' && data?.smtp?.is_catch_all) return 'risky';
    return r === 'safe' || r === 'risky' || r === 'invalid' || r === 'unknown' ? r : null;
  } catch {
    return null;
  }
}

/**
 * Verify up to `max` unchecked emails in place (status/checkedAt/reason). Returns how
 * many were checked. Nothing is removed — an invalid address scores 0 and is hidden
 * from members by the confidence filter, but stays recorded.
 */
export async function verifyEmails(emails: EmailEvidence[], max: number): Promise<number> {
  if (!reacherConfigured() || max <= 0) return 0;
  const todo = emails.filter((e) => e.status === 'unchecked').slice(0, max);
  let checked = 0;
  await Promise.all(todo.map(async (e) => {
    const r = await checkEmailReachable(e.email);
    if (!r) return;
    e.status = r;
    e.checkedAt = new Date().toISOString();
    e.reason = r === 'safe' ? 'mailbox accepts mail' : r === 'invalid' ? 'mailbox does not exist' : r === 'risky' ? 'catch-all or role inbox' : 'server did not answer';
    checked++;
  }));
  return checked;
}
