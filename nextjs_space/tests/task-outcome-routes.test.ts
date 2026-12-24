import assert from 'node:assert/strict';
import Module from 'node:module';
const loader=Module as any, original=loader._load;
const messages:any[]=[];let n=0;let signedIn=true;
const conversation={id:'conversation',userId:'member',agentId:'team-webster'};
const db={
 user:{findUnique:async()=>({role:'user'})},
 copilotConversation:{findFirst:async()=>({...conversation,messages}),update:async()=>({})},
 copilotMessage:{
  findFirst:async({where}:any)=>where.id?messages.find(m=>m.id===where.id&&where.conversation.userId==='member')||null:null,
  findMany:async()=>[],
  update:async({where,data}:any)=>Object.assign(messages.find(m=>m.id===where.id),data),
  create:async({data}:any)=>{const m={id:'reply'+(++n),...data};messages.push(m);return m;},
 },copilotActionLog:{createMany:async()=>({})},
};
const stubs:any={
 '@/auth':{auth:async()=>signedIn?{user:{id:'member'}}:null},'@/lib/db':{prisma:db},
 '@/lib/copilot/step':{runStep:async()=>{throw new Error('No task replay permitted');}},
 '@/lib/browser-vision/server':{VisionError:class extends Error{}},
 '@/lib/browser-vision/remote-launch':{},'@/lib/browser-vision/remote-execution':{},
};
loader._load=function(id:string,...args:any[]){return id in stubs?stubs[id]:original.call(this,id,...args);};
const resultRoute=require('../app/api/ai-team/page-agent/result/route');
const conversationRoute=require('../app/api/ai-team/conversation/route');
loader._load=original;
async function main(){
 for(const status of ['completed','blocked','unverified','failed','stopped','skipped']){
  const id='task-'+status;messages.push({id,role:'assistant',content:'Test task',createdAt:new Date(),conversation,meta:{kind:'page_task',status:'running'}});
  const response=await resultRoute.POST(new Request('http://localhost/api/ai-team/page-agent/result',{method:'POST',body:JSON.stringify({messageId:id,status,success:status==='completed',stopped:status==='stopped',summary:'Exact outcome: '+status,steps:[]})}));
  assert.equal(response.status,200);const body=await response.json();assert.equal(body.kind,status==='completed'?'done':'say');
  assert.equal(messages.find(m=>m.id===id).meta.status,status==='completed'?'done':status);
 }
 // Running and paused cards must survive a reload without becoming done.
 messages.splice(0,messages.length,...['running','paused','waiting_for_user','stopped','unverified','done'].map((status,i)=>({id:'row'+i,role:'assistant',content:'Task',createdAt:new Date(),meta:{kind:'page_task',status}})));
 const read=await conversationRoute.GET(new Request('http://localhost/api/ai-team/conversation?agent=webster'));
 assert.deepEqual((await read.json()).messages.map((m:any)=>m.taskStatus),['running','paused','waiting','stopped','unverified','done']);
 signedIn=false;assert.equal((await resultRoute.POST(new Request('http://localhost/api/ai-team/page-agent/result',{method:'POST',body:'{}'}))).status,401);
 console.log('PASS: real result/conversation routes preserve six terminal outcomes plus running, paused and waiting on reload; no member writes or task replay.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
