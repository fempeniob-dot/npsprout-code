// Isolated account fixtures only. No paid generation, messages or customer writes.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { encode } from 'next-auth/jwt';
import { prisma } from '../lib/db';
import { REFERENCE_DESIGNS } from '../lib/website-reference-designs';
import { parseArchitecture, visiblePages } from '../lib/website-architecture';
const base='http://localhost:3000', ids:string[]=[];let checks=0;
function equal(actual:any,expected:any,message:string){assert.equal(actual,expected,message);checks++;}
function ok(value:any,message:string){assert.ok(value,message);checks++;}
async function account(){const user=await prisma.user.create({data:{email:`architecture-${randomUUID()}@example.invalid`,plan:'pro',onboardingStage:'complete',name:'Architecture Fixture'}});ids.push(user.id);const token=await encode({secret:process.env.NEXTAUTH_SECRET!,token:{id:user.id,email:user.email,plan:'pro',role:'user',onboardingStage:'complete'},maxAge:1800});return {user,cookie:`next-auth.session-token=${token}; __Secure-next-auth.session-token=${token}`};}
async function req(path:string,cookie='',method='GET',body?:any){const res=await fetch(base+path,{method,headers:{cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,redirect:'manual'});const data=await res.json().catch(()=>({}));return {status:res.status,data};}
async function html(path:string,status=200){const res=await fetch(base+path);equal(res.status,status,path);return res.text();}
async function main(){try{
 ok([401,307].includes((await req('/api/website-settings')).status),'Unauthenticated settings blocked or redirected to sign-in');
 ok([401,307].includes((await req('/api/website-settings','','PUT',{siteArchitecture:{}})).status),'Unauthenticated writes blocked or redirected to sign-in');
 const owner=await account();const other=await account();let saved:any;
 for(const d of REFERENCE_DESIGNS){
  const draft=await req('/api/website-draft',owner.cookie,'POST',{mode:'wizard',practiceName:'Architecture Fixture Practice',providerName:'Architecture Fixture',conditions:['Anxiety','ADHD'],states:['FL'],city:'Orlando',template:{designStyle:`premium-${d.id}`,primaryColor:d.color,fontPairing:d.font,enabledSections:d.sections}});
  equal(draft.status,200,JSON.stringify(draft.data));saved=draft.data.settings;ok(parseArchitecture(saved.siteArchitecture),'Wizard stores valid architecture');equal(saved.designStyle,`premium-${d.id}`,'Selected premium design saved');
 }
 const doc=saved.siteArchitecture;const path=`/practice/${saved.slug}`;
 equal((await fetch(base+path+'/about')).status,404,'Unpublished site unavailable');
 let result=await req('/api/website-settings',owner.cookie,'PUT',{publish:true});equal(result.status,200,JSON.stringify(result.data));saved=result.data;
 for(const p of visiblePages(doc)){
  const text=await html(path+(p.slug?'/'+p.slug:''));ok(text.includes(`data-website-page="${p.slug||'home'}"`),`Correct page body for ${p.title}`);
  if(p.slug)ok(text.includes(`<title>${p.seoTitle.replace(/&/g,'&amp;')}`),`Page SEO for ${p.title}`);
 }
 const version=await req('/api/website-versions',owner.cookie,'POST',{name:'Multi-page baseline',expectedUpdatedAt:saved.updatedAt});equal(version.status,200,JSON.stringify(version.data));
 const changed=structuredClone(doc);changed.pages.find((p:any)=>p.id==='about').headline='UNPUBLISHED-ARCHITECTURE-HEADLINE';
 result=await req('/api/website-settings',owner.cookie,'PUT',{siteArchitecture:changed});equal(result.status,200,'Draft page edit saved');saved=result.data;
 ok(!(await html(path+'/about')).includes('UNPUBLISHED-ARCHITECTURE-HEADLINE'),'Public response excludes draft page text');
 equal((await req('/api/website-settings',other.cookie)).data,null,'Cross-account reads isolated');
 equal((await req('/api/website-settings',other.cookie,'PUT',{restoreVersionId:version.data.version.id})).status,409,'Cannot restore without own draft');
 const hidden=structuredClone(changed);hidden.pages.find((p:any)=>p.id==='services').enabled=false;
 result=await req('/api/website-settings',owner.cookie,'PUT',{siteArchitecture:hidden,publish:true});equal(result.status,200,JSON.stringify(result.data));saved=result.data;
 ok(!saved.publishedContent.siteArchitecture.pages.some((p:any)=>p.id==='services'||p.parentId==='services'),'Hidden pages excluded from public snapshot');
 await html(path+'/services',404);for(const p of doc.pages.filter((p:any)=>p.parentId==='services'))await html(path+'/'+p.slug,404);
 ok((await html(path+'/about')).includes('UNPUBLISHED-ARCHITECTURE-HEADLINE'),'Explicit publication applies page edits');
 const restored=await req('/api/website-settings',owner.cookie,'PUT',{restoreVersionId:version.data.version.id,expectedUpdatedAt:saved.updatedAt});equal(restored.status,200,JSON.stringify(restored.data));equal(restored.data.siteArchitecture.pages.find((p:any)=>p.id==='about').headline,doc.pages.find((p:any)=>p.id==='about').headline,'Version restore includes page copy');
 ok((await html(path+'/about')).includes('UNPUBLISHED-ARCHITECTURE-HEADLINE'),'Restore does not publish');
 const duplicate={...doc,pages:[...doc.pages,doc.pages[1]]};equal((await req('/api/website-settings',owner.cookie,'PUT',{siteArchitecture:duplicate})).status,400,'Duplicate page addresses rejected');
 const invalid=structuredClone(doc);invalid.pages.find((p:any)=>p.id==='about').blocks=[];equal((await req('/api/website-settings',owner.cookie,'PUT',{siteArchitecture:invalid,publish:true})).status,422,'Empty pages block publishing');
 await prisma.servicePage.create({data:{websiteSettingsId:saved.id,title:'Legacy linked service',slug:'legacy-service',content:'Existing service copy retained.',published:true}});
 ok((await html(path+'/legacy-service')).includes('Existing service copy retained.'),'Legacy service route retained');
 const colliding=structuredClone(doc);colliding.pages.find((p:any)=>p.id==='about').slug='legacy-service';equal((await req('/api/website-settings',owner.cookie,'PUT',{siteArchitecture:colliding})).status,400,'Legacy slug collision rejected');
 const legacy=await req('/api/website-settings',other.cookie,'PUT',{slug:`legacy-${randomUUID()}`,heroTitle:'Legacy site remains intact',contactEmail:'fixture@example.invalid',publish:true});equal(legacy.status,200,JSON.stringify(legacy.data));
 const legacyUpdated=await req('/api/website-settings',other.cookie,'PUT',{siteArchitecture:doc});equal(legacyUpdated.status,200,'Adding architecture creates draft only');
 await html(`/practice/${legacy.data.slug}/about`,404);ok(!(await html(`/practice/${legacy.data.slug}`)).includes('Website navigation'),'Legacy homepage unchanged before publish');
 console.log(`PASS: ${checks} runtime assertions; all five design wizard saves, all generated public routes/SEO, publication, draft isolation, hide/restore, legacy URLs, validation and account isolation. No paid APIs used.`);
 }finally{for(const id of ids)await prisma.user.delete({where:{id}});await prisma.$disconnect();console.log('Only disposable fixture accounts removed; customer records were not modified.');}}
main().catch(e=>{console.error(e instanceof Error?e.message:'Runtime test failed');process.exitCode=1;});
