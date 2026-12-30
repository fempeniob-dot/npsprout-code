// What the agents remind a member of: at most three open tasks from the same list as Home and the Grow page. Reading changes nothing.
import assert from 'node:assert/strict';
import { focusedMode, fullMode, memberDb, memberRow, MOVES, withStubs } from './fixtures/member-db';

const profile = { practiceName: 'Example Practice', specialties: ['ADHD'], states: ['OH'], licenseStates: ['OH'], zipCode: '43004', bio: 'Made-up text' };
const db = memberDb({ user: [memberRow()], moveTemplate: MOVES, adminConfig: focusedMode });
let session: any = { user: { id: 'u1', email: 'member@example.test' } };
const stubs = { '@/lib/db': { prisma: db.prisma }, '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => session } };
const load = (path: string) => withStubs(stubs, () => require(`../${path}`));
const { memberReminders } = load('lib/ai-team/reminders'), links = load('lib/task-links'), { getAiAgent } = load('lib/ai-team/agents');
const complete = load('app/api/daily-moves/complete/route').POST, home = load('app/api/daily-moves/route').GET, grow = load('app/api/growth-os/route').GET;
const done = async (moveId: string) => { const r = await complete(new Request('http://x', { method: 'POST', body: JSON.stringify({ moveId }) })); return { status: r.status, ...(await r.json()) }; };
const ids = (list: any[]) => list.map((r) => r.id);
const as = (user = {}, tables: Record<string, any[]> = {}) => { db.tables.user = [memberRow(user)]; Object.assign(db.tables, { actionLog: [], moveInteraction: [], userMilestone: [], referralContact: [], listingStatus: [], userCourseProgress: [], ...tables }); };

async function read() {
  const before = JSON.stringify(db.tables), writes = db.writes.length;
  const one = await memberReminders('u1'), two = await memberReminders('u1');
  assert.deepEqual(one, two); assert.equal(JSON.stringify(db.tables), before, 'reading changes nothing'); assert.equal(db.writes.length, writes);
  assert(one.length <= 3); assert.equal(new Set(ids(one)).size, one.length, 'nothing is there twice');
  for (const r of one) {
    assert.deepEqual(Object.keys(r).filter((k) => !['id', 'agentId', 'text', 'action', 'done'].includes(k)), []); assert.equal(r.done, false);
    assert(getAiAgent(r.agentId).available, `${r.agentId} is available`); assert(r.text.length > 5);
    if (r.action) { assert(r.action.label); assert.match(r.action.href, /^\//); assert.doesNotMatch(r.action.href, /^\/(reviews|website-builder)/); }
  }
  return one;
}

async function main() {
  // Setup first: only the current step, from the agent it belongs to. It finishes by itself.
  as({ plan: 'free' }); let list = await read(); assert.deepEqual(ids(list), ['step:practice-info']); assert.equal(list[0].agentId, 'sage'); assert(!links.canMarkDone(list[0].id));
  as({ plan: 'free', practiceProfile: profile }); list = await read(); assert.deepEqual(ids(list), ['step:website-builder']); assert.equal(list[0].agentId, 'webster'); assert.equal(list[0].action.href, '/my-website');

  // After setup, in the focused release: today's tasks and the review step from Sprout.
  const ready = { plan: 'free', practiceProfile: profile, websiteSettings: { published: true } }, finished = { referralContact: [{ id: 'c', userId: 'u1', isSample: false }], listingStatus: [{ id: 'l', userId: 'u1', status: 'live', assistRequestedAt: null, markedLiveAt: null }] };
  as(ready, finished); list = await read(); assert.deepEqual(ids(list), ['m-research', 'm-research-2', 'm-ask']); assert.deepEqual(list.map((r: any) => r.agentId), ['maildred', 'maildred', 'sage']);
  const review = list[2]; assert(review.text.includes(links.REVIEW_TASKS.review_request.text)); assert.deepEqual(review.action, { label: links.REVIEW_BUTTON, href: links.REVIEW_CHAT_HREF }); assert(links.canMarkDone(review.id));
  assert.equal((await (await grow()).json()).pillars.find((p: any) => p.id === 'reviews').task.moveId, review.id, 'the same task as on the Grow page');

  // Marked as done: gone from the reminders, finished on the Grow page, and not counted twice.
  assert.equal((await done(review.id)).success, true); assert(!ids(await read()).includes(review.id)); assert.equal((await done(review.id)).alreadyDone, true); assert.equal(db.tables.actionLog.length, 1);
  assert.equal((await (await grow()).json()).pillars.find((p: any) => p.id === 'reviews').acted, true);
  await done('m-research'); const today = (await (await home(new Request('http://x'))).json()).moves; assert.deepEqual(ids(await read()), today.filter((m: any) => !m.completed).map((m: any) => m.id), 'the same open tasks as on Home');

  // A task the member put off stays away here too.
  as(ready, finished); db.tables.moveInteraction = [{ id: 'i', userId: 'u1', actionType: 'review_request', event: 'not_relevant', moveDate: 'x', createdAt: new Date() }]; assert(!ids(await read()).includes('m-ask'));

  // With review tasks in today's list, the review step is not added a second time.
  as({ ...ready, preferredGoal: 'patients' }, finished); db.tables.adminConfig = fullMode; list = await read(); assert.deepEqual(ids(list), ['m-ask', 'm-reply', 'm-own']); assert(list.every((r: any) => r.agentId === 'sage' && r.action.href.startsWith('/agents?agent=sage&ask=')));
  assert.equal(await links.canMarkDone('m-ask'), true);

  // Members without the setup path get the same steps as the Grow page.
  as(); db.tables.adminConfig = focusedMode; assert.deepEqual(ids(await read()), ['step:website-builder', 'step:referrals', 'm-ask']);

  // No agent chat yet: the sentences stay, the button does not. Team accounts get nothing, and neither does an unknown member.
  as({ plan: 'free', signupSource: 'academy' }); list = await read(); const quiet = list.find((r: any) => r.id === 'm-ask'); assert(quiet.text.includes(links.REVIEW_TASKS.review_request.text)); assert.equal(quiet.action, undefined); assert(!JSON.stringify(list).includes('/agents'));
  as({ role: 'fulfillment' }); assert.deepEqual(await read(), []); assert.deepEqual(await memberReminders('nobody'), []);

  // Marking needs sign-in.
  as(); session = null; assert.equal((await done('m-ask')).status, 401); assert.equal(db.tables.actionLog.length, 0);
  console.log('PASS: at most three open tasks from the one list, from agents that are available, review tasks from Sprout, and reading changes nothing.');
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
