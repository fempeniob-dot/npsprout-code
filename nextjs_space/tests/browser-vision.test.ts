import assert from 'node:assert/strict';
import Module from 'node:module';
import { allowedPage, redact, VISION_POLICY } from '../lib/browser-vision/policy';
// Actual route handlers; isolated session/database/provider boundaries. No live writes.
const loader=Module as any, original=loader._load;
let user:string|null='member-a', role='member', exists=true, locked=false, journeyLocked=false, throttled=false, collision=false;
let records:any[]=[];let events:any[]=[];let calls:any[]=[];let counter=0;
const db={user:{findUnique:async()=>exists?{id:user,role,email:'test@example.test'}:null},copilotConversation:{create:async({data}:any)=>{const c={id:'c'+(++counter),...data};records.push(c);return c}},copilotMessage:{
 create:async({data}:any)=>{const c=records.find(x=>x.id===data.conversationId);const m={id:'m'+(++counter),...data,conversation:c};records.push(m);return structuredClone(m)},
 findFirst:async({where}:any)=>{const m=records.find(x=>x.id===where.id&&x.conversation?.userId===where.conversation.userId&&(!where.conversation.agentId||x.conversation.agentId===where.conversation.agentId));return m?structuredClone(m):null},
 updateMany:async({where,data}:any)=>{const m=records.find(x=>x.id===where.id);if(collision||!m||JSON.stringify(m.meta)!==JSON.stringify(where.meta.equals))return {count:0};Object.assign(m,structuredClone(data));return {count:1}},
 update:async({where,data}:any)=>{const m=records.find(x=>x.id===where.id);Object.assign(m,structuredClone(data));return m},
},copilotActionLog:{create:async({data}:any)=>{events.push(data);return {id:'e'+events.length,...data}}}};
Object.assign(db,{$transaction:async(work:any)=>work(db),$queryRaw:async()=>[{runSequence:events.length+1,agentSequence:events.length+1}]});
Object.assign(db.copilotConversation,{findUniqueOrThrow:async({where}:any)=>records.find(x=>x.id===where.id)});
Object.assign(db.copilotActionLog,{findUnique:async({where}:any)=>events.find(x=>x.id===where.id)||null});
const stubs:any={
 '@/auth':{auth:async()=>user?{user:{id:user}}:null},'@/lib/db':{prisma:db},'@/lib/internal-access':{isInternalEmail:()=>false},
 '@/lib/feature-access':{routeToFeature:()=> 'dashboard',getFeatureAccess:async()=>({unlocked:locked?[]:['dashboard'],journey:{lockedFeatures:journeyLocked?['dashboard']:[]}})},
 '@/lib/support/shared':{allowMessage:()=>!throttled},'@/lib/copilot/models':{DEFAULT_MODEL:'test-model'},
 './provider':{imageModel:async()=> 'test-vision',textModel:async()=> 'test-text',provider:async(body:any)=>{calls.push(body);return {choices:[{message:{content:JSON.stringify({answer:'Three bars are visible.',observations:['Green is tallest.'],uncertain:false})}}]}}}};
loader._load=function(id:string,...args:any[]){return id in stubs?stubs[id]:original.call(this,id,...args)};
const execution=require('../app/api/agent/execution/route');
const vision=require('../lib/browser-vision/visionRoute');const llm=require('../lib/browser-vision/llmRoute');
const {browserAgentsFor}=require('../lib/copilot/agents');
loader._load=original;
function req(path:string,body?:any,extra:Record<string,string>={},method='POST') {return new Request('https://np.test'+path,{method,headers:{origin:'https://np.test',referer:'https://np.test/workspace','content-type':'application/json',...extra},...(body===undefined?{}:{body:JSON.stringify(body)})})}
let passed=0;
async function status(name:string,r:Promise<Response>,expected:number){const response=await r;assert.equal(response.status,expected,name+': '+await response.clone().text());passed++;console.log('PASS',name);return response}
async function start(agentId='team-sage'){const r=await status('start '+agentId,execution.POST(req('/api/agent/execution',{approved:true,task:'Inspect the chart',page:'/workspace',agentId})),200);return r.json()}
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4MsAAAAASUVORK5CYII=';
async function main(){
 assert(allowedPage('/workspace'));assert(!allowedPage('/inbox'));assert(!allowedPage('/inbox/thread'));for(const p of VISION_POLICY.protectedRoots)assert(!allowedPage(p));for(const p of ['/unknown','//evil.test','/workspace?x=1','/workspace%2f..'])assert(!allowedPage(p));assert(!redact('person@example.test').includes('@'));passed++;
 user=null;await status('unauthenticated vision',vision.POST(req('/api/agent/vision',{})),401);await status('unauthenticated llm',llm.POST(req('/api/agent/llm',{})),401);await status('unauthenticated registry',execution.GET(req('/api/agent/execution',undefined,{},'GET')),401);
 user='member-a';exists=false;await status('expired/deleted session',execution.POST(req('/api/agent/execution',{})),401);exists=true;
 await status('cross-origin',execution.POST(req('/api/agent/execution',{}, {origin:'https://evil.test'})),403);
 await status('referrer mismatch',execution.POST(req('/api/agent/execution',{approved:true,task:'Inspect chart',page:'/workspace',agentId:'general'},{referer:'https://np.test/inbox'})),403);
 for(const page of ['/auth','/admin','/unknown','/my-website','/website-builder','/inbox'])await status('protected '+page,execution.POST(req('/api/agent/execution',{approved:true,task:'Inspect chart',page,agentId:'general'},{referer:'https://np.test'+page})),403);
 for(const agentId of ['qa','support','team-desi','unknown'])await status('agent denied '+agentId,execution.POST(req('/api/agent/execution',{approved:true,task:'Inspect chart',page:'/workspace',agentId})),403);
 locked=true;await status('feature boundary',execution.POST(req('/api/agent/execution',{approved:true,task:'Inspect chart',page:'/workspace',agentId:'general'})),403);locked=false;
 journeyLocked=true;await status('journey boundary',execution.POST(req('/api/agent/execution',{approved:true,task:'Inspect chart',page:'/workspace',agentId:'general'})),403);journeyLocked=false;
 for(const page of ['/practice-info','/settings','/referrals/outreach','/reviews','/listings'])await status('member screen '+page,execution.POST(req('/api/agent/execution',{approved:true,task:'Inspect visible controls',page,agentId:'team-webster'},{referer:'https://np.test'+page})),200);
 const eligible=browserAgentsFor('member',false);assert(eligible.every((a:any)=>a.instructions.includes('look_at_screen')));assert(!eligible.some((a:any)=>a.id==='team-desi'));passed++;
 for(const agentId of ['team-sage','team-webster','content-writer']){
 const e=await start(agentId);const body={executionId:e.executionId,page:'/workspace',question:'What is visible?',reason:'Understand the chart',scope:'viewport',image:png};
 for(const scope of ['viewport','full_page'])await status(agentId+' '+scope,vision.POST(req('/api/agent/vision',{...body,scope})),200);
 for(let i=2;i<VISION_POLICY.maxScreenshots;i++)await status(agentId+' shot '+(i+1),vision.POST(req('/api/agent/vision',body)),200);
 await status('over-budget screenshot rejected',vision.POST(req('/api/agent/vision',body)),429);
 user='member-b';await status('ownership boundary',vision.POST(req('/api/agent/vision',body)),404);user='member-a';
 }
 const e=await start('general');const body={executionId:e.executionId,page:'/workspace',question:'What is visible?',reason:'Inspect chart',scope:'element',selector:'#chart',image:png};
 await status('element scope',vision.POST(req('/api/agent/vision',body)),200);
 await status('missing selector',vision.POST(req('/api/agent/vision',{...body,selector:undefined})),400);
 await status('invalid image format',vision.POST(req('/api/agent/vision',{...body,image:'data:image/svg+xml;base64,AAAA'})),400);
 await status('malformed image bytes',vision.POST(req('/api/agent/vision',{...body,image:'data:image/png;base64,AAAA'})),400);
 await status('oversize body',vision.POST(req('/api/agent/vision',{...body,image:'x'.repeat(1_310_000)})),413);
 await status('sensitive question',vision.POST(req('/api/agent/vision',{...body,question:'Read the password'})),403);
 await status('backend protected page',vision.POST(req('/api/agent/vision',{...body,page:'/admin'},{referer:'https://np.test/admin'})),403);
 collision=true;await status('atomic budget collision',vision.POST(req('/api/agent/vision',body)),409);collision=false;
 const headers={'x-browser-execution':e.executionId,'x-browser-page':'/workspace'};
 await status('text proxy format',llm.POST(req('/api/agent/llm',{model:'default',messages:[{role:'user',content:'Inspect chart'}],stream:false},headers)),200);
 await status('image bypass through llm rejected',llm.POST(req('/api/agent/llm',{messages:[{role:'user',content:[{type:'image_url',image_url:{url:png}}]}]},headers)),400);
 await status('unneeded streaming rejected',llm.POST(req('/api/agent/llm',{messages:[{role:'user',content:'Inspect'}],stream:true},headers)),400);
 throttled=true;await status('rate limit',vision.POST(req('/api/agent/vision',body)),429);throttled=false;
 await status('live event',execution.PATCH(req('/api/agent/execution',{executionId:e.executionId,agentId:'general',page:'/workspace',event:'verified',tool:'verify_action',text:'SHOULD_NOT_BE_LOGGED'}, {},'PATCH')),200);
 const log=events.at(-1);assert.equal(log.userId,'member-a');assert.equal(log.agentId,'general');assert.equal(log.params.executionId,e.executionId);assert(!JSON.stringify(events).includes('base64'));assert(!JSON.stringify(events).includes('SHOULD_NOT_BE_LOGGED'));assert(events.some(x=>x.tool==='browser_failed'));passed++;
 await status('stop',execution.PATCH(req('/api/agent/execution',{executionId:e.executionId,agentId:'general',page:'/workspace',event:'stopped'}, {},'PATCH')),200);
 await status('stopped execution rejected',vision.POST(req('/api/agent/vision',body)),409);
 const moving=await start('team-webster');
 const move={executionId:moving.executionId,agentId:'team-webster',page:'/workspace',event:'navigate',destination:'/practice-info'};
 user='member-b';await status('navigation owner boundary',execution.PATCH(req('/api/agent/execution',move,{},'PATCH')),404);user='member-a';
 await status('protected navigation denied',execution.PATCH(req('/api/agent/execution',{...move,destination:'/admin'},{},'PATCH')),403);
 locked=true;await status('navigation feature permission',execution.PATCH(req('/api/agent/execution',move,{},'PATCH')),403);locked=false;
 await status('authorized navigation',execution.PATCH(req('/api/agent/execution',move,{},'PATCH')),200);
 await status('old page no longer bound',llm.POST(req('/api/agent/llm',{messages:[{role:'user',content:'Inspect'}]}, {'x-browser-execution':moving.executionId,'x-browser-page':'/workspace'})),403);
 await status('destination model continuation',llm.POST(req('/api/agent/llm',{messages:[{role:'user',content:'Inspect'}]}, {referer:'https://np.test/practice-info','x-browser-execution':moving.executionId,'x-browser-page':'/practice-info'})),200);
 await status('stop at destination',execution.PATCH(req('/api/agent/execution',{executionId:moving.executionId,agentId:'team-webster',page:'/practice-info',event:'stopped'},{referer:'https://np.test/practice-info'},'PATCH')),200);
 await status('stopped task cannot navigate',execution.PATCH(req('/api/agent/execution',{...move,page:'/practice-info',destination:'/workspace'},{referer:'https://np.test/practice-info'},'PATCH')),409);
 console.log(JSON.stringify({passed,providerCalls:calls.length,activityEvents:events.length,realDatabaseWrites:0,realProviderCalls:0}));
}
main().catch(e=>{console.error(e);process.exitCode=1});
