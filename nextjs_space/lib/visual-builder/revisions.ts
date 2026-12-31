import {createHash} from 'crypto';
import type {Prisma,VisualWebsite} from '@prisma/client';
import {prisma} from '@/lib/db';
import {BuilderError} from './server';
import {validateDocument} from './render';
import {clone,type WebsiteDocument} from './types';
import {stable,structure} from './comparison';
import {MissingParts,markLive,markOffline,missingParts} from '@/lib/website-workspace/publishing';
type Tx=Prisma.TransactionClient;
export type Author={id:string;name?:string|null};
const hash=(d:unknown)=>createHash('sha256').update(stable(d)).digest('hex');
const CHECKED_MAX=8,checkedCache=new Map<string,WebsiteDocument>();
export function checkedDocument(raw:unknown):WebsiteDocument{
 if(raw&&typeof raw==='object'&&!Array.isArray(raw)){
  const key=hash(raw),hit=checkedCache.get(key);
  if(hit){checkedCache.delete(key);checkedCache.set(key,hit);return clone(hit);}
  try{const doc=validateDocument(raw);checkedCache.set(key,doc);while(checkedCache.size>CHECKED_MAX)checkedCache.delete(checkedCache.keys().next().value!);return clone(doc);}catch(e){throw new BuilderError((e as Error).message,422);}
 }
 try{return validateDocument(raw);}catch(e){throw new BuilderError((e as Error).message,422);}
}
export const assetReferences=(d:unknown)=>Array.from(new Set([...JSON.stringify(d).matchAll(/\/api\/visual-media\/([a-zA-Z0-9_-]+)/g)].map(m=>m[1])));
export const revisionFields={id:true,name:true,notes:true,type:true,reason:true,protected:true,authorName:true,revision:true,createdAt:true} as const;
export const settingsOf=(s:VisualWebsite)=>({minutes:s.snapshotMinutes,structure:s.snapshotStructure,ai:s.snapshotAI});
const label=(name:string)=>`${name} · ${new Date().toISOString().replace('T',' ').slice(0,19)} UTC`;
export async function snapshot(tx:Tx,site:VisualWebsite,author:Author,document:WebsiteDocument,opts:{type:string;reason:string;name?:string;notes?:string;requestId?:string;protected?:boolean;dedupe?:boolean}){
 const contentHash=hash(document);
 if(opts.dedupe){const last=await tx.visualWebsiteRevision.findFirst({where:{websiteId:site.id},orderBy:[{createdAt:'desc'},{id:'desc'}]});if(last?.contentHash===contentHash)return last;}
 return tx.visualWebsiteRevision.create({data:{websiteId:site.id,document:document as any,contentHash,assetIds:assetReferences(document),revision:site.revision,name:opts.name?.trim().slice(0,160)||label(opts.reason),notes:opts.notes?.slice(0,4000)||'',type:opts.type,reason:opts.reason,protected:opts.protected??opts.type!=='manual',authorId:author.id,authorName:author.name||'Website owner',requestId:opts.requestId}});
}
/** Row locks serialize saves, restoration, publishing and history-management operations. */
export async function lockWebsite(tx:Tx,id:string,userId:string){
 await tx.$queryRaw`SELECT id FROM "VisualWebsite" WHERE id=${id} AND "userId"=${userId} FOR UPDATE`;
 const s=await tx.visualWebsite.findFirst({where:{id,userId}});if(!s)throw new BuilderError('Save a draft first.',404);return s;
}
export async function ensureHistory(tx:Tx,site:VisualWebsite,author:Author){
 const exists=await tx.visualWebsiteRevision.findFirst({where:{websiteId:site.id},select:{id:true}});
 if(!exists)await snapshot(tx,site,author,checkedDocument(site.draft),{type:'automatic',reason:'Initial recovery snapshot'});
 if(site.published&&site.publishedRevision&&!site.publishedVersionId){
  const v=await snapshot(tx,{...site,revision:site.publishedRevision},author,checkedDocument(site.published),{type:'published',reason:'Published version'});
  site=await tx.visualWebsite.update({where:{id:site.id},data:{publishedVersionId:v.id}});
 }
 return site;
}
function checkRevision(site:VisualWebsite,b:any){if(!Number.isInteger(b.revision)||b.revision!==site.revision)throw new BuilderError('This draft changed in another session. Your local work is retained. Preserve it as a recovery version before loading the latest draft.',409);}
/** Exported transaction body is also exercised by isolated rollback-only integration tests. */
export async function mutateWebsite(tx:Tx,id:string,author:Author,b:any){
 const incoming=b.document?checkedDocument(b.document):null;
 if(b.action==='save'&&b.revision===0&&incoming)await tx.visualWebsite.createMany({data:[{id,userId:author.id,draft:incoming as any,revision:0}],skipDuplicates:true});
 let site=await ensureHistory(tx,await lockWebsite(tx,id,author.id),author);
 if(b.requestId){if(typeof b.requestId!=='string'||b.requestId.length>100)throw new BuilderError('Invalid request identifier.');const done=await tx.visualWebsiteRevision.findUnique({where:{websiteId_requestId:{websiteId:id,requestId:b.requestId}}});if(done)return {ok:true,revision:site.revision,versionId:done.id,document:site.draft,publishedRevision:site.publishedRevision,publishedVersionId:site.publishedVersionId};}
 if(b.action==='recovery'){
  if(!incoming)throw new BuilderError('A recovery document is required.');
  const v=await snapshot(tx,site,author,incoming,{type:'automatic',reason:'Recovered local work',requestId:b.requestId});
  return {ok:true,versionId:v.id,revision:site.revision,document:site.draft};
 }
 if(b.action==='save'){
  if(!incoming)throw new BuilderError('A document is required.');
  // A timed-out response may have already committed this exact document. Safe to acknowledge, never overwrite.
  if(b.revision!==site.revision&&hash(incoming)===hash(checkedDocument(site.draft)))return {ok:true,revision:site.revision};
 }
 checkRevision(site,b);
 if(b.action==='save'){
  const previous=checkedDocument(site.draft),document=incoming!;
  if(hash(previous)===hash(document)&&site.revision>0)return {ok:true,revision:site.revision};
  if(site.snapshotStructure&&structure(previous)!==structure(document))await snapshot(tx,site,author,previous,{type:'automatic',reason:'Before structural changes',dedupe:true});
  site=await tx.visualWebsite.update({where:{id},data:{draft:document as any,revision:{increment:1}}});
  const latest=await tx.visualWebsiteRevision.findFirst({where:{websiteId:id},orderBy:[{createdAt:'desc'},{id:'desc'}],select:{createdAt:true,contentHash:true}});
  if(!latest||Date.now()-latest.createdAt.getTime()>=site.snapshotMinutes*60000)await snapshot(tx,site,author,document,{type:'automatic',reason:'Automatic snapshot',dedupe:true});
  return {ok:true,revision:site.revision};
 }
 if(b.action==='snapshot'){
  const reason=b.kind==='ai'?'Before AI changes':b.kind==='periodic'?'Automatic snapshot':'Manual save';
  if(b.kind==='ai'&&!site.snapshotAI)return {ok:true,revision:site.revision};
  if(b.kind==='periodic'){
   const latest=await tx.visualWebsiteRevision.findFirst({where:{websiteId:id},orderBy:[{createdAt:'desc'},{id:'desc'}],select:{createdAt:true}});
   if(latest&&Date.now()-latest.createdAt.getTime()<site.snapshotMinutes*60000)return {ok:true,revision:site.revision};
  }
  const v=await snapshot(tx,site,author,checkedDocument(site.draft),{type:b.kind==='ai'||b.kind==='periodic'?'automatic':'manual',reason,name:b.name,notes:b.notes,requestId:b.requestId,dedupe:b.kind==='periodic'||b.dedupe===true});
  return {ok:true,revision:site.revision,versionId:v.id};
 }
 if(b.action==='import'){
  if(b.confirm!==true||!incoming?.sourceDesign)throw new BuilderError('Confirm importing the current website first.');
  await snapshot(tx,site,author,checkedDocument(site.draft),{type:'automatic',reason:'Before importing current website'});
  site=await tx.visualWebsite.update({where:{id},data:{draft:incoming as any,revision:{increment:1}}});
  const imported=await snapshot(tx,site,author,incoming,{type:'automatic',reason:'Imported current website',requestId:b.requestId});
  return {ok:true,revision:site.revision,document:incoming,versionId:imported.id};
 }
 if(b.action==='restore'){
  if(b.confirm!==true)throw new BuilderError('Confirm restoration first.');
  const v=await tx.visualWebsiteRevision.findFirst({where:{id:String(b.versionId),websiteId:id}});if(!v)throw new BuilderError('Version not found.',404);
  const document=checkedDocument(v.document);
  await snapshot(tx,site,author,checkedDocument(site.draft),{type:'automatic',reason:'Before restoration'});
  if(incoming&&hash(incoming)!==hash(checkedDocument(site.draft)))await snapshot(tx,site,author,incoming,{type:'automatic',reason:'Unsaved work before restoration'});
  site=await tx.visualWebsite.update({where:{id},data:{draft:document as any,revision:{increment:1}}});
  const restored=await snapshot(tx,site,author,document,{type:'restore',reason:'Restored version',name:`Restored: ${v.name}`,notes:`Restored from ${v.id}. The previous draft is preserved in recovery history.`,requestId:b.requestId});
  return {ok:true,revision:site.revision,document,versionId:restored.id};
 }
 if(b.action==='publish'||b.action==='unpublish'){
  if(b.confirm!==true)throw new BuilderError('Confirm this publishing action first.');
  const doc=checkedDocument(site.draft);
  if(b.action==='publish'){
   const errors:string[]=[];if(!doc.name.trim())errors.push('Add a website name.');for(const p of doc.project.pages.filter(p=>p.visible!==false))if(!p.frames[0].component.components?.length)errors.push(`${p.name}: add content before publishing.`);
   if(errors.length)throw new BuilderError(errors.join(' '),422);
   const missing=await missingParts(tx,site,doc);if(missing.length)throw new MissingParts(missing);
   const at=new Date(),v=await snapshot(tx,site,author,doc,{type:'published',reason:'Published version',requestId:b.requestId});
   await tx.visualWebsite.update({where:{id},data:{published:doc as any,publishedRevision:site.revision,publishedAt:at,publishedVersionId:v.id}});
   await markLive(tx,site,doc,at);
   return {ok:true,publishedRevision:site.revision,publishedVersionId:v.id,revision:site.revision};
  }
  await tx.visualWebsite.update({where:{id},data:{publishedRevision:null,publishedAt:null,publishedVersionId:null}});
  await markOffline(tx,site);
  return {ok:true,publishedRevision:null,publishedVersionId:null,revision:site.revision};
 }
 if(b.action==='settings'){
  if(!Number.isInteger(b.minutes)||b.minutes<1||b.minutes>60||typeof b.structure!=='boolean'||typeof b.ai!=='boolean')throw new BuilderError('Choose a snapshot interval between 1 and 60 minutes.');
  site=await tx.visualWebsite.update({where:{id},data:{snapshotMinutes:b.minutes,snapshotStructure:b.structure,snapshotAI:b.ai}});return {ok:true,settings:settingsOf(site)};
 }
 if(b.action==='rename'||b.action==='delete'){
  const v=await tx.visualWebsiteRevision.findFirst({where:{id:String(b.versionId),websiteId:id}});if(!v)throw new BuilderError('Version not found.',404);
  if(b.action==='delete'){
   if(b.confirm!==true)throw new BuilderError('Confirm deletion first.');
   if(v.protected||v.type!=='manual'||site.publishedVersionId===v.id)throw new BuilderError('Published and recovery versions cannot be deleted.',403);
   await tx.visualWebsiteRevision.delete({where:{id:v.id}});
  }else{if(typeof b.name!=='string'||!b.name.trim())throw new BuilderError('Enter a version name.');await tx.visualWebsiteRevision.update({where:{id:v.id},data:{name:b.name.trim().slice(0,160),notes:String(b.notes||'').slice(0,4000)}});}
  return {ok:true};
 }
 throw new BuilderError('Unknown action.');
}
export async function runMutation(id:string,author:Author,body:any){return prisma.$transaction(tx=>mutateWebsite(tx,id,author,body),{maxWait:5000,timeout:15000});}
