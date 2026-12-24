/**
 * Auto-open "Guide me" walkthroughs for members who have the preference on.
 *
 * One shared, in-memory snapshot of /api/guides/progress per page load so the
 * guide mounted on each tool page can decide — without extra requests — whether
 * it should open by itself:
 *  - the member's `autoGuides` preference is on (new signups default on;
 *    existing members default off and can switch it on in Settings), and
 *  - the guide has not been completed or stopped (Skip) before.
 *
 * Progress writes made by the guide itself keep the snapshot in sync so a
 * guide that was just stopped never re-opens on the next navigation.
 */

export type GuideStatus = 'started' | 'completed' | 'stopped';

export interface GuideSnapshot {
  autoGuides: boolean;
  progress: Record<string, { stepIndex: number; status: GuideStatus }>;
}

let pending: Promise<GuideSnapshot | null> | null = null;
let snapshot: GuideSnapshot | null = null;

const SESSION_PREFIX = 'guide_auto_';

/** Window event fired whenever a guide writes progress (mastery bars listen). */
export const GUIDE_PROGRESS_EVENT = 'np:guide-progress';

export function loadGuideSnapshot(force = false): Promise<GuideSnapshot | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!force && snapshot) return Promise.resolve(snapshot);
  if (!force && pending) return pending;
  pending = fetch('/api/guides/progress', { cache: 'no-store' })
    .then(async (r) => {
      if (!r.ok) return null;
      const d = (await r.json()) as {
        autoGuides?: boolean;
        progress?: Array<{ tourId: string; stepIndex: number; status: string }>;
      };
      const progress: GuideSnapshot['progress'] = {};
      for (const row of d.progress ?? []) {
        progress[row.tourId] = { stepIndex: row.stepIndex ?? 0, status: (row.status as GuideStatus) || 'started' };
      }
      snapshot = { autoGuides: !!d.autoGuides, progress };
      return snapshot;
    })
    .catch(() => null)
    .finally(() => {
      pending = null;
    });
  return pending;
}

/** Keep the snapshot in sync with a progress write made by a guide. */
export function noteGuideProgress(tourId: string, stepIndex: number, status: GuideStatus) {
  if (snapshot) snapshot.progress[tourId] = { stepIndex, status };
  try {
    window.dispatchEvent(new CustomEvent(GUIDE_PROGRESS_EVENT, { detail: { tourId, stepIndex, status } }));
  } catch {
    /* ignore */
  }
}

/** Keep the snapshot in sync after the Settings toggle changes. */
export function noteAutoGuides(value: boolean) {
  if (snapshot) snapshot.autoGuides = value;
}

/**
 * Should `tourId` open by itself right now? Returns the step to resume at, or
 * -1 when it should stay quiet. `-1` also when it already auto-opened in this
 * browser tab (so navigating back and forth never re-pops a guide the member
 * walked away from — it resumes next session instead).
 */
export function autoplayStepFor(tourId: string, snap: GuideSnapshot | null): number {
  if (!snap || !snap.autoGuides) return -1;
  try {
    if (sessionStorage.getItem(SESSION_PREFIX + tourId)) return -1;
  } catch {
    /* ignore */
  }
  const row = snap.progress[tourId];
  if (row && row.status !== 'started') return -1;
  return row?.stepIndex ?? 0;
}

/** Remember that `tourId` auto-opened once in this tab. */
export function claimGuideAutoplay(tourId: string) {
  try {
    sessionStorage.setItem(SESSION_PREFIX + tourId, '1');
  } catch {
    /* ignore */
  }
}
