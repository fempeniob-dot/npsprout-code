import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
const testRequire = createRequire(__filename);

// Real act route → planner → preparation → confirmation → outreach send engine →
// renderer → history. Only DB/auth and external providers are isolated. No live mail.
// LIVE_AVA_MODEL=1 additionally exercises the real planner/drafter on fictional data.
type Row = Record<string, any>;
const liveModels = process.env.LIVE_AVA_MODEL === '1';
process.env.NEXTAUTH_URL = 'https://ava-test.example';
process.env.NOTIF_ID_REFERRAL_OUTREACH_EMAIL ||= 'test-notification';
process.env.ABACUSAI_API_KEY ||= 'test-only';
const loader = Module as unknown as { _load: (id: string, ...args: any[]) => any };
const originalLoad = loader._load;
const nativeFetch = global.fetch;
let sessionId: string | null = 'u1';
let pending: Row[] = [], emails: Row[] = [], runs: Row[] = [], activities: Row[] = [], replies: Row[] = [];
let serial = 0, transportCalls = 0, modelCalls = 0, sandbox = false, suppressed = false, providerOk = true, forceCap = false, draftFailure = false;
const user: Row = { id: 'u1', email: 'owner@example.com', name: 'Alex Example', role: 'user', plan: 'pro', outreachPreference: null,
  practiceProfile: { practiceName: 'Example Practice', certifications: [], specialties: ['Adult psychiatry'], streetAddress: '100 Example Street', serviceCities: ['Austin'], states: ['TX'], officeZip: '78701', insurances: [] }, websiteSettings: null };
const baseContact = { userId: 'u1', name: 'Dr. Jane Smith', email: 'jane@example.com', practiceName: 'Example Clinic', practiceType: 'primary_care', specialty: 'Family medicine', city: 'Austin', zipCode: '78701', stage: 'to_contact', isSample: false };
let contacts: Row[] = [];
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]: [string, any]) => {
    if (key === 'OR') return value.some((v: Row) => matches(row, v));
    if (key === 'AND') return value.every((v: Row) => matches(row, v));
    if (value === null || typeof value !== 'object' || value instanceof Date) return row[key] === value;
    const r = row[key]; const str = value.mode === 'insensitive' ? String(r || '').toLowerCase() : String(r || '');
    if ('in' in value && !value.in.includes(r)) return false;
    if ('notIn' in value && value.notIn.includes(r)) return false;
    if ('not' in value && value.not === r) return false;
    if ('equals' in value && str !== (value.mode === 'insensitive' ? value.equals.toLowerCase() : value.equals)) return false;
    if ('contains' in value && !str.includes(value.mode === 'insensitive' ? value.contains.toLowerCase() : value.contains)) return false;
    if ('startsWith' in value && !str.startsWith(value.startsWith)) return false;
    if ('gt' in value && !(r > value.gt)) return false;
    if ('gte' in value && !(r >= value.gte)) return false;
    return true;
  });
}
function collection(get: () => Row[]) {
  return {
    findUnique: async ({ where }: any) => get().find(r => matches(r, where)) || null,
    findFirst: async ({ where }: any) => [...get()].reverse().find(r => matches(r, where)) || null,
    findMany: async ({ where, take }: any) => get().filter(r => matches(r, where)).slice(0, take || 100),
    create: async ({ data }: any) => { const r = { id: `row-${++serial}`, createdAt: new Date(), consumedAt: null, ...data }; get().push(r); return r; },
    update: async ({ where, data }: any) => { const r = get().find(r => matches(r, where)); assert(r); Object.assign(r, data); return r; },
    updateMany: async ({ where, data }: any) => { const rows = get().filter(r => matches(r, where)); rows.forEach(r => Object.assign(r, data)); return { count: rows.length }; },
    count: async ({ where }: any) => get().filter(r => matches(r, where)).length,
  };
}
const emailDb = collection(() => emails);
// The real table stores "not opted out" as null.
const createEmail = emailDb.create; emailDb.create = ({ data }: any) => createEmail({ data: { unsubscribedAt: null, isTest: false, ...data } });
const db: any = {
  user: { findUnique: async ({ where }: any) => where.id === 'u1' || where.email === user.email ? user : where.id === 'u2' ? { ...user, id: 'u2', email: 'second@example.com' } : null },
  referralContact: collection(() => contacts), avaPendingAction: collection(() => pending), avaRun: collection(() => runs),
  outreachEmail: { ...emailDb, count: async (args: any) => forceCap ? 100000 : emailDb.count(args) }, contactActivity: collection(() => activities), outreachReply: collection(() => replies),
  adminConfig: { findUnique: async () => ({ value: sandbox }) }, emailSuppression: { findFirst: async () => suppressed ? { id: 'suppression' } : null },
  contactEnrichmentField: { findFirst: async () => null },
  $queryRaw: async () => [{ id: 'u1' }],
};
db.$transaction = async (fn: any) => fn(db);
const stubs: Record<string, any> = {
  '@/auth': { auth: async () => sessionId ? { user: { id: sessionId, email: user.email } } : null },
  '@/lib/db': { prisma: db },
  '@/lib/support/shared': { allowMessage: () => true, cleanBody: (s: any, n: number) => typeof s === 'string' ? s.trim().slice(0, n) : '' },
  '@/lib/outreach-mailbox/provision': { resolveSendingDomainForUser: async () => ({ ok: false, reason: 'no_mailbox' }) },
  '@/lib/outreach/reply-address': { replyToFor: async () => user.email },
  '@/lib/coref/verify': { verifyEmailForSend: async () => ({ ok: true }) },
};
loader._load = function (id, ...args) { return id in stubs ? stubs[id] : originalLoad.call(this, id, ...args); };
const route = testRequire('../app/api/support/act/route');
const registry = testRequire('../lib/support/ava-actions/registry');
loader._load = originalLoad;
let plannerParams: Row = { recipient: 'Dr. Smith', instruction: 'Introduce my practice and ask about professional referrals.' };
let plannerTool = 'email.prepare';
global.fetch = async (url: any, init?: any) => {
  if (String(url).includes('/chat/completions')) {
    modelCalls++;
    if (liveModels) return nativeFetch(url, init);
    const payload = JSON.parse(init.body);
    const planner = payload.messages[0].content.startsWith('You are Sprout');
    if (!planner && draftFailure) return new Response('unavailable', { status: 503 });
    return Response.json({ choices: [{ message: { content: JSON.stringify(planner ? { reply: '', steps: [{ tool: plannerTool, params: plannerParams }] } : { subject: 'Professional introduction', body: 'Hello Dr. Smith,\n\nI would like to introduce Example Practice and discuss professional referrals. Would you be open to a brief conversation?' }) } }] });
  }
  if (String(url).endsWith('/sendNotificationEmail')) {
    transportCalls++;
    const payload = JSON.parse(init.body);
    assert.equal(payload.recipient_email, sandbox ? user.email : baseContact.email);
    assert(payload.subject.includes('Professional') || liveModels);
    assert(payload.body.includes('/u/'), 'real unsubscribe link added by shared renderer');
    return Response.json({ success: providerOk, message: providerOk ? '' : 'Test transport rejection' });
  }
  throw new Error(`Unexpected network request: ${String(url).split('?')[0]}`);
};
async function post(body: Row) {
  const res = await route.POST(new Request('https://ava-test.example/api/support/act', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
  return { status: res.status, ...(await res.json()) };
}
function reset() {
  pending = []; emails = []; runs = []; activities = []; replies = []; contacts = [{ ...baseContact, id: 'c1' }, { ...baseContact, id: 'other', userId: 'u2' }];
  transportCalls = 0; sandbox = false; suppressed = false; providerOk = true; forceCap = false; draftFailure = false; sessionId = 'u1';
  plannerTool = 'email.prepare'; plannerParams = { recipient: 'Dr. Smith', instruction: 'Introduce my practice and ask about professional referrals.' };
}
async function draft() { return post({ message: 'Email Dr. Smith introducing my practice and asking about professional referrals.' }); }
async function main() {
  reset();
  if (liveModels) {
    let r = await draft(); assert.equal(r.cards?.[0]?.kind, 'confirm', JSON.stringify(r));
    const old = r.cards[0].pendingId;
    r = await post({ message: 'Make it shorter.' }); assert.equal(r.cards?.[0]?.kind, 'confirm', JSON.stringify(r));
    assert.notEqual(old, r.cards[0].pendingId); assert.equal((await post({ confirm: old })).cards[0].status, 'skipped');
    r = await post({ cancel: r.cards[0].pendingId }); assert.equal(r.cards[0].status, 'cancelled');
    assert.equal(transportCalls, 0);
    console.log('ava-email: live planner + draft + revision + cancellation passed; fictional data, no outgoing email. Model calls:', modelCalls);
    return;
  }
  sessionId = null; assert.equal((await draft()).status, 401); sessionId = 'u1';
  assert(registry.looksLikeTask('I want to email Dr. Smith'));
  assert(!registry.toolListForPrompt('member').includes('- email.send'));
  let r = await draft(); assert.equal(r.cards[0].kind, 'confirm'); assert.match(r.cards[0].summary, /From:.*Alex Example/); assert.match(r.cards[0].summary, /To:.*jane@example.com/); assert(!r.cards[0].summary.includes('PMHNP-BC')); assert.equal(transportCalls, 0);
  let id = r.cards[0].pendingId;
  sessionId = 'u2'; assert.equal((await post({ confirm: id })).cards[0].status, 'failed'); sessionId = 'u1';
  // Concurrent confirmations pass the real runner atomic claim; the engine records one send.
  const outcomes = await Promise.all([post({ confirm: id }), post({ confirm: id })]);
  assert(outcomes.some(x => x.cards[0].status === 'done'), JSON.stringify(outcomes)); assert(outcomes.some(x => x.cards[0].status === 'skipped'));
  assert.equal(transportCalls, 1); assert.equal(emails.length, 1); assert.equal(emails[0].status, 'sent'); assert.equal(activities.length, 1); assert.equal(contacts[0].stage, 'contacted');
  assert.equal((await post({ confirm: id })).cards[0].status, 'skipped');
  reset(); r = await draft(); id = r.cards[0].pendingId;
  plannerParams = { instruction: 'Make it shorter' }; r = await post({ message: 'Make it shorter' }); assert.equal(r.cards[0].kind, 'confirm'); assert.notEqual(r.cards[0].pendingId, id); assert.equal((await post({ confirm: id })).cards[0].status, 'skipped');
  assert.equal((await post({ cancel: r.cards[0].pendingId })).cards[0].status, 'cancelled'); assert.equal(transportCalls, 0);
  reset(); r = await draft(); pending.find(p => p.id === r.cards[0].pendingId)!.expiresAt = new Date(0); assert.equal((await post({ confirm: r.cards[0].pendingId })).cards[0].status, 'cancelled'); assert.equal(transportCalls, 0);
  reset(); contacts.push({ ...baseContact, id: 'c2', name: 'Dr. John Smith', email: 'john@example.com' }); r = await draft(); assert.equal(r.cards[0].kind, 'ask'); assert.equal(r.cards[0].options.length, 2); assert(!r.cards[0].options.join(' ').includes('other'));
  plannerParams = { contactId: 'c1', instruction: 'Use saved contact c1' }; r = await post({ message: 'Use saved contact c1' }); assert.equal(r.cards[0].kind, 'confirm');
  reset(); plannerParams = { contactId: 'other', instruction: 'Send to this contact' }; r = await draft(); assert.equal(r.cards[0].kind, 'ask'); assert.equal(transportCalls, 0);
  reset(); contacts[0].email = null; assert.equal((await draft()).cards[0].kind, 'ask'); assert.equal(transportCalls, 0);
  reset(); r = await draft(); contacts[0].email = 'changed@example.com'; assert.equal((await post({ confirm: r.cards[0].pendingId })).cards[0].status, 'failed'); assert.equal(transportCalls, 0);
  reset(); r = await draft(); sandbox = true; assert.equal((await post({ confirm: r.cards[0].pendingId })).cards[0].status, 'failed'); assert.equal(transportCalls, 0);
  reset(); sandbox = true; r = await draft(); assert.match(r.cards[0].summary, /SANDBOX/); assert.equal((await post({ confirm: r.cards[0].pendingId })).cards[0].status, 'done'); assert.equal(emails[0].status, 'test'); assert.equal(contacts[0].stage, 'to_contact');
  reset(); r = await draft(); suppressed = true; assert.equal((await post({ confirm: r.cards[0].pendingId })).cards[0].status, 'skipped'); assert.equal(transportCalls, 0);
  // Opting out by reply, or with the link in an earlier email, counts for the partner, also after the saved address changed.
  reset(); replies = [{ id: 'reply-1', contactId: 'c1', intent: 'opt_out', source: 'inbound', outreachEmail: { isTest: false } }]; r = await draft(); if (r.cards[0].kind === 'confirm') r = await post({ confirm: r.cards[0].pendingId }); assert.notEqual(r.cards[0].status, 'done', JSON.stringify(r)); assert.equal(transportCalls, 0);
  reset(); emails = [{ id: 'old', contactId: 'c1', recipientEmail: 'old@example.com', status: 'sent', sentAt: new Date(0), unsubscribedAt: new Date(0), isTest: false }]; r = await draft(); if (r.cards[0].kind === 'confirm') r = await post({ confirm: r.cards[0].pendingId }); assert.notEqual(r.cards[0].status, 'done', JSON.stringify(r)); assert.equal(transportCalls, 0);
  reset(); r = await draft(); forceCap = true; assert.equal((await post({ confirm: r.cards[0].pendingId })).cards[0].status, 'skipped'); assert.equal(transportCalls, 0);
  reset(); r = await draft(); providerOk = false; assert.equal((await post({ confirm: r.cards[0].pendingId })).cards[0].status, 'failed'); assert.equal(emails[0].status, 'failed');
  reset(); r = await draft(); id = r.cards[0].pendingId; draftFailure = true; plannerParams = { instruction: 'Make it warmer' }; assert.equal((await draft()).cards[0].status, 'failed'); assert.equal((await post({ confirm: id })).cards[0].status, 'skipped'); assert.equal(transportCalls, 0);
  reset(); plannerTool = 'email.send'; plannerParams = { arbitrary: 'bypass preview' }; r = await draft(); assert.equal(r.cards[0].status, 'failed'); assert.equal(transportCalls, 0);
  console.log('ava-email: route → contact match → draft/revision → confirm → real outreach engine/history passed with isolated DB and provider boundaries; auth, ownership, ambiguity, expiry, cancel, concurrency, suppression, opt-out by reply and by link, quota, sandbox and provider failure assertions passed.');
}
main().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => { global.fetch = nativeFetch; loader._load = originalLoad; });
