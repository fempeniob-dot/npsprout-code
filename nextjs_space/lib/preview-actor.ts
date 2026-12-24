/**
 * Admin "Preview app as" support.
 *
 * When an admin picks "New Free User" in the preview switcher, the app must
 * present a brand-new member's ZERO state across every feature. This is a
 * PRESENTATIONAL preview only: it never deletes or mutates real data. Member
 * data endpoints call `freeUserPreviewActive(session)` and, when true, return
 * empty/zero-shaped responses so the UI shows nothing saved — while the real
 * rows stay untouched in the database and reappear the moment the admin exits
 * the preview.
 */

export const FREE_USER_ACTOR = 'free_new_user';

/**
 * True when the current session is an admin viewing the app as a brand-new
 * free member. Accepts the NextAuth session (or anything with the same shape).
 */
export function freeUserPreviewActive(session: any): boolean {
  return session?.user?.previewActor === FREE_USER_ACTOR;
}
