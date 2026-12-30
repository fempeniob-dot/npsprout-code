import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
const testRequire = createRequire(__filename);

// Real routes and real saving code. Only sign-in and the database are made up. Any network call fails the test.
type Row = Record<string, any>;
process.env.NEXTAUTH_SECRET = 'test-only';
global.fetch = (async () => { throw new Error('Unexpected network request'); }) as any;

const DAY = 86_400_000;
const OPTED_OUT = new Date(Date.now() - 20 * DAY);
const at = (daysAfter: number) => new Date(OPTED_OUT.getTime() + daysAfter * DAY);
const ymd = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(d);

let session: Row | null, dbDown = false, serial = 0;
let T: Record<string, Row[]> = {};

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, v]: [string, any]) => {
    if (v === undefined) return true;
    if (key === 'OR') return v.some((x: Row) => matches(row, x));
    const r = row[key] ?? null;
    if (v === null || typeof v !== 'object' || v instanceof Date) return r === v;
    return Object.entries(v).every(([op, x]: [string, any]) => {
      switch (op) {
        case 'mode': return true;
        case 'in': return x.includes(r);
        case 'notIn': return !x.includes(r);
        case 'not': return r !== x;
        case 'gt': return r > x;
        case 'equals': return v.mode === 'insensitive' ? String(r ?? '').toLowerCase() === String(x).toLowerCase() : r === x;
        default: throw new Error(`Fake database does not know "${op}"`);
      }
    });
  });
}
function table(name: string) {
  const rows = () => { if (dbDown) throw new Error('Database is down'); return (T[name] ??= []); };
  const find = ({ where, orderBy, take }: any) => {
    const out = rows().filter((r) => matches(r, where));
    if (orderBy) { const [k, dir] = Object.entries(orderBy)[0] as [string, string]; out.sort((a, b) => (dir === 'desc' ? -1 : 1) * (a[k] - b[k])); }
    return out.slice(0, take ?? 1000);
  };
  return {
    findMany: async (a: any) => find(a),
    findFirst: async (a: any) => find(a)[0] ?? null,
    create: async ({ data }: any) => { const r = { id: `row-${++serial}`, createdAt: new Date(Date.now() + serial), revokedAt: null, ...data }; rows().push(r); return r; },
    update: async ({ where, data }: any) => { const r = find({ where })[0]; assert(r); return Object.assign(r, data); },
    updateMany: async ({ where, data }: any) => { const f = find({ where }); f.forEach((r: Row) => Object.assign(r, data)); return { count: f.length }; },
  };
}
const db: any = Object.fromEntries(['referralContact', 'outreachEmail', 'outreachReply', 'emailSuppression', 'profileConsent', 'followUpSequenceRun'].map((n) => [n, table(n)]));
db.$queryRaw = async () => [];
db.$transaction = async (fn: any) => { const before = structuredClone(T); try { return await fn(db); } catch (e) { T = before; throw e; } };

const loader = Module as unknown as { _load: (id: string, ...args: any[]) => any };
const originalLoad = loader._load;
const stubs: Row = { '@/auth': { auth: async () => session }, '@/lib/db': { prisma: db } };
loader._load = function (id, ...args) { return id in stubs ? stubs[id] : originalLoad.call(this, id, ...args); };
const main = testRequire('../app/api/outreach/allow-again/route');
const read = testRequire('../app/api/outreach/allow-again/read/route');
const { isAllowedAgain } = testRequire('../lib/outreach/allow-again');
const { startOfDay } = testRequire('../lib/outreach/allow-again-save');
const { emailHash } = testRequire('../lib/outreach/rules');
loader._load = originalLoad;

const ORIGIN = 'https://allow-test.example';
async function call(route: any, body: Row, headers: Row = {}) {
  const res = await route.POST(new Request(`${ORIGIN}/api/outreach/allow-again`, { method: 'POST', headers: { 'Content-Type': 'application/json', origin: ORIGIN, ...headers }, body: JSON.stringify(body) }));
  return { status: res.status, ...(await res.json()) };
}
async function list(contactId = 'lena') {
  const res = await main.GET(new Request(`${ORIGIN}/api/outreach/allow-again?contactId=${contactId}`));
  return { status: res.status, ...(await res.json()) };
}
const reply = (o: Row) => ({ userId: 'u1', contactId: 'lena', fromEmail: 'lena@example.com', fromName: 'Lena Example', subject: 'Hello', textBody: 'Please email me again.', intent: 'reply', source: 'mailgun', matchMethod: 'sender', receivedAt: at(5), readAt: null, outreachEmail: null, ...o });
const block = (o: Row = {}) => ({ id: `s${++serial}`, userId: 'u1', emailHash: emailHash('lena@example.com'), reason: 'unsubscribed', createdAt: OPTED_OUT, ...o });
function reset() {
  session = { user: { id: 'u1' } }; dbDown = false;
  T = {
    referralContact: [
      { id: 'lena', userId: 'u1', email: 'lena@example.com', name: 'Lena Example', isSample: false },
      { id: 'theirs', userId: 'u2', email: 'other@example.com', name: 'Other Example', isSample: false },
    ],
    emailSuppression: [block(), block({ userId: 'u2', emailHash: emailHash('other@example.com') })],
    outreachReply: [reply({ id: 'r1' }), reply({ id: 'r-theirs', userId: 'u2', contactId: 'theirs', fromEmail: 'other@example.com' })],
    outreachEmail: [], profileConsent: [], followUpSequenceRun: [],
  };
}
const typed = (o: Row = {}) => ({ contactId: 'lena', text: 'Please email me again.', date: ymd(at(3)), timeZone: 'America/Chicago', ...o });
const allowed = () => isAllowedAgain({ contactIds: ['lena'] });
async function refused(p: Promise<Row>, status: number, code: string) {
  const r = await p;
  assert.deepEqual([r.status, r.code], [status, code], JSON.stringify(r));
  assert.equal(T.profileConsent.length, 0, 'nothing saved');
  assert.equal(await allowed(), false, 'still blocked');
}
const open = async (id = 'r1') => (await call(read, { contactId: 'lena', replyId: id })).ticket as string;

async function run() {
  // Offered emails: name and date only.
  reset();
  T.outreachReply.push(reply({ id: 'before', receivedAt: at(-1) }), reply({ id: 'auto', intent: 'auto_reply' }), reply({ id: 'demo', source: 'demo' }), reply({ id: 'colleague', matchMethod: 'domain' }), reply({ id: 'newest', receivedAt: at(6) }));
  let r = await list();
  assert.deepEqual(r.emails.map((e: Row) => e.id), ['newest', 'r1']);
  assert.deepEqual(Object.keys(r.emails[0]).sort(), ['from', 'id', 'receivedAt']);
  assert.equal(r.allowed, false);

  // Typed request: dates and empty fields.
  reset(); await refused(call(main, typed({ date: ymd(at(-2)) })), 400, 'date_too_early');
  reset(); await refused(call(main, typed({ date: ymd(OPTED_OUT) })), 400, 'date_too_early');
  reset(); await refused(call(main, typed({ date: ymd(new Date(Date.now() + 3 * DAY)) })), 400, 'date_in_future');
  reset(); await refused(call(main, typed({ date: '2026-02-31' })), 400, 'date_missing');
  reset(); await refused(call(main, typed({ date: '' })), 400, 'date_missing');
  reset(); await refused(call(main, typed({ text: '  ' })), 400, 'text_missing');

  // Inbox email: it must have been opened with "Read".
  reset(); await refused(call(main, { contactId: 'lena', replyId: 'r1' }), 409, 'not_opened');
  reset(); T.outreachReply[0].readAt = new Date(); await refused(call(main, { contactId: 'lena', replyId: 'r1' }), 409, 'not_opened');
  reset(); let ticket = await open(); await refused(call(main, { contactId: 'lena', replyId: 'r1', ticket: ticket.slice(0, -2) + 'xx' }), 409, 'not_opened');
  reset(); T.outreachReply.push(reply({ id: 'r2' })); ticket = await open('r2'); await refused(call(main, { contactId: 'lena', replyId: 'r1', ticket }), 409, 'not_opened');
  reset(); ticket = await open(); const now = Date.now; Date.now = () => now() + 31 * 60_000;
  try { await refused(call(main, { contactId: 'lena', replyId: 'r1', ticket }), 409, 'not_opened'); } finally { Date.now = now; }
  // A new opt-out between reading and answering.
  reset(); ticket = await open(); T.emailSuppression.push(block({ createdAt: at(4) })); await refused(call(main, { contactId: 'lena', replyId: 'r1', ticket }), 409, 'not_opened');
  // An email that itself asks to stop is a new opt-out.
  reset(); T.outreachReply[0].intent = 'opt_out'; await refused(call(main, { contactId: 'lena', replyId: 'r1' }), 404, 'not_found');

  // Another member's partner or email.
  reset(); await refused(call(main, typed({ contactId: 'theirs' })), 404, 'not_found');
  reset(); await refused(call(main, { contactId: 'lena', replyId: 'r-theirs' }), 404, 'not_found');
  reset(); assert.equal((await call(read, { contactId: 'lena', replyId: 'r-theirs' })).status, 404);
  reset(); assert.equal((await list('theirs')).status, 404);

  // Not the member.
  reset(); session = null; await refused(call(main, typed()), 401, 'signed_out');
  reset(); session = null; await refused(call(main, typed(), { authorization: 'Bearer cpt_made_up' }), 401, 'signed_out');
  reset(); await refused(call(main, typed(), { authorization: 'Bearer cpt_made_up' }), 403, 'member_only');
  reset(); session = { user: { id: 'u1', impersonation: { adminId: 'a1' } } }; await refused(call(main, typed()), 403, 'member_only');
  reset(); await refused(call(main, typed(), { origin: 'https://elsewhere.example' }), 403, 'member_only');
  reset(); await refused(call(main, typed(), { 'sec-fetch-site': 'cross-site' }), 403, 'member_only');
  reset(); await refused(call(main, typed(), { origin: '' }), 403, 'member_only');

  // Saved by hand. Nothing waiting may go out afterwards, and the opt-out stays on record.
  reset();
  T.outreachEmail.push({ id: 'later', userId: 'u1', contactId: 'lena', recipientEmail: 'lena@example.com', status: 'scheduled', scheduledFor: at(90), isTest: false, unsubscribedAt: null });
  T.followUpSequenceRun.push({ id: 'run', userId: 'u1', contactId: 'lena', status: 'paused', nextSendAt: at(90) }, { id: 'old', userId: 'u1', contactId: 'lena', status: 'stopped', nextSendAt: null });
  const optOuts = structuredClone(T.emailSuppression);
  r = await call(main, typed()); assert.deepEqual([r.status, r.allowed], [200, true], JSON.stringify(r));
  assert.equal(await allowed(), true);
  assert.equal(await isAllowedAgain({ userId: 'u1', email: 'LENA@example.com' }), true);
  assert.equal(await isAllowedAgain({ userId: 'u2', email: 'lena@example.com' }), false, 'only for this member');
  assert.equal(T.outreachEmail[0].status, 'cancelled');
  assert.deepEqual(T.followUpSequenceRun.map((x) => x.status), ['stopped', 'stopped']);
  assert.deepEqual(T.emailSuppression, optOuts);
  assert.equal(T.profileConsent[0].userId, 'u1');
  assert.equal(JSON.parse(T.profileConsent[0].text).optedOutAt, OPTED_OUT.toISOString());
  // Pressing twice saves once.
  await call(main, typed()); assert.equal(T.profileConsent.length, 1);

  // Every way of opting out again blocks at once.
  for (const again of [
    () => T.emailSuppression.push(block({ createdAt: new Date() })),
    () => T.outreachReply.push(reply({ id: 'stop', intent: 'opt_out', receivedAt: new Date() })),
    () => T.outreachEmail.push({ id: 'e2', userId: 'u1', contactId: 'lena', recipientEmail: 'lena@example.com', status: 'unsubscribed', isTest: false, unsubscribedAt: new Date() }),
  ]) {
    reset(); await call(main, typed()); assert.equal(await allowed(), true);
    again(); assert.equal(await allowed(), false);
  }

  // Saved from the inbox: a link and a date, no copy. The email must stay.
  reset(); ticket = await open(); assert(T.outreachReply[0].readAt);
  r = await call(main, { contactId: 'lena', replyId: 'r1', ticket }); assert.equal(r.status, 200, JSON.stringify(r));
  assert.equal(await allowed(), true);
  assert.equal(T.profileConsent[0].source, 'inbox:r1');
  assert(!JSON.stringify(T.profileConsent).includes('Please email me'));
  T.outreachReply[0].contactId = 'someone-else'; assert.equal(await allowed(), false, 'moved to another partner');
  T.outreachReply[0].contactId = 'lena'; assert.equal(await allowed(), true);
  T.outreachReply.shift(); assert.equal(await allowed(), false, 'email gone');

  // Blocked for every member, shared address, no opt-out, database error.
  reset(); T.emailSuppression.push(block({ userId: null, reason: 'complaint' })); await refused(call(main, typed()), 409, 'blocked_for_everyone');
  reset(); await call(main, typed()); T.emailSuppression.push(block({ userId: null, reason: 'complaint' })); assert.equal(await allowed(), false);
  reset(); T.referralContact.push({ id: 'desk', userId: 'u1', email: 'lena@example.com', name: 'Front Desk', isSample: false });
  await call(main, typed()); assert.equal(await isAllowedAgain({ userId: 'u1', email: 'lena@example.com' }), false, 'every partner at the address needs a request');
  await call(main, typed({ contactId: 'desk' })); assert.equal(await isAllowedAgain({ userId: 'u1', email: 'lena@example.com' }), true);

  // Partners A and B share an address and both opted out. Every opt-out is its own dated row.
  const request = (contactId: string, requestedAt: Date) => T.profileConsent.push({ id: `p${++serial}`, userId: 'u1', consentKey: `partner-email-again:${contactId}`, source: 'typed', acceptedAt: requestedAt, createdAt: new Date(Date.now() + serial), revokedAt: null });
  const shared = async () => [await isAllowedAgain({ userId: 'u1', email: 'desk@example.com' }), await isAllowedAgain({ contactIds: ['a'] }), await isAllowedAgain({ contactIds: ['b'] })];
  const stop = (createdAt: Date, o: Row = {}) => T.emailSuppression.push(block({ emailHash: emailHash('desk@example.com'), createdAt, ...o }));
  const startShared = async () => {
    reset();
    T.referralContact.push(...['a', 'b'].map((id) => ({ id, userId: 'u1', email: 'desk@example.com', name: `Partner ${id}`, isSample: false })));
    stop(OPTED_OUT); stop(at(1)); request('a', at(3));
    assert.deepEqual(await shared(), [false, true, false], 'B has no request');
    stop(at(10)); // A opts out again
  };
  // Test 1: B's request is older than A's new opt-out.
  await startShared(); request('b', at(5));
  assert.deepEqual(await shared(), [false, false, false], 'test 1: the new opt-out blocks the address and both partners');
  // Test 2: both requests are newer than every opt-out.
  await startShared(); request('a', at(12)); request('b', at(12));
  assert.deepEqual(await shared(), [true, true, true], 'test 2: both asked again');

  // Test 3: an opt-out during an app-wide block still counts after that block is removed.
  for (const optsOutAgain of [true, false]) {
    reset(); T.referralContact.push({ id: 'a', userId: 'u1', email: 'desk@example.com', name: 'Partner a', isSample: false });
    const now = async () => [await isAllowedAgain({ userId: 'u1', email: 'desk@example.com' }), await isAllowedAgain({ contactIds: ['a'] })];
    stop(OPTED_OUT); request('a', at(3)); assert.deepEqual(await now(), [true, true]);
    stop(at(4), { userId: null, reason: 'admin' }); assert.deepEqual(await now(), [false, false], 'test 3: app-wide block');
    if (optsOutAgain) stop(at(6)); // opts out again during it
    T.emailSuppression = T.emailSuppression.filter((x) => x.userId !== null);
    assert.deepEqual(await now(), optsOutAgain ? [false, false] : [true, true], `test 3: app-wide block removed, opted out again: ${optsOutAgain}`);
  }

  reset(); T.emailSuppression = []; assert.equal((await call(main, typed())).code, 'not_blocked');
  reset(); await call(main, typed());
  const quiet = console.error; console.error = () => {};
  dbDown = true; assert.equal(await allowed(), false);
  r = await call(main, typed()); assert.deepEqual([r.status, r.code], [500, 'failed']); dbDown = false; console.error = quiet;

  // Days start at midnight where the member is, also when the clocks change.
  assert.equal(startOfDay('2026-01-03', 'America/Chicago').toISOString(), '2026-01-03T06:00:00.000Z');
  assert.equal(startOfDay('2026-03-08', 'America/New_York').toISOString(), '2026-03-08T05:00:00.000Z');
  assert.equal(startOfDay('2026-03-09', 'America/New_York').toISOString(), '2026-03-09T04:00:00.000Z');
  console.log('allow-again: offers, dates, opened proof, ownership, member only, saving, repeat opt-out, missing email, shared address and app-wide block passed.');
}
run().catch((e) => { console.error(e); process.exitCode = 1; });
