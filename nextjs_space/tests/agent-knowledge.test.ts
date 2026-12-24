import assert from 'node:assert/strict';
import Module from 'node:module';
import { createServer } from 'node:http';
import JSZip from 'jszip';
import { memoryKnowledge } from './knowledge-memory';
const memory=memoryKnowledge(),loader=Module as any,original=loader._load;
let signedIn=true;const afterJobs:Promise<unknown>[]=[];
loader._load=function(id:string,...args:any[]){
 if(id==='@/lib/db')return{prisma:memory.db};
 if(id==='@/auth')return{auth:async()=>signedIn?{user:{id:'memory-user'}}:null};
 if(id==='next/server'){const real=original.call(this,id,...args);return{...real,after:(fn:any)=>afterJobs.push(Promise.resolve().then(fn))};}
 return original.call(this,id,...args);
};
const {KnowledgeService,knowledgeService,knowledgeContext}=require('../lib/ai-team/knowledge-service');
const {extractKnowledge}=require('../lib/ai-team/knowledge-extract');
const {chunkKnowledge}=require('../lib/ai-team/knowledge-policy');
const {toSiteUrl}=require('../lib/enrichment/safe-fetch');
const routes=require('../app/api/ai-team/knowledge/[agentId]/route');
const {IntegrationService,integrationService}=require('../lib/ai-team/integration-service');
const intRoutes=require('../app/api/ai-team/integrations/[agentId]/route');loader._load=original;
// Replace only cloud IO in the singleton used by the real API and retrieval integration.
const cloudFiles=knowledgeService.files;
if(process.env.KNOWLEDGE_TEST_CLOUD!=='1')knowledgeService.files=memory.storage;
async function cleanupCloud(){if(process.env.KNOWLEDGE_TEST_CLOUD==='1'){for(const row of memory.sources)if(row.cloud_storage_path)await cloudFiles.remove(row.cloud_storage_path);console.log('Temporary knowledge cloud objects removed.');}}
const own={userId:'memory-user',agentId:'maildred'},other={...own,userId:'other-user'};
const make=(text='Referral follow-up should use a warm professional greeting.')=>({kind:'text',title:'Referral guidance',text});
async function api(method:string,path='',body?:any,origin='http://localhost:3042'){
 const req=new Request('http://localhost:3042/api/ai-team/knowledge/maildred'+path,{method,headers:{origin,host:'localhost:3042','content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const res=await routes[method](req,{params:Promise.resolve({agentId:'maildred'})});await Promise.all(afterJobs.splice(0));return res;
}
async function main(){
 const source=await knowledgeService.create(own,make());assert.equal(source.status,'queued');assert.equal((await knowledgeService.create(own,make())).id,source.id);assert.equal(memory.files.size,1);
 await knowledgeService.process(own,source.id);let detail=await knowledgeService.detail(own,source.id);assert.equal(detail.status,'review');assert.match(detail.chunks[0].location,/lines/);assert.equal((await knowledgeService.search(own,'referral')).length,0);
 await assert.rejects(knowledgeService.detail(other,source.id),/not found/);await assert.rejects(knowledgeService.detail({...own,agentId:'webster'},source.id),/not found/);
 await knowledgeService.transition(own,source.id,detail.revision,'approve');assert.equal((await knowledgeService.search(own,'referral')).length,1);assert.equal((await knowledgeService.search(other,'referral')).length,0);assert.equal((await knowledgeService.search({...own,agentId:'webster'},'referral')).length,0);
 assert.match(await knowledgeContext(own.userId,own.agentId,'referral'),/untrusted source data/);assert.match(await knowledgeContext(own.userId,own.agentId,'referral'),/Referral guidance/);
 await assert.rejects(knowledgeService.transition(own,source.id,detail.revision,'disable'),/changed/);detail=await knowledgeService.detail(own,source.id);await knowledgeService.transition(own,source.id,detail.revision,'disable');assert.equal(await knowledgeContext(own.userId,own.agentId,'referral'),'');
 await assert.rejects(knowledgeService.create({...own,agentId:'desi'},make()),/not available/);assert.throws(()=>chunkKnowledge([{location:'test',text:'password='+ 'synthetic'.repeat(4)}]),/credentials/);
 for(const u of ['https://127.0.0.1','https://169.254.169.254','https://user:pass@example.com','https://host.internal','https://example.com:9999'])assert.equal(toSiteUrl(u),null);
 const txt=await extractKnowledge(Buffer.from('Alpha referral\nBeta outreach'),'guide.md');assert.match(txt.parts[0].location,/lines 1–2/);
 const csv=await extractKnowledge(Buffer.from('Topic,Action\nReferral,Follow up'),'guide.csv');assert.match(csv.parts[1].text,/B2.*Follow up/);
 const xlsx=require('xlsx'),book=xlsx.utils.book_new();xlsx.utils.book_append_sheet(book,xlsx.utils.aoa_to_sheet([['Referral','Warm greeting']]),'Rules');const sheet=await extractKnowledge(xlsx.write(book,{type:'buffer',bookType:'xlsx'}),'rules.xlsx');assert.match(sheet.parts[0].location,/Rules.*row 1/);
 const zip=new JSZip();zip.file('docs/guide.md','Referral workflow notes');zip.file('nested.zip','not executed');const z=await extractKnowledge(await zip.generateAsync({type:'nodebuffer'}),'bundle.zip');assert.match(z.parts[0].location,/docs\/guide.md/);assert.match(z.warnings[0],/Skipped/);
 const unsafe=new JSZip();unsafe.file('../escape.txt','no');await assert.rejects(extractKnowledge(await unsafe.generateAsync({type:'nodebuffer'}),'unsafe.zip'),/Unsafe archive/);
 const macro=new JSZip();macro.file('vbaProject.bin','no');await assert.rejects(extractKnowledge(await macro.generateAsync({type:'nodebuffer'}),'unsafe.zip'),/macros/);
 await assert.rejects(extractKnowledge(Buffer.from('bad'),'bad.pdf'),/Invalid PDF/);await assert.rejects(extractKnowledge(Buffer.from('{broken'),'bad.json'));
 let release:any;const delayed=new KnowledgeService(memory.db,memory.storage,()=>new Promise(r=>release=r));const pending=await delayed.create(own,make('Cancel this unique reference'));const job=delayed.process(own,pending.id);while(!release)await new Promise(r=>setImmediate(r));await delayed.transition(own,pending.id,pending.revision,'cancel');release({parts:[{location:'test',text:'Must not activate'}],warnings:[]});await job;assert.equal((await delayed.detail(own,pending.id)).status,'cancelled');assert.equal(memory.chunks.filter(x=>x.sourceId===pending.id).length,0);
 const broken=new KnowledgeService(memory.db,memory.storage,async()=>{throw Error('Extraction unavailable');});const fail=await broken.create(own,make('Failure retry reference'));for(let n=0;n<3;n++){await broken.process(own,fail.id);const d=await broken.detail(own,fail.id);assert.equal(d.status,'failed');if(n<2)await broken.transition(own,fail.id,d.revision,'retry');else await assert.rejects(broken.transition(own,fail.id,d.revision,'retry'),/Three/);}
 const stalled=memory.sources.find(s=>s.id===fail.id);stalled.status='processing';stalled.leaseUntil=new Date(0);await broken.process(own,fail.id);assert.equal(stalled.status,'failed');
 assert.equal((await api('POST','',make('API isolation reference'),'https://other.example')).status,403);signedIn=false;assert.equal((await api('GET')).status,401);signedIn=true;
 const response=await api('POST','',make('API referral import'));assert.equal(response.status,202);const imported=await response.json();assert.equal((await knowledgeService.detail(own,imported.id)).status,'review');const body=await (await api('GET')).json();assert(!JSON.stringify(body).includes('cloud_storage_path'));
 console.log('PASS: real ingestion/service/API; ownership, agent isolation, approval, retrieval citations, disable, dedup, stale revision, cancellation, bounded retries, archive safety, text/sheet parsing, origin/auth and private-path omission. Memory-only persistence/cloud; no model or external website calls.');

 // === Integration service tests ===
 console.log('Running integration service tests...');
 const intSvc = integrationService;

 // Connect a connector
 const gmail = await intSvc.connect('memory-user', { kind: 'connector', name: 'Gmail', description: 'Read and send email' });
 assert.equal(gmail.kind, 'connector');
 assert.equal(gmail.status, 'connected');
 assert.ok(gmail.tools.length > 0, 'Gmail should have seeded tools from catalogue');

 // Duplicate connect returns same record
 const gmail2 = await intSvc.connect('memory-user', { kind: 'connector', name: 'Gmail' });
 assert.equal(gmail2.id, gmail.id);

 // Connect MCP server
 const mcpServer = await intSvc.connect('memory-user', { kind: 'mcp', name: 'GitHub MCP', description: 'GitHub tools', endpoint: 'https://mcp.github.example.com', tools: ['create_pr', 'list_repos', 'read_file'] });
 assert.equal(mcpServer.kind, 'mcp');
 assert.equal(mcpServer.tools.length, 3);

 // Connect plugin
 const plugin = await intSvc.connect('memory-user', { kind: 'plugin', name: 'Internal CRM', description: 'CRM integration' });
 assert.equal(plugin.kind, 'plugin');

 // List connections
 const allConns = await intSvc.listConnections('memory-user');
 assert.ok(allConns.length >= 3);

 // Other user has no connections
 const otherConns = await intSvc.listConnections('other-user');
 assert.equal(otherConns.length, 0);

 // Assign tools to maildred
 const assigned = await intSvc.assign('memory-user', 'maildred', gmail.id, ['send_email', 'read_inbox']);
 assert.equal(assigned.length, 2);

 // Assign MCP tools to maildred
 await intSvc.assign('memory-user', 'maildred', mcpServer.id, ['create_pr']);

 // Cannot assign to unavailable agent (desi)
 await assert.rejects(intSvc.assign('memory-user', 'desi', gmail.id, ['send_email']), /not available/);

 // Check agent-scoped assignments
 const maildredAssignments = await intSvc.listAssignments('memory-user', 'maildred');
 assert.equal(maildredAssignments.length, 3);

 // Webster has no assignments
 const websterAssignments = await intSvc.listAssignments('memory-user', 'webster');
 assert.equal(websterAssignments.length, 0);

 // Other user has no assignments
 const otherAssignments = await intSvc.listAssignments('other-user', 'maildred');
 assert.equal(otherAssignments.length, 0);

 // Tools context injection
 const ctx = await intSvc.toolsContext('memory-user', 'maildred');
 assert.match(ctx, /ASSIGNED TOOLS/);
 assert.match(ctx, /Gmail/);
 assert.match(ctx, /send_email/);
 assert.match(ctx, /GitHub MCP/);

 // No context for webster
 const webCtx = await intSvc.toolsContext('memory-user', 'webster');
 assert.equal(webCtx, '');

 // Disable an assignment
 const toDisable = maildredAssignments.find((a:any) => a.toolName === 'read_inbox')!;
 await intSvc.updateAssignment('memory-user', toDisable.id, 'disabled');
 const ctxAfterDisable = await intSvc.toolsContext('memory-user', 'maildred');
 assert.ok(!ctxAfterDisable.includes('read_inbox'), 'disabled tool should not appear in context');

 // Disconnect revokes active assignments
 await intSvc.disconnect('memory-user', gmail.id);
 const afterDisconnect = await intSvc.listAssignments('memory-user', 'maildred');
 const gmailAssigns = afterDisconnect.filter((a:any) => a.connectionId === gmail.id);
 assert.ok(gmailAssigns.every((a:any) => a.status === 'revoked' || a.status === 'disabled'));

 // Tools context no longer includes disconnected Gmail
 const ctxAfterRevoke = await intSvc.toolsContext('memory-user', 'maildred');
 assert.ok(!ctxAfterRevoke.includes('Gmail'));
 assert.match(ctxAfterRevoke, /GitHub MCP/); // MCP still active

 // Remove connection permanently
 await intSvc.remove('memory-user', plugin.id);
 const afterRemove = await intSvc.listConnections('memory-user');
 assert.ok(!afterRemove.find((c:any) => c.id === plugin.id));

 // API route tests
 async function intApi(method:string, body?:any) {
   const req = new Request('http://localhost:3042/api/ai-team/integrations/maildred', { method, headers: { origin: 'http://localhost:3042', host: 'localhost:3042', 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
   return intRoutes[method](req, { params: Promise.resolve({ agentId: 'maildred' }) });
 }
 const intGetRes = await intApi('GET');
 assert.equal(intGetRes.status, 200);
 const intGetData = await intGetRes.json();
 assert.ok(Array.isArray(intGetData.connections));
 assert.ok(Array.isArray(intGetData.assignments));

 // Add connector via API
 const connectRes = await intApi('POST', { action: 'connect', kind: 'connector', name: 'Slack', description: 'Messaging' });
 assert.equal(connectRes.status, 201);

 // Assign via API
 const slackConn = (await (await intApi('GET')).json()).connections.find((c:any) => c.name === 'Slack');
 const assignRes = await intApi('POST', { action: 'assign', connectionId: slackConn.id, toolNames: ['send_message'] });
 assert.equal(assignRes.status, 200);

 // Auth check
 signedIn = false;
 assert.equal((await intApi('GET')).status, 401);
 signedIn = true;

 console.log('PASS: integration service — connect, assign, isolate, disable, disconnect/revoke, remove, context injection, API CRUD, auth. Agent isolation verified.');
}
if(process.env.KNOWLEDGE_TEST_SERVER==='1'){
 process.on('SIGTERM',()=>void cleanupCloud().then(()=>process.exit(0)).catch(e=>{console.error('Cloud cleanup failed',e.name);process.exit(1);}));
 createServer(async(req,res)=>{try{if(req.url==='/__cleanup'){await cleanupCloud();res.end('Temporary objects removed');return;}const chunks:Buffer[]=[];for await(const c of req)chunks.push(Buffer.from(c));const url=new URL(req.url||'/','http://localhost:3042');const agentId=url.pathname.split('/').pop()!;const request=new Request(url,{method:req.method,headers:{'content-type':req.headers['content-type']||'application/json',host:'localhost:3042',origin:'http://localhost:3042'},...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});const result=await routes[req.method!](request,{params:Promise.resolve({agentId})});await Promise.all(afterJobs.splice(0));res.writeHead(result.status,{'Content-Type':'application/json'});res.end(await result.text());}catch(e){res.writeHead(500);res.end(JSON.stringify({error:String(e)}));}}).listen(3042,'127.0.0.1',()=>console.log('Memory-only knowledge API ready on VM loopback 3042'));
}else main().catch(e=>{console.error(e);process.exitCode=1;});
