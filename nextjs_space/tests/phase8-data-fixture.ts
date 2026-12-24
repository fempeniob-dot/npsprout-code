import assert from 'node:assert/strict';
import Module from 'node:module';
import http from 'node:http';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
// Actual planner loop, team engine, ledger and conversation route. Only boundaries are synthetic.
const loader=Module as any, original=loader._load;
let owner:string|null='data-owner', serial=0, script:any[]=[], result:any, toolCalls=0, launches=0;
const messages:any[]=[],conversations:any[]=[],events:any[]=[];
const matches=(m:any,w:any):boolean=>!!m&&(!w.id||m.id===w.id)&&(!w.userId||m.userId===w.userId)&&(!w.agentId||m.agentId===w.agentId)&&(!w.conversationId||m.conversationId===w.conversationId)&&(!w.conversation||matches(conversations.find(c=>c.id===m.conversationId),w.conversation))&&(!w.role||typeof w.role!=='string'||m.role===w.role)&&(!w.role?.in||w.role.in.includes(m.role))&&(!w.meta?.path||w.meta.path.reduce((v:any,k:string)=>v?.[k],m.meta)===w.meta.equals)&&(!w.createdAt?.lt||m.createdAt<w.createdAt.lt);
const rows=(items:any[],a:any)=>{const found=items.filter(m=>matches(m,a.where||{})).sort((a,b)=>a.createdAt-b.createdAt);if(a.orderBy?.createdAt==='desc'||a.orderBy?.updatedAt==='desc')found.reverse();return a.take?found.slice(0,a.take):found;};
const db:any={
 $transaction:async(work:any)=>work(db),$queryRaw:async()=>[{runSequence:events.length+1,agentSequence:events.length+1}],
 user:{findUnique:async()=>({id:owner,role:'user',firstName:'Fixture'})},
 copilotConversation:{create:async({data}:any)=>{const c={id:'c'+(++serial),createdAt:new Date(),...data};conversations.push(c);return c;},findUniqueOrThrow:async(a:any)=>rows(conversations,a)[0],findFirst:async(a:any)=>{const c=rows(conversations,a)[0];return c?{...c,messages:messages.filter(m=>m.conversationId===c.id)}:null;},update:async()=>({})},
 copilotMessage:{create:async({data}:any)=>{const m={id:'m'+(++serial),createdAt:new Date(Date.now()+serial),...data};messages.push(m);return m;},findMany:async(a:any)=>rows(messages,a),findFirst:async(a:any)=>rows(messages,a)[0]||null,update:async({where,data}:any)=>Object.assign(messages.find(m=>matches(m,where)),data),updateMany:async()=>({count:0})},
 copilotActionLog:{findUnique:async({where}:any)=>events.find(e=>e.id===where.id)||null,create:async({data}:any)=>{events.push(data);return data;}}
};
const stubs:any={
 '@/auth':{auth:async()=>owner?{user:{id:owner}}:null},'@/lib/db':{prisma:db},
 '@/lib/ai-team/knowledge-service':{knowledgeContext:async()=>''},'@/lib/ai-team/integration-service':{integrationService:{toolsContext:async()=>''}},'@/lib/ai-team/knowledge-learning':{knowledgeLearning:{context:async()=>''}},
 '@/lib/browser-vision/server':{VisionError:class extends Error{}},'@/lib/browser-vision/remote-launch':{launchRemoteSession:async()=>{launches++;throw new Error('Unexpected browser allocation');}},'@/lib/browser-vision/remote-execution':{runRemote:async()=>{throw new Error('Unexpected browser task');}},
 '@/lib/ai-team/files':{attachmentManifest:async()=>''},'@/lib/ai-team/file-tools':{FILE_TOOL_DOCS:''},
 './models':{resolveModel:async()=>({id:'scripted',vision:false}),chatCompletion:async()=>{assert(script.length,'Unexpected model request');return JSON.stringify(script.shift());}},
 './tools':{isServerTool:(t:string)=>['np_discover_referrals','np_get_referrals','np_enrich_referrals'].includes(t),APPROVAL_SERVER_TOOLS:new Set(['np_enrich_referrals']),runServerTool:async()=>{toolCalls++;return result;}},
 'next/server':{after:()=>{},NextResponse:{json:(b:any,init:any)=>Response.json(b,init)}}
};
for (const name of ['knowledge-service','integration-service','knowledge-learning','files']) stubs['./'+name]=stubs['@/lib/ai-team/'+name];
loader._load=function(id:string,...args:any[]){return id in stubs?stubs[id]:original.call(this,id,...args);};
const {teamTurn}=require('../lib/ai-team/engine');const conversation=require('../app/api/ai-team/conversation/route');
loader._load=original;
const OUT=join(process.cwd(),'../reference/orchestrator-v3');
const get=(agent='maildred')=>conversation.GET(new Request('http://fixture/api/ai-team/conversation?agent='+agent));
async function turn(mode='discovery',agentId='maildred',conversationId?:string){
 const tool=mode==='enrichment'?'np_enrich_referrals':'np_discover_referrals';
 result=mode==='error'?{error:'Fixture source unavailable'}:mode==='enrichment'?{ok:true,pendingAction:{id:'pending-fixture',tool,risk:'HIGH',title:'Enrich one contact',summary:'Queue lookup after approval',preview:{count:1},payload:{contactIds:['fixture']},status:'pending',createdAt:Date.now()}}:{ok:true,foundCount:mode==='empty'?0:2,partners:mode==='empty'?[]:[{name:'Harbor Practice',city:'Sample City',specialty:'Counseling',website:'https://example.com/harbor?tracking=omit',email:'DO_NOT_DISPLAY',notes:'PRIVATE_CANARY'},{name:'Grove Practice',city:'Sample City',website:'https://example.com/grove'}]};
 script=[{type:'action',tool,params:{},text:'Run data operation'},...(mode==='enrichment'?[]:[{type:'say',text:mode==='error'?'The discovery source did not return a result.':mode==='empty'?'No partners were returned.':'The data result is ready. Review the returned records below.'}])];
 return teamTurn({userId:owner!,agentId,conversationId,message:mode==='enrichment'?'Prepare contact enrichment':'Discover local referral partners',page:{url:'http://localhost:3000/workspace'}});
}
async function main(){
 const checks:string[]=[]; const check=(name:string,value:unknown)=>{assert(value,name);checks.push(name);console.log('PASS',name);};
 const reply=await turn();check('Actual planner tool result reaches team reply',reply.toolResults[0].data.rows.length===2);
 const history=await(await get()).json();check('Actual conversation handler reloads the identical saved data result',JSON.stringify(history.messages.at(-1).toolResults)===JSON.stringify(reply.toolResults));
 check('Result links are sanitized and private fields absent',!JSON.stringify(history).includes('PRIVATE_CANARY')&&!JSON.stringify(history).includes('DO_NOT_DISPLAY')&&reply.toolResults[0].data.rows[0].url==='https://example.com/harbor');
 check('Canonical ledger retains discovery tool event',events.some(e=>e.tool==='np_discover_referrals'));
 owner='other-owner';check('Cross-owner history cannot read results',(await(await get()).json()).messages.length===0);owner='data-owner';
 check('Another teammate cannot read results',(await(await get('sage')).json()).messages.length===0);
 owner=null;check('Signed-out result read denied',(await get()).status===401);owner='data-owner';
 check('Empty discovery is an explicit zero result',(await turn('empty')).toolResults[0].data.summary.startsWith('0 records'));
 check('Failed discovery is not a successful receipt',(await turn('error')).toolResults[0].data.status==='failed');
 const current=await(await get()).json();
 const staged=await turn('enrichment','maildred',current.conversationId);check('Prepared enrichment is not reported as executed',staged.toolResults[0].data.status==='needs_approval'&&staged.pendingAction.status==='pending');
 check('Follow-up preserves the supplied canonical conversation',staged.conversationId===current.conversationId);
 const reloaded=await(await get()).json();check('Reload retains prior result and follow-up in the same history',reloaded.messages.some((m:any)=>m.toolResults?.some((t:any)=>t.tool==='np_discover_referrals'))&&reloaded.messages.some((m:any)=>m.toolResults?.some((t:any)=>t.tool==='np_enrich_referrals')));
 check('Data-only turns allocate no browser',launches===0);
 writeFileSync(join(OUT,'phase8-runtime-results.json'),JSON.stringify({passed:true,checks,realModelCalls:0,memberDataWrites:0,browserAllocations:launches,scope:'Actual planner loop, engine, ledger and conversation handler; synthetic model/tool outputs and memory persistence'},null,2));
 messages.length=0;conversations.length=0;events.length=0;await turn();
 if(!process.env.PHASE8_SERVE)return;
 const server=http.createServer(async(r,res)=>{try{let raw='';for await(const c of r)raw+=c;const body=raw?JSON.parse(raw):{};const u=new URL(r.url||'/','http://fixture');let answer:Response;
 if(u.pathname==='/owner'){owner=String(body.userId);conversations.forEach(c=>c.userId=owner);answer=Response.json({ok:true});}
 else if(u.pathname==='/conversation')answer=await get(u.searchParams.get('agent')||'maildred');
 else if(u.pathname==='/step')answer=Response.json(await turn(String(body.message||'').includes('enrichment')?'enrichment':'discovery',body.agentId||'maildred',body.conversationId));
 else if(u.pathname==='/stats')answer=Response.json({toolCalls,launches});
 else answer=Response.json({error:'No fixture route'}, {status:404});
 res.writeHead(answer.status,{'content-type':'application/json'});res.end(await answer.text());
 }catch(e){console.error(e);res.writeHead(500);res.end('{}');}});
 server.listen(3044,'127.0.0.1',()=>console.log('PHASE8_FIXTURE_READY'));
 process.on('SIGTERM',()=>server.close(()=>process.exit()));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
