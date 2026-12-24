/**
 * App-wide "one auto-tour only" gate.
 *
 * Guided tours (FeatureTour banner + CoachTour spotlight) used to auto-pop on
 * every tool page, and the coach tour re-ran every time a section opened.
 * Now the FIRST tour that auto-shows anywhere in the app claims this flag and
 * no other tour auto-starts afterwards. Users can still replay any tour on
 * demand via the "Take the tour" / replay buttons, which bypass this gate.
 */
const KEY = 'app_tour_autoplayed';
const REPLAY_KEY = 'app_tour_replay';

export function tourAutoplayAllowed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(KEY) !== '1';
  } catch {
    return false;
  }
}

export function claimTourAutoplay() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* ignore */
  }
}

/** Mark a tour for a one-time replay that survives a page reload. */
export function requestTourReplay(tourId: string) {
  try {
    sessionStorage.setItem(REPLAY_KEY, tourId);
  } catch {
    /* ignore */
  }
}

/** Returns true (and clears the request) if `tourId` was asked to replay. */
export function consumeTourReplay(tourId: string): boolean {
  try {
    if (sessionStorage.getItem(REPLAY_KEY) === tourId) {
      sessionStorage.removeItem(REPLAY_KEY);
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}
