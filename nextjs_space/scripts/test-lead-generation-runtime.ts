// Local preview smoke test. Uses an existing admin (TEST_ADMIN_EMAIL) and ephemeral in-memory
// sessions. Never prints or persists tokens, passwords, or database credentials.
import assert from 'node:assert/strict';
import { encode } from 'next-auth/jwt';
import { prisma } from '../lib/db';

const base = 'http://127.0.0.1:3000';
async function main() {
  const email = process.env.TEST_ADMIN_EMAIL;
  assert(email, 'Set TEST_ADMIN_EMAIL to an existing staff admin in a test database.');
  const admin = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true, role: true, name: true, plan: true, onboardingStage: true } });
  assert(admin?.role === 'admin', 'An existing admin is required; no account will be created or modified.');
  assert(process.env.NEXTAUTH_SECRET, 'Auth configuration is required.');
  async function session(user: { id: string; email: string; role: string; name: string | null; plan: string }) {
    const value = await encode({ secret: process.env.NEXTAUTH_SECRET!, maxAge: 120, token: { ...user, sub: user.id, onboardingStage: 'completed' } });
    return { Cookie: `next-auth.session-token=${value}; __Secure-next-auth.session-token=${value}` };
  }
  const headers = await session(admin);
  let checks = 0;
  async function get(route: string, auth = true) { return fetch(base + route, { headers: auth ? headers : {}, redirect: 'manual' }); }
  async function post(body: unknown) { const r = await fetch(base + '/api/admin/lead-generation', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body), redirect: 'manual' }); return { response: r, data: await r.json() }; }
  const unauth = await get('/api/admin/lead-generation', false);
  assert([401, 403, 302, 307].includes(unauth.status)); checks++;
  const user = await prisma.user.findFirst({ where: { role: 'user' }, select: { id: true, email: true, role: true, name: true, plan: true } });
  if (user) { const r = await fetch(base + '/api/admin/lead-generation', { headers: await session(user), redirect: 'manual' }); assert.equal(r.status, 403); checks++; }
  const page = await get('/admin/lead-generation'); assert.equal(page.status, 200); const html = await page.text(); assert(html.includes('Lead generation')); checks++;
  const initial = await get('/api/admin/lead-generation'); assert.equal(initial.status, 200); const config = await initial.json(); checks++;
  const invalid = await post({ action: 'search', filters: { state: 'XX' } }); assert.equal(invalid.response.status, 400); checks++;
  const health = await post({ action: 'health' }); assert.equal(health.response.status, 200); assert.equal(health.data.capabilities.mode, 'same_server'); assert.equal(health.data.capabilities.websites, true); assert.equal(health.data.capabilities.mailboxVerification, false); checks++;
  const consentGate = await post({ action: 'maps', id: 'not-a-real-prospect' }); assert.equal(consentGate.response.status, 400); assert.match(consentGate.data.error, /Confirm use/); checks++;
  const noConsent = await post({ action: 'website', id: 'not-a-real-prospect', website: 'https://example.com', confirmed: false }); assert.equal(noConsent.response.status, 400); checks++;
  const filters = { state: 'TX', city: 'Austin', postalCode: '78701', entityType: 'NPI-1', source: 'cms', skip: 0 };
  const search = await post({ action: 'search', filters }); assert.equal(search.response.status, 200, search.data.error); assert(search.data.saved > 0); checks++;
  const saved = await prisma.leadGenProspect.findMany({ where: { state: 'TX', city: 'AUSTIN', postalCode: '78701' }, select: { npi: true, taxonomy: true } });
  assert(saved.length > 0); assert(saved.every(r => r.taxonomy === '363LP0808X')); checks++;
  const listed = await get('/api/admin/lead-generation?state=TX&page=1'); const listedData = await listed.json(); assert(listedData.prospects.some((p: any) => saved.some(r => r.npi === p.npi))); checks++;
  const exportResponse = await get('/api/admin/lead-generation/export?state=TX&page=1'); assert.equal(exportResponse.status, 200); assert(exportResponse.headers.get('content-disposition')?.startsWith('attachment;')); assert((await exportResponse.text()).includes('Verified emails')); checks++;
  // Check the rate guard; wait once for its documented window before the
  // idempotency check. No retries are made for provider failures.
  const firstCount = await prisma.leadGenProspect.count();
  let again = await post({ action: 'search', filters });
  if (again.response.status === 429) {
    checks++; // The server correctly enforced its admission rate limit.
    await new Promise(resolve => setTimeout(resolve, 3100));
    again = await post({ action: 'search', filters });
  }
  assert.equal(again.response.status, 200, again.data.error);
  assert.equal(await prisma.leadGenProspect.count(), firstCount); checks++;
  console.log(JSON.stringify({ runtimeChecksPassed: checks, authenticatedSearchSaved: search.data.saved, duplicateSearchCreatedExtraRows: false, csvDownload: 'passed', sameServerCapabilities: health.data.capabilities.mode, paidMapsLookupNotInvoked: true, source: 'CMS actual registry', location: 'Austin TX 78701' }));
}
main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
