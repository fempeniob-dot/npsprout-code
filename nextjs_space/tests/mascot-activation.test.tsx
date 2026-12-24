import assert from 'node:assert/strict';
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { MASCOT_CLICK_DELAY, useMascotActivation } from '../components/ai-team/use-mascot-activation';
const events = new EventTarget();
(globalThis as any).window = events;
(globalThis as any).document = Object.assign(new EventTarget(), { hidden: false });
let api: ReturnType<typeof useMascotActivation>;
const opens: string[] = []; let huddles = 0;
function Probe() { api = useMascotActivation(id => opens.push(id), () => huddles++); return null; }
async function wait() { await act(async () => { await new Promise(resolve => setTimeout(resolve, MASCOT_CLICK_DELAY + 30)); }); }
async function main() {
 let tree!: ReactTestRenderer; act(() => { tree = create(<Probe /> as unknown as Parameters<typeof create>[0]); });
 act(() => api.click('webster', 1)); assert.equal(opens.length, 0); assert.equal(api.pendingId, 'webster');
 await wait(); assert.deepEqual(opens, ['webster']); assert.equal(api.pendingId, null);
 console.log('PASS single click waits, shows pending state, opens exactly once');
 for (const detail of [2, 1]) {
  for (let i=0;i<3;i++) {
   const before: number = opens.length;
   act(() => api.click('maildred', 1)); act(() => api.press('maildred')); act(() => api.click('maildred', detail));
   await wait(); assert.equal(opens.length, before); assert.equal(api.pendingId, null);
  }
 }
 assert.equal(huddles, 6); console.log('PASS repeated native doubles and touch-style separate clicks huddle without opening');
 act(() => api.click('revi', 1)); act(() => api.cancel()); await wait(); assert.deepEqual(opens, ['webster']);
 console.log('PASS cancellation for drag, pointercancel and external huddle leaves no delayed open');
 act(() => api.click('revi', 1)); act(() => api.press('revi')); await wait(); assert.equal(opens.length, 1); act(() => api.cancel());
 console.log('PASS second press pauses single-click timer while held');
 act(() => api.click('sage', 0)); assert.deepEqual(opens, ['webster', 'sage']);
 console.log('PASS keyboard activation is immediate');
 act(() => api.click('revi', 1)); act(() => { window.dispatchEvent(new Event('blur')); }); await wait(); assert.equal(opens.length, 2);
 act(() => api.click('revi', 1)); act(() => tree.unmount()); await wait(); assert.equal(opens.length, 2);
 console.log('PASS blur and unmount cancel pending activation');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
