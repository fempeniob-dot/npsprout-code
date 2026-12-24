import assert from 'node:assert/strict';
import Module from 'node:module';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readApiResponse } from '../lib/api-response';
// Actual HTTP handlers -> teamTurn -> runStep -> gateway. Only auth/storage are isolated.
const loader=Module as any, original=loader._load;
const messages:any[]=[], conversations:any[]=[], logs:any[]=[];
let serial=0;
const db={
 user:{findUnique:async()=>({id:'qa-user',firstName:'Test',name:'Test Practitioner',role:'user',email:'qa@example.test'})},
 practiceProfile:{findUnique:async()=>({practiceName:'Example Practice',practiceType:'Mental health',bio:'Mental health care for adults with ADHD and anxiety.',specialties:['ADHD','Anxiety'],states:['CA'],serviceCities:['Sacramento']})},
 websiteSettings:{findUnique:async()=>({slug:'qa-workspace',published:false,heroTitle:'Welcome',heroSubtitle:'Care for you',aboutContent:'Mental health care for adults.',enabledSections:['hero','about','services','contact'],ctaLabel:'Contact us'})},
 copilotConversation:{create:async({data}:any)=>{const c={id:'qa-c'+(++serial),...data};conversations.push(c);return c},findFirst:async({where}:any)=>conversations.find(c=>c.id===where.id&&c.userId===where.userId&&(!where.agentId||c.agentId===where.agentId)),update:async()=>({})},
 copilotMessage:{findMany:async({where,take}:any)=>messages.filter(m=>m.conversationId===where.conversationId).slice(-take).reverse(),create:async({data}:any)=>{const m={id:'qa-m'+(++serial),...data};messages.push(m);return m},findFirst:async({where}:any)=>{const m=messages.find(m=>m.id===where.id);return m?{...m,conversation:conversations.find(c=>c.id===m.conversationId)}:null},update:async({where,data}:any)=>Object.assign(messages.find(m=>m.id===where.id),data)},
 copilotActionLog:{createMany:async({data}:any)=>{logs.push(...data);return {count:data.length}}},
};
const stubs:any={'@/auth':{auth:async()=>({user:{id:'qa-user'}})},'@/lib/db':{prisma:db},'@/lib/support/shared':{allowMessage:()=>true}};
loader._load=function(id:string,...args:any[]){return id in stubs?stubs[id]:original.call(this,id,...args)};
const route=require('../app/api/ai-team/step/route');
const approvals=require('../app/api/ai-team/approvals/route');
loader._load=original;
const realFetch=globalThis.fetch;let modelCalls=0;
globalThis.fetch=async(input:any,init?:any)=>{
 const start=Date.now();const res=await realFetch(input,init);
 if(String(input).endsWith('/chat/completions')){
  modelCalls++;const raw=await res.clone().text();let parsed:any;try{parsed=JSON.parse(raw)}catch{}
  console.log(JSON.stringify({gatewayStatus:res.status,ms:Date.now()-start,bytes:raw.length,finish:parsed?.choices?.[0]?.finish_reason,contentLength:parsed?.choices?.[0]?.message?.content?.length,model:parsed?.model}));
 }
 return res;
};
async function main(){
 let conversationId:string|undefined;const replies:any[]=[];
 for(const message of ['improve my website','Looks good. Go ahead!']){
  const started=Date.now();const response=await route.POST(new Request('http://localhost:3000/api/ai-team/step',{method:'POST',headers:{'content-type':'application/json',accept:'text/event-stream'},body:JSON.stringify({agentId:'webster',message,conversationId,page:{url:'http://localhost:3000/workspace'}})}));
  const body=await readApiResponse(response);console.log(JSON.stringify({prompt:message,status:response.status,ms:Date.now()-started,body}));
  assert.equal(response.status,200);assert(!/JSON input|could not form|ran out of attempts|trouble forming/i.test(body.text));
  conversationId=body.conversationId;replies.push(body);
 }
 assert.equal(replies[1].kind,'page_task');assert.equal(replies[1].path,'/website-builder');
 writeFileSync('tests/workspace-turn-results.json',JSON.stringify({replies,modelCalls,logs},null,2));
 console.log('PASS: exact website-improvement prompt and approval through real route/planner/model with isolated persistence.');
}
if(process.env.WORKSPACE_TEST_SERVER==='1'){
 createServer(async(req,res)=>{
  try{
   if(!['/api/ai-team/step','/api/ai-team/approvals'].includes(req.url||'')){res.writeHead(404);res.end();return}
   let body='';for await(const chunk of req)body+=chunk;
   const handler=req.url?.endsWith('/approvals')?approvals:route;
   const response=await handler.POST(new Request('http://localhost:3000'+req.url,{method:'POST',headers:{'content-type':'application/json',accept:'text/event-stream'},body}));
   res.writeHead(response.status,Object.fromEntries(response.headers));
   for await(const chunk of response.body as any)res.write(Buffer.from(chunk));res.end();
  }catch(e){console.error(e);res.end();}
 }).listen(3041,'127.0.0.1',()=>console.log('Isolated workspace handler ready on port 3041'));
}else main().catch(e=>{console.error(e);process.exitCode=1});
