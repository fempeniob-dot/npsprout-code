import assert from 'node:assert/strict';
import { installCompletion, checkDom } from '../lib/browser-vision/completion';
import { outcomeStatus, taskStatus, toolFailed } from '../lib/browser-vision/task-outcome';
async function main(){
 let finished:any;let stopped=0;let edits=false;let checks=0;
 const agent:any={tools:new Map([['done',{}]]),stop:async()=>{stopped++;}};
 installCompletion(agent,{hasEdits:()=>edits,finish:r=>{finished=r;},check:async c=>{checks++;return {ok:c.value!=='wrong',reason:'Missing expected result'};}});
 const run=async(input:any)=>agent.tools.get('finish_task').execute.call(agent,input,{signal:new AbortController().signal});
 assert(!agent.tools.has('done'));
 assert.match(await run({status:'completed',text:'Done',checks:[]}),/Completion deferred/);assert.equal(finished,undefined);assert.equal(stopped,0);
 edits=true;
 assert.match(await run({status:'completed',text:'Done',checks:[{selector:'input',expect:'value',value:'title'}]}),/not a saved result/);assert.equal(finished,undefined);
 await run({status:'completed',text:'Saved title',checks:[{selector:'input',expect:'value',value:'title'},{selector:'[role=status]',expect:'text',value:'Saved'}]});
 assert.equal((finished as any).status,'completed');assert.equal(checks,2);assert.equal(stopped,1);
 let failed:any;const a:any={tools:new Map(),stop:async()=>{}};
 installCompletion(a,{hasEdits:()=>false,finish:r=>{failed=r;},check:async()=>({ok:false,reason:'Not saved'})});
 for(let i=0;i<3;i++)await a.tools.get('finish_task').execute.call(a,{status:'completed',text:'Done',checks:[{selector:'#status',expect:'text',value:'Saved'}]});
 assert.equal(failed.status,'unverified');assert.match(failed.summary,/Not saved/);
 await a.tools.get('finish_task').execute.call(a,{status:'blocked',text:'Sending requires your confirmation.',checks:[]});assert.equal(failed.status,'blocked');
 // Exercise the actual read-only checker with an isolated DOM boundary.
 const visible={getClientRects:()=>[{}],closest:()=>null,textContent:'Saved',value:'Name',getAttribute:()=> 'true'};
 (globalThis as any).document={querySelectorAll:(s:string)=>{if(s==='text=Saved')throw new Error('invalid selector');return s==='#missing'?[]:s==='#private'?[{...visible,closest:()=>({})}]:[visible];}};
 (globalThis as any).getComputedStyle=()=>({visibility:'visible',display:'block'});
 const signal=new AbortController().signal;
 for(const c of [{expect:'text',value:'Saved'},{expect:'value',value:'Name'},{expect:'expanded'},{expect:'visible'}] as const)assert((await checkDom({selector:'#result',...c},signal,'[data-sensitive]',0)).ok);
 assert(!(await checkDom({selector:'#missing',expect:'visible'},signal,'[data-sensitive]',0)).ok);
 assert(!(await checkDom({selector:'#private',expect:'visible'},signal,'[data-sensitive]',0)).ok);
 assert(!(await checkDom({selector:'text=Saved',expect:'visible'},signal,'[data-sensitive]',0)).ok);
 const aborted=new AbortController();aborted.abort();await assert.rejects(checkDom({selector:'#result',expect:'visible'},aborted.signal,'',0));
 for(const state of ['running','blocked','unverified','stopped','skipped','paused','waiting'] as const)assert.equal(taskStatus(state),state);
 assert.equal(taskStatus('finished'),'done');assert.equal(taskStatus(undefined),'unverified');assert.equal(taskStatus('waiting_for_approval'),'waiting');
 assert.equal(outcomeStatus(true,'blocked'),'blocked');assert.equal(outcomeStatus(true,undefined,true),'stopped');assert.equal(outcomeStatus(false,'completed'),'failed');
 assert(toolFailed('Verification failed: missing'));assert(toolFailed('Completion deferred: verify first'));assert(!toolFailed('Verified expected DOM state.'));
 console.log('PASS: checked completion continues, requires saved evidence, bounds failed verification, preserves outcomes and protected DOM checks. No member writes.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
