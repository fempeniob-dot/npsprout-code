/**
 * Username / local-part normalization for Outreach mailbox provisioning.
 *
 * Deterministic: the same input always yields the same local part, so retries
 * never drift. We never silently append random characters/numbers to a username
 * to resolve a collision (that is handled by trying another domain instead).
 */
import { prisma } from '@/lib/db';

/** Mail-system / abuse-desk names that must never be provisioned to a member. */
export const BASE_RESERVED_LOCALS: string[] = [
  'admin', 'administrator', 'support', 'security', 'postmaster', 'abuse',
  'billing', 'noreply', 'no-reply', 'hostmaster', 'webmaster', 'root',
  'mailer-daemon', 'daemon', 'info', 'sales', 'help', 'contact', 'team',
  'notifications', 'notification', 'system', 'office', 'mail',
];

const RESERVED_CONFIG_KEY = 'outreach_reserved_locals';

let reservedCache: { set: Set<string>; at: number } | null = null;

/**
 * Reserved local parts = base list + an optional admin-managed extension stored
 * in AdminConfig under `outreach_reserved_locals` (array of strings). Cached 60s.
 */
export async function getReservedLocals(): Promise<Set<string>> {
  if (reservedCache && Date.now() - reservedCache.at < 60_000) return reservedCache.set;
  const set = new Set(BASE_RESERVED_LOCALS);
  try {
    const cfg = await prisma.adminConfig.findUnique({ where: { key: RESERVED_CONFIG_KEY } });
    const v = cfg?.value as unknown;
    const extra = Array.isArray(v) ? v : (v && typeof v === 'object' && Array.isArray((v as any).locals) ? (v as any).locals : []);
    for (const item of extra) {
      const s = String(item || '').trim().toLowerCase();
      if (s) set.add(s);
    }
  } catch {
    /* fall back to the base list */
  }
  reservedCache = { set, at: Date.now() };
  return set;
}

export type NormalizeResult =
  | { ok: true; localPart: string }
  | { ok: false; reason: 'empty' | 'too_long' | 'reserved' | 'invalid' };

const MAX_LOCAL_LEN = 64; // RFC 5321 local-part limit

/**
 * Produce the canonical local part for a user. Source priority:
 *   1. the part before '@' of the login email (plus-tag dropped)
 *   2. the display name / first+last name
 * Lowercased, diacritics stripped, only [a-z0-9._-] kept, separators collapsed.
 */
export function normalizeLocalPart(input: {
  email?: string | null;
  name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}): string {
  const fromEmail = String(input.email || '').trim().toLowerCase().split('@')[0].split('+')[0];
  const fromName = [input.firstName, input.lastName].filter(Boolean).join(' ') || input.name || '';
  const raw = fromEmail || fromName;
  return cleanLocal(raw);
}

/** Lowercase, strip accents, keep [a-z0-9._-], collapse/trim separators, cap length. */
export function cleanLocal(raw: string): string {
  return String(raw || '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '.')
    .replace(/([._-])[._-]+/g, '$1')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, MAX_LOCAL_LEN)
    .replace(/[._-]+$/, '');
}

/** Validate a local part and check it against the reserved list. */
export async function validateLocalPart(localPart: string): Promise<NormalizeResult> {
  const lp = (localPart || '').trim();
  if (!lp) return { ok: false, reason: 'empty' };
  if (lp.length > MAX_LOCAL_LEN) return { ok: false, reason: 'too_long' };
  if (!/^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$/.test(lp)) return { ok: false, reason: 'invalid' };
  const reserved = await getReservedLocals();
  if (reserved.has(lp)) return { ok: false, reason: 'reserved' };
  return { ok: true, localPart: lp };
}

/** Full address builder (always lowercase). */
export function buildAddress(localPart: string, domainName: string): string {
  return `${localPart.toLowerCase()}@${domainName.trim().toLowerCase()}`;
}
