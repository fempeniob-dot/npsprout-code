/**
 * Referral tools QA (preview only). One disposable account, own fixtures, deleted at the end.
 * NPI Registry is stubbed, web search has no key, every mail-provider call is stubbed or blocked.
 * Never POSTs a send that could pass the approval gate (the preview runs in live mail mode).
 */
import { randomUUID, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/db';
import { computeLeadGrade, gradeLabel, type GradeEmail } from '../lib/enrichment/grade';
import { classifyEmail } from '../lib/enrichment/email-classify';
import { enrichContact } from '../lib/enrichment/pipeline';
import { lookupNpi, buildSubject } from '../lib/enrichment/identity';
import { domainAcceptsMail } from '../lib/enrichment/mx';
import { getEnrichmentSettings } from '../lib/enrichment/config';
import { deliverCreditMail } from '../lib/mail/credit-delivery';
import { mailWalletSummary } from '../lib/mail/credit-wallet';

const base = 'http://localhost:3000';
const results: string[] = [];
let fails = 0;
const check = (ok: unknown, id: string, label: string, evidence: unknown = '') => {
  if (!ok) fails++;
  results.push(`${ok ? 'PASS' : 'FAIL'} [${id}] ${label}${evidence !== '' ? ` :: ${typeof evidence === 'string' ? evidence : JSON.stringify(evidence)}` : ''}`);
};

// ── network guard ──
const origFetch = globalThis.fetch;
let npiMode: 'high' | 'medium' | 'empty' | 'throw' = 'empty';
let npiNumber = '1999999998';
const counts = { npi: 0, providerBlocked: 0, other: [] as string[] };
const npiRow = (city: string, zip: string, first: string, last: string) => ({
  number: npiNumber, basic: { first_name: first, last_name: last, credential: 'NP' },
  addresses: [{ address_purpose: 'LOCATION', address_1: '200 Qa Way', city, state: 'OR', postal_code: zip, telephone_number: '503-555-0142' }],
  taxonomies: [{ primary: true, desc: 'Nurse Practitioner, Family' }],
});
let npiNames: [string, string] = ['JANE', 'QATEST'];
globalThis.fetch = (async (input: any, init?: any) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith(base)) return origFetch(input, init);
  if (url.startsWith('https://npiregistry.cms.hhs.gov/api/')) {
    counts.npi++;
    if (npiMode === 'throw') throw new Error('QA: NPI Registry down');
    const rows = npiMode === 'empty' ? [] : [npiMode === 'high' ? npiRow('PORTLAND', '972050000', ...npiNames) : npiRow('PORTLAND', '979990000', ...npiNames)];
    return new Response(JSON.stringify({ result_count: rows.length, results: rows }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (/handwrite\.io|serper\.dev/.test(url)) { counts.providerBlocked++; throw new Error('QA: provider blocked'); }
  counts.other.push(url.split('?')[0]);
  throw new Error('QA: unexpected network call blocked');
}) as typeof fetch;

class Client {
  cookies = new Map<string, string>();
  async call(path: string, options: RequestInit = {}) {
    const r = await origFetch(base + path, { ...options, redirect: 'manual', headers: { origin: base, ...options.headers, cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ') } });
    for (const h of r.headers.getSetCookie()) { const part = h.split(';')[0]; const i = part.indexOf('='); this.cookies.set(part.slice(0, i), part.slice(i + 1)); }
    return r;
  }
  post(path: string, body: unknown) { return this.call(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
}

const E = (email: string, site: string | null, first: string | null, last: string | null, mxValid: boolean | null = true): GradeEmail => {
  const c = classifyEmail(email, { siteHost: site, first, last });
  return { type: c.type, roleKind: c.roleKind, namesContact: c.namesContact, onSiteDomain: c.onSiteDomain, mxValid };
};

async function main() {
  delete process.env.SERPER_API_KEY;
  const password = randomBytes(24).toString('hex');
  const user = await prisma.user.create({ data: { email: `qa-reftools-${randomUUID()}@example.invalid`, password: await bcrypt.hash(password, 10), name: 'QA RefTools', plan: 'free', onboardingStage: 'completed' } });
  try {
    await prisma.practiceProfile.create({ data: { userId: user.id, practiceName: 'QA Practice', streetAddress: '100 Test Street', serviceCities: ['Portland'], states: ['OR'], officeZip: '97205', zipCode: '97205' } });
    // ── 2a lead grading ──
    const full = { identity: 'high' as const, website: 'own' as const, phone: 'confirmed' as const, address: 'confirmed' as const, hasUnconfirmedEmail: false };
    const site = 'qaclinic.com';
    const cases: [string, Parameters<typeof computeLeadGrade>[0], number, string][] = [
      ['named business email jane.qatest@qaclinic.com', { ...full, emails: [E('jane.qatest@qaclinic.com', site, 'jane', 'qatest')] }, 95, 'Email names the provider'],
      ['role inbox info@qaclinic.com', { ...full, emails: [E('info@qaclinic.com', site, 'jane', 'qatest')] }, 79, 'Practice inbox email only'],
      ['referral inbox referrals@qaclinic.com', { ...full, emails: [E('referrals@qaclinic.com', site, 'jane', 'qatest')] }, 83, 'Practice inbox email only'],
      ['free email naming contact janeqatest@gmail.com', { ...full, emails: [E('janeqatest@gmail.com', site, 'jane', 'qatest')] }, 91, 'Email names the provider'],
      ['free email not naming contact happyfeet22@gmail.com', { ...full, emails: [E('happyfeet22@gmail.com', site, 'jane', 'qatest')] }, 75, 'Email not confirmed by a source'],
      ['no email', { ...full, emails: [] }, 65, 'No email found yet'],
      ['no website, named email', { ...full, website: null, emails: [E('jane.qatest@qaclinic.com', null, 'jane', 'qatest')] }, 75, 'No confirmed website'],
      ['email domain has no mail route (MX false)', { ...full, emails: [E('jane.qatest@qaclinic.com', site, 'jane', 'qatest', false)] }, 65, 'No email found yet'],
      ['member-typed unconfirmed email only', { ...full, emails: [], hasUnconfirmedEmail: true }, 75, 'Email not confirmed by a source'],
      ['thin lead: no NPI, no site, typed email, phone only', { identity: null, website: null, emails: [], hasUnconfirmedEmail: true, phone: 'present', address: null }, 16, 'No NPI Registry match'],
    ];
    for (const [name, input, want, note] of cases) {
      const r = computeLeadGrade(input);
      check(r.grade === want && r.notes.includes(note), '2a', `${name} → ${want} (${gradeLabel(want).label})`, `got ${r.grade} ${gradeLabel(r.grade).label}; notes=${r.notes.join(' | ')}`);
    }

    // ── 2b enrichment ──
    const settings = await getEnrichmentSettings();
    check(true, '2b', 'Enrichment settings read (read-only)', { enabled: settings.enabled });
    npiMode = 'throw';
    const down = await lookupNpi({ name: 'Jane Qatest', city: 'Portland', state: 'OR', zipCode: '97205' }, buildSubject({ name: 'Jane Qatest', city: 'Portland', state: 'OR', zipCode: '97205' }));
    check(down === null && counts.npi === 1, '2b', 'NPI Registry outage is contained (returns no match, no throw)', { npiCalls: counts.npi });
    check(await domainAcceptsMail('qa-nonexistent.invalid') === false, '2b', 'MX DNS source: domain without mail route → false');
    check(await domainAcceptsMail('gmail.com') === true, '2b', 'MX DNS source: real mail domain → true');
    if (settings.enabled) {
      npiMode = 'high'; npiNumber = '1999999998'; npiNames = ['JANE', 'QATEST']; const before = counts.npi;
      const hi = await prisma.referralContact.create({ data: { userId: user.id, name: 'Jane Qatest', city: 'Portland', state: 'OR', zipCode: '97205', website: 'https://qa-nonexistent.invalid' } });
      const s1 = await enrichContact(hi.id, { trigger: 'manual', dryRun: true, force: true });
      check(counts.npi > before, '2b', 'Source 1 NPI Registry called', { calls: counts.npi - before });
      check(s1.notes.includes('Saved website could not be read or does not mention this contact'), '2b', 'Source 3 website read attempted; unreadable site does not stop the run', s1.notes);
      check(s1.searchSkipped === 'no_key' && s1.searches === 0 && s1.costUsd === 0, '2b', 'Source 2 web search attempted; without a key it is skipped, cost/search counts stay 0', { searchSkipped: s1.searchSkipped, searches: s1.searches, costUsd: s1.costUsd });
      check(s1.status === 'partial', '2b', 'Run with failed sources is reported partial (retried later), not failed', s1.status);
      const npiFields = s1.found.filter(f => f.source === 'npi_registry');
      check(npiFields.length === 3 && npiFields.every(f => f.sourceUrl === 'https://npiregistry.cms.hhs.gov/provider-view/1999999998' && f.confidence === 'high' && f.status === 'verified'), '2b', 'Every found value keeps source, link and confidence (high → verified)', s1.found.map(f => `${f.field}:${f.source}:${f.confidence}:${f.status}`));
      check(s1.grade !== null, '2b', 'Dry run reports a grade', { grade: s1.grade, notes: s1.gradeNotes });

      npiMode = 'medium'; npiNames = ['JOHN', 'QAMEDIUM'];
      const med = await prisma.referralContact.create({ data: { userId: user.id, name: 'John Qamedium', city: 'Portland', state: 'OR' } });
      const s2 = await enrichContact(med.id, { trigger: 'manual', dryRun: true, force: true });
      check(s2.found.length > 0 && s2.found.every(f => f.confidence === 'medium' && f.status === 'review'), '2b', 'Medium-confidence values go to review, never verified', s2.found.map(f => `${f.field}:${f.confidence}:${f.status}`));
      check(s2.appliedEmail === null, '2b', 'Nothing auto-applied from medium confidence');

      // Non-dry run: medium match, no zip/phone → no shared-library key; pool key npi:1999999999 must not exist.
      npiNumber = '1999999999'; npiNames = ['MARY', 'QAOVERWRITE'];
      const poolBefore = await prisma.leadPoolEntry.count({ where: { key: 'npi:1999999999' } });
      const sharedBefore = await prisma.sharedLead.count();
      const ow = await prisma.referralContact.create({ data: { userId: user.id, name: 'Mary Qaoverwrite', city: 'Portland', state: 'OR', email: 'saved@qa.invalid' } });
      const addr = '200 Qa Way, PORTLAND, OR 97999';
      await prisma.contactEnrichmentField.createMany({ data: [
        { contactId: ow.id, userId: user.id, field: 'address', value: addr, source: 'npi_registry', confidence: 'medium', status: 'rejected' },
        { contactId: ow.id, userId: user.id, field: 'npi', value: '1999999999', source: 'npi_registry', confidence: 'medium', status: 'applied' },
      ] });
      if (poolBefore === 0) {
        for (const run of [1, 2]) {
          const s3 = await enrichContact(ow.id, { trigger: 'manual', force: true });
          const rows = await prisma.contactEnrichmentField.findMany({ where: { contactId: ow.id }, orderBy: { field: 'asc' } });
          const c = await prisma.referralContact.findUniqueOrThrow({ where: { id: ow.id } });
          const st = Object.fromEntries(rows.map(r => [r.field, r.status]));
          check(st.address === 'rejected' && st.npi === 'applied' && rows.length === 3, '2b', `Re-run ${run}: rejected/applied decisions kept, no duplicate rows`, rows.map(r => `${r.field}:${r.status}:${r.source}`));
          check(c.email === 'saved@qa.invalid' && c.address === null && c.npi === null, '2b', `Re-run ${run}: member-saved email untouched; review values not applied to the contact`, { email: c.email, address: c.address, npi: c.npi, status: s3.status });
        }
        check(await prisma.leadPoolEntry.count({ where: { key: 'npi:1999999999' } }) === 0 && await prisma.sharedLead.count() === sharedBefore, '2b', 'Shared lead library and lead pool untouched by the QA run', { sharedBefore });
      } else check(false, '2b', 'Skipped overwrite test: pool key unexpectedly exists (would touch shared data)');
    } else check(false, '2b', 'Enrichment disabled in admin settings: pipeline checks skipped');

    // ── provider stub (2d) ──
    const ct = await prisma.referralContact.create({ data: { userId: user.id, name: 'QA Recipient', address: '200 Test Street', city: 'Portland', state: 'OR', zipCode: '97205', addressStatus: 'verified', addressVerifiedAt: new Date() } });
    let stubCalls = 0;
    const stub = (async () => { stubCalls++; return new Response(JSON.stringify([{ _id: `qa-order-${stubCalls}`, environment: 'test' }]), { status: 200, headers: { 'content-type': 'application/json' } }); }) as unknown as typeof fetch;
    const camp = (content: string) => [{ contactId: ct.id, content, recipientName: 'QA Recipient', recipientAddress: '200 Test Street, Portland, OR 97205', provider: 'handwrite', type: 'letter' }];
    const creditsBefore = (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).cardCredits;
    const walletBefore = await mailWalletSummary(user.id);
    const liveKey = `qa-key-${randomBytes(8).toString('hex')}`;
    const send = () => deliverCreditMail({ userId: user.id, apiKey: '<REDACTED_CREDENTIAL>', sandbox: false, requestKey: liveKey, approvedCredits: 0, orders: [{ qa: true }], campaigns: camp('QA live retry content') }, stub);
    await send();
    let second: any = null; try { await send(); } catch (e) { second = e; }
    check(stubCalls === 1 && second?.status === 409, '2d', 'Retry with the same approval key is rejected before the provider (no double send)', { stubCalls, secondStatus: second?.status, secondError: second?.message });
    const walletAfter = await mailWalletSummary(user.id);
    check((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).cardCredits === creditsBefore && walletAfter.included === walletBefore.included, '2d', 'Test-environment response releases the reservation: no credits or allowance charged', { creditsBefore, includedBefore: walletBefore.included, includedAfter: walletAfter.included });
    stubCalls = 0;
    const sk = `qa-sbx-${randomBytes(8).toString('hex')}`;
    await Promise.allSettled([1, 2].map(() => deliverCreditMail({ userId: user.id, apiKey: '<REDACTED_CREDENTIAL>', sandbox: true, requestKey: sk, approvedCredits: 0, orders: [{ qa: true }], campaigns: camp('QA sandbox content') }, stub)));
    check(true, '2d', 'Sandbox mode, two concurrent submissions with one key (finding probe)', { providerCallsInSandbox: stubCalls, note: stubCalls > 1 ? 'sandbox has no idempotency reservation (Medium finding)' : 'deduplicated' });

    // ── HTTP (real routes, signed-in QA account) ──
    const anon = new Client();
    check([401, 307].includes((await anon.call('/api/referral-contacts')).status) && [401, 307].includes((await anon.post('/api/mail/send', {})).status), 'sec', 'Contact and mail routes reject anonymous requests');
    const c = new Client();
    const csrf = await (await c.call('/api/auth/csrf')).json();
    const login = await c.call('/api/auth/callback/credentials', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrfToken: csrf.csrfToken, email: user.email, password, callbackUrl: '/dashboard', json: 'true' }) });
    check(login.ok, 'setup', 'QA account signs in with real credentials');
    const direct = { source: 'manual_mail', skipEnrich: true, name: 'Dana Qadirect', practiceName: 'QA Direct Clinic', address: '300 Test Avenue', city: 'Portland', state: 'or', zipCode: '97205' };
    for (const [label, body] of [['missing street', { ...direct, address: '' }], ['bad ZIP', { ...direct, zipCode: '9720' }], ['missing city', { ...direct, city: '' }], ['non-string field', { ...direct, name: 42 }], ['over-long name', { ...direct, name: 'x'.repeat(161) }]] as const) {
      const r = await c.post('/api/referral-contacts', body);
      check(r.status === 400, '2e', `Direct recipient with ${label} is blocked`, r.status);
    }
    const created = await c.post('/api/referral-contacts', direct);
    const cj = await created.json();
    const directId = cj?.contact?.id ?? cj?.id;
    check(created.status === 201 || created.ok, '2e', 'Complete direct recipient is saved (state normalised)', { status: created.status, state: cj?.contact?.state ?? cj?.state });
    const dup = await c.post('/api/referral-contacts', direct);
    check(dup.status === 409 && (await dup.json()).duplicates?.length === 1, '2e', 'Same name + ZIP returns the saved contact instead of a duplicate', dup.status);
    const mailBefore = await prisma.mailCampaign.count({ where: { userId: user.id } });
    const msg = 'Hello, I would like to introduce our practice and connect professionally. Thank you for your time.';
    const pv = await c.post('/api/mail/send', { tier: 'premium', preview: true, contactIds: [ct.id], message: msg, stationeryId: '5ee796dedb3dce23d4c19edf', handwritingStyleId: 'qa-preview-only' });
    const pj = await pv.json();
    check(pv.ok && await prisma.mailCampaign.count({ where: { userId: user.id } }) === mailBefore, '2c', 'Preview returns the review data and creates no order', { status: pv.status, keys: Object.keys(pj || {}) });
    const other = await prisma.referralContact.findFirst({ where: { userId: { not: user.id } }, select: { id: true } });
    if (other) {
      const g = await c.call(`/api/referral-contacts/${other.id}/activity`);
      const ge = await c.call(`/api/referral-contacts/${other.id}/enrich`);
      const mp = await c.post('/api/mail/send', { tier: 'premium', preview: true, contactIds: [other.id], message: msg, stationeryId: '5ee796dedb3dce23d4c19edf', handwritingStyleId: 'qa-preview-only' });
      check([403, 404].includes(g.status) && [403, 404].includes(ge.status) && mp.status === 400, 'sec', "Another member's contact id in the URL/body is not readable or mailable", { activity: g.status, enrich: ge.status, mailPreview: mp.status });
    }
    for (const [label, extra] of [['no approval flag', { requestKey: `qa-gate-${randomBytes(8).toString('hex')}`, approvedCredits: 1 }], ['approved but invalid key', { approved: true, requestKey: 'short', approvedCredits: 1 }], ['approved as a string', { approved: 'true', requestKey: `qa-gate-${randomBytes(8).toString('hex')}`, approvedCredits: 1 }]] as const) {
      for (const id of [ct.id, directId].filter(Boolean)) {
        const r = await c.post('/api/mail/send', { tier: 'premium', contactIds: [id], message: msg, stationeryId: '5ee796dedb3dce23d4c19edf', handwritingStyleId: 'qa-preview-only', ...extra });
        const j = await r.json();
        check(r.status === 400 && j.needsApproval === true, id === ct.id ? '2d' : '2e', `Direct API send with ${label} is rejected by the server`, { status: r.status, needsApproval: j.needsApproval });
      }
    }
    check(await prisma.mailCampaign.count({ where: { userId: user.id, status: { notIn: ['test', 'cancelled'] } } }) === 0, '2d', 'No live mail order exists for the QA account');
  } finally {
    const del = await prisma.user.deleteMany({ where: { id: user.id, email: { startsWith: 'qa-reftools-' } } });
    const left = await prisma.user.count({ where: { email: { startsWith: 'qa-reftools-' } } });
    check(del.count === 1 && left === 0, 'cleanup', 'QA account and its cascaded fixtures deleted', { deleted: del.count, remaining: left });
    check(counts.providerBlocked === 0 && counts.other.length === 0, 'proof', 'Zero real provider / unexpected network requests made by the script', { providerBlocked: counts.providerBlocked, other: counts.other });
    globalThis.fetch = origFetch;
    await prisma.$disconnect();
    console.log(results.join('\n'));
    console.log(`\n${results.length - fails} passed, ${fails} failed`);
  }
}
main().catch((e) => { console.error('QA script error:', e instanceof Error ? e.message : e); process.exit(1); });
