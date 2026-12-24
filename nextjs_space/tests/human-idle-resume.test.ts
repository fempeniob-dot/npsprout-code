import assert from 'node:assert/strict';
import { HumanIdleResume, HUMAN_IDLE_RESUME_MS } from '../lib/browser-vision/human-idle-resume';
let now = 0, serial = 0;
const timers = new Map<number, { at: number; fn: () => void }>();
const clock = { set(fn: () => void, ms: number) { const id = ++serial; timers.set(id, { at: now + ms, fn }); return id; }, clear(id: unknown) { timers.delete(id as number); } };
function advance(ms: number) { now += ms; for (const [id, timer] of [...timers]) if (timer.at <= now && timers.delete(id)) timer.fn(); }
let first = 0, second = 0;
const a = new HumanIdleResume(() => first++, clock), b = new HumanIdleResume(() => second++, clock);
a.arm(); advance(HUMAN_IDLE_RESUME_MS - 1); assert.equal(first, 0); a.touch(); advance(HUMAN_IDLE_RESUME_MS - 1); assert.equal(first, 0); advance(1); assert.equal(first, 1);
advance(60_000); assert.equal(first, 1, 'resume fires once');
a.arm(); a.hold('pointer:1'); advance(60_000); assert.equal(first, 1); a.release('pointer:1'); advance(HUMAN_IDLE_RESUME_MS); assert.equal(first, 2);
a.arm(); a.hold('key:A'); advance(60_000); assert.equal(first, 2); a.release('key:A'); advance(HUMAN_IDLE_RESUME_MS); assert.equal(first, 3);
a.arm(); a.setVisible(false); advance(60_000); assert.equal(first, 3); a.setVisible(true); advance(HUMAN_IDLE_RESUME_MS); assert.equal(first, 4);
a.arm(); a.disarm(); advance(60_000); assert.equal(first, 4, 'explicit pause/stop/question cancels idle resume');
a.arm(); b.arm(); a.touch(); a.disarm(); advance(HUMAN_IDLE_RESUME_MS); assert.equal(first, 4); assert.equal(second, 1, 'sessions remain independent');
console.log('PASS: quiet interval, repeated input, held mouse/key, hidden tab, manual cancellation, once-only resume and session isolation.');
