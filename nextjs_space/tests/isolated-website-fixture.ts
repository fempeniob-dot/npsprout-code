/** Loopback-only acceptance harness. Actual builder route/revisions/render; memory DB + synthetic auth. */
import assert from 'node:assert/strict';
import Module from 'node:module';
import { createServer } from 'node:http';
import fixture from './interface-document.json';
const SITE='cmu94c3im0027q88nfb7oi0po';
let actor:string|null='fixture-owner';
let site:any, versions:any[], saves:any[], approval:any;
const ledger:any[]=[];
// Simulate the existing transaction/row-lock serialization; no hosted DB is used.
let transactionTail=Promise.resolve();
function reset(){site={id:SITE,userId:'fixture-owner',draft:structuredClone(fixture),revision:1,published:null,publishedRevision:null,publishedVersionId:null,snapshotMinutes:5,snapshotStructure:false,snapshotAI:false};versions=[];saves=[];}
reset();
const db:any={
 copilotMessage:{findFirst:async()=>actor==='fixture-owner'?structuredClone(approval):null,updateMany:async({where,data}:any)=>{if(JSON.stringify(approval.meta)!==JSON.stringify(where.meta.equals))return {count:0};approval.meta=structuredClone(data.meta);return {count:1};},update:async({data}:any)=>{approval.meta=structuredClone(data.meta);return approval;}},
 user:{findUnique:async()=>actor?{id:actor,name:'Fixture owner'}:null},
 websiteSettings:{findUnique:async({where}:any)=>(where.id===SITE&&where.userId==='fixture-owner')||where.slug==='isolated-fixture'||where.userId==='fixture-owner'?{id:SITE,slug:'isolated-fixture',user:{practiceProfile:null}}:null,update:async()=>{throw new Error('Legacy website writes forbidden');}}, 
 servicePage:{findMany:async()=>[]},
 visualWebsite:{
  findUnique:async({where}:any)=>where.id===SITE?structuredClone(site):null,
  findFirst:async({where}:any)=>where.id===SITE&&where.userId===site.userId?structuredClone(site):null,
  update:async({data}:any)=>{const next={...data};if(data.revision?.increment)next.revision=site.revision+data.revision.increment;site={...site,...structuredClone(next)};if(data.draft)saves.push({revision:site.revision,name:site.draft.name});return structuredClone(site);},
 },
 visualWebsiteRevision:{
  findFirst:async()=>versions.length?structuredClone(versions.at(-1)):null,
  findUnique:async({where}:any)=>structuredClone(versions.find(v=>v.requestId===where.websiteId_requestId?.requestId)||null),
  create:async({data}:any)=>{const v={...structuredClone(data),id:'version-'+(versions.length+1),createdAt:new Date()};versions.push(v);return structuredClone(v);},
 },
 $queryRaw:async()=>[],
 $transaction:(fn:any)=>{const next=transactionTail.then(async()=>{const before=structuredClone({site,versions,saves});try{return await fn(db);}catch(e){({site,versions,saves}=before);throw e;}});transactionTail=next.then(()=>{},()=>{});return next;},
};
const loader=Module as any,original=loader._load;
loader._load=function(id:string,...args:any[]){
 if(id==='@/lib/ai-team/execution-ledger')return {appendExecutionEvent:async(event:any)=>ledger.push(event)};
 if(id==='@/auth')return {auth:async()=>actor?{user:{id:actor,email:actor+'@example.test'}}:null};
 if(id==='@/lib/db')return {prisma:db};
 if(id==='@/lib/preview-actor')return {freeUserPreviewActive:()=>false};
 if(id==='@/lib/sprout-builder-stage')return {sproutBuilderStageEnabled:()=>true};
 if(id==='@/lib/website-experience')return {contentSnapshot:()=>({})};
 return original.call(this,id,...args);
};
const route=require('../app/api/visual-builder/[id]/route');
const publicRoute=require('../app/site/visual/[slug]/[[...path]]/route');
const previewRoute=require('../app/agent-website-preview/route');
const preview=(query='format=json')=>previewRoute.GET(new Request('http://127.0.0.1:3042/agent-website-preview?'+query));
const {agentWebsite}=require('../lib/ai-team/website-authority');
const {runServerTool}=require('../lib/copilot/tools');
const confirmRoute=require('../app/api/ai-team/actions/confirm/route');
loader._load=original;
const publishedResponse=()=>publicRoute.GET(new Request('https://public.example.test/site/visual/isolated-fixture'),{params:Promise.resolve({slug:'isolated-fixture'})});
async function call(method:string,body?:any,origin='http://127.0.0.1:3042'){
 const request=new Request('http://127.0.0.1:3042/api/visual-builder/'+SITE,{method,headers:{origin,host:'127.0.0.1:3042','content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 return route[method](request,{params:Promise.resolve({id:SITE})}) as Promise<Response>;
}
async function confirm(decision='APPROVE'){
 return confirmRoute.POST(new Request('http://127.0.0.1:3042/api/ai-team/actions/confirm',{method:'POST',headers:{origin:'http://127.0.0.1:3042',host:'127.0.0.1:3042','content-type':'application/json'},body:JSON.stringify({messageId:'approval-fixture',decision})}));
}
async function stageApproval(){
 const result=await runServerTool('fixture-owner','np_publish_website',{});
 approval={id:'approval-fixture',conversation:{id:'conversation-fixture',agentId:'team-webster'},meta:{pendingAction:result.pendingAction}};
 return result.pendingAction;
}
async function checks(){
 actor=null;assert.equal((await preview()).status,401);assert.equal((await call('GET')).status,401);
 actor='other-owner';assert.equal((await preview()).status,404);
 actor='fixture-owner';assert.equal((await preview('format=json&websiteId=wrong')).status,404);assert.equal((await preview('format=json&pageId=missing')).status,404);
 const historyBefore=versions.length;const previewed=await (await preview()).json();assert.equal(previewed.revision,1);assert.equal(previewed.websiteId,SITE);assert.equal(previewed.pageId,'home');assert.equal(versions.length,historyBefore,'Preview reads never create history');
 assert.equal((await (await preview('format=json&since=1')).json()).unchanged,true);
 assert.equal((await preview()).headers.get('Cache-Control'),'private, no-store');
 actor='other-owner';assert.equal((await call('GET')).status,404);assert.equal((await call('POST',{action:'save',revision:1,document:fixture})).status,404);
 actor='fixture-owner';assert.equal((await call('POST',{action:'save',revision:1,document:fixture},'https://other.test')).status,403);
 assert.equal((await call('POST',{action:'save',revision:1,document:{}})).status,422);
 const edited={...fixture,name:'Persisted fixture title'};
 assert.equal((await call('POST',{action:'save',revision:1,document:edited})).status,200);
 let loaded=await (await call('GET')).json();assert.equal(loaded.document.name,edited.name);assert.equal(loaded.revision,2);
 assert.equal((await call('POST',{action:'save',revision:1,document:{...fixture,name:'Stale'}})).status,409);
 assert.equal((await call('POST',{action:'save',revision:1,document:edited})).status,200);assert.equal(site.revision,2);
 const html=(await (await call('POST',{action:'render-saved',revision:2,pageId:'home',document:{...fixture,name:'Must ignore caller document'}})).json()).html;
 const {renderDocument}=require('../lib/visual-builder/render');
 assert.equal(html,renderDocument(loaded.document,'home','isolated-fixture',true));
 assert.ok(html.includes(edited.name));assert.equal(site.publishedRevision,null);
 const updatedPreview=await (await preview('format=json&since=1')).json();assert.equal(updatedPreview.revision,2);assert.equal(updatedPreview.html,html);
 assert.equal(await (await preview('websiteId='+SITE)).text(),html);
 console.log('PASS saved draft preview: auth/owner/site/page denials; read-only revision refresh; exact authoritative HTML; no publication.');
 assert.equal((await call('POST',{action:'render-saved',revision:1})).status,409);
 assert.equal((await publishedResponse()).status,404);
 assert.equal((await call('POST',{action:'publish',revision:2})).status,400);
 assert.equal((await call('POST',{action:'publish',revision:1,confirm:true})).status,409);
 assert.equal((await call('POST',{action:'publish',revision:2,confirm:true,requestId:'fixture-publish'})).status,200);
 assert.equal(await (await publishedResponse()).text(),renderDocument(loaded.document,'home','isolated-fixture'));
 assert.deepEqual(site.published,loaded.document);
 assert.equal((await call('POST',{action:'save',revision:2,document:{...loaded.document,name:'Private next draft'}})).status,200);
 assert.ok((await (await publishedResponse()).text()).includes(edited.name));
 assert.ok(!(await (await publishedResponse()).text()).includes('Private next draft'));
 assert.equal((await agentWebsite('fixture-owner')).document.name,'Private next draft');
 assert.equal((await call('POST',{action:'publish',revision:2,confirm:true})).status,409);
 reset();
 const blocked=await runServerTool('fixture-owner','np_edit_website_draft',{heroTitle:'Must not write'});assert.equal(blocked.changed,false);
 const pending=await stageApproval();assert.deepEqual(pending.payload,{websiteId:SITE,revision:1,editor:'visual'});
 actor=null;assert.equal((await confirm()).status,401);actor='other-owner';assert.equal((await confirm()).status,404);actor='fixture-owner';
 assert.equal((await confirm('CANCEL')).status,200);assert.equal(site.publishedRevision,null);
 await stageApproval();assert.equal((await confirm()).status,200);assert.equal(site.publishedRevision,1);
 assert.equal((await confirm()).status,409);
 await stageApproval();await call('POST',{action:'save',revision:1,document:{...fixture,name:'Another agent edit'}});
 assert.equal((await confirm()).status,422);assert.equal(site.publishedRevision,1);
 approval.meta.pendingAction={id:'legacy-card',tool:'np_publish_website',status:'pending',payload:{slug:'isolated-fixture'}};
 assert.equal((await confirm()).status,422);assert.equal(site.publishedRevision,1);
 assert.ok(ledger.some(event=>event.outcome==='approved')&&ledger.some(event=>event.outcome==='failed'));
 console.log('PASS real agent read/edit guards and publish approval route: cancel, owner/auth, single-use, stale revision, legacy approval rejection, shared ledger.');
 console.log('PASS actual builder handlers: auth/owner/origin/invalid input denied; exact saved preview; conflict + deduplication; explicit revision-bound publishing; public reader uses publication across hosts; subsequent drafts remain private. Memory persistence only.');
 reset();
 const competing=await Promise.all(['Webster concurrent edit','Maildred concurrent edit'].map(name=>call('POST',{action:'save',revision:1,document:{...fixture,name}})));
 assert.deepEqual(competing.map(r=>r.status).sort(),[200,409]);assert.equal(site.revision,2);assert.equal(saves.length,1);
 const winner=structuredClone(site.draft), loser={...fixture,name:site.draft.name==='Webster concurrent edit'?'Maildred concurrent edit':'Webster concurrent edit'};
 assert.equal((await call('POST',{action:'recovery',document:loser,requestId:'conflict-recovery'})).status,200);
 assert.deepEqual(site.draft,winner);assert(versions.some(v=>v.document.name===loser.name));
 assert.equal((await call('POST',{action:'save',revision:2,document:{...winner,description:'Reassessed remaining change'}})).status,200);
 assert.equal(site.draft.name,winner.name);assert.equal(site.revision,3);
 console.log('PASS concurrent actual save handlers under simulated transaction serialization: one commit, one 409, loser preserved, fresh-revision edit retains winner. Not live row-lock acceptance.');
 reset();
}
async function main(){
 await checks();
 if(!process.env.ISOLATED_WEBSITE_SERVER)return;
 createServer(async(req,res)=>{
  try{
   if(req.url?.startsWith('/preview?')){const response=await preview(req.url.split('?')[1]);res.statusCode=response.status;res.setHeader('Content-Type',response.headers.get('Content-Type')||'application/json');res.end(await response.text());return;}
   if(req.url==='/public'){const response=await publishedResponse();res.statusCode=response.status;res.setHeader('Content-Type','text/html');res.end(await response.text());return;}
   if(req.url==='/state'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({site,saves,versions}));return;}
   if(req.url==='/reset'&&req.method==='POST'){reset();res.end('{}');return;}
   if(req.url!=='/visual'){res.statusCode=404;res.end();return;}
   let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>8100000)throw new Error('Fixture request too large');}
   const response=await call(req.method||'GET',raw?JSON.parse(raw):undefined);
   res.statusCode=response.status;res.setHeader('Content-Type','application/json');res.end(await response.text());
  }catch(e){console.error(e);res.statusCode=500;res.end('{"error":"Fixture failure"}');}
 }).listen(3042,'127.0.0.1',()=>console.log('Isolated website fixture listening on loopback 3042'));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
