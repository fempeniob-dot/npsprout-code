/** Small helpers shared by the support APIs and UI. */

export const MEMBER_MESSAGE_MAX = 2000;
export const AGENT_MESSAGE_MAX = 4000;
export const SUBJECT_MAX = 120;

/** Simple in-memory rate limit (per server instance): 20 messages per minute per user. */
const buckets = new Map<string, number[]>();
export function allowMessage(userId: string, limit = 20, windowMs = 60_000): boolean {
  const now = Date.now();
  const arr = (buckets.get(userId) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    buckets.set(userId, arr);
    return false;
  }
  arr.push(now);
  buckets.set(userId, arr);
  if (buckets.size > 5000) buckets.clear();
  return true;
}

export function cleanBody(raw: unknown, max: number): string {
  return String(raw ?? '').replace(/\r\n/g, '\n').replace(/\u0000/g, '').trim().slice(0, max);
}

export function subjectFrom(body: string): string {
  const first = body.split('\n').find((l) => l.trim())?.trim() ?? '';
  return first.length > SUBJECT_MAX ? `${first.slice(0, SUBJECT_MAX - 1)}…` : first;
}

export const ONLINE_WINDOW_MS = 2 * 60_000;
export const AWAY_WINDOW_MS = 10 * 60_000;
export const TYPING_WINDOW_MS = 6_000;

export function presenceState(lastSeenAt: Date | string | null | undefined): 'online' | 'away' | 'offline' {
  if (!lastSeenAt) return 'offline';
  const age = Date.now() - new Date(lastSeenAt).getTime();
  if (age < ONLINE_WINDOW_MS) return 'online';
  if (age < AWAY_WINDOW_MS) return 'away';
  return 'offline';
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function relativeAge(from: Date | string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(from).getTime()) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return `${d} d`;
}
