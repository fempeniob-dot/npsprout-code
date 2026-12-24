import assert from 'node:assert/strict';
import Module from 'node:module';
import { NextRequest, NextResponse } from 'next/server';
import { DIRECTORY_CHANNELS, FREE_LISTING_CAP } from '../lib/listings/directory-channels';
import { memberListingStage, submissionPacket } from '../lib/listings/submission-packet';

// Real request/fulfillment/admin handlers with memory-only persistence and blocked network.
// This test never loads credentials or connects to the shared member database.
const member: any = { id: 'fixture-member', firstName: 'Test', lastName: 'Provider', name: 'Test Provider', email: 'fixture@example.test', role: 'user', plan: 'pro' };
const adminUser = { id: 'fixture-admin', name: 'Staff', email: 'staff@example.test', role: 'admin' };
const repUser = { id: 'fixture-rep', name: 'Rep', email: 'rep@fixturepractice.org', role: 'fulfillment' };
let session: any = { user: member }, preview = false, paused: string[] = [], delayHours = 0, notifications = 0;
let profile: any = { practiceName: 'Fixture Practice', phone: '202-555-0100', licenseStates: ['CA'], zipCode: '90001', bio: 'Saved bio', specialties: ['Anxiety'], acceptingNewPatients: false };
const statuses: any[] = [], prefs: any[] = [], events: any[] = [];
let lock = Promise.resolve();
const clone = (v: any): any => v == null ? v : structuredClone(v);
function matches(row: any, where: any): boolean {
  return Object.entries(where || {}).every(([k, v]: [string, any]) => {
    if (k === 'OR') return v.some((w: any) => matches(row, w));
    if (k === 'userId_platform' || k === 'userId_channelSlug') return matches(row, v);
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('in' in v) return v.in.includes(row[k]);
      if ('lte' in v) return row[k] <= v.lte;
      if ('gte' in v) return row[k] >= v.gte;
    }
    return row[k] === v;
  });
}
const db: any = {
  $queryRaw: async () => [{ id: member.id }],
  $transaction: (fn: any) => { const job = lock.then(() => fn(db)); lock = job.then(() => undefined, () => undefined); return job; },
  user: { findUnique: async ({ where }: any) => clone(where.id === adminUser.id ? adminUser : where.id === repUser.id ? repUser : where.id === member.id ? { ...member, practiceProfile: profile } : null), findMany: async () => [repUser] },
  practiceProfile: { findUnique: async () => clone(profile) },
  adminConfig: { findUnique: async ({ where }: any) => where.key === 'listings_paused' ? { value: paused } : where.key === 'listings_auto_assign' ? { value: { enabled: true, delayHours } } : null },
  listingEvent: { create: async ({ data }: any) => { const e = { id: `event-${events.length}`, ...data, createdAt: new Date() }; events.push(e); return clone(e); }, findMany: async ({ where }: any) => clone(events.filter(e => matches(e, where))) },
  listingClick: { groupBy: async () => [] },
  directoryListingPref: {
    findUnique: async ({ where }: any) => clone(prefs.find(r => matches(r, where)) || null),
    findMany: async ({ where }: any) => clone(prefs.filter(r => matches(r, where))),
    count: async ({ where }: any) => prefs.filter(r => matches(r, where)).length,
    upsert: async ({ where, create, update }: any) => { let r = prefs.find(r => matches(r, where)); if (r) Object.assign(r, update); else prefs.push(r = clone(create)); return clone(r); },
  },
  listingStatus: {
    findUnique: async ({ where }: any) => clone(statuses.find(r => matches(r, where)) || null),
    findMany: async ({ where }: any) => clone(statuses.filter(r => matches(r, where))),
    groupBy: async () => [ { assigneeUserId: repUser.id, _count: { _all: statuses.filter(r => r.assigneeUserId === repUser.id).length } } ],
    upsert: async ({ where, create, update }: any) => { let r = statuses.find(r => matches(r, where)); if (r) Object.assign(r, update); else statuses.push(r = { id: `request-${statuses.length}`, assistAssignee: null, assigneeUserId: null, assistNotes: null, npUpdate: null, profileUrl: null, markedLiveAt: null, accountEmail: null, updatedAt: new Date(), ...clone(create) }); return clone(r); },
    update: async ({ where, data }: any) => { const r = statuses.find(r => matches(r, where)); assert(r, 'Missing fixture row'); Object.assign(r, clone(data)); return clone(r); },
    updateMany: async ({ where, data }: any) => { const rows = statuses.filter(r => matches(r, where)); rows.forEach(r => Object.assign(r, clone(data))); return { count: rows.length }; },
  },
};
const appendEvents = async (items: any[]) => { for (const data of items) await db.listingEvent.create({ data }); };
const stubs: Record<string, any> = {
  '@/auth': { auth: async () => session }, '@/lib/db': { prisma: db },
  '@/lib/preview-actor': { freeUserPreviewActive: () => preview },
  '@/lib/analytics/server': { recordEvent: async () => undefined },
  '@/lib/internal-access': { isInternalEmail: (email: string) => email === adminUser.email },
  '@/lib/admin/audit': { logAdminAction: async () => undefined },
  '@/lib/listings/events': { logListingEvents: appendEvents, logListingEvent: (e: any) => appendEvents([e]) },
  '@/lib/listings/notify': { notifyRepsOfAssignments: async () => undefined, notifyPracticeListingUpdate: async () => undefined },
  '@/lib/listings/request-notify': { notifyListingRequestOnce: async () => { notifications++; } },
  '@/lib/listings/mailbox': { ensureListingAccount: async (userId: string, platform: string) => { const r = statuses.find(r => r.userId === userId && r.platform === platform); r.accountEmail = 'fixture@npcollaborator.io'; } },
  '@/lib/listings/server': { MEMBER_VISIBLE_EVENT_KINDS: ['requested', 'status', 'np_update', 'cancelled'], markListingsSeen: async () => undefined, trackedLink: () => '', loadMasterProfile: () => { throw Error('Unexpected generated copy'); } },
  '@/lib/listings/direct-audit': { runDirectAudit: () => { throw Error('Unexpected external audit'); } },
  '@/lib/listings/require-team': { requireTeam: async () => session?.user?.id === repUser.id || session?.user?.id === adminUser.id ? { me: { ...session.user, isAdmin: session.user.id === adminUser.id } } : { response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) } },
};
const loader = Module as unknown as { _load: (id: string, ...args: any[]) => any };
const originalLoad = loader._load, originalFetch = globalThis.fetch;
loader._load = function(id, ...args) { if (id in stubs) return stubs[id]; if (id === '@/lib/db' || id.endsWith('/lib/db')) throw Error('Real persistence forbidden'); return originalLoad.call(this, id, ...args); };
const directory = require('../app/api/directory/route');
const staff = require('../app/api/fulfillment/route');
const admin = require('../app/api/admin/listings/route');
const legacy = require('../app/api/listings/[publisher]/route');
const fulfillment = require('../lib/listings/fulfillment');
loader._load = originalLoad;
globalThis.fetch = async () => { throw Error('Network forbidden in isolated tests'); };
const req = (body: any) => new NextRequest('https://fixture.test/api/directory', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const toggle = (slug: string, visible = true) => directory.POST(req({ channelSlug: slug, visible }));
const channel = async (slug: string) => (await (await directory.GET()).json()).channels.find((c: any) => c.slug === slug);
const checks: string[] = [];
async function main() {
  const slug = 'therapyden';
  session = null; assert.equal((await toggle(slug)).status, 401);
  session = { user: member }; preview = true; assert.equal((await toggle(slug)).status, 403); preview = false;
  assert.equal((await directory.POST(req({ channelSlug: slug, visible: 'yes' }))).status, 400);
  assert.equal((await toggle('unknown-directory')).status, 400); assert.equal(statuses.length, 0);
  paused = [slug]; assert.equal((await toggle(slug)).status, 409); paused = [];
  checks.push('Authentication, preview protection, invalid input and paused-directory rejection');
  const responses = await Promise.all([toggle(slug), toggle(slug)]); responses.forEach(r => assert.equal(r.status, 200));
  assert.equal(statuses.length, 1); assert.equal(events.filter(e => e.kind === 'requested').length, 1); assert.equal(notifications, 1);
  const row = statuses[0], timestamp = row.assistRequestedAt.getTime();
  assert.equal(row.assigneeUserId, repUser.id); assert.equal(row.status, 'assist_requested');
  assert.equal((await channel(slug)).accountEmail, 'fixture@npcollaborator.io');
  await toggle(slug); assert.equal(row.assistRequestedAt.getTime(), timestamp); assert.equal(notifications, 1);
  checks.push('Concurrent Yes deduplication, preserved request date, one notice, real auto-assignment');
  profile.phone = ''; assert.equal((await channel(slug)).progressLabel, 'Needs information');
  session = { user: repUser }; let response = await staff.POST(req({ id: row.id })); assert.equal(response.status, 200);
  let packet = (await response.json()).packet; assert(packet.missing.includes('Phone')); assert.equal(packet.fields.find((f: any) => f.label === 'Accepting new patients').value, 'No');
  assert.equal(packet.fields.find((f: any) => f.label === 'Registration email').value, 'fixture@npcollaborator.io');
  profile.phone = '202-555-0199'; packet = (await (await staff.POST(req({ id: row.id }))).json()).packet;
  assert.deepEqual(packet.missing, []); assert.equal(packet.fields.find((f: any) => f.label === 'Phone').value, profile.phone);
  assert.equal((await staff.PATCH(req({ kind: 'claim', id: row.id }))).status, 200); assert.equal(row.status, 'assist_in_progress');
  session = { user: member }; assert.equal((await channel(slug)).progressLabel, 'Preparing');
  assert.equal((await staff.PATCH(req({ kind: 'queue', id: row.id, status: 'submitted' }))).status, 403);
  assert.equal((await admin.PATCH(req({ kind: 'queue', id: row.id, status: 'submitted' }))).status, 403);
  checks.push('Fresh facts-only packet, missing-field repair, designated email, claim means Preparing, staff access');
  session = { user: repUser };
  const owner = row.assigneeUserId; row.assigneeUserId = 'other-rep';
  assert.equal((await staff.POST(req({ id: row.id }))).status, 403); assert.equal((await staff.PATCH(req({ kind: 'queue', id: row.id, status: 'submitted' }))).status, 403); row.assigneeUserId = owner;
  assert.equal((await staff.PATCH(req({ kind: 'queue', id: row.id, status: 'submitted', npUpdate: 'Submitted for directory review.' }))).status, 200);
  session = { user: member }; assert.equal((await channel(slug)).progressLabel, 'Submitted'); assert.equal((await channel(slug)).teamUpdate, 'Submitted for directory review.');
  await toggle(slug); assert.equal(row.status, 'submitted');
  session = { user: adminUser };
  const badUrls = ['', 'https://www.therapyden.com/', 'http://www.therapyden.com/therapist/test', 'https://therapyden.com.evil.test/therapist/test'];
  for (const profileUrl of badUrls) assert.equal((await admin.PATCH(req({ kind: 'queue', id: row.id, status: 'live', profileUrl, liveConfirmed: true }))).status, 400);
  const profileUrl = 'https://www.therapyden.com/therapist/fixture-provider';
  assert.equal((await admin.PATCH(req({ kind: 'queue', id: row.id, status: 'live', profileUrl }))).status, 400); assert.equal(row.status, 'submitted');
  assert.equal((await admin.PATCH(req({ kind: 'queue', id: row.id, status: 'live', profileUrl, liveConfirmed: true }))).status, 200);
  assert.equal(row.verifiedBy, 'staff'); assert.equal(row.evidence.foundUrl, profileUrl);
  assert.equal((await admin.PATCH(req({ kind: 'queue', id: row.id, status: 'live', profileUrl, assistNotes: 'Follow up later.' }))).status, 200);
  session = { user: member }; assert.equal((await channel(slug)).progressLabel, 'Live');
  await toggle(slug, false); assert.equal(row.status, 'live'); assert.equal(row.profileUrl, profileUrl);
  checks.push('Submitted sync, cross-rep isolation, invalid URLs blocked, staff-confirmed Live, No preserves external listing');
  for (const action of ['start', 'reset', 'mark-live']) assert([403, 409].includes((await legacy.POST(req({ action, profileUrl }), { params: Promise.resolve({ publisher: slug }) })).status));
  assert.equal((await legacy.POST(req({ action: 'request-assist' }), { params: Promise.resolve({ publisher: slug }) })).status, 403); assert.equal(row.status, 'live');
  checks.push('Legacy actions cannot reset or bypass assisted progress');
  const other = DIRECTORY_CHANNELS.find(c => c.tier === 'free' && c.slug !== slug)!.slug;
  delayHours = 2; assert.equal((await toggle(other)).status, 200); const delayed = statuses.find(r => r.platform === other); assert.equal(delayed.assigneeUserId, null);
  await toggle(other, false); assert.equal(delayed.status, 'paused'); await toggle(other); assert.equal(delayed.status, 'assist_requested');
  const queueRow = fulfillment.toQueueRow({ ...delayed, user: { ...member, createdAt: new Date(), practiceProfile: profile } }, { now: Date.now(), slaDays: 5, paused: [], origin: 'https://fixture.test' }); assert.equal(queueRow.packet.fields.find((f: any) => f.label === 'Phone').value, profile.phone);
  member.plan = 'free'; prefs.length = 0;
  const free = DIRECTORY_CHANNELS.filter(c => c.tier === 'free');
  free.slice(0, FREE_LISTING_CAP).forEach(c => prefs.push({ userId: member.id, channelSlug: c.slug, visible: true }));
  assert.equal((await toggle(free[FREE_LISTING_CAP].slug)).status, 403); assert.equal((await toggle(free[0].slug)).status, 200);
  assert.equal(submissionPacket({}, null, null).accountEmail, null); assert.equal(memberListingStage('submitted', ['Phone']), 'Submitted');
  checks.push('Assignment delay respected, pause/resume, queue packet, free-plan cap and no personal-email fallback');
  for (const check of checks) console.log(`PASS ${check}`);
  console.log(`PASS ${checks.length} workflow groups; memory-only persistence, no external requests or member writes.`);
}
main().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => { globalThis.fetch = originalFetch; loader._load = originalLoad; });
