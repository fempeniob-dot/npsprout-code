import assert from 'node:assert/strict';
import { encode } from 'next-auth/jwt';
import { prisma } from '../lib/db';
const base = 'http://localhost:3000'; // Abacus AI Agent VM only.
async function main() {
  const admin = await prisma.user.findFirst({ where: { role: 'admin' }, select: { id:true,email:true,role:true,plan:true } });
  const member = await prisma.user.findFirst({ where: { role: 'user' }, select: { id:true,email:true,role:true,plan:true } });
  assert(admin && member, 'Read-only HTTP tests require existing admin/member accounts');
  const secret = process.env.NEXTAUTH_SECRET;
  assert(secret, 'Auth secret must be configured');
  async function cookie(user: NonNullable<typeof admin>, role = user.role) {
    const token = await encode({ secret:secret!, maxAge:120, token: { id:user.id,sub:user.id,email:user.email,role,plan:user.plan,onboardingStage:'completed',signupSource:'direct' } });
    return `next-auth.session-token=${token}; __Secure-next-auth.session-token=${token}`;
  }
  const adminCookie = await cookie(admin);
  const memberCookie = await cookie(member,'admin'); // forged role cannot override the database gate.
  async function call(path:string, cookies?:string, body?:unknown) {
    return fetch(base+path,{redirect:'manual',method:body?'POST':'GET',headers:{...(cookies?{Cookie:cookies}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  }
  const unauth = await call('/api/content-studio'); assert([401,307].includes(unauth.status)); console.log('PASS runtime unauthenticated studio access denied');
  const denied = await call('/api/content-studio',memberCookie); assert.equal(denied.status,403); console.log('PASS runtime member denied even with admin-role token');
  const allowed = await call('/api/content-studio',adminCookie); assert.equal(allowed.status,200); const data=await allowed.json(); assert(Array.isArray(data.items)); assert(data.facts); console.log('PASS runtime admin studio repository read');
  const invalid = await call('/api/content-studio',adminCookie,{action:'create',draft:{title:'test',body:'test',channel:'facebook',status:'posted'}}); assert.equal(invalid.status,400); console.log('PASS runtime create rejects status injection');
  const invalidGeneration = await call('/api/content-studio/generate',adminCookie,{requestId:crypto.randomUUID(),topic:'Sleep',channel:'facebook',count:6}); assert.equal(invalidGeneration.status,400); console.log('PASS runtime generation rejects excessive batch before AI call');
  const missing = await call('/api/content-studio/history?id=not-an-owned-draft',adminCookie); assert.equal(missing.status,404); console.log('PASS runtime history denies unknown/foreign record');
  const legacy = await fetch(base+'/api/content-calendar',{method:'PUT',headers:{Cookie:adminCookie,'Content-Type':'application/json'},body:JSON.stringify({id:'not-an-owned-draft',userId:member.id,status:'posted'})}); assert.equal(legacy.status,400); console.log('PASS runtime legacy calendar rejects ownership injection');
  const specs=await call('/api/social-content/generate',adminCookie); assert.equal(specs.status,200); const platformData=await specs.json(); assert(platformData.platforms.some((p:{value:string})=>p.value==='x')); console.log('PASS runtime legacy social platform contract retains X');
  const networkDenied=await call('/api/admin/content-network/networks',memberCookie); assert.equal(networkDenied.status,403); console.log('PASS runtime member denied Content Network access');
  const networkAllowed=await call('/api/admin/content-network/networks',adminCookie); assert.equal(networkAllowed.status,200); const networks=await networkAllowed.json(); assert(networks.networks.every((n:{nextPublication:unknown})=>n.nextPublication===null)); console.log('PASS runtime Network planning dates do not claim queued publishing');
  const publish=await fetch(base+'/api/admin/content-network/campaigns/no-fixture/drafts/facebook',{method:'PATCH',headers:{Cookie:adminCookie,'Content-Type':'application/json'},body:JSON.stringify({action:'publish',publishedUrl:'https://www.facebook.com/example/posts/1'})}); assert.equal(publish.status,409); const blocked=await publish.json(); assert.equal(blocked.blocked,true); assert.equal(blocked.providerConfirmed,false); console.log('PASS runtime outbound publishing rejected; pasted URL never confirms provider delivery');
  console.log('RESULT 11 runtime HTTP checks passed; no account, draft or calendar data written.');
}
main().catch(e=>{console.error(e instanceof Error ? e.message : 'HTTP test failed');process.exitCode=1;}).finally(()=>prisma.$disconnect());
