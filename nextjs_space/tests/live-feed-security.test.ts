import assert from 'node:assert/strict';
import Module from 'node:module';
const loader=Module as any,original=loader._load;
let user:string|null='owner-a',locked=false,role='member',serial=0,identity='original',actions=0;
const records:any[]=[],logs:any[]=[],sessions=new Map<string,any>();let replies:any[]=[];const jobs:Array<()=>Promise<any>>=[];
const db={user:{findUnique:async()=>user?{id:user,role,email:'example@example.test'}:null},copilotConversation:{create:async({data}:any)=>{const x={id:'c'+(++serial),...data};records.push(x);return x;}},copilotMessage:{
 create:async({data}:any)=>{const c=records.find(x=>x.id===data.conversationId);const x={id:'m'+(++serial),...data,createdAt:new Date(),conversation:c};records.push(x);return x;},
 findFirst:async({where}:any)=>records.find(x=>x.id===where.id&&x.conversation?.userId===where.conversation.userId&&(!where.conversation.agentId||x.conversation.agentId===where.conversation.agentId))||null,
 findMany:async({where}:any)=>records.filter(x=>x.meta&&x.conversation?.userId===where.conversation.userId&&where.conversation.agentId.in.includes(x.conversation.agentId)),
 update:async({where,data}:any)=>Object.assign(records.find(x=>x.id===where.id),data),
},copilotActionLog:{create:async({data}:any)=>{const x={id:'l'+(++serial),...data,createdAt:new Date()};logs.push(x);return x;},findMany:async({where}:any)=>logs.filter(x=>x.userId===where.userId&&x.conversationId===where.conversationId&&x.agentId===where.agentId).reverse()}};
// Match the current canonical-ledger transaction boundary without touching the real database.
Object.assign(db, {$transaction: async (work:any) => work(db), $queryRaw: async () => [{runSequence:logs.length+1,agentSequence:logs.length+1}]});
Object.assign(db.copilotConversation, {findUniqueOrThrow: async ({where}:any) => records.find(x=>x.id===where.id), update: async ({where,data}:any) => Object.assign(records.find(x=>x.id===where.id),data)});
Object.assign(db.copilotActionLog, {findUnique: async ({where}:any) => logs.find(x=>x.id===where.id)||null});
const remote:any={
 openRemote:async(a:any)=>{const page={url:()=>a.url};const s={...a,page,context:{pages:()=>[page]},expiresAt:Date.now()+900000,status:'running',steps:0,failures:0,needsVerification:false,lastResult:'',busy:false,screenshots:0,origins:new Set([new URL(a.url).origin])};sessions.set(a.id,s);return s;},
 getRemote:(id:string,u:string)=>{const s=sessions.get(id);if(!s||s.userId!==u)throw new Error('unavailable');return s;},
 closeRemote:async(id:string)=>{sessions.delete(id);},
 releaseRemoteInput:async()=>{},
 remoteFrame:async(s:any)=>s.snapshot={image:'data:image/jpeg;base64,fixture',at:Date.now(),width:1280,height:800,screenshot_id:'fixture-screenshot',sequence_number:1},
 assertSnapshot:()=>{if(identity==='changed')throw new Error('stale screenshot');},invalidateSnapshot:()=>{},
 withRemotePage:async(_s:any,f:()=>any)=>f(),
 inspectRemote:async()=>({text:'Synthetic content',elements:[{target:'[data-np-browser-id="0"]',name:'Open panel'}]}),
 targetIdentity:async(_s:any,target:string)=>target?identity:'',
 needsApproval:(_s:any,a:any)=>a.tool==='click',
 // Manual mode never bypasses exact-action approval; use the real policy's short circuit.
 isRoutineBrowserAction:async(s:any)=>{assert.equal(s.approvalMode,'MANUAL');return false;},
 actRemote:async(_s:any,a:any)=>{actions++;return a.tool==='verify_action'?'Verified synthetic expected state':'Clicked synthetic target';},
};
const stubs:any={
 '@/auth':{auth:async()=>user?{user:{id:user}}:null},'@/lib/db':{prisma:db},'@/lib/internal-access':{isInternalEmail:()=>false},
 '@/lib/feature-access':{routeToFeature:()=> 'dashboard',getFeatureAccess:async()=>({unlocked:locked?[]:['dashboard'],journey:{lockedFeatures:[]}})},
 '@/lib/support/shared':{allowMessage:()=>true},'@/lib/copilot/models':{DEFAULT_MODEL:'mock-model'},
 './provider':{textModel:async()=> 'mock-model',imageModel:async()=> 'mock-model',provider:async()=>{const r=replies.shift()||{name:'ask_user',input:{question:'Needs input'}};return {choices:[{message:{tool_calls:[{id:crypto.randomUUID(),function:{name:r.name,arguments:JSON.stringify(r.input)}}]}}]};}},
 '@/lib/ai-team/engine':{drainTeamQueue:async()=>{}},
 './remote-browser':remote,'@/lib/browser-vision/remote-browser':remote,'next/server':{after:(job:any)=>jobs.push(job)},
};
loader._load=function(id:string,...args:any[]){return id in stubs?stubs[id]:original.call(this,id,...args);};
const browser=require('../app/api/agent/browser/route');const feed=require('../app/api/agent/live-feed/route');const engine=require('../lib/browser-vision/remote-execution');
let passed=0;
const req=(path:string,body?:any,headers:any={})=>new Request('https://np.test'+path,{method:body?'POST':'GET',headers:{origin:'https://np.test',referer:'https://np.test/workspace','content-type':'application/json',...headers},...(body?{body:JSON.stringify(body)}:{})});
async function status(name:string,result:Promise<Response>,expected:number){const r=await result;assert.equal(r.status,expected,name+': '+await r.clone().text());passed++;console.log('PASS',name);return r;}
const openBody={action:'open',viewerPage:'/workspace',agentId:'team-sage',url:'https://example.com',goal:'Inspect the public heading',edit:true,approved:true,approvalMode:'MANUAL',mode:'visual'};
async function main(){
 user=null;await status('browser requires authentication',browser.POST(req('/api/agent/browser',openBody)),401);await status('feed requires authentication',feed.GET(req('/api/agent/live-feed')),401);user='owner-a';
 await status('cross origin blocked',browser.POST(req('/api/agent/browser',openBody,{origin:'https://evil.test'})),403);
 await status('wrong referrer blocked',browser.POST(req('/api/agent/browser',openBody,{referer:'https://np.test/settings'})),403);
 await status('explicit consent required',browser.POST(req('/api/agent/browser',{...openBody,approved:false})),400);
 await status('protected agent unavailable',browser.POST(req('/api/agent/browser',{...openBody,agentId:'team-desi'})),403);
 locked=true;await status('current workspace permissions',browser.POST(req('/api/agent/browser',openBody)),403);locked=false;
 const created=await (await status('launch authorized session',browser.POST(req('/api/agent/browser',openBody)),200)).json();const id=created.executionId,s=sessions.get(id);
 const listed=await (await status('owner session listing',feed.GET(req('/api/agent/live-feed')),200)).json();assert.equal(listed.sessions.length,1);assert.equal(listed.sessions[0].adapter,'headless');passed++;
 const context={executionId:id,agentId:'team-sage',viewerPage:'/workspace'};
 const connection=await (await status('authorized session connection',feed.POST(req('/api/agent/live-feed',context)),200)).json();assert(connection.events.some((e:any)=>e.label==='Opened an isolated browser session'));assert(!connection.channel);passed++;
 user='owner-b';const other=await(await feed.GET(req('/api/agent/live-feed'))).json();assert.equal(other.sessions.length,0);passed++;
 await status('cross-account connection rejected',feed.POST(req('/api/agent/live-feed',context)),404);await status('cross-account frames rejected',browser.POST(req('/api/agent/browser',{...context,action:'frame'})),500);user='owner-a';
 await status('wrong agent rejected',browser.POST(req('/api/agent/browser',{...context,agentId:'team-webster',action:'frame'})),403);
 await status('headless publisher spoof rejected',feed.POST(req('/api/agent/live-feed',{...context,mode:'publisher'})),403);
 replies=[{name:'left_click',input:{coordinate:[80,50]}}];await engine.runRemote(s);assert.equal(s.status,'waiting_for_approval');assert.equal(actions,0);passed++;
 const pendingId=s.pending.id;await status('approve exact action',browser.POST(req('/api/agent/browser',{...context,action:'approve',approvalId:pendingId})),200);assert.equal(actions,1);assert(s.needsVerification);passed++;
 await status('approval replay rejected',browser.POST(req('/api/agent/browser',{...context,action:'approve',approvalId:pendingId})),500);assert.equal(actions,1);passed++;
 replies=[{name:'finish',input:{summary:'Too early'}},{name:'verify',input:{expected_text:'Panel opened'}},{name:'finish',input:{summary:'Verified'}}];await engine.runRemote(s);assert.equal(s.status,'finished');assert(!s.needsVerification);assert.equal(s.steps,4);passed++;
 const created2=await(await browser.POST(req('/api/agent/browser',openBody))).json();const s2=sessions.get(created2.executionId);replies=[{name:'left_click',input:{coordinate:[80,50]}}];await engine.runRemote(s2);identity='changed';await engine.controlRemote(s2,'approve',s2.pending.id);assert.equal(s2.status,'paused');assert.equal(actions,2);passed++;
 assert(!JSON.stringify(logs).includes('Synthetic content'));assert(!JSON.stringify(logs).includes('base64'));assert(logs.filter(l=>l.tool.startsWith('browser_')).every(l=>l.params.executionId&&l.params.ledger.sessionId===l.params.executionId));passed++;
 await engine.controlRemote(s2,'stop');assert(!sessions.has(s2.id));passed++;
 console.log(JSON.stringify({passed,realDatabaseWrites:0,realBrowserCalls:0,realModelCalls:0,scope:'Actual route and execution functions with isolated database, browser and model boundaries'}));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{loader._load=original;});
