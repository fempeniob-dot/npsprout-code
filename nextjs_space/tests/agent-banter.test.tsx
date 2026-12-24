// Memory-only tests: no model calls, database writes, or browser sessions.
import assert from 'node:assert/strict';
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AI_AGENTS } from '../lib/ai-team/agents';
import { BANTER_SCENES, blocksBanter, confirmedDailyMove, DAILY_MOVE_BANTER_EVENT, dragBanter, pickBanter, type BanterTrigger } from '../lib/ai-team/banter';
import { useTeamBanter } from '../components/ai-team/use-team-banter';

let checks = 0;
function check(name: string, run: () => void) { run(); checks++; console.log(`PASS: ${name}`); }
const safe = { loaded: true, approvals: 0, statuses: ['ready' as const, 'standby' as const, 'unavailable' as const], jobs: [], sessions: [], pathname: '/dashboard', chatOpen: false, selected: 'sage' };
check('Scenes are deterministic and avoid immediate repeats for each interaction', () => {
  for (const trigger of Object.keys(BANTER_SCENES) as BanterTrigger[]) {
    assert.deepEqual(pickBanter(trigger, 7), pickBanter(trigger, 7));
    let previous: string | undefined;
    for (let seed = 0; seed < 20; seed++) {
      const scene = pickBanter(trigger, seed, previous);
      if (BANTER_SCENES[trigger].length > 1) assert.notEqual(scene.id, previous);
      for (const line of scene.lines) assert.ok(AI_AGENTS.some(a => a.id === line.speaker));
      previous = scene.id;
    }
  }
});
check('Drag thresholds and Desi leader do not turn taps into travel scenes', () => {
  assert.equal(dragBanter(3, 'sage'), null);
  assert.equal(dragBanter(4, 'sage'), 'tiny-drag');
  assert.equal(dragBanter(140, 'sage'), 'long-drag');
  assert.equal(dragBanter(240, 'desi'), 'desi-leads');
});
check('Loaded idle rail permits decoration; work, approvals, pauses, failures and sensitive pages suppress it', () => {
  assert.equal(blocksBanter(safe), false);
  assert.equal(blocksBanter({ ...safe, loaded: false }), true);
  assert.equal(blocksBanter({ ...safe, approvals: 1 }), true);
  for (const status of ['working', 'needs_approval', 'paused'] as const) assert.equal(blocksBanter({ ...safe, statuses: [status] }), true);
  for (const outcome of ['failed', 'blocked', 'unverified']) assert.equal(blocksBanter({ ...safe, jobs: [{ running: false, question: '', outcome }] }), true);
  assert.equal(blocksBanter({ ...safe, jobs: [{ running: true, question: '' }] }), true);
  assert.equal(blocksBanter({ ...safe, jobs: [{ running: false, question: 'Choose' }] }), true);
  for (const state of ['running', 'paused', 'waiting_for_approval', 'waiting_for_user', 'failed'] as const) assert.equal(blocksBanter({ ...safe, sessions: [{ executionId: 'fixture', agentId: 'team-webster', page: '/dashboard', startedAt: '', state }] }), true);
  for (const pathname of ['/website-builder', '/website-builder/memory/stage', '/inbox', '/settings/account', '/billing', '/admin', '/practice-information']) assert.equal(blocksBanter({ ...safe, pathname }), true);
  assert.equal(blocksBanter({ ...safe, chatOpen: true }), true);
  assert.equal(blocksBanter({ ...safe, chatOpen: true, selected: 'ava' }), false);
  assert.equal(blocksBanter({ ...safe, chatOpen: true, selected: 'desi' }), false);
});
check('Ava remains a Standby mascot; a confirmed saved Daily Move is required', () => {
  const ava = AI_AGENTS.find(a => a.id === 'ava')!;
  assert.equal(ava.available, false); assert.equal(ava.standby, true); assert.deepEqual(ava.starters, []);
  for (const data of [null, {}, { success: true }, { success: true, log: { id: 'x', completed: false } }]) assert.equal(confirmedDailyMove(data), false);
  assert.equal(confirmedDailyMove({ success: true, log: { id: 'memory', completed: true } }), true);
});

(globalThis as any).React = React;
const storage = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) };
const doc = Object.assign(new EventTarget(), { hidden: false, activeElement: { closest: (_selector: string): object | null => null }, querySelector: (_selector: string): object | null => null });
(globalThis as any).document = doc;
(globalThis as any).window = new EventTarget();
let now = 0, id = 0;
const timers = new Map<number, { at: number; callback: () => void }>();
const originalTimeout = globalThis.setTimeout, originalClear = globalThis.clearTimeout, originalPerformance = globalThis.performance;
(globalThis as any).performance = { now: () => now };
(globalThis as any).setTimeout = (callback: () => void, delay: number) => { const key = ++id; timers.set(key, { at: now + delay, callback }); return key; };
(globalThis as any).clearTimeout = (key: number) => timers.delete(key);
function advance(ms: number) {
  const end = now + ms;
  while (true) {
    const entry = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
    if (!entry) break;
    now = entry[1].at; timers.delete(entry[0]); act(() => entry[1].callback());
  }
  now = end;
}
let api!: ReturnType<typeof useTeamBanter>;
function Harness({ userId = 'one', blocked = false }: { userId?: string; blocked?: boolean }) { api = useTeamBanter(userId, blocked); return null; }
const element = (props: { userId?: string; blocked?: boolean } = {}) => <Harness {...props} /> as unknown as Parameters<typeof create>[0];
const currentLine = () => api.line;
let root!: ReactTestRenderer;
try {
  act(() => { root = create(element()); });
  check('One speaker at a time, no idle chatter, and cooldown between interactions', () => {
    advance(60000); assert.equal(currentLine(), null);
    act(() => { assert.equal(api.play('stack'), true); });
    const first = currentLine()!.speaker;
    act(() => { assert.equal(api.play('long-drag'), false); });
    advance(2800); assert.notEqual(currentLine()?.speaker, first);
    advance(8400); assert.equal(currentLine(), null); assert.equal(timers.size, 0);
  });
  check('Quiet team immediately cancels the script and persists per account', () => {
    advance(16000); act(() => { api.play('stack'); }); assert.ok(currentLine());
    act(() => api.toggleQuiet()); assert.equal(api.quiet, true); assert.equal(currentLine(), null); assert.equal(timers.size, 0);
    assert.equal(storage.get('np:quiet-team:one'), 'true');
    act(() => { assert.equal(api.play('ava-tap'), false); });
    act(() => root.update(element({ userId: 'two' }))); assert.equal(api.quiet, false);
    act(() => root.update(element({ userId: 'one' }))); assert.equal(api.quiet, true);
    act(() => api.toggleQuiet());
  });
  check('Typing focus, visibility and modal surfaces cancel rather than queue banter', () => {
    advance(16000); act(() => { api.play('stack'); });
    doc.activeElement.closest = () => ({});
    act(() => { doc.dispatchEvent(new Event('focusin')); }); assert.equal(currentLine(), null); assert.equal(timers.size, 0);
    act(() => { assert.equal(api.play('ava-tap'), false); });
    doc.activeElement.closest = () => null;
    act(() => { doc.dispatchEvent(new Event('focusout')); });
    advance(16000); act(() => { api.play('ava-tap'); }); assert.ok(currentLine());
    doc.hidden = true; act(() => { doc.dispatchEvent(new Event('visibilitychange')); }); assert.equal(currentLine(), null);
    doc.hidden = false; act(() => { doc.dispatchEvent(new Event('visibilitychange')); });
    doc.querySelector = () => ({}); advance(16000);
    act(() => { assert.equal(api.play('ava-tap'), false); }); doc.querySelector = () => null;
  });
  check('New safety state and a drag dismissal remove all pending dialogue', () => {
    advance(16000); act(() => { api.play('stack'); }); assert.ok(currentLine());
    act(() => root.update(element({ blocked: true }))); assert.equal(currentLine(), null); assert.equal(timers.size, 0);
    act(() => root.update(element())); advance(16000);
    act(() => { api.play('stack'); }); act(() => api.dismiss());
    advance(30000); assert.equal(currentLine(), null); assert.equal(timers.size, 0);
  });
  check('Welcome and confirmed Daily Move celebrations show once per account', () => {
    act(() => { assert.equal(api.play('welcome'), true); }); advance(16000);
    act(() => { assert.equal(api.play('welcome'), false); });
    act(() => { window.dispatchEvent(new Event(DAILY_MOVE_BANTER_EVENT)); }); assert.equal(currentLine()?.scene, 'high-five');
    advance(16000); act(() => { window.dispatchEvent(new Event(DAILY_MOVE_BANTER_EVENT)); }); assert.equal(currentLine(), null);
    act(() => root.update(element({ userId: 'two' })));
    act(() => root.update(element({ userId: 'one' })));
    act(() => { assert.equal(api.play('welcome'), false); assert.equal(api.play('daily-move'), false); });
  });
  check('Unmount removes listeners and pending timers', () => {
    advance(16000); act(() => { api.play('ava-tap'); }); assert.ok(currentLine());
    act(() => root.unmount()); assert.equal(timers.size, 0);
    act(() => root.unmount()); assert.equal(timers.size, 0);
    window.dispatchEvent(new Event(DAILY_MOVE_BANTER_EVENT)); assert.equal(timers.size, 0);
  });
} finally {
  globalThis.setTimeout = originalTimeout; globalThis.clearTimeout = originalClear;
  (globalThis as any).performance = originalPerformance;
}
console.log(`\n${checks} banter test groups passed.`);
