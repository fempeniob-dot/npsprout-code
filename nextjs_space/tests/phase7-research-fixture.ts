import assert from 'node:assert/strict';
import Module from 'node:module';
import http from 'node:http';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
const loader=Module as any,original=loader._load;
let user:string|null='research-owner',serial=0,locked=false;
const records:any[]=[],logs:any[]=[];
const db:any={user:{findUnique:async()=>user?{id:user,role:'member',email:'fixture@example.com'}:null},copilotConversation:{
 findUniqueOrThrow:async({where}:any)=>records.find(x=>x.id===where.id),
 findFirst:async({where}:any)=>{const c=records.find(x=>x.userId===where.userId&&x.agentId===where.agentId);return c?{...c,messages:records.filter(x=>x.conversationId===c.id)}:null;},
 update:async({where,data}:any)=>Object.assign(records.find(x=>x.id===where.id),data),
},copilotMessage:{
 create:async({data}:any)=>{const c=records.find(x=>x.id===data.conversationId);const x={id:'m'+(++serial),...data,createdAt:new Date(),conversation:c};records.push(x);return x;},
 findFirst:async({where}:any)=>records.find(x=>x.id===where.id&&x.conversation?.userId===where.conversation.userId&&(!where.conversation.agentId||x.conversation.agentId===where.conversation.agentId))||null,
 findMany:async({where}:any)=>records.filter(x=>x.role==='system'&&x.meta&&x.conversation?.userId===where.conversation.userId&&where.conversation.agentId.in.includes(x.conversation.agentId)),
 update:async({where,data}:any)=>Object.assign(records.find(x=>x.id===where.id),data),
},copilotActionLog:{create:async({data}:any)=>{const x={id:'l'+(++serial),...data,createdAt:new Date()};logs.push(x);return x;},findMany:async({where}:any)=>logs.filter(x=>x.userId===where.userId&&x.conversationId===where.conversationId&&x.agentId===where.agentId).reverse(),findUnique:async()=>null}};
db.$transaction=async(work:any)=>work(db);db.$queryRaw=async()=>[{runSequence:logs.length+1,agentSequence:logs.length+1}];
const stubs:any={
 '@/auth':{auth:async()=>user?{user:{id:user}}:null},'@/lib/db':{prisma:db},'@/lib/internal-access':{isInternalEmail:()=>false},
 '@/lib/feature-access':{routeToFeature:()=> 'dashboard',getFeatureAccess:async()=>({unlocked:locked?[]:['dashboard'],journey:{lockedFeatures:[]}})},
 '@/lib/support/shared':{allowMessage:()=>true},'@/lib/copilot/models':{DEFAULT_MODEL:'scripted'},'./provider':{imageModel:async()=> 'scripted'},
 './computer-use-engine':{decideComputerAction:async()=>({tool:'done',text:'The fixture public page states that office hours are Monday to Friday.'}),completeComputerTool:()=>{}},
 '@/lib/ai-team/engine':{drainTeamQueue:async()=>{}},
};
loader._load=function(id:string,...args:any[]){return id in stubs?stubs[id]:original.call(this,id,...args);};
const remote=require('../lib/browser-vision/remote-browser');const engine=require('../lib/browser-vision/remote-execution');
const feed=require('../app/api/agent/live-feed/route');const conversation=require('../app/api/ai-team/conversation/route');
const ledger=require('../lib/ai-team/execution-ledger');
const OUT=join(process.cwd(),'../reference/orchestrator-v3');
const req=(body?:any,agent='sage')=>new Request('https://np.example.com/'+(body?'api/agent/live-feed':'api/ai-team/conversation?agent='+agent),{method:body?'POST':'GET',headers:{origin:'https://np.example.com',referer:'https://np.example.com/workspace','content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
let ctx:any,browser:any,s:any,goodFrame:any;let checks:string[]=[];
const check=(name:string,value:unknown)=>{assert(value,name);checks.push(name);console.log('PASS',name);};
const payload=()=>({executionId:s.id,agentId:s.agentId,viewerPage:'/workspace'});
async function main(){
 const {chromium}=await import('playwright-core');browser=await chromium.connectOverCDP('http://localhost:9222');ctx=await browser.newContext({viewport:{width:1280,height:800}});
 await ctx.route('**/*',async(route:any)=>{const u=new URL(route.request().url());if(u.hostname!=='research.example.com')return route.abort();const blocked=u.pathname==='/restricted';await route.fulfill({contentType:'text/html',body:blocked?'<title>Sign in</title><h1>Sign in to continue</h1><input type="password"><div data-private>NEVER_CAPTURE</div>':'<title>Fixture public research</title><h1>Community office hours</h1><p>Office hours are Monday to Friday.</p><a href="/restricted">Restricted source</a><div data-sensitive>PRIVATE_CANARY</div>'});});
 const page=await ctx.newPage();await page.goto('https://research.example.com/hours?tracking=fixture');
 const c={id:'research-thread',userId:user,agentId:'team-sage'};records.push(c);
 const row=await ledger.saveTeamMessage({data:{conversationId:c.id,role:'system',content:'Research fixture',meta:{kind:'browser_execution',adapter:'headless',page:'/workspace',status:'running',expiresAt:Date.now()+900000}}});
 await ledger.saveTeamMessage({data:{conversationId:c.id,role:'assistant',content:'I am inspecting the requested public source.',meta:{kind:'browser',executionId:row.id,url:'https://research.example.com/hours',task:'Inspect the public office hours',status:'running'}}});
 s={id:row.id,userId:user,agentId:'team-sage',context:ctx,page,egress:{close:()=>{}},origins:new Set(['https://research.example.com']),edit:false,expiresAt:Date.now()+900000,status:'running',mode:'browser',goal:'Inspect the source',steps:0,failures:0,lastResult:'',busy:false,actionApproved:false,screenshots:0,needsVerification:false,pageLock:Promise.resolve(),pageVersion:0,timer:setTimeout(()=>{},900000)};
 s.timer.unref();(globalThis as any).npRemoteSessions.set(s.id,s);
 const obs=await remote.inspectRemote(s);check('Actual Chromium inspection records the page excerpt, not an unopened link',s.research.sources.length===1&&s.research.sources[0].excerpt.includes('Office hours are Monday to Friday.')&&!JSON.stringify(s.research).includes('PRIVATE_CANARY'));
 check('Query omitted and disclosed',s.research.sources[0].url==='https://research.example.com/hours'&&s.research.sources[0].queryOmitted);
 goodFrame=await remote.remoteFrame(s,true);check('Real source screenshot belongs to the exact research session',goodFrame.browser_session_id===s.id&&goodFrame.agent_id===s.agentId);
 await engine.runRemote(s);check('Actual execution completion persists source evidence in the canonical conversation',s.status==='finished'&&!!s.researchMessageId&&records.some(x=>x.id===s.researchMessageId&&x.meta.research?.executionId===s.id));
 let thread=await(await conversation.GET(req())).json();check('Conversation reload returns findings and finished browser state',thread.messages.some((m:any)=>m.research?.sources[0]?.excerpt.includes('Monday to Friday'))&&thread.messages.find((m:any)=>m.kind==='browser').taskStatus==='done');
 let response=await feed.POST(req(payload()));check('Owner-bound feed returns exact source evidence',response.status===200&&(await response.json()).research.executionId===s.id);
 user='other';check('Cross-owner source read denied',(await feed.POST(req(payload()))).status===404);check('Cross-owner conversation does not disclose findings',(await(await conversation.GET(req())).json()).messages.length===0);user=s.userId;
 check('Wrong-agent source read denied',(await feed.POST(req({...payload(),agentId:'team-webster'}))).status===404);
 locked=true;check('Revoked workspace access denied',(await feed.POST(req(payload()))).status===403);locked=false;
 const evidence=s.research;s.research={...evidence,executionId:'wrong'};check('Wrong-execution evidence is not returned',!(await(await feed.POST(req(payload()))).json()).research);s.research=evidence;
 // A real password barrier must mark only that source incomplete and publish a waiting reply.
 s.status='running';await page.goto('https://research.example.com/restricted');await engine.runRemote(s);
 check('Real sign-in barrier stops inspection and records no protected content',s.status==='waiting_for_user'&&s.research.sources.at(-1).status==='incomplete'&&!JSON.stringify(s.research).includes('NEVER_CAPTURE'));
 thread=await(await conversation.GET(req())).json();check('Waiting findings persist without a success claim',thread.messages.at(-1).kind==='say'&&thread.messages.at(-1).research.sources.at(-1).status==='incomplete'&&thread.messages.find((m:any)=>m.kind==='browser').taskStatus==='waiting');
 const savedSources=JSON.stringify(thread.messages.at(-1).research);(globalThis as any).npRemoteSessions.delete(s.id);check('Saved sources survive loss of the browser process',JSON.stringify((await(await conversation.GET(req())).json()).messages.at(-1).research)===savedSources);(globalThis as any).npRemoteSessions.set(s.id,s);
 writeFileSync(join(OUT,'phase7-runtime-results.json'),JSON.stringify({passed:true,checks,realModelCalls:0,memberDataWrites:0,scope:'Actual Chromium inspect/capture, execution, feed and conversation handlers; memory-only persistence and scripted completion'},null,2));
 if(!process.env.PHASE7_SERVE)return;
 // UI fixture starts from the real collected evidence, never fabricated source citations/images.
 s.status='running';row.meta.status='running';row.meta.researchState='running';
 const server=http.createServer(async(r,res)=>{try{let raw='';for await(const chunk of r)raw+=chunk;const b=raw?JSON.parse(raw):{};const url=new URL(r.url||'/', 'http://fixture');let result:Response;
  if(url.pathname==='/owner'){user=String(b.userId);s.userId=user;c.userId=user;result=Response.json({ok:true});}
  else if(url.pathname==='/feed'){result=r.method==='GET'?await feed.GET(req()):await feed.POST(req(b));}
  else if(url.pathname==='/conversation'){result=await conversation.GET(req(undefined,url.searchParams.get('agent')||'sage'));}
  else if(url.pathname==='/frame'){result=Response.json(s.snapshot || goodFrame);}
  else if(url.pathname==='/finish'){s.status='running';await s.page.goto('https://research.example.com/updated');await engine.runRemote(s);result=Response.json({ok:true});}
  else if(url.pathname==='/state'){result=Response.json({id:s.id,userId:s.userId,research:s.research});}
  else if(url.pathname==='/barrier'){s.status='waiting_for_user';result=Response.json({ok:true});}
  else if(url.pathname==='/revoke'){locked=!!b.locked;result=Response.json({ok:true});}
  else if(url.pathname==='/control'&&b.action==='stop'){await engine.controlRemote(s,'stop');result=Response.json({ok:true});}
  else result=Response.json({error:'Fixture endpoint unavailable'}, {status:404});
  res.writeHead(result.status,{'Content-Type':'application/json'});res.end(await result.text());
 }catch(e){console.error(e);res.writeHead(500);res.end(JSON.stringify({error:'Fixture error'}));}});
 server.listen(3043,'127.0.0.1',()=>console.log('PHASE7_FIXTURE_READY'));process.on('SIGTERM',()=>{server.close();void cleanup().finally(()=>process.exit());});
}
async function cleanup(){if(s)clearTimeout(s.timer);await ctx?.close();await browser?.close();}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(!process.env.PHASE7_SERVE||process.exitCode)await cleanup();});
