/**
 * Lightweight, dependency-free instrumentation for the Sprout Guide website wizard.
 * Events are dispatched on `window` as `np:guide` CustomEvents (so analytics or tests
 * can subscribe) and mirrored to console.debug in development. Nothing is sent to a
 * server from here — this is an in-app hook only.
 */
export type GuideEventName =
  | 'guide_started'
  | 'question_shown'
  | 'question_answered'
  | 'question_skipped'
  | 'decide_for_me'
  | 'media_added'
  | 'ai_logo_generated'
  | 'save_exit'
  | 'resumed'
  | 'classic_fallback'
  | 'build_started'
  | 'build_succeeded'
  | 'build_failed'
  | 'review_opened';

export interface GuideEventDetail {
  name: GuideEventName;
  question?: string;
  [key: string]: unknown;
}

export const GUIDE_EVENT = 'np:guide';

export function emitGuideEvent(name: GuideEventName, detail: Omit<GuideEventDetail, 'name'> = {}) {
  if (typeof window === 'undefined') return;
  const payload: GuideEventDetail = { name, ...detail, at: Date.now() };
  try {
    window.dispatchEvent(new CustomEvent(GUIDE_EVENT, { detail: payload }));
  } catch { /* ignore */ }
  if (process.env.NODE_ENV !== 'production') {
    console.debug('[sprout-guide]', payload);
  }
}
