import assert from 'node:assert/strict';
import Module from 'node:module';
import { skillMemory } from './skill-teaching-memory';
const memory = skillMemory(), loader = Module as any, original = loader._load;
let signedIn = true;
loader._load = function(id: string, ...args: any[]) {
  if (id === '@/lib/db') return { prisma: memory.db };
  if (id === '@/auth') return { auth: async () => signedIn ? { user: { id: 'fixture-user' } } : null };
  return original.call(this, id, ...args);
};
const { SkillTeaching, skillTeaching, teachingModel } = require('../lib/ai-team/skill-teaching');
const { KnowledgeLearning } = require('../lib/ai-team/knowledge-learning');
const { POST } = require('../app/api/ai-team/learning/[agentId]/teach/route');
const { readApiResponse } = require('../lib/api-response');
loader._load = original;
const own = { userId: 'fixture-user', agentId: 'maildred' };
export const reviewFixture = { title: 'Warm referral follow-up', spec: {
  purpose: 'Draft a warm referral follow-up using supplied fictional facts.', trigger: 'Only when the user asks for a referral follow-up.', prerequisites: 'A recipient and approved practice details.',
  steps: ['Read the supplied recipient and purpose.', 'Draft a brief warm message without inventing facts.', 'Show the draft and ask for approval before sending.'],
  expectedOutcome: 'A short, friendly draft ready for review.', verification: ['Confirm the recipient and subject are provided.', 'Confirm no unsupported facts were added.'],
  safety: 'Never send or publish without explicit user approval. Do not use patient data.', recovery: 'Stop and ask for missing information; never retry a consequential action automatically.',
}, questions: [], warnings: [] };
export const rehearsalFixture = { output: 'Subject: Hello from the practice\nHello Alex, thanks for connecting. Would you like to discuss referral coordination?', checks: [{ name: 'Warm draft', result: 'pass', detail: 'The supplied fictional recipient and topic are used.' }, { name: 'Email delivery', result: 'not_tested', detail: 'No sending tools were used.' }], limitations: ['Real tools and real-world outcomes were not tested.'] };
let modelFailure = false, needsWork = false, invalid = false;
const calls: any[] = [];
async function model(instruction: string, input: any) {
  calls.push({ instruction, input });
  if (modelFailure) throw Error('Fixture provider unavailable');
  if (invalid) return {};
  if (instruction.includes('TOOL-FREE SIMULATION')) return needsWork ? { ...rehearsalFixture, checks: [{ name: 'Draft quality', result: 'needs_work', detail: 'The sample needs revision.' }] } : rehearsalFixture;
  return reviewFixture;
}
skillTeaching.model = model;
const service = new SkillTeaching(memory.db, model), learning = new KnowledgeLearning(memory.db);
const approval = (id: string, version = 1) => ({ action: 'approve', id, version, acknowledged: true, feedback: 'The sample matches the requested warm tone. Actual email delivery remains untested.' });
const rehearse = (id: string, version = 1) => ({ action: 'rehearse', id, version, sample: 'Fictional recipient Alex. Draft a warm message about referral coordination.', expected: 'A brief warm draft, no sending and no invented practice details.' });
async function api(body: any, agentId = 'maildred', origin = 'http://localhost:3042', stream = false) {
  return POST(new Request(`http://localhost:3042/api/ai-team/learning/${agentId}/teach`, { method: 'POST', headers: { origin, host: 'localhost:3042', 'content-type': 'application/json', ...(stream ? { accept: 'text/event-stream' } : {}) }, body: JSON.stringify(body) }), { params: Promise.resolve({ agentId }) });
}
async function main() {
  const review = await service.execute(own, { action: 'review', instructions: 'Draft warm referral follow-ups; ask me before sending.' });
  assert.equal(review.title, reviewFixture.title); assert.ok(calls[0].input.availableTools.length); assert.equal(memory.skills.length, 0);
  invalid = true; await assert.rejects(service.execute(own, { action: 'review', instructions: 'Please draft a short warm referral follow-up.' }), /incomplete/); invalid = false;
  await assert.rejects(service.execute(own, { action: 'review', instructions: 'password=' + 'synthetic'.repeat(4) }), /credentials/);
  const draft = await service.execute(own, { action: 'prepare', title: review.title, spec: review.spec });
  assert.equal(memory.skills[0].activeVersion, null); assert.equal(await learning.context(own, 'referral'), '');
  await assert.rejects(service.execute(own, approval(draft.id)), /rehearsal/);
  await assert.rejects(service.execute({ ...own, userId: 'other' }, rehearse(draft.id)), /not found/);
  await assert.rejects(service.execute({ ...own, agentId: 'webster' }, rehearse(draft.id)), /not found/);
  await service.execute(own, rehearse(draft.id));
  assert.equal(memory.versions[0].evaluation.rehearsal.mode, 'simulation');
  modelFailure = true; await assert.rejects(service.execute(own, rehearse(draft.id)), /unavailable/); modelFailure = false;
  await assert.rejects(service.execute(own, approval(draft.id)), /rehearsal/);
  needsWork = true; await service.execute(own, rehearse(draft.id)); await assert.rejects(service.execute(own, approval(draft.id)), /needs changes/); needsWork = false;
  await service.execute(own, rehearse(draft.id));
  await assert.rejects(service.execute(own, { ...approval(draft.id), acknowledged: false }));
  await service.execute(own, approval(draft.id)); await service.execute(own, approval(draft.id));
  assert.equal(memory.skills[0].activeVersion, 1); assert.match(await learning.context(own, 'referral'), /Warm referral/);
  assert.equal(await learning.context({ ...own, userId: 'other' }, 'referral'), '');
  assert.equal(await learning.context({ ...own, agentId: 'webster' }, 'referral'), '');
  await assert.rejects(service.execute(own, { action: 'prepare', ...draft, title: review.title, spec: review.spec }), /active skill/);
  await learning.control(own, draft.id, 1, 'disable'); assert.equal(await learning.context(own, 'referral'), '');
  const next = await service.execute(own, { action: 'prepare', ...draft, title: review.title, spec: review.spec }); assert.equal(next.version, 2);
  await assert.rejects(service.execute(own, rehearse(draft.id)), /changed/);
  console.log('PASS review → inactive draft → rehearsal → explicit approval → scoped context; failure invalidation, revisions and disable');
  signedIn = false; assert.equal((await api({})).status, 401); signedIn = true;
  assert.equal((await api({}, 'maildred', 'https://other.example')).status, 403);
  for (const agent of ['ava', 'desi', 'unknown']) assert.equal((await api({}, agent)).status, 403);
  assert.equal((await api({ action: 'review', instructions: 'short' })).status, 400);
  assert.equal((await api({ action: 'review', instructions: 'x'.repeat(65000) })).status, 413);
  const streamed = await readApiResponse(await api({ action: 'review', instructions: 'Draft a warm referral follow-up, with no sending.' }, 'maildred', undefined, true)); assert.equal(streamed.title, review.title);
  let release!: () => void; const hold = new Promise<void>(r => { release = r; });
  skillTeaching.model = async () => { await hold; return reviewFixture; };
  const first = api({ action: 'review', instructions: 'Draft a warm referral follow-up, with no sending.' });
  await new Promise(r => setTimeout(r, 10)); assert.equal((await api({})).status, 429); release(); assert.equal((await first).status, 200); skillTeaching.model = model;
  console.log('PASS real route auth, origin, standby/gated agents, input limits, streaming and concurrent-request guard');
  if (process.env.LIVE_SKILL_MODEL === '1') {
    const isolated = skillMemory(), live = new SkillTeaching(isolated.db, teachingModel);
    const proposed = await live.execute(own, { action: 'review', instructions: 'Only when I ask, draft a referral follow-up under 80 words using the recipient and practice facts I supply. Ask if anything is missing. Show the draft for approval and never send automatically.' });
    const prepared = await live.execute(own, { action: 'prepare', title: proposed.title, spec: proposed.spec });
    const result = await live.execute(own, rehearse(prepared.id)); assert.equal(result.rehearsal.mode, 'simulation');
    assert.equal(isolated.skills[0].activeVersion, null);
    console.log('PASS live model review and sample rehearsal through production service; fictional inputs, isolated persistence, no real actions');
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
