/**
 * Guide experience mode — the single switch that controls how in-app "Guide me"
 * walkthroughs are presented across the whole site.
 *
 *   'drawer' (default) — a calm, stationary right-side panel that lists the
 *                        steps for the member to read and follow at their own
 *                        pace. No voice/read-aloud, no floating animation, no
 *                        element spotlight.
 *   'tour'            — REACTIVATES the original element-anchored coach tour:
 *                        the animated pointer that spotlights each control, with
 *                        optional read-aloud. Flip GUIDE_MODE to 'tour' to turn
 *                        the old experience back on for clients who want it.
 *   'off'             — disables guided walkthroughs entirely.
 *
 * This is intentionally a code-level constant so the floating tour code stays in
 * place and can be switched back on with a one-line change.
 */
export type GuideMode = 'drawer' | 'tour' | 'off';

export const GUIDE_MODE: GuideMode = 'drawer';
