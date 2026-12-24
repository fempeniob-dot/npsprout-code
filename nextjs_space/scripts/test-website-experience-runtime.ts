// Disposable fixture integration test. Never reads or mutates customer accounts.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { encode } from 'next-auth/jwt';
import { prisma } from '../lib/db';
import { metricToken } from '../lib/website-metrics';
const base = 'http://localhost:3000';
const ids:string[]=[];
async function main(){
  async function account(plan:string){
    const user=await prisma.user.create({data:{email:`website-check-${randomUUID()}@example.invalid`,plan,onboardingStage:'complete',name:'Website Test Fixture'}});ids.push(user.id);
    const token=await encode({secret:process.env.NEXTAUTH_SECRET!,token:{id:user.id,email:user.email,plan,role:'user',onboardingStage:'complete'},maxAge:600});
    return {user,cookie:`next-auth.session-token=${token}; __Secure-next-auth.session-token=${token}`};
  }
  async function req(path:string,cookie:string,method='GET',body?:any){const res=await fetch(base+path,{method,headers:{cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,redirect:'manual'});let data:any;try{data=await res.json();}catch{data={};}return {status:res.status,data};}
  try{
    const owner=await account('starter'); const other=await account('free');
    assert.equal((await req('/api/website-versions','')).status,401);
    assert.equal((await req('/api/website-metrics','')).status,401);
    const draft={slug:`website-check-${randomUUID()}`,heroTitle:'A careful introduction',heroSubtitle:'An example description',aboutContent:'An example introduction provided for a disposable website test.',servicesContent:'Consultations',contactEmail:'practice@example.invalid',contactPhone:'',bookingUrl:'https://example.test/book',enabledSections:['hero','about','services','faq','contact'],faqItems:[{q:'How do I contact you?',a:'Use the contact details.'}],sectionVariants:{faq:'accordion',contact:'stacked'},primaryColor:'#493962',brandStyle:{button:'outline',corners:'soft',spacing:'airy'},seoTitle:'Example practice search title',seoDescription:'Example description',stickyBooking:true};
    let result=await req('/api/website-settings',owner.cookie,'PUT',draft);assert.equal(result.status,200,JSON.stringify(result.data));const siteId=result.data.id;
    assert.deepEqual(result.data.brandStyle,draft.brandStyle);assert.equal(result.data.stickyBooking,true);
    const version=await req('/api/website-versions',owner.cookie,'POST',{name:'First design',expectedUpdatedAt:result.data.updatedAt});assert.equal(version.status,200,JSON.stringify(version.data));const versionId=version.data.version.id;
    assert.equal((await req('/api/website-versions',other.cookie)).data.versions.length,0);
    const invalid=await req('/api/website-settings',owner.cookie,'PUT',{...draft,heroTitle:'TBD',publish:true});assert.equal(invalid.status,422);
    result=await req('/api/website-settings',owner.cookie,'PUT',{...draft,publish:true});assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.published,true);
    const liveTitle=result.data.publishedContent.heroTitle;
    result=await req('/api/website-settings',owner.cookie,'PUT',{heroTitle:'An unpublished revision'});assert.equal(result.status,200);assert.equal(result.data.publishedContent.heroTitle,liveTitle);
    assert.equal((await req('/api/website-settings',owner.cookie,'PUT',{restoreVersionId:versionId,expectedUpdatedAt:'stale'})).status,409);
    await req('/api/website-settings',other.cookie,'PUT',{...draft,slug:`website-check-${randomUUID()}`});
    assert.equal((await req('/api/website-settings',other.cookie,'PUT',{restoreVersionId:versionId})).status,404);
    result=await req('/api/website-settings',owner.cookie,'PUT',{restoreVersionId:versionId,expectedUpdatedAt:result.data.updatedAt});assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.heroTitle,draft.heroTitle);assert.equal(result.data.publishedContent.heroTitle,liveTitle);assert.equal(result.data.slug,draft.slug);
    const versions=(await req('/api/website-versions',owner.cookie)).data.versions;assert.equal(versions.length,2);assert.ok(versions.some((v:any)=>v.name==='Safety copy before restore' && v.content.heroTitle==='An unpublished revision'));
    // Rendered HTML through the real public route includes SEO, brand controls and FAQ disclosure.
    const publicRes=await fetch(`${base}/practice/${draft.slug}`);assert.equal(publicRes.status,200);const html=await publicRes.text();assert.ok(html.includes('Example practice search title'));assert.ok(html.includes('data-brand-button="outline"'));assert.ok(html.includes('data-brand-spacing="airy"'));assert.ok(html.includes('<summary'));assert.ok(html.includes('data-mobile-booking="enabled"'));
    await prisma.servicePage.create({data:{websiteSettingsId:siteId,title:'Example service',slug:'example-service',content:'A disposable example service.',published:true}});
    const serviceRes=await fetch(`${base}/practice/${draft.slug}/example-service`);assert.equal(serviceRes.status,200);const serviceHtml=await serviceRes.text();assert.ok(serviceHtml.includes('data-brand-button="outline"'));assert.ok(serviceHtml.includes('data-mobile-booking="enabled"'));assert.ok(serviceHtml.includes('Example service'));
    const token=metricToken(siteId)!;
    async function collect(event:string,extraHeaders:Record<string,string>={},suppliedToken=token){return fetch(base+'/api/website-metrics/collect',{method:'POST',headers:{'Content-Type':'application/json',origin:base,'User-Agent':'Website Integration Test',...extraHeaders},body:JSON.stringify({token:suppliedToken,event})});}
    for(const event of ['views','booking','phone','contact']) assert.equal((await collect(event)).status,204);
    assert.equal((await collect('views',{dnt:'1'})).status,204);
    assert.equal((await collect('views',{},'bad')).status,400);
    assert.equal((await collect('views',{origin:'https://unrelated.example'})).status,403);
    const metrics=await req('/api/website-metrics?days=7',owner.cookie);assert.equal(metrics.status,200);assert.deepEqual(metrics.data.totals,{views:1,booking:1,phone:1,contact:1});assert.equal(metrics.data.daily.length,7);
    assert.deepEqual((await req('/api/website-metrics',other.cookie)).data.totals,{views:0,booking:0,phone:0,contact:0});
    // Paid controls stay gated on the free account.
    assert.equal((await req('/api/website-settings',other.cookie,'PUT',{designStyle:'premium-aurora'})).status,403);
    assert.equal((await req('/api/website-edit-ai',other.cookie,'POST',{instruction:'Shorten the headline',current:draft})).status,403);
    if (process.env.SKIP_AI_CHECK !== '1') { const ai=await req('/api/website-edit-ai',owner.cookie,'POST',{instruction:'Rewrite only the headline in a calmer, shorter way. Keep it welcoming without adding any facts.',current:{...draft,tone:'calm'}});assert.equal(ai.status,200,JSON.stringify(ai.data));assert.ok(ai.data.changes && Array.isArray(ai.data.warnings));assert.equal((await req('/api/website-settings',owner.cookie)).data.heroTitle,draft.heroTitle); }
    console.log(`AI roundtrip: ${process.env.SKIP_AI_CHECK === '1' ? 'skipped this run' : 'passed without saving'}`);
    console.log('PASS: homepage and service-page public rendering; authenticated settings persistence; named versions; safe restore and backup; cross-account isolation; stale restore refusal; publish checks; live/draft separation; public HTML/SEO/FAQ/mobile action; actual activity aggregation; privacy signals; tampered token/origin refusal; free-plan gates.');
  }finally{
    for(const id of ids) await prisma.user.delete({where:{id}});
    await prisma.$disconnect();
    console.log('Disposable test records removed. Customer records were not changed.');
  }
}
main().catch(error=>{console.error(error instanceof Error ? error.message : 'Integration test failed');process.exitCode=1;});
