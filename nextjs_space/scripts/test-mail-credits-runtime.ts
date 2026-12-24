import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/db';
import { MAIL_CREDIT_PACKAGES } from '../lib/mail/credit-catalog';
import { HANDWRITE_STATIONERY } from '../lib/postcards';
import { PLAN_LIMITS } from '../lib/plan-limits';
import { includedLeadAllowance } from '../lib/pricing';
import { runEnrichmentNow } from '../lib/enrichment/queue';
import { startOfUtcDay, nextUtcDay } from '../lib/enrichment/quota';
const base = 'http://localhost:3000';
const users: string[] = [];
let checks = 0;
const check = (v: unknown, label: string) => { assert.ok(v, label); checks++; };
class Client {
  cookies = new Map<string, string>();
  async call(path: string, options: RequestInit = {}) {
    const r = await fetch(base + path, { ...options, redirect: 'manual', headers: { origin: base, ...options.headers, cookie: [...this.cookies].map(([k,v]) => `${k}=${v}`).join('; ') } });
    for (const h of r.headers.getSetCookie()) { const part = h.split(';')[0]; const idx = part.indexOf('='); this.cookies.set(part.slice(0,idx), part.slice(idx+1)); }
    return r;
  }
  post(path: string, body: unknown) { return this.call(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
}
async function create(plan: string, credits: number) {
  const password = randomBytes(24).toString('hex');
  const u = await prisma.user.create({ data: { email: `mail-runtime-qa-${randomUUID()}@example.invalid`, password: await bcrypt.hash(password, 10), name: 'Mail QA', plan, cardCredits: credits, onboardingStage: 'completed' } });
  users.push(u.id);
  const c = new Client(); const csrf = await (await c.call('/api/auth/csrf')).json();
  const r = await c.call('/api/auth/callback/credentials', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrfToken: csrf.csrfToken, email: u.email, password, callbackUrl: '/dashboard', json: 'true' }) });
  check(r.ok && !(await r.json()).url?.includes('error='), 'Actual credentials sign-in establishes session');
  return { u, c };
}
async function main() {
  try {
    const anonymous = new Client();
    check([401, 307].includes((await anonymous.call('/api/cards/credits')).status), 'Wallet requires authentication');
    check([401, 307].includes((await anonymous.post('/api/cards/credits', {})).status), 'Checkout requires authentication');
    const f = await create('free', 8); const p = await create('pro', 2);
    let r = await f.c.call('/api/cards/credits'); const data = await r.json();
    check(r.ok && data.wallet.included === 1 && data.wallet.purchased === 8, 'Free real wallet endpoint exposes welcome and existing balance');
    check(data.checkoutReady === false, 'Missing payment config honestly blocks checkout');
    check(JSON.stringify(data.packages.map((x: any) => x.priceCents)) === JSON.stringify(MAIL_CREDIT_PACKAGES.map(p => p.priceCents)), 'API returns five exact package prices');
    check((await (await p.c.call('/api/cards/credits')).json()).wallet.included === 25, 'Pro endpoint includes quarterly allowance');
    for (const member of [f, p]) {
      const limit = PLAN_LIMITS[member.u.plan as 'free' | 'pro'].enrichmentsPerDay;
      const lead = await prisma.referralContact.create({ data: { userId: member.u.id, name: 'Allowance QA', isSample: false } });
      let quota = (await (await member.c.call('/api/referral-contacts/enrich-bulk')).json()).quota;
      check(quota.limit === limit && quota.remaining === limit, `${member.u.plan}: full daily included lead allowance`);
      check(quota.resetsAt === nextUtcDay().toISOString(), `${member.u.plan}: daily reset is midnight UTC`);
      await prisma.enrichmentRun.create({ data: { userId: member.u.id, contactId: lead.id, trigger: 'manual', status: 'done', startedAt: new Date(startOfUtcDay().getTime() - 1000) } });
      await prisma.enrichmentRun.create({ data: { userId: member.u.id, contactId: lead.id, trigger: 'manual', status: 'skipped' } });
      quota = (await (await member.c.call('/api/referral-contacts/enrich-bulk')).json()).quota;
      check(quota.used === 0, `${member.u.plan}: prior-day and skipped runs do not consume today's allowance`);
      await prisma.enrichmentRun.createMany({ data: Array.from({ length: limit }, (_, i) => ({ userId: member.u.id, contactId: lead.id, trigger: ['manual', 'bulk', 'auto'][i % 3], status: 'done', startedAt: new Date() })) });
      quota = (await (await member.c.call('/api/referral-contacts/enrich-bulk')).json()).quota;
      check(quota.used === limit && quota.remaining === 0, `${member.u.plan}: manual, bulk and automatic share the quota`);
      const denied = await Promise.all([runEnrichmentNow(member.u.id, lead.id), runEnrichmentNow(member.u.id, lead.id, 'manual', { force: true })]);
      check(denied.every(result => result.limitReached && result.runId === null), `${member.u.plan}: concurrent and forced attempts cannot exceed the cap`);
      const view = await (await member.c.call(`/api/referral-contacts/${lead.id}/enrich`)).json();
      check(view.quota.remaining === 0, `${member.u.plan}: contact-detail view shares the quota`);
      if (view.enabled) {
        check((await member.c.post(`/api/referral-contacts/${lead.id}/enrich`, { force: true })).status === 429, `${member.u.plan}: real route rejects exhausted allowance`);
        const bulk = await member.c.post('/api/referral-contacts/enrich-bulk', { contactIds: [lead.id] });
        const result = await bulk.json();
        check(bulk.ok && result.started.deferred === 1 && result.quota.remaining === 0, `${member.u.plan}: bulk waits until tomorrow instead of making paid requests`);
        const queued = await prisma.enrichmentRun.findFirstOrThrow({ where: { userId: member.u.id, status: 'queued' } });
        check(queued.startedAt === null && queued.nextAttemptAt?.toISOString() === nextUtcDay().toISOString(), `${member.u.plan}: deferred work uses next UTC allowance`);
      }
    }
    const stored = await prisma.mailCreditPurchase.create({ data: { userId: f.u.id, requestKey: randomUUID(), packageId: 'mail_5', credits: 5, amountCents: 1860 } });
    check((await (await p.c.call(`/api/cards/credits?purchase=${stored.id}`)).json()).purchases.length === 0, 'Purchase lookup is account-isolated');
    r = await f.c.post('/api/cards/credits', { packageId: 'mail_5', requestKey: randomUUID() });
    check(r.status === 503 && (await r.json()).error.includes('awaiting setup'), 'Real purchase route rejects without payment config');
    check((await prisma.user.findUniqueOrThrow({ where: { id: f.u.id } })).cardCredits === 8, 'No simulated or redirect-based credit grant');
    r = await f.c.post('/api/cards/credits', { packageId: 'premium_5', requestKey: randomUUID() });
    check(r.status === 400, 'Old packages cannot be bought');
    r = await f.c.call('/api/cards/credits', { method: 'POST', headers: { origin: 'https://example.invalid', 'Content-Type': 'application/json' }, body: JSON.stringify({ packageId: 'mail_5', requestKey: randomUUID() }) });
    check(r.status === 403, 'Cross-origin checkout blocked');
    check((await f.c.post('/api/cards/handwritten', {})).status === 410, 'Legacy simulated send cannot consume real credits');
    check((await f.c.post('/api/mail/send', { tier: 'smart' })).status === 400, 'Removed mail tier cannot bypass current system');
    await prisma.practiceProfile.create({ data: { userId: f.u.id, practiceName: 'QA', streetAddress: '100 Test Street', serviceCities: ['Portland'], states: ['OR'], officeZip: '97205' } });
    const contact = await prisma.referralContact.create({ data: { userId: f.u.id, name: 'QA recipient', address: '200 Test Street', city: 'Portland', state: 'OR', zipCode: '97205', addressStatus: 'verified', addressVerifiedAt: new Date() } });
    r = await f.c.post('/api/mail/send', { tier: 'premium', preview: true, contactIds: [contact.id], message: 'Hello, I would like to introduce our practice and connect professionally. Thank you.', stationeryId: HANDWRITE_STATIONERY[0].id, handwritingStyleId: 'qa-preview-only' });
    check(r.ok, 'Actual mail preview path accepts valid owned recipient');
    check(await prisma.mailCampaign.count({ where: { userId: f.u.id } }) === 0, 'Preview creates no order or reservation');
    check((await (await f.c.call('/api/cards/credits')).json()).wallet.included === 1, 'Preview never consumes welcome credit');
    r = await p.c.post('/api/mail/send', { tier: 'premium', preview: true, contactIds: [contact.id], message: 'Hello professional colleague.' });
    check(r.status === 400, 'Mail route cannot access another user recipient');
    check((await f.c.call('/mail-credits')).ok, 'Authenticated wallet page renders');
    const html = await (await fetch(base + '/pricing')).text();
    check(html.includes('Per diem means optional prepaid') && html.includes('$372.00') && html.includes('$18.60'), 'Public pricing renders the asterisk note and package endpoints');
    check(html.includes('25 per calendar quarter') && html.includes('Free includes one welcome'), 'Pricing reflects both plan allowances');
    const plans = await (await fetch(base + '/api/billing/plans')).json();
    check(plans.plans.every((p: any) => p.features.some((line: string) => line.includes('$3.72'))), 'Saved catalog and default catalog reflect current mail policy');
    check(plans.plans.every((p: any) => p.features.includes(includedLeadAllowance(p.entitlementTier))), 'Public catalog shows included lead allowances from the enforced plan limits');
    check(html.includes('1 per day; Pro includes 30 per day at no extra charge') && html.includes('Mail credits are separate'), 'Public pricing explains daily leads without promising guaranteed referrals or interchangeable mail credits');
    check((await f.c.call('/mail-credits?purchase=not-your-purchase')).ok, 'Forged return URL does not grant credits or error');
    check((await prisma.user.findUniqueOrThrow({ where: { id: f.u.id } })).cardCredits === 8, 'All runtime validation leaves starting purchased value intact');
    console.log(`PASS ${checks} live-runtime assertions. Password login, account isolation, preview, pricing, daily lead caps and payment-unavailable paths. No real purchase or physical mail sent.`);
  } finally { await prisma.user.deleteMany({ where: { id: { in: users }, email: { startsWith: 'mail-runtime-qa-' } } }); await prisma.$disconnect(); }
}
main().catch(e => { console.error(e instanceof Error ? e.message : 'Runtime test failed'); process.exitCode = 1; });
