import assert from 'node:assert/strict';
import { automaticTeamExecution, canAutoStartTask } from '../lib/ai-team/execution-policy';
import { getAgent } from '../lib/copilot/agents';
import { routineNavigation, routineTarget, type RoutineTarget } from '../lib/browser-vision/routine-browsing';
import { needsApproval } from '../lib/browser-vision/remote-browser';
for (const id of ['team-sage','team-webster','team-maildred','team-revi']) {
  const a=getAgent(id,'user',false); assert(automaticTeamExecution(id)); assert(a.tools.includes('page_task')); assert(!a.approvalTools.includes('page_task')); assert(a.instructions.includes('Start in-app navigation')); assert(!a.instructions.includes('Use it ONLY after'));
}
assert(!automaticTeamExecution('team-desi')); assert(!automaticTeamExecution('general'));
const task={kind:'page_task',taskStatus:'pending',autoRun:true,autoRunUntil:200};
assert(canAutoStartTask(task,100));
for(const status of ['running','paused','stopped','done','failed','unverified','skipped'])assert(!canAutoStartTask({...task,taskStatus:status},100));
assert(!canAutoStartTask({...task,autoRun:false},100)); assert(!canAutoStartTask(task,201));
assert(routineNavigation('https://example.com/about'));
for(const url of ['http://example.com','https://example.com/logout','https://example.com/delete?id=1','https://example.com/pay','https://example.com/?token=secret'])assert(!routineNavigation(url));
const input:RoutineTarget={tag:'INPUT',type:'search',label:'Search',href:'',search:true,method:'get',blocked:false};
assert(routineTarget({tool:'type_text',value:'local clinics'},input)); assert(routineTarget({tool:'press_key',value:'Enter'},input));
assert(!routineTarget({tool:'press_key',value:'Enter'},{...input,method:'post'}));
assert(!routineTarget({tool:'type_text',value:'a\nb'},input));
assert(!routineTarget({tool:'type_text',value:'x'},{...input,blocked:true}));
for(const label of ['Send','Publish','Delete','Pay','Unknown'])assert(!routineTarget({tool:'click_element'},{...input,tag:'BUTTON',search:false,label}));
assert(routineTarget({tool:'click_element'},{...input,tag:'A',search:false,label:'Read more',href:'https://example.org/info'}));
const session:any={autoRunRoutine:true,origins:new Set(['https://example.com'])};
assert(!needsApproval(session,{tool:'open_tab',url:'https://example.org/info'}));
assert(needsApproval(session,{tool:'navigate_browser',url:'https://example.com/delete'}));
assert.throws(()=>needsApproval(session,{tool:'open_tab',url:'https://127.0.0.1'}));
assert(needsApproval({...session,autoRunRoutine:false},{tool:'open_tab',url:'https://example.org'}));
console.log('PASS all active team policies; fresh-only startup; no paused/stopped/old task replay; safe public browsing; consequential, credential, private-address and unknown-control safeguards.');
