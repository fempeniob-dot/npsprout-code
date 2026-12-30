import assert from 'node:assert/strict';
import Module from 'node:module';
import { executionPlacement, isolatedWebsiteTask } from '../lib/ai-team/execution-placement';
import { executionFramePath, frameReadiness, FRAME_PROTOCOL } from '../lib/ai-team/execution-frame-protocol';

for (const agentId of ['team-sage','team-webster','team-maildred']) {
  for (const initialPath of ['/dashboard','/inbox','/practice-info']) {
    assert.equal(executionPlacement('inline', [], {agentId,initialPath}), 'iframe');
    assert.equal(executionPlacement('inline', ['inline'], {agentId,initialPath}), 'iframe');
  }
}
for (const agentId of ['team-ava','team-desi','team-revi','unknown']) assert.equal(isolatedWebsiteTask({agentId,initialPath:'/dashboard'}),false);
for (const agentId of ['team-sage','team-webster','team-maildred']) {
  for (const initialPath of ['/dashboard','/reviews','/referrals/outreach','/practice-info',undefined]) {
    assert.equal(executionPlacement('inline',[],{agentId,initialPath}),'iframe');
    assert.equal(executionPlacement('inline',['iframe'],{agentId,initialPath}),'iframe');
  }
}
assert.equal(executionPlacement('inline',[],{agentId:'general',initialPath:'/dashboard'}),'inline');
assert.equal(executionPlacement('inline',['inline']),'iframe');
assert.equal(executionFramePath('/referrals/outreach','task-1'),'/referrals/outreach?agent-execution=task-1');
for (const path of ['/my-website','/website-builder','//other.test','https://other.test','/dashboard?x=1','/dashboard#x','/\\other.test']) assert.throws(()=>executionFramePath(path,'task-1'));
assert.equal(frameReadiness(undefined,'doc-1'),'start');
assert.equal(frameReadiness('doc-1','doc-1'),'duplicate');
assert.equal(frameReadiness('doc-1','doc-2'),'interrupted');
assert.equal(frameReadiness(undefined,undefined),'invalid');
console.log('PASS all active-team destinations isolated, non-team placement preserved, inactive gates, navigation identity and no-replay readiness');

const packets:any[]=[], calls:any[]=[];
let listener:((e:any)=>void)|undefined, stops=0, pauses=0, resumes=0;
const parent={postMessage:(packet:any)=>packets.push(packet)};
const docListeners=new Map<string,Set<any>>();
(globalThis as any).HTMLElement=class{};
(globalThis as any).document={activeElement:null,addEventListener:(type:string,fn:any)=>{if(!docListeners.has(type))docListeners.set(type,new Set());docListeners.get(type)!.add(fn);},removeEventListener:(type:string,fn:any)=>{docListeners.get(type)?.delete(fn);}};
(globalThis as any).location={origin:'https://np.test',pathname:'/workspace/agent',search:'?agent-execution=task-1'};
(globalThis as any).window={parent,addEventListener:(_type:string,fn:any)=>{listener=fn;},removeEventListener:()=>{listener=undefined;}};
const loader=Module as any, original=loader._load;
loader._load=function(id:string,...args:any[]) {
  if(id==='@/lib/browser-vision/runtime') return {runBrowserTask:(args:any)=>{calls.push(args);return {done:new Promise(()=>{}),stop:()=>stops++,pause:()=>pauses++,resume:()=>resumes++};}};
  return original.call(this,id,...args);
};
const {attachExecutionFrame}=require('../components/ai-team/execution-frame'); loader._load=original;
const navigations:string[]=[];
const dispose=attachExecutionFrame((path:string)=>{navigations.push(path);(globalThis as any).location.pathname=path.split('?')[0];});
const data={task:'Edit the fixture',agentId:'team-webster',messageId:'message-1',initialPath:'/referrals/outreach'};
const send=(type:string,extra:any={},payload:any=data)=>listener?.({origin:'https://np.test',source:parent,data:{protocol:FRAME_PROTOCOL,id:'task-1',type,data:payload},...extra});
assert.equal(packets[0].type,'ready'); assert.equal(typeof packets[0].data.documentId,'string');
send('start',{origin:'https://evil.test'});send('start',{source:{}});send('start',{data:{protocol:FRAME_PROTOCOL,id:'wrong-task',type:'start',data}});
assert.equal(calls.length,0);
send('start');send('start');assert.equal(calls.length,1);
send('pause');send('resume');assert.equal(pauses,1);assert.equal(resumes,1);
async function main(){
 await calls[0].navigate('/referrals/outreach',new AbortController().signal);
 assert.deepEqual(navigations,['/referrals/outreach?agent-execution=task-1']);
 send('stop'); assert.equal(stops,1); dispose(); assert.equal(stops,2);
 const documentId=packets[0].data.documentId;
 const second=attachExecutionFrame(()=>{});assert.equal(packets.at(-1).data.documentId,documentId);second();
 console.log('PASS real frame adapter rejects wrong source/origin/task, starts once, retains task URL, relays Pause/Resume/Stop and cleans up');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
