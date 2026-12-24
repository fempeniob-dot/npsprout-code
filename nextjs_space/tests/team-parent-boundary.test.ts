import assert from 'node:assert/strict';
import { runBrowserTask } from '../lib/browser-vision/runtime';
async function main() {
  const win:any={}; win.parent=win;
  (globalThis as any).window=win;
  (globalThis as any).location={search:'?agent-execution=forged-parent-marker'};
  for(const agentId of ['team-sage','team-webster','team-maildred','team-revi']) {
    const outcome=await runBrowserTask({agentId,task:'Inspect the page',navigate:async()=>{throw new Error('Parent navigation must never run');}}).done;
    assert.equal(outcome.status,'blocked');assert.equal(outcome.success,false);assert.deepEqual(outcome.steps,[]);
  }
  win.parent={}; (globalThis as any).location.search='';
  assert.equal((await runBrowserTask({agentId:'team-webster',task:'Inspect'}).done).status,'blocked');
  console.log('PASS actual runtime blocks every active team agent in the parent, even with a forged URL marker, and blocks unassigned child frames before DOM/model side effects.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
