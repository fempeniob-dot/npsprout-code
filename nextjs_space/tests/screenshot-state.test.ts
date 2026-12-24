// Memory-only: pure helpers, no database, no network. Run: yarn tsx tests/screenshot-state.test.ts
import assert from 'node:assert/strict';
import { INITIAL_SCREENSHOT_VIEW, acceptsFrame, reduceScreenshot, stageBadge, presenceFor, presenceTone, PRESENCE_LABEL, captureScale, clampBrowserShare, DOCK_DEFAULT_BROWSER, DOCK_MIN_BROWSER, DOCK_MAX_BROWSER, type PresenceState } from '../lib/browser-vision/screenshot-state';
import { dialogueCount, statusDialogue, STATUS_DIALOGUES } from '../lib/ai-team/status-dialogues';
import { AI_AGENTS } from '../lib/ai-team/agents';
import { BROWSER_EVENT_LABELS } from '../lib/browser-vision/skill';
import type { FeedSession } from '../lib/browser-vision/live-feed-types';

const session = (state: FeedSession['state'], userControl = false): FeedSession => ({ executionId: 'x', agentId: 'team-webster', page: '/website', state, userControl, startedAt: new Date().toISOString() });
const event = (status: string, extra: Partial<{ external: boolean; tool: string }> = {}) => ({ id: status, at: new Date().toISOString(), label: status, status, ...extra });

// 1. A failed newer capture never erases the last good frame; it marks it stale.
{
  let v = reduceScreenshot(INITIAL_SCREENSHOT_VIEW, { type: 'frame', sequence: 1, at: 1000 });
  assert.equal(v.stage, 'available'); assert.equal(v.stale, false);
  v = reduceScreenshot(v, { type: 'rendered' }); assert.equal(v.stage, 'rendered');
  v = reduceScreenshot(v, { type: 'stage', stage: 'capturing' }); assert.equal(v.stale, true); assert.equal(v.at, 1000);
  v = reduceScreenshot(v, { type: 'stage', stage: 'capture_failed', message: 'x' });
  assert.equal(v.stage, 'capture_failed'); assert.equal(v.at, 1000, 'frame timestamp survives a failed capture'); assert.equal(v.stale, true);
  assert.deepEqual(stageBadge(v, {}), { text: 'MAY BE STALE', tone: 'warn' });
  v = reduceScreenshot(v, { type: 'frame', sequence: 2, at: 2000 }); assert.equal(v.stale, false); assert.equal(v.sequence, 2);
}
// 2. Out-of-order and duplicate frames are rejected; a restarted publisher (lower sequence, clearly later) is accepted.
{
  const v = reduceScreenshot(INITIAL_SCREENSHOT_VIEW, { type: 'frame', sequence: 5, at: 5000 });
  assert.equal(acceptsFrame(v, { sequence: 4, at: 4000 }), false);
  assert.equal(acceptsFrame(v, { sequence: 5, at: 5000 }), false);
  assert.equal(acceptsFrame(v, { sequence: 6, at: 5001 }), true);
  assert.equal(acceptsFrame(v, { sequence: 1, at: 9000 }), true, 'new sequence after a full page load');
  assert.equal(acceptsFrame(v, { at: 4000 }), false); assert.equal(acceptsFrame(v, { at: 6000 }), true);
  assert.equal(reduceScreenshot(v, { type: 'frame', sequence: 3, at: 3000 }), v);
}
// 3. Badges never read as 'preparing' while a failure is known, and never contradict the frame area.
{
  assert.equal(stageBadge(INITIAL_SCREENSHOT_VIEW, {}).text, 'NO SCREENSHOT YET');
  const failedNoFrame = reduceScreenshot(INITIAL_SCREENSHOT_VIEW, { type: 'stage', stage: 'capture_failed' });
  assert.equal(stageBadge(failedNoFrame, {}).text, 'CAPTURE FAILED');
  const busy = reduceScreenshot(INITIAL_SCREENSHOT_VIEW, { type: 'stage', stage: 'capturing' });
  assert.equal(stageBadge(busy, {}).tone, 'busy');
  const shown = reduceScreenshot(INITIAL_SCREENSHOT_VIEW, { type: 'frame', at: 10 });
  assert.equal(stageBadge(shown, { userControl: true }).text, 'YOU ARE IN CONTROL');
  assert.equal(stageBadge(shown, { replay: true }).text, 'EARLIER STEP');
}
// 4. Presence is derived from real signals and is never hardcoded to one agent.
{
  const shown = reduceScreenshot(INITIAL_SCREENSHOT_VIEW, { type: 'frame', at: 10 });
  assert.equal(presenceFor(undefined, undefined, INITIAL_SCREENSHOT_VIEW), 'idle');
  assert.equal(presenceFor(session('running'), undefined, INITIAL_SCREENSHOT_VIEW), 'preparing');
  assert.equal(presenceFor(session('running'), event('clicked'), shown), 'working');
  assert.equal(presenceFor(session('running'), event('verifying'), shown), 'verifying');
  assert.equal(presenceFor(session('running'), event('navigated'), shown), 'waiting_for_page');
  assert.equal(presenceFor(session('running'), event('reassessing'), shown), 'recovering');
  assert.equal(presenceFor(session('running'), event('clicked'), shown, true), 'user_controlling');
  assert.equal(presenceFor(session('running', true), event('clicked'), shown), 'user_controlling');
  assert.equal(presenceFor(session('paused'), event('clicked'), shown), 'paused');
  assert.equal(presenceFor(session('waiting_for_approval'), undefined, shown), 'waiting_for_user');
  assert.equal(presenceFor(session('finished'), undefined, shown), 'completed');
  assert.equal(presenceFor(session('stopped'), undefined, shown), 'stopped');
  assert.equal(presenceFor(session('failed'), undefined, shown), 'failed');
  for (const name of ['Sprout', 'Maildred', 'Revi']) assert.equal(PRESENCE_LABEL.working(name), `${name} is working on this page`);
  assert.equal(PRESENCE_LABEL.user_controlling('Webster'), 'You are controlling this page');
  assert.equal(presenceTone('working'), 'agent'); assert.equal(presenceTone('user_controlling'), 'user'); assert.equal(presenceTone('failed'), 'danger'); assert.equal(presenceTone('paused'), 'warn'); assert.equal(presenceTone('completed'), 'neutral');
}
// 5. Capture scale follows the visible viewport, not the whole document; long pages degrade instead of failing.
{
  const viewport = { width: 1280, height: 800 };
  assert.equal(captureScale(viewport, { width: 1280, height: 800 }, 1400, 16_000_000), 1);
  const long = captureScale(viewport, { width: 1280, height: 40_000 }, 1400, 16_000_000);
  assert.ok(long >= 0.1 && long < 1, `long page scale ${long}`);
  assert.ok(captureScale(viewport, { width: 1280, height: 400_000 }, 1400, 16_000_000) >= 0.1, 'never below the floor');
  assert.ok(Math.abs(captureScale({ width: 2800, height: 1600 }, { width: 2800, height: 1600 }, 1400, 16_000_000) - 0.5) < 1e-9);
}
// 6. Dock share clamps to the 55–75% browser range with a 66% default.
{
  assert.equal(DOCK_DEFAULT_BROWSER, 0.66); assert.equal(clampBrowserShare(Number.NaN), 0.66);
  assert.equal(clampBrowserShare(0.2), DOCK_MIN_BROWSER); assert.equal(clampBrowserShare(0.9), DOCK_MAX_BROWSER); assert.equal(clampBrowserShare(0.6), 0.6);
}
// 7. Every active agent has at least 20 role-specific lines and every presence state is covered.
{
  const states: PresenceState[] = ['queued', 'preparing', 'working', 'waiting_for_page', 'verifying', 'waiting_for_user', 'user_controlling', 'paused', 'recovering', 'completed', 'stopped', 'failed'];
  for (const agent of AI_AGENTS) {
    if (agent.standby) {
      assert.equal(dialogueCount(agent.id), 0);
      for (const s of states) assert.equal(statusDialogue(agent.id, s, 0), undefined);
      continue;
    }
    assert.ok(dialogueCount(agent.id) >= 20, `${agent.name} has ${dialogueCount(agent.id)} lines`);
    for (const s of states) assert.ok(statusDialogue(agent.id, s, 0), `${agent.name} lacks a ${s} line`);
    assert.ok(statusDialogue(agent.id, 'external', 1) && statusDialogue(agent.id, 'searching', 2) && statusDialogue(agent.id, 'screenshot_stale', 3));
    const lines = Object.values(STATUS_DIALOGUES[agent.id]).flat();
    assert.equal(new Set(lines).size, lines.length, `${agent.name} has duplicate lines`);
  }
  assert.equal(statusDialogue('sage', 'working', 3), statusDialogue('sage', 'working', 3), 'deterministic pick');
  assert.equal(statusDialogue('nobody', 'working'), undefined);
}
// 8. Outside-the-app events have labels and failures are not described as a tool outage.
{
  assert.equal(BROWSER_EVENT_LABELS.web_search, 'Searched the web');
  assert.equal(BROWSER_EVENT_LABELS.external_opened, 'Opened an outside website');
  assert.equal(BROWSER_EVENT_LABELS.failed, 'Action failed');
}
console.log('screenshot-state: all assertions passed');
