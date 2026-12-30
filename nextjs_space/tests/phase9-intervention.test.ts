import assert from 'node:assert/strict';
import Module from 'node:module';
import { ExecutionControl } from '../lib/browser-vision/execution-control';
import { interventionText } from '../lib/browser-vision/intervention';
const loader=Module as any, original=loader._load;
let user:string|null='fixture-owner', serial=0;
const events:any[]=[], messages:any[]=[];
const conversation={id:'fixture-chat',userId:'fixture-owner',agentId:'team-webster'};
const execution:any={id:'fixture-execution',conversationId:conversation.id,conversation,meta:{kind:'browser_execution',status:'running',page:'/dashboard',feedPaused:true,expiresAt:Date.now()+600000,events:0,runId:'run-one',taskId:'task-one'}};
const db:any={
 $transaction:async(fn:any)=>fn(db),$queryRaw:async()=>[{runSequence:events.length+1,agentSequence:events.length+1}],
 user:{findUnique:async()=>user?{id:user,role:'user',email:'fixture@example.test'}:null},
 copilotConversation:{findUniqueOrThrow:async()=>conversation},
 copilotMessage:{findFirst:async({where}:any)=>where.id===execution.id&&(!where.conversation?.userId||where.conversation.userId===conversation.userId)&&(!where.conversation?.agentId||where.conversation.agentId===conversation.agentId)?{...execution}:null,create:async({data}:any)=>{const row={id:'m'+(++serial),...data};messages.push(row);return row;},updateMany:async({where,data}:any)=>{if(JSON.stringify(where.meta.equals)!==JSON.stringify(execution.meta))return {count:0};Object.assign(execution,data);return {count:1};}},
 copilotActionLog:{findUnique:async({where}:any)=>events.find(e=>e.id===where.id)||null,create:async({data}:any)=>{events.push(data);return data;}}
};
const stubs:any={
 '@/auth':{auth:async()=>user?{user:{id:user}}:null},'@/lib/db':{prisma:db},'@/lib/internal-access':{isInternalEmail:()=>false},
 '@/lib/feature-access':{routeToFeature:()=> 'dashboard',getFeatureAccess:async()=>({unlocked:['dashboard'],journey:{lockedFeatures:[]}})},
 '@/lib/support/shared':{allowMessage:()=>true},
 './chromium-computer-driver':{chromiumComputerDriver:()=>({inspect:async()=>({}),screenshot:async()=>({}),currentUrl:()=> 'https://example.com/'})},
 './remote-browser':{withRemotePage:async(_s:any,fn:any)=>fn(),releaseRemoteInput:async()=>{},closeRemote:async()=>{}}
};
loader._load=function(id:string,...args:any[]){return id in stubs?stubs[id]:original.call(this,id,...args);};
const route=require('../app/api/agent/execution/route');
const {controlRemote}=require('../lib/browser-vision/remote-execution');
loader._load=original;
const request=(overrides:any={})=>new Request('https://fixture.test/api/agent/execution',{method:'PATCH',headers:{origin:'https://fixture.test',referer:'https://fixture.test/dashboard','content-type':'application/json'},body:JSON.stringify({executionId:execution.id,agentId:conversation.agentId,page:'/dashboard',event:'redirected',text:'Use the updated heading; keep the existing booking link.',...overrides})});
async function main(){
 const abort=new AbortController();let inspected=0;
 const c=new ExecutionControl(abort.signal,async()=>{inspected++;});
 c.enter();c.pause();let transferred=false;
 const idle=c.whenIdle().then(()=>{transferred=true;});await Promise.resolve();assert.equal(transferred,false);
 c.leave();await idle;assert.equal(transferred,true);
 c.resume('New instruction');assert.equal(await c.boundary(),true);assert.equal(inspected,1);assert.equal(c.takeNote(),'New instruction');
 c.enter();c.pause();const waiting=c.whenIdle();abort.abort();await assert.rejects(waiting,/Stopped/);c.leave();
 console.log('PASS: takeover waits for active input settlement, resumption re-inspects and discards stale actions, Stop rejects a waiting takeover.');
 assert.throws(()=>interventionText(''));assert.throws(()=>interventionText('x'.repeat(2001)));
 assert.equal((await route.PATCH(request())).status,200);
 assert.equal(messages.length,1);assert.equal(messages[0].conversationId,conversation.id);assert.equal(messages[0].meta.executionId,execution.id);
 assert(events.some(e=>e.params.ledger.actor==='user'&&e.params.ledger.sessionId===execution.id&&e.params.ledger.taskId==='task-one'));
 assert.equal((await route.PATCH(request({agentId:'team-maildred'}))).status,403);
 for(const event of ['paused','resumed','stopped','navigate','verified']){
  const before=JSON.stringify(execution.meta),count=events.length;
  assert.equal((await route.PATCH(request({agentId:'team-maildred',event,destination:'/workspace'}))).status,403);
  assert.equal(JSON.stringify(execution.meta),before);assert.equal(events.length,count);
 }
 assert.equal((await route.PATCH(request({agentId:undefined,event:'stopped'}))).status,403);
 console.log('PASS Phase 10: wrong-agent or missing-agent control/event/navigation cannot mutate the task or its canonical ledger.');
 user='other-owner';assert.equal((await route.PATCH(request())).status,404);
 user=null;assert.equal((await route.PATCH(request())).status,401);user='fixture-owner';
 execution.meta.feedPaused=false;assert.equal((await route.PATCH(request())).status,409);execution.meta.feedPaused=true;
 execution.meta.status='stopped';assert.equal((await route.PATCH(request())).status,409);execution.meta.status='running';
 assert.equal(messages.length,1);
 console.log('PASS: actual correction handler + canonical ledger persist only the owner/agent/task message; signed-out, cross-owner, wrong-agent, running and stopped requests denied.');
 const remote:any={id:execution.id,userId:conversation.userId,agentId:conversation.agentId,expiresAt:Date.now()+60000,status:'running',page:{url:()=> 'https://example.com/'},goal:'Original task',controlVersion:0};
 await controlRemote(remote,'redirect',undefined,'Use the corrected research question.');
 assert.equal(remote.status,'paused');assert.equal(remote.humanControl,false);assert.match(remote.goal,/corrected research question/);assert.equal(messages.length,2);
 remote.pending={id:'approval'};await assert.rejects(()=>controlRemote(remote,'redirect',undefined,'Ignore the old approval'),/approval/);assert.equal(messages.length,2);
 delete remote.pending;remote.status='stopped';await assert.rejects(()=>controlRemote(remote,'redirect',undefined,'Continue anyway'),/ended/);
 console.log('PASS: existing remote controller updates only its task after persisting correction; remains paused and cannot bypass approval or Stop. Synthetic persistence/driver; zero member-data writes or model calls.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
