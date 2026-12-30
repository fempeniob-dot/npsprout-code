/**
 * Internal-tools allowlist.
 *
 * Gates the staff-only surfaces — Admin Hub, the Directory Fulfillment panel, and
 * the account-menu "Preview app as" / "Sign in as rep" tooling — to a fixed set of
 * internal accounts. Being `role: 'admin'` is NO LONGER enough on its own: an admin
 * must also be on this list. This freezes those surfaces to the people who had them
 * before beta, so newly-promoted admins / beta users never inherit internal tooling
 * unless an email is added here on purpose.
 *
 * To grant a new internal teammate access, add their email below (or to the
 * INTERNAL_TOOLS_ALLOWLIST env var, comma-separated) — nothing else changes.
 *
 * NOTE: fulfillment-team reps (role TEAM_ROLE) keep their own access to the
 * fulfillment workspace independently of this list — this only governs
 * admin-level internal access.
 */

const BUILTIN_INTERNAL_EMAILS = [
  'faneberdinempenio@gmail.com',
  'john@doe.com',
  'joeffrey.madid@gmail.com',
  'jociel@npcollaborator.com',
  'security@npcollaborator.com',
  'kevin.b@npcollaborator.com',
  'admin@npsprout.com',
  'gretchen@npcollaborator.com',
  'test@test.com',
  'kk@gg.cc',
] as const;

function envEmails(): string[] {
  const raw = process.env.INTERNAL_TOOLS_ALLOWLIST || '';
  return raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}

/** The effective allowlist (built-in ∪ env override), all lowercased. */
export const INTERNAL_EMAILS: ReadonlySet<string> = new Set<string>([
  ...BUILTIN_INTERNAL_EMAILS.map((e) => e.toLowerCase()),
  ...envEmails(),
]);

/** True when the given email belongs to an internal account allowed to use staff tooling. */
export function isInternalEmail(email?: string | null): boolean {
  if (!email) return false;
  return INTERNAL_EMAILS.has(email.trim().toLowerCase());
}
