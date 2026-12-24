// Rollback-only integration check for preserving an existing draft during import.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {prisma} from '../lib/db';
import {newDocument} from '../lib/visual-builder/catalog';
import {checkedDocument,mutateWebsite} from '../lib/visual-builder/revisions';
import {stable} from '../lib/visual-builder/comparison';
async function main(){
 const imported=checkedDocument(JSON.parse(readFileSync(process.argv[2],'utf8')));
 const id=`import-test-${randomUUID()}`,author={id:`test-owner-${randomUUID()}`,name:'Import test'},rollback=new Error('ROLLBACK');
 try{await prisma.$transaction(async tx=>{
  const original=checkedDocument(newDocument('Existing separate draft'));
  await mutateWebsite(tx,id,author,{action:'save',revision:0,document:original});
  const published:any=await mutateWebsite(tx,id,author,{action:'publish',confirm:true,revision:1,requestId:'publish-test'});
  const result:any=await mutateWebsite(tx,id,author,{action:'import',confirm:true,revision:1,document:imported,requestId:'import-test'});
  assert.equal(result.revision,2);
  const before=await tx.visualWebsiteRevision.findFirstOrThrow({where:{websiteId:id,reason:'Before importing current website'}});
  assert(before.protected);assert.equal(stable(before.document),stable(original));
  const saved=await tx.visualWebsite.findUniqueOrThrow({where:{id}});
  assert.equal(stable(saved.draft),stable(imported));assert.equal(stable(saved.published),stable(original));assert.equal(saved.publishedVersionId,published.publishedVersionId);
  const count=await tx.visualWebsiteRevision.count({where:{websiteId:id}});
  await mutateWebsite(tx,id,author,{action:'import',confirm:true,revision:1,document:imported,requestId:'import-test'});
  assert.equal(await tx.visualWebsiteRevision.count({where:{websiteId:id}}),count);
  let conflicted=false;try{await mutateWebsite(tx,id,author,{action:'import',confirm:true,revision:1,document:imported,requestId:'stale-import'});}catch(e:any){conflicted=e.status===409;}assert(conflicted);
  console.log('PASS protected previous draft, imported document, unchanged publication, retry idempotence and stale-revision rejection');
  throw rollback;
 },{timeout:20000});}catch(e){if(e!==rollback)throw e;}
 assert.equal(await prisma.visualWebsite.count({where:{id}}),0);console.log('PASS transaction rolled back; no member records modified');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>prisma.$disconnect());
