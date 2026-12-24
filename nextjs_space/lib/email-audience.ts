/**
 * Shared audience rules for member-facing scheduled emails (weekly digest,
 * win-back, etc.). Keeps staff accounts, the built-in test account and
 * placeholder addresses out of every automated send.
 */
import type { Prisma } from '@prisma/client';

/** Only real members receive member emails — never admins or fulfillment reps. */
export const MEMBER_ROLE = 'user';

/** Roles that must never receive member emails (literal values; auto-assign imports this file, so no import back). */
export const NON_MEMBER_ROLES = ['admin', 'fulfillment', 'fulfillment_disabled'] as const;

/** Built-in accounts that exist for testing only. */
export const INTERNAL_TEST_EMAILS = ['removed@example.invalid'] as const;

/** Domains that can never receive mail (seed data, local/test accounts). */
export const PLACEHOLDER_DOMAIN_SUFFIXES = ['.local', '.test', '.invalid', '.example', 'example.com', 'example.org', 'example.net'] as const;

export function isPlaceholderEmail(email: string | null | undefined): boolean {
  const value = (email || '').trim().toLowerCase();
  if (!value || !value.includes('@')) return true;
  if ((INTERNAL_TEST_EMAILS as readonly string[]).includes(value)) return true;
  const domain = value.slice(value.lastIndexOf('@') + 1);
  return PLACEHOLDER_DOMAIN_SUFFIXES.some((s) => (s.startsWith('.') ? domain.endsWith(s) : domain === s));
}

/** Final per-user check (role + address) for anything the query could not express. */
export function isMemberEmailRecipient(user: { email: string | null; role?: string | null }): boolean {
  if (user.role && user.role !== MEMBER_ROLE) return false;
  return !isPlaceholderEmail(user.email);
}

/**
 * Prisma `where` fragment for member email audiences. Combine with job-specific
 * filters; still run `isMemberEmailRecipient` on each row for domain suffixes
 * the query cannot match exactly.
 */
export function memberAudienceWhere(): Prisma.UserWhereInput {
  return {
    role: MEMBER_ROLE,
    email: { not: '' },
    NOT: [
      ...INTERNAL_TEST_EMAILS.map((email) => ({ email: { equals: email, mode: 'insensitive' as const } })),
      ...PLACEHOLDER_DOMAIN_SUFFIXES.map((s) => ({ email: { endsWith: s.startsWith('.') ? s : `@${s}`, mode: 'insensitive' as const } })),
    ],
  };
}
