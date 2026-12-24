/**
 * Activation event catalogue.
 *
 * These are the twelve moments that tell us a member is actually getting value
 * from the product. Names are constants so a typo is a compile error, and each
 * one documents the metadata it expects. Server routes write them with
 * `recordEvent` (lib/analytics/server.ts); the client can fire the same names
 * with `trackActivation` for moments that only exist in the browser.
 */

export const ACTIVATION_EVENTS = {
  /** PracticeProfile saved with bio + specialties + at least one state. */
  PROFILE_COMPLETED: 'profile_completed',
  /** AI website draft or full generation finished. meta: { mode } */
  WEBSITE_GENERATED: 'website_generated',
  /** Website published to /practice/[slug]. meta: { slug } */
  WEBSITE_PUBLISHED: 'website_published',
  /** Member asked the team to set up a directory listing. meta: { publisher } */
  LISTING_ASSIST_REQUESTED: 'listing_assist_requested',
  /** Team marked a listing live. meta: { publisher } */
  LISTING_LIVE: 'listing_live',
  /** New referral contact added to the pipeline. meta: { contactId, source } */
  REFERRAL_CONTACT_ADDED: 'referral_contact_added',
  /** Handwritten introduction mailed. meta: { count, batchId } */
  HANDWRITTEN_INTRO_SENT: 'handwritten_intro_sent',
  /** Review request generated. meta: { channel } */
  REVIEW_REQUEST_SENT: 'review_request_sent',
  /** Academy lesson passed. meta: { courseSlug, lessonSlug } */
  LESSON_COMPLETED: 'lesson_completed',
  /** Member opened the Growth Score (client-side). */
  GROWTH_SCORE_VIEWED: 'growth_score_viewed',
  /** Course or program certificate issued. meta: { courseSlug | programId } */
  CERTIFICATE_EARNED: 'certificate_earned',
  /** All five activation steps done. */
  CHECKLIST_COMPLETED: 'checklist_completed',
} as const;

export type ActivationEventName = (typeof ACTIVATION_EVENTS)[keyof typeof ACTIVATION_EVENTS];

export const ACTIVATION_EVENT_TYPE = 'activation';

/** Ordered list used by the admin funnel (top of funnel first). */
export const ACTIVATION_FUNNEL: { name: ActivationEventName; label: string }[] = [
  { name: ACTIVATION_EVENTS.PROFILE_COMPLETED, label: 'Profile completed' },
  { name: ACTIVATION_EVENTS.WEBSITE_GENERATED, label: 'Website generated' },
  { name: ACTIVATION_EVENTS.WEBSITE_PUBLISHED, label: 'Website published' },
  { name: ACTIVATION_EVENTS.LISTING_ASSIST_REQUESTED, label: 'Listing requested' },
  { name: ACTIVATION_EVENTS.LISTING_LIVE, label: 'Listing live' },
  { name: ACTIVATION_EVENTS.REFERRAL_CONTACT_ADDED, label: 'Referral contact added' },
  { name: ACTIVATION_EVENTS.HANDWRITTEN_INTRO_SENT, label: 'Handwritten intro sent' },
  { name: ACTIVATION_EVENTS.REVIEW_REQUEST_SENT, label: 'Review request sent' },
  { name: ACTIVATION_EVENTS.LESSON_COMPLETED, label: 'Lesson completed' },
  { name: ACTIVATION_EVENTS.GROWTH_SCORE_VIEWED, label: 'Growth Score viewed' },
  { name: ACTIVATION_EVENTS.CERTIFICATE_EARNED, label: 'Certificate earned' },
  { name: ACTIVATION_EVENTS.CHECKLIST_COMPLETED, label: 'Checklist completed' },
];

/**
 * Client-side helper. Safe to import in client components; it no-ops on the
 * server. Prefer the server-side `recordEvent` wherever the action itself
 * happens in an API route — browser beacons can be lost.
 */
export function trackActivation(name: ActivationEventName, metadata?: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  // Lazy import keeps this module free of browser-only code at load time.
  import('@/lib/track-event')
    .then((m) => m.trackEvent(ACTIVATION_EVENT_TYPE, name, metadata))
    .catch(() => {});
}
