// A daily task counts once a day, whatever the member presses. Runs the real routes on a made-up store; the database lock is only imitated.
import assert from 'node:assert/strict';
import { focusedMode, fullMode, memberDb, memberRow, MOVES, withStubs } from './fixtures/member-db';

const db = memberDb({ user: [memberRow()], moveTemplate: MOVES, adminConfig: fullMode });
let session: any = { user: { id: 'u1', email: 'member@example.test' } };
const stubs = { '@/lib/db': { prisma: db.prisma }, '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => session } };
const { POST, list, confirmedDailyMove, taskDay } = withStubs(stubs, () => ({
  ...require('../app/api/daily-moves/complete/route'), list: require('../app/api/daily-moves/route').GET, ...require('../lib/ai-team/banter'), ...require('../lib/member-tasks'),
}));
const RealDate = Date, realRandom = Math.random;
const at = (iso: string) => { (globalThis as any).Date = class extends RealDate { constructor(...a: any[]) { super(...(a.length ? a : [iso]) as [any]); } static now() { return new RealDate(iso).getTime(); } }; };
const press = async (moveId: any) => { const r = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ moveId }) })); return { status: r.status, ...(await r.json()) }; };
const shown = async () => Object.fromEntries((await (await list(new Request('http://x/api/daily-moves'))).json()).moves.map((m: any) => [m.id, m.completed]));
const logs = () => db.tables.actionLog ?? [], done = () => (db.tables.moveInteraction ?? []).filter((r) => r.event === 'completed');
const reset = (over = {}) => { db.tables.user = [memberRow(over)]; for (const t of ['actionLog', 'moveInteraction', 'userMilestone']) db.tables[t] = []; };
const daysAgo = (n: number, base: string) => ({ id: `old-${n}`, userId: 'u1', actionType: 'lesson_complete', completed: true, points: 5, createdAt: new RealDate(+new RealDate(base) - n * 86_400_000) });

async function main() {
  Math.random = () => 0.9; // no surprise bonus
  at('2026-03-10T09:00:00Z');

  // First press, second press.
  const first = await press('m-research');
  assert.equal(first.status, 200); assert.equal(first.rewards.totalPoints, 10); assert(confirmedDailyMove(first));
  const again = await press('m-research');
  assert.deepEqual(again, { status: 200, success: true, alreadyDone: true }, 'a normal answer, without rewards');
  assert(!confirmedDailyMove(again), 'the page does not celebrate twice');
  assert.equal(logs().length, 1); assert.equal(done().length, 1);

  // Another task of the same type is its own task, on the list and when pressed.
  assert.deepEqual(await shown(), { 'm-research': true, 'm-research-2': false, 'm-speed': false });
  assert.equal((await press('m-research-2')).alreadyDone, undefined); assert.equal(logs().length, 2);

  // Late the same day it is still done, and the next day it is open again. The list and the route always agree.
  at('2026-03-10T23:59:30Z'); assert.equal((await shown())['m-research'], true); assert.equal((await press('m-research')).alreadyDone, true);
  at('2026-03-11T00:00:30Z'); assert.equal((await shown())['m-research'], false); assert.equal((await press('m-research')).rewards.totalPoints, 10);
  assert.equal((await shown())['m-research'], true); assert.equal(logs().length, 3);
  assert.equal(taskDay(new RealDate('2026-03-10T23:59:30Z')).key, '2026-03-10');

  // The same task pressed twice at once.
  reset();
  const twice = await Promise.all([press('m-research'), press('m-research'), press('m-research')]);
  assert.equal(twice.filter((r) => r.alreadyDone).length, 2); assert(twice.every((r) => r.success)); assert.equal(logs().length, 1);

  // Two different tasks at once: both count, with the right points, and one streak freeze.
  reset({ streakBrokenAt: new RealDate('2026-03-01') });
  db.tables.actionLog = [1, 2, 3, 4, 5].map((n) => daysAgo(n, '2026-03-11T10:00:00Z'));
  const both = await Promise.all([press('m-research'), press('m-speed')]);
  assert(both.every((r) => r.rewards && !r.alreadyDone)); assert.equal(logs().length, 7);
  assert.equal(both.filter((r) => r.freezeAwarded).length, 1, 'one freeze, not two'); assert.equal(db.tables.user[0].streakFreezes, 1); assert.equal(db.tables.user[0].streakBrokenAt, null);
  assert.deepEqual(both.flatMap((r) => r.milestones), ['streak_3'], 'a milestone is given once');
  assert.equal((await press('m-ask')).freezeAwarded, false, 'and a third task gives none');

  // All or nothing: when the record cannot be saved, no points are saved either, and the member can try again.
  reset(); db.failOn = 'moveInteraction.create'; const error = console.error; console.error = () => {};
  assert.equal((await press('m-research')).status, 500); assert.equal(logs().length, 0); db.failOn = ''; console.error = error;
  assert.equal((await press('m-research')).success, true); assert.equal(logs().length, 1);

  // Only the signed-in member's own task.
  db.tables.user.push(memberRow({ id: 'u2', email: 'other@example.test' }));
  assert(logs().every((r) => r.userId === 'u1')); session = { user: { id: 'u2', email: 'other@example.test' } };
  assert.equal((await shown())['m-research'], false); assert.equal((await press('m-research')).alreadyDone, undefined);
  session = null; const before = db.writes.length; assert.equal((await press('m-research')).status, 401); assert.equal(db.writes.length, before);
  session = { user: { id: 'u1', email: 'member@example.test' } };
  assert.equal((await press('step:website-builder')).status, 404); assert.equal((await press({ id: 'm-speed' })).status, 400);

  // The lock is for the member, not for the task.
  assert.deepEqual([...new Set(db.locks)], ['daily-move:u1', 'daily-move:u2']);

  // Follow-ups still work as before.
  db.tables.referralContact = [{ id: 'c1', userId: 'u1', name: 'Example Clinic' }];
  const follow = await (await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ followUpContactId: 'c1', channel: 'email' }) }))).json();
  assert.equal(follow.success, true); assert(logs().some((r) => r.title === 'Follow-up: Example Clinic' && r.points === 15));

  // In the focused release the list holds the same kinds of tasks as before: no review task.
  db.tables.adminConfig = focusedMode; assert.deepEqual(Object.keys(await shown()), ['m-research', 'm-research-2', 'm-speed']);
  Math.random = realRandom;
  console.log('PASS: a daily task counts once a day, two tasks at once both count with one streak freeze, and the list and the route agree. The store only imitates the database lock.');
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
