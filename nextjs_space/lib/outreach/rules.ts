/**
 * Email outreach business rules — the single source of truth (plan §7).
 * Every decision about format, eligibility, caps and send windows lives here so
 * the composer, the send route, the sequence runner and the QA gate agree.
 */
import { getPlanLimits, isUnlimited } from '@/lib/plan-limits';

export type EmailFormat = 'plain' | 'branded';
export type EmailLayout = 'letter' | 'card';
export const EMAIL_FORMATS: EmailFormat[] = ['plain', 'branded'];
export const EMAIL_LAYOUTS: EmailLayout[] = ['letter', 'card'];

/** Same lead is not emailed again inside this window unless the member overrides a single send. */
export const DEFAULT_SKIP_RECENT_DAYS = 14;
/** Pixel hits this soon after sending are prefetch proxies, not a human. */
export const OPEN_IGNORE_WINDOW_MS = 5_000;
/** A repeated send request with the same requestId inside this window returns the original result. */
export const IDEMPOTENCY_WINDOW_MS = 10 * 60 * 1000;
export const SUBJECT_MAX = 120;
export const BODY_MAX_CHARS = 6_000;

export interface FormatDecision {
  format: EmailFormat;
  layout: EmailLayout;
  requested: EmailFormat;
  downgraded: boolean;
  reason?: string;
}

/**
 * §7.1 Format resolution. Branded is never silently sent for a plan without the
 * entitlement; plain is never silently upgraded. System default is plain.
 */
export function resolveFormat(input: {
  requested?: string | null;
  memberDefault?: string | null;
  layout?: string | null;
  memberDefaultLayout?: string | null;
  plan?: string | null;
}): FormatDecision {
  const requestedRaw = input.requested ?? input.memberDefault ?? 'plain';
  const requested: EmailFormat = requestedRaw === 'branded' ? 'branded' : 'plain';
  const layoutRaw = input.layout ?? input.memberDefaultLayout ?? 'letter';
  const layout: EmailLayout = layoutRaw === 'card' ? 'card' : 'letter';
  if (requested === 'branded' && !getPlanLimits(input.plan).brandedEmail) {
    return { format: 'plain', layout, requested, downgraded: true, reason: 'Branded HTML requires the Pro plan; sent as a plain email.' };
  }
  return { format: requested, layout, requested, downgraded: false };
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string | null | undefined): email is string {
  return !!email && EMAIL_RE.test(email.trim()) && email.length <= 254;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export type SkipReason =
  | 'missing_email'
  | 'invalid_email'
  | 'suppressed'
  | 'bounced'
  | 'recently_emailed'
  | 'daily_cap'
  | 'monthly_cap'
  | 'merge_fields'
  | 'compliance'
  | 'duplicate'
  | 'stopped'
  | 'no_address'
  | 'no_sender_name'
  | 'no_reply_address';

/** Every reason except `duplicate`, which only sending itself can find and which always names the earlier email. */
export type RefusalReason = Exclude<SkipReason, 'duplicate'>;

export const SKIP_LABELS: Record<SkipReason, string> = {
  missing_email: 'No email address on file',
  invalid_email: 'This email address does not look right. Check it and try again.',
  suppressed: 'This address opted out of your emails',
  bounced: 'An earlier email to this address could not be delivered.',
  recently_emailed: 'You emailed this contact recently.',
  daily_cap: 'Daily sending limit reached — queued for tomorrow',
  monthly_cap: 'Monthly branded email credits used — choose plain email or wait for renewal',
  merge_fields: 'Some merge fields could not be filled',
  compliance: 'Message failed the compliance check',
  duplicate: 'Already sent moments ago (duplicate request)',
  stopped: 'Stopped, paused or canceled before it was sent',
  no_address: 'Add your practice address before you send emails.',
  no_sender_name: 'Add your name before you send emails.',
  no_reply_address: 'Set up your reply address before you send follow-ups.',
};

export interface EligibilityInput {
  email: string | null | undefined;
  suppressed: boolean;
  hardBounced: boolean;
  lastEmailedAt: Date | null | undefined;
  skipRecentDays: number;
  overrideRecent?: boolean;
  now?: Date;
}

/** §7.2 — identical for single sends and sequence steps (cap is checked by the caller in order). */
export function checkEligibility(i: EligibilityInput): RefusalReason | null {
  if (!i.email || !i.email.trim()) return 'missing_email';
  if (!isValidEmail(i.email)) return 'invalid_email';
  if (i.suppressed) return 'suppressed';
  if (i.hardBounced) return 'bounced';
  if (!i.overrideRecent && i.lastEmailedAt) {
    const now = i.now ?? new Date();
    const ageMs = now.getTime() - i.lastEmailedAt.getTime();
    if (ageMs < i.skipRecentDays * 86_400_000) return 'recently_emailed';
  }
  return null;
}

export function dailyCap(plan: string | null | undefined): number {
  const limit = getPlanLimits(plan).emailsPerDay;
  return isUnlimited(limit) ? Number.MAX_SAFE_INTEGER : limit;
}

export function remainingToday(plan: string | null | undefined, sentToday: number): number {
  return Math.max(0, dailyCap(plan) - sentToday);
}

/** Continental US time zone from a ZIP prefix (good enough for a send window). */
export function timeZoneForZip(zip: string | null | undefined): string {
  const z = (zip || '').replace(/\D/g, '').slice(0, 3);
  const n = parseInt(z, 10);
  if (!z || Number.isNaN(n)) return 'America/New_York';
  if (n >= 995 && n <= 999) return 'America/Anchorage';
  if (n >= 967 && n <= 968) return 'Pacific/Honolulu';
  if (n >= 900 && n <= 994) return 'America/Los_Angeles';
  if (n >= 970 && n <= 979) return 'America/Los_Angeles';
  if (n >= 980 && n <= 994) return 'America/Los_Angeles';
  if ((n >= 800 && n <= 899) || (n >= 570 && n <= 599) || (n >= 590 && n <= 599)) return 'America/Denver';
  if (n >= 850 && n <= 865) return 'America/Phoenix';
  if (n >= 500 && n <= 799) return 'America/Chicago';
  if (n >= 350 && n <= 399) return 'America/Chicago';
  if (n >= 460 && n <= 479 && n !== 463 && n !== 464) return 'America/Indiana/Indianapolis';
  return 'America/New_York';
}

function localParts(d: Date, tz: string): { hour: number; weekday: number } {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hour12: false, weekday: 'short' });
  const parts = fmt.formatToParts(d);
  const hour = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10) % 24;
  const wd = parts.find((p) => p.type === 'weekday')?.value || 'Mon';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(wd);
  return { hour, weekday };
}

/**
 * §4.2 Business-hours window in the lead's time zone (Mon–Fri, start..end hour).
 * Returns `d` when it is inside the window, otherwise the next opening moment.
 */
export function nextSendWindow(d: Date, tz: string, startHour = 8, endHour = 17): Date {
  let cursor = new Date(d.getTime());
  for (let i = 0; i < 24 * 8; i++) {
    const { hour, weekday } = localParts(cursor, tz);
    const weekdayOk = weekday >= 1 && weekday <= 5;
    if (weekdayOk && hour >= startHour && hour < endHour) return cursor;
    // advance to the next whole hour
    cursor = new Date(Math.floor(cursor.getTime() / 3_600_000) * 3_600_000 + 3_600_000);
  }
  return cursor;
}

export function isInsideWindow(d: Date, tz: string, startHour = 8, endHour = 17): boolean {
  return nextSendWindow(d, tz, startHour, endHour).getTime() === d.getTime();
}

/** Deterministic hash used for the suppression list (no raw addresses needed to check). */
export function emailHash(email: string): string {
  // FNV-1a 64-bit via BigInt — stable, dependency-free, not meant to be cryptographic.
  let h = BigInt('0xcbf29ce484222325');
  const prime = BigInt('0x100000001b3');
  const mask = BigInt('0xffffffffffffffff');
  for (const ch of normalizeEmail(email)) {
    h ^= BigInt(ch.codePointAt(0) || 0);
    h = (h * prime) & mask;
  }
  return h.toString(16).padStart(16, '0');
}
