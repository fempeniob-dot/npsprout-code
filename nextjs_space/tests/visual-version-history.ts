// Real persistence and renderer tests; every fixture rolls back. No member data is modified.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {prisma} from '../lib/db';
import {newDocument,section} from '../lib/visual-builder/catalog';
import {clone} from '../lib/visual-builder/types';
import {mutateWebsite,checkedDocument,assetReferences} from '../lib/visual-builder/revisions';
import {renderDocument} from '../lib/visual-builder/render';
import {compareDocuments,stable} from '../lib/visual-builder/comparison';
let checks=0;
function check(value:unknown,message:string){assert.ok(value,message);checks++;console.log('PASS '+message);}
async function main(){
 const id=`revision-test-${randomUUID()}`,author={id:`revision-owner-${randomUUID()}`,name:'Isolated version test'};const rollback=new Error('ROLLBACK_FIXTURE');
 try{await prisma.$transaction(async tx=>{
  const a=checkedDocument(newDocument('Original website'));a.project.pages[0].seoTitle='Original SEO';a.context.business='Verified fixture';a.tokens.primary='#123456';
  (a.project.pages[0].frames[0].component.components as any[]).push({type:'image',tagName:'img',attributes:{src:'/api/visual-media/isolated-fixture',alt:'Fixture'}});
  a.project.styles.push({selectors:[{name:'fixture',type:2}],mediaText:'(max-width: 767px)',style:{'font-size':'19px'}});
  let r:any=await mutateWebsite(tx,id,author,{action:'save',revision:0,document:a});check(r.revision===1,'initial autosave persists the full document');
  const manual:any=await mutateWebsite(tx,id,author,{action:'snapshot',kind:'manual',revision:1,name:'Initial Website Design',notes:'Milestone notes',requestId:'manual-1'});
  const again:any=await mutateWebsite(tx,id,author,{action:'snapshot',kind:'manual',revision:1,name:'Initial Website Design',requestId:'manual-1'});check(manual.versionId===again.versionId,'manual save is idempotent after a lost response');
  const first=await tx.visualWebsiteRevision.findUniqueOrThrow({where:{id:manual.versionId}});check(first.authorName===author.name&&first.notes==='Milestone notes'&&first.type==='manual','version author, name, notes and type persist');
  check(first.assetIds.includes('isolated-fixture'),'media references are indexed for historical deletion protection');
  const pub:any=await mutateWebsite(tx,id,author,{action:'publish',revision:1,confirm:true,requestId:'publish-1'});check(!!pub.publishedVersionId,'publication creates an identifiable protected snapshot');
  const b=clone(a);b.name='Redesigned';b.tokens.primary='#654321';b.project.pages[0].seoTitle='Updated SEO';b.project.pages.push({id:'about',name:'About',slug:'about',visible:true,frames:[{component:{type:'wrapper',components:[section('About')]}}]});b.project.styles[0].style={'font-size':'24px'};
  r=await mutateWebsite(tx,id,author,{action:'save',revision:1,document:b});check(r.revision===2,'subsequent autosave increments the working revision');
  const saved=await tx.visualWebsite.findUniqueOrThrow({where:{id}});check(stable(checkedDocument(saved.published))===stable(checkedDocument(a))&&saved.publishedVersionId===pub.publishedVersionId,'draft edits leave the live document and published marker unchanged');
  check(stable((await tx.visualWebsiteRevision.findUniqueOrThrow({where:{id:manual.versionId}})).document)===stable(checkedDocument(a)),'autosave never overwrites a manual snapshot');
  let conflict=false;try{await mutateWebsite(tx,id,author,{action:'save',revision:1,document:a});}catch(e:any){conflict=e.status===409;}check(conflict,'stale concurrent save is rejected rather than overwriting another session');
  const retried:any=await mutateWebsite(tx,id,author,{action:'save',revision:1,document:b});check(retried.revision===2,'lost autosave response can be acknowledged without duplicate revision');
  const local=clone(b);local.name='Unsaved local text';
  const restored:any=await mutateWebsite(tx,id,author,{action:'restore',revision:2,document:local,versionId:manual.versionId,confirm:true,requestId:'restore-1'});
  check(restored.revision===3&&stable(restored.document)===stable(checkedDocument(a)),'restoration recovers complete pages, content, tokens, SEO, media and responsive styles');
  const history=await tx.visualWebsiteRevision.findMany({where:{websiteId:id}});
  check(history.some(v=>v.reason==='Before restoration'&&stable(v.document)===stable(checkedDocument(b))),'restoration preserves the previous server draft');
  const recovery=history.find(v=>v.reason==='Unsaved work before restoration');check(recovery&&stable(recovery.document)===stable(checkedDocument(local)),'restoration also preserves unsaved editor changes');
  check(history.some(v=>v.type==='restore'&&v.id===restored.versionId),'restoration creates a new history entry');
  const afterRestore=await tx.visualWebsite.findUniqueOrThrow({where:{id}});check(afterRestore.publishedVersionId===pub.publishedVersionId,'restoration does not publish');
  const countBefore=history.length;await mutateWebsite(tx,id,author,{action:'restore',revision:2,document:local,versionId:manual.versionId,confirm:true,requestId:'restore-1'});check(await tx.visualWebsiteRevision.count({where:{websiteId:id}})===countBefore,'restore retry does not repeat recovery snapshots');
  const undone:any=await mutateWebsite(tx,id,author,{action:'restore',revision:3,versionId:recovery!.id,confirm:true,requestId:'undo-restore'});check(undone.document.name===local.name,'a restoration can be undone by restoring its recovery snapshot');
  let protectedDelete=false;try{await mutateWebsite(tx,id,author,{action:'delete',revision:4,versionId:pub.publishedVersionId,confirm:true});}catch(e:any){protectedDelete=e.status===403;}check(protectedDelete,'published versions cannot be deleted');
  let protectedRecovery=false;try{await mutateWebsite(tx,id,author,{action:'delete',revision:4,versionId:recovery!.id,confirm:true});}catch(e:any){protectedRecovery=e.status===403;}check(protectedRecovery,'system recovery versions cannot be deleted');
  await mutateWebsite(tx,id,author,{action:'rename',revision:4,versionId:manual.versionId,name:'Approved design',notes:'Updated note'});const renamed=await tx.visualWebsiteRevision.findUniqueOrThrow({where:{id:manual.versionId}});check(renamed.name==='Approved design'&&renamed.notes==='Updated note'&&stable(renamed.document)===stable(first.document),'rename and notes leave snapshot bytes unchanged');
  await mutateWebsite(tx,id,author,{action:'delete',revision:4,versionId:manual.versionId,confirm:true});check(!(await tx.visualWebsiteRevision.findUnique({where:{id:manual.versionId}})),'unprotected manual versions can be explicitly deleted');
  const beforeAI:any=await mutateWebsite(tx,id,author,{action:'snapshot',kind:'ai',revision:4,requestId:'ai-1'});check(!!beforeAI.versionId,'approved AI operations can preserve a pre-change snapshot');
  await mutateWebsite(tx,id,author,{action:'settings',revision:4,minutes:1,structure:true,ai:false});const settings=await tx.visualWebsite.findUniqueOrThrow({where:{id}});check(settings.snapshotMinutes===1&&!settings.snapshotAI,'snapshot triggers and interval persist');
  const disabled:any=await mutateWebsite(tx,id,author,{action:'snapshot',kind:'ai',revision:4});check(!disabled.versionId,'disabled optional AI trigger does not create a snapshot');
  // Age only this transaction's fixtures to exercise interval logic without waiting.
  await tx.visualWebsiteRevision.updateMany({where:{websiteId:id},data:{createdAt:new Date('2020-01-01T00:00:00Z')}});
  const beforePeriodic=await tx.visualWebsiteRevision.count({where:{websiteId:id}});await mutateWebsite(tx,id,author,{action:'snapshot',kind:'periodic',revision:4});const unchangedCount=await tx.visualWebsiteRevision.count({where:{websiteId:id}});check(unchangedCount===beforePeriodic,'unchanged documents do not create redundant periodic snapshots');
  const c=clone(local);c.name='New content after interval';await mutateWebsite(tx,id,author,{action:'save',revision:4,document:c});check(await tx.visualWebsiteRevision.count({where:{websiteId:id,reason:'Automatic snapshot'}})>0,'changed documents create interval snapshots');
  const differences=compareDocuments(a,b);check(differences.some(c=>c.category==='Pages')&&differences.some(c=>c.category==='Styling')&&differences.some(c=>c.category==='Responsive'),'comparison reports page, styling and responsive changes');
  const withoutSection=clone(a);(withoutSection.project.pages[0].frames[0].component.components as any[]).shift();check(compareDocuments(a,withoutSection).some(c=>c.category==='Removed sections'),'comparison detects removed sections');
  const html=renderDocument(checkedDocument(b),'about','fixture',true);check(html.includes('Preview only')&&html.includes('max-width: 767px'),'historical renderer supports full-page content and responsive rules without submitting forms');
  const branch:any=await mutateWebsite(tx,id,author,{action:'recovery',document:a,requestId:'offline-copy'});check(branch.versionId&&(await tx.visualWebsite.findUniqueOrThrow({where:{id}})).revision===5,'offline/conflicting work is persisted without replacing the working draft');
  let denied=false;try{await mutateWebsite(tx,id,{id:'other-owner'},{action:'restore',revision:5,versionId:branch.versionId,confirm:true});}catch(e:any){denied=e.status===404;}check(denied,'cross-owner mutations are rejected');
  let invalid=false;try{await mutateWebsite(tx,id,author,{action:'save',revision:5,document:{version:1,project:{pages:[]}}});}catch(e:any){invalid=e.status===422;}check(invalid&&(await tx.visualWebsite.findUniqueOrThrow({where:{id}})).revision===5,'invalid documents cannot corrupt the draft');
  check(assetReferences(a).length===1,'asset references deduplicate correctly');
  throw rollback;
 },{timeout:25000,maxWait:5000});}catch(e){if(e!==rollback)throw e;}
 check(!(await prisma.visualWebsite.findUnique({where:{id}})),'all test data rolled back; existing member sites unchanged');console.log(`${checks} persistence checks passed.`);
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>prisma.$disconnect());
