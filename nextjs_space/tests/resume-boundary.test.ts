import assert from 'node:assert/strict';
import { ExecutionControl } from '../lib/browser-vision/execution-control';
async function main() {
  const abort = new AbortController();
  let observations = 0, release!: () => void;
  const control = new ExecutionControl(abort.signal, async () => {
    observations++;
    if (observations === 1) await new Promise<void>(resolve => { release = resolve; });
  });
  control.pause(); let done = false;
  const boundary = control.boundary().then(skipped => { done = true; return skipped; });
  control.resume('reassess'); await Promise.resolve();
  assert.equal(observations, 1);
  control.pause(); release(); await Promise.resolve(); await Promise.resolve();
  assert.equal(done, false, 'new takeover blocks older resume');
  assert.equal(control.isPaused, true);
  control.resume('new observation');
  assert.equal(await boundary, true, 'stale action must be skipped');
  assert.equal(observations, 2); assert.equal(control.takeNote(), 'new observation');
  assert.equal(await control.boundary(), false);
  control.pause(); const stopped = control.boundary(); abort.abort(); await assert.rejects(stopped, /Stopped/);
  console.log('PASS: fresh observation, re-takeover during inspection, stale-action discard and Stop while paused.');
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
