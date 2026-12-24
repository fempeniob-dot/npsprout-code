import assert from 'node:assert/strict';
import Module from 'node:module';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
// Production handlers and tools; persistence is strictly memory-only. Optional real cloud/model acceptance.
const loader=Module as any,original=loader._load;
const userId='qa-chat-files-'+randomUUID();let signedId:string|null=userId;let serial=0;
const files:any[]=[],assets:any[]=[],messages:any[]=[],conversations:any[]=[],objects=new Map<string,{body:Buffer,type:string}>();
const cloud=process.env.LIVE_CHAT_FILES==='1';const keys=new Set<string>();
function match(row:any,w:any):boolean {return Object.entries(w||{}).every(([k,v]:any)=>k==='conversation'?match(conversations.find(c=>c.id===row.conversationId),v):k==='meta'?v.path.reduce((o:any,key:string)=>o?.[key],row.meta)===v.equals:k==='createdAt'?(!v.lt||row.createdAt<v.lt):typeof v==='object'&&v!==null&&v.in?v.in.includes(row[k]):row?.[k]===v);}
function table(rows:any[]){return {create:async({data}:any)=>{const row={id:'file-test-'+(++serial),createdAt:new Date(Date.now()+serial),complete:false,isPublic:false,source:'upload',...data};rows.push(row);return row;},findFirst:async(a:any)=>rows.filter(r=>match(r,a.where)).reverse()[0]||null,findUnique:async(a:any)=>rows.find(r=>match(r,a.where))||null,findMany:async(a:any)=>rows.filter(r=>match(r,a.where)).reverse().slice(0,a.take||100),update:async({where,data}:any)=>Object.assign(rows.find(r=>match(r,where)),data),delete:async({where}:any)=>rows.splice(rows.findIndex(r=>match(r,where)),1)[0],createMany:async()=>({count:1}),upsert:async(a:any)=>{const r=rows.find(x=>match(x,a.where));if(r)return Object.assign(r,a.update);const row={id:'asset-test-'+(++serial),...a.create};rows.push(row);return row;}};}
const db:any={agentChatFile:table(files),visualBuilderAsset:table(assets),copilotMessage:table(messages),copilotConversation:table(conversations),copilotActionLog:{create:async()=>({}),createMany:async()=>({})},user:{findUnique:async()=>({id:userId,firstName:'Test',name:'Test',role:'user'})},websiteSettings:{findUnique:async(a:any)=>a.where.userId===userId?{id:'qa-website',slug:'qa',user:{practiceProfile:{}}}:null},practiceProfile:{findUnique:async()=>({practiceName:'Test Practice'})},listingStatus:{findMany:async()=>[]},referralContact:{findMany:async()=>[]}};
const findConversation=db.copilotConversation.findFirst;
db.copilotConversation.findFirst=async(a:any)=>{const c=await findConversation(a);return c&&a.select?.messages?{...c,messages:messages.filter(m=>m.conversationId===c.id)}:c;};
const config=require('../lib/aws-config');const realCreate=config.createS3Client;
const fakeClient={send:async(cmd:any)=>{const i=cmd.input;keys.add(i.Key);const type=cmd.constructor.name;if(type==='PutObjectCommand'){objects.set(i.Key,{body:Buffer.from(i.Body),type:i.ContentType});return {};}
if(type==='DeleteObjectCommand'){objects.delete(i.Key);return {};}
const o=objects.get(i.Key);if(!o)throw new Error('No test object');if(type==='HeadObjectCommand')return {ContentLength:o.body.length,ContentType:o.type};return {ContentLength:o.body.length,ContentType:o.type,Body:(async function*(){yield o.body;})()};}};
const stubs:any={'@/auth':{auth:async()=>signedId?{user:{id:signedId,email:'qa@example.test'}}:null},'@/lib/db':{prisma:db},'@/lib/preview-actor':{freeUserPreviewActive:()=>false},'@/lib/browser-vision/server':{VisionError:class extends Error{}},'@/lib/browser-vision/remote-launch':{},'@/lib/browser-vision/remote-execution':{},'@/lib/visual-builder/server':{authorizeBuilder:async(_r:any,id:string)=>{if(!signedId||id!=='qa-website'||signedId!==userId)throw new Error('Not authorized');return {user:{id:userId},website:{}};},BuilderError:class extends Error{},builderFailure:(e:Error)=>Response.json({error:e.message},{status:400})},'@/lib/support/shared':{allowMessage:()=>true},'@/lib/aws-config':{...config,createS3Client:()=>cloud?{send:async(c:any)=>{if(c.input.Key)keys.add(c.input.Key);return realCreate().send(c);},config:realCreate().config,middlewareStack:realCreate().middlewareStack}:fakeClient}};
// getSignedUrl needs the actual S3 client when cloud mode is enabled.
if(cloud)stubs['@/lib/aws-config'].createS3Client=realCreate;
loader._load=function(id:string,...args:any[]){if(id==='./aws-config')return stubs['@/lib/aws-config'];return id in stubs?stubs[id]:original.call(this,id,...args);};
const fileLib=require('../lib/ai-team/files');const tools=require('../lib/ai-team/file-tools');const typeLib=require('../lib/ai-team/file-types');
const route=require('../app/api/ai-team/files/route');const itemRoute=require('../app/api/ai-team/files/[id]/route');const siteRoute=require('../app/api/ai-team/files/[id]/website/route');
const engine=require('../lib/ai-team/engine');const convRoute=require('../app/api/ai-team/conversation/route');
const request=(body:any)=>new Request('http://localhost:3000/api/ai-team/files',{method:'POST',headers:{'content-type':'application/json',host:'localhost:3000',origin:'http://localhost:3000'},body:JSON.stringify(body)});
async function cleanup(){const {deleteFile}=require('../lib/s3');for(const f of [...files,...assets])keys.add(f.cloud_storage_path);for(const k of keys)if(k)await deleteFile(k).catch(()=>{});console.log('Temporary test cloud objects removed; no member records written.');}
async function main(){
 assert.throws(()=>typeLib.validateFile('bad.exe',5));assert.throws(()=>typeLib.validateFile('large.pdf',26*1024*1024));assert.throws(()=>typeLib.attachmentLink('javascript:alert(1)'));assert.equal(typeLib.attachmentLink('<iframe src="https://example.com/book"></iframe>'),'https://example.com/book');
 const csv=await fileLib.saveGeneratedFile(userId,'contacts.csv',Buffer.from('Name,City\nAlex,Manila\n'),'written');
 const read=await tools.runFileTool(userId,'read_file',{fileId:csv.id});assert.match(read.text,/Alex,Manila/);assert.equal(read.truncated,false);
 await assert.rejects(()=>tools.runFileTool('other-user','read_file',{fileId:csv.id}),/not found/);
 const written=await tools.runFileTool(userId,'write_file',{name:'new.csv',content:'Name,City\nJordan,Cebu\n'});assert(written.artifact.downloadUrl);assert.equal(files.length,2);
 await assert.rejects(()=>tools.runFileTool(userId,'write_file',{name:'bad.docx',content:'fake'}),/supports/);
 await assert.rejects(()=>fileLib.attachmentManifest(userId,[csv.id,'missing']),/unavailable/);
 const originalFile=files[0];if(!cloud){objects.get(originalFile.cloud_storage_path)!.body=Buffer.from('changed');await assert.rejects(()=>fileLib.fileBytes(originalFile),/changed/);objects.get(originalFile.cloud_storage_path)!.body=Buffer.from('Name,City\nAlex,Manila\n');}
 signedId=null;assert.equal((await route.GET()).status,401);signedId=userId;
 const rejected=await siteRoute.POST(request({websiteId:'qa-website',confirmPublic:false}),{params:Promise.resolve({id:csv.id})});assert.equal(rejected.status,400);
 if(cloud){
  const revised=await tools.runFileTool(userId,'edit_file',{fileId:csv.id,instructions:'Change only Alex to Taylor. Keep the CSV header and city unchanged.'});const edited=await tools.runFileTool(userId,'read_file',{fileId:revised.artifact.id});assert.match(edited.text,/Taylor,Manila/);assert.match((await tools.runFileTool(userId,'read_file',{fileId:csv.id})).text,/Alex,Manila/);
  const image=await tools.runFileTool(userId,'generate_image',{prompt:'A simple watercolor green leaf on a cream background, no text.',name:'leaf'});assert.equal(image.status,'generated_private');const imageRow=files.find(f=>f.id===image.artifact.id);assert.equal(imageRow.isPublic,false);
  const analyzed=await tools.runFileTool(userId,'read_file',{fileId:imageRow.id,question:'What is depicted in this image? One sentence.'});assert.match(analyzed.answer,/leaf|leaves/i);
  const publicResult=await siteRoute.POST(request({websiteId:'qa-website',confirmPublic:true}),{params:Promise.resolve({id:imageRow.id})});assert.equal(publicResult.status,200);const publicBody=await publicResult.json();assert(publicBody.asset.id);assert.equal(assets.length,1);assert(assets[0].isPublic);const repeat=await siteRoute.POST(request({websiteId:'qa-website',confirmPublic:true}),{params:Promise.resolve({id:imageRow.id})});assert.equal(repeat.status,200);assert.equal(assets.length,1);
  const turn=await engine.teamTurn({userId,role:'user',agentId:'webster',message:'Read my attached CSV and tell me the exact name and city. Do not change anything. Do not delegate.',fileIds:[csv.id]});assert(turn.tools.includes('read_file'));assert.match(turn.text,/Alex/);assert.match(turn.text,/Manila/);console.log('PASS real model read attached CSV through team engine; edited a new version; generated/read one image; copied to website media only after confirmation, retry deduplicated.');
 }
 console.log('PASS private files: format/size validation, reading/writing, ownership, altered bytes, explicit public-copy approval, unauthenticated denial.');
}
if(process.env.CHAT_FILE_SERVER==='1'){
 const server=createServer(async(req,res)=>{try{let raw='';for await(const c of req)raw+=c;const u=new URL(req.url||'/','http://localhost:3000');if(u.pathname==='/shutdown'){await cleanup();res.end('done');server.close();return;}
 const headers={...req.headers,host:'localhost:3000'} as any;delete headers['content-length'];const request=new Request(u,{method:req.method,headers,...(raw?{body:raw}:{})});let out:Response;
 if(u.pathname==='/api/ai-team/files')out=req.method==='GET'?await route.GET():await route.POST(request);
 else if(u.pathname==='/api/ai-team/conversation')out=await convRoute.GET(request);
 else if(u.pathname==='/api/ai-team/step'){const b=JSON.parse(raw);out=Response.json(await engine.teamTurn({userId,role:'user',...b}));}
 else {const m=u.pathname.match(/^\/api\/ai-team\/files\/([^/]+)(\/website)?$/);if(!m){res.writeHead(404);res.end();return;}const ctx={params:Promise.resolve({id:m[1]})};out=m[2]?await siteRoute.POST(request,ctx):req.method==='DELETE'?await itemRoute.DELETE(request,ctx):await itemRoute.GET(request,ctx);}
 res.writeHead(out.status,Object.fromEntries(out.headers));res.end(await out.text());
 }catch(e){console.error('Acceptance request failed:',(e as Error).message);res.writeHead(500,{'content-type':'application/json'});res.end(JSON.stringify({error:(e as Error).message}));}});
 server.listen(3042,'127.0.0.1',()=>console.log('Memory-only chat file API ready on 3042. Cloud files are temporary.'));
}else main().then(cleanup).catch(async e=>{console.error(e);await cleanup();process.exitCode=1;});
