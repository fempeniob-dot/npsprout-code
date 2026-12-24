// Pure helpers for the screenshot pipeline and agent presence. No DOM, no network: unit-testable.
import type { FeedEvent, FeedSession, ScreenshotStage } from './live-feed-types';

export const FAILED_STAGES: ScreenshotStage[] = ['capture_failed', 'persistence_failed', 'delivery_failed'];
export const BUSY_STAGES: ScreenshotStage[] = ['capture_queued', 'capturing', 'persisting', 'delivering'];

export type ScreenshotView = { stage: ScreenshotStage; /** Sequence of the newest frame accepted by the viewer. */ sequence: number; /** Timestamp of the newest frame. */ at: number; /** True when a newer capture failed or is pending while an older frame stays visible. */ stale: boolean; message?: string };
export const INITIAL_SCREENSHOT_VIEW: ScreenshotView = { stage: 'no_screenshot', sequence: 0, at: 0, stale: false };

/** A publisher that restarts (full page load in the execution tab) begins a new sequence; a frame captured
 *  clearly later than the shown one is accepted even with a lower sequence number. */
export const SEQUENCE_RESTART_GRACE_MS = 1500;
/** Accept a frame only when it is newer than what is shown; out-of-order or duplicate frames are rejected. */
export function acceptsFrame(view: ScreenshotView, frame: { sequence?: number; at: number }): boolean {
  if (typeof frame.sequence === 'number') return frame.sequence > view.sequence || (frame.sequence !== view.sequence && frame.at > view.at + SEQUENCE_RESTART_GRACE_MS);
  return frame.at > view.at;
}

export type ScreenshotSignal =
  | { type: 'frame'; sequence?: number; at: number }
  | { type: 'stage'; stage: ScreenshotStage; message?: string }
  | { type: 'rendered' }
  | { type: 'reset' };

/** State machine: a failed or pending newer capture never erases the last good frame; it marks it stale instead. */
export function reduceScreenshot(view: ScreenshotView, signal: ScreenshotSignal): ScreenshotView {
  switch (signal.type) {
    case 'reset': return INITIAL_SCREENSHOT_VIEW;
    case 'frame':
      if (!acceptsFrame(view, signal)) return view;
      return { stage: 'available', sequence: signal.sequence ?? view.sequence + 1, at: signal.at, stale: false, message: undefined };
    case 'rendered':
      return view.stage === 'available' || view.stage === 'delivering' ? { ...view, stage: 'rendered' } : view;
    case 'stage': {
      const hasFrame = view.at > 0;
      if (signal.stage === 'no_screenshot') return { ...INITIAL_SCREENSHOT_VIEW, message: signal.message };
      if (FAILED_STAGES.includes(signal.stage)) return { ...view, stage: signal.stage, stale: hasFrame, message: signal.message };
      if (BUSY_STAGES.includes(signal.stage)) return { ...view, stage: signal.stage, stale: hasFrame, message: undefined };
      return { ...view, stage: signal.stage, message: signal.message };
    }
  }
}

/** One short badge per stage; the badge never contradicts the frame area. */
export function stageBadge(view: ScreenshotView, extra: { replay?: boolean; userControl?: boolean }): { text: string; tone: 'ok' | 'busy' | 'warn' | 'neutral' } {
  if (extra.replay) return { text: 'EARLIER STEP', tone: 'neutral' };
  if (extra.userControl && view.at) return { text: 'YOU ARE IN CONTROL', tone: 'ok' };
  switch (view.stage) {
    case 'no_screenshot': return { text: 'NO SCREENSHOT YET', tone: 'neutral' };
    case 'capture_queued': return { text: view.at ? 'UPDATING' : 'QUEUED', tone: 'busy' };
    case 'capturing': return { text: 'CAPTURING', tone: 'busy' };
    case 'persisting': return { text: 'SAVING', tone: 'busy' };
    case 'delivering': return { text: 'LOADING', tone: 'busy' };
    case 'available': case 'rendered': return { text: 'CURRENT SCREENSHOT', tone: 'ok' };
    case 'capture_failed': return { text: view.at ? 'MAY BE STALE' : 'CAPTURE FAILED', tone: 'warn' };
    case 'persistence_failed': return { text: 'NOT SAVED', tone: 'warn' };
    case 'delivery_failed': return { text: view.at ? 'MAY BE STALE' : 'NOT DELIVERED', tone: 'warn' };
  }
}

export type PresenceState = 'queued' | 'preparing' | 'working' | 'waiting_for_page' | 'verifying' | 'waiting_for_user' | 'user_controlling' | 'paused' | 'recovering' | 'completed' | 'stopped' | 'failed' | 'idle';

/** Derive the presence banner state from real signals only (session state, latest event, screenshot stage). */
export function presenceFor(session: FeedSession | undefined, latest: FeedEvent | undefined, view: ScreenshotView, userControl = false): PresenceState {
  if (!session) return 'idle';
  if (userControl || session.userControl) return 'user_controlling';
  if (session.state === 'finished') return 'completed';
  if (session.state === 'stopped') return 'stopped';
  if (session.state === 'failed') return 'failed';
  if (session.state === 'waiting_for_user' || session.state === 'waiting_for_approval') return 'waiting_for_user';
  if (session.state === 'paused') return 'paused';
  const s = latest?.status;
  if (s === 'reassessing' || s === 'resumed' || s === 'user_resumed') return 'recovering';
  if (s === 'failed') return 'recovering';
  if (s === 'verifying' || s === 'verified') return 'verifying';
  if (s === 'navigated' || s === 'browser_opened' || s === 'waiting') return 'waiting_for_page';
  if (!latest || s === 'started') return view.at ? 'working' : 'preparing';
  if (FAILED_STAGES.includes(view.stage) && !view.at) return 'waiting_for_page';
  return 'working';
}

export const PRESENCE_LABEL: Record<PresenceState, (name: string) => string> = {
  queued: (n) => `${n} is queued for this page`,
  preparing: (n) => `${n} is preparing to work on this page`,
  working: (n) => `${n} is working on this page`,
  waiting_for_page: (n) => `${n} is waiting for the page`,
  verifying: (n) => `${n} is verifying the result`,
  waiting_for_user: (n) => `${n} is waiting for you`,
  user_controlling: () => 'You are controlling this page',
  paused: (n) => `${n} is paused`,
  recovering: (n) => `${n} is recovering and re-checking the page`,
  completed: (n) => `${n} finished on this page`,
  stopped: (n) => `${n} stopped`,
  failed: (n) => `${n} could not finish`,
  idle: (n) => `${n} is not working on a page`,
};

/** Panel tone for the accent transition: agent accent while the agent holds control, amber/red on trouble, neutral when done. */
export function presenceTone(p: PresenceState): 'agent' | 'user' | 'warn' | 'danger' | 'neutral' {
  if (p === 'working' || p === 'preparing' || p === 'verifying' || p === 'waiting_for_page' || p === 'queued') return 'agent';
  if (p === 'user_controlling') return 'user';
  if (p === 'recovering' || p === 'waiting_for_user' || p === 'paused') return 'warn';
  if (p === 'failed') return 'danger';
  return 'neutral';
}

/** Scale for a viewport capture: sized from the visible viewport (not the whole document) so a long page
 *  does not shrink the screenshot to a thumbnail, and bounded by a total canvas pixel budget so very long
 *  pages degrade in resolution instead of failing. */
export function captureScale(viewport: { width: number; height: number }, full: { width: number; height: number }, maxDimension: number, maxCanvasPixels: number): number {
  const byViewport = Math.min(1, maxDimension / Math.max(1, viewport.width, viewport.height));
  const byBudget = Math.sqrt(maxCanvasPixels / Math.max(1, full.width * full.height));
  return Math.max(0.1, Math.min(byViewport, byBudget));
}

/** Clamp the agent-panel share of the docked layout (browser keeps the rest). */
export const DOCK_MIN_BROWSER = 0.55, DOCK_MAX_BROWSER = 0.75, DOCK_DEFAULT_BROWSER = 0.66;
export function clampBrowserShare(share: number): number {
  if (!Number.isFinite(share)) return DOCK_DEFAULT_BROWSER;
  return Math.min(DOCK_MAX_BROWSER, Math.max(DOCK_MIN_BROWSER, share));
}
