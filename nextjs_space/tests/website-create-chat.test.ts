import assert from 'node:assert/strict';
import { createFromChat } from '../lib/ai-team/website-start';
import { getAgent } from '../lib/copilot/agents';
import { isServerTool } from '../lib/copilot/tools';
import { factsFrom } from '../lib/website-start/facts';
import { plainWords } from '../lib/website-start/pages';

const facts = factsFrom({ name: 'Sam Rivera' }, { credentials: ['PMHNP-BC'], specialties: ['Anxiety', 'ADHD'], phone: '555-010-2000' });
let saved = 0, asked: any;
const use = (extra = {}): any => ({ facts: async () => facts, words: async (_: unknown, choice: unknown) => { asked = choice; return plainWords(facts); }, author: async () => ({ id: 'me', name: 'Sam' }), save: async () => { saved += 1; return 'w'; }, exists: async () => false, busy: async () => false, ...extra });
const make = (raw = {}, ctx = {}, extra = {}) => createFromChat('me', raw, ctx, use(extra));
console.error = () => {};
(async () => {
  // Asked for in the chat: one draft, reported as a draft, never as live.
  const steps: string[] = [], good = await make({ goal: 'a calm website', look: 'quiet-page', voice: 'Warm', services: 'one' }, { onStep: (label: string) => steps.push(label) });
  assert.equal(saved, 1); assert.equal(good.change?.live, false); assert.equal(good.change?.href, '/my-website'); assert.match(good.change!.lines[0], /^Pages: Home/);
  assert.equal(asked.look, 'quiet-page'); assert.equal(asked.goal, 'a calm website'); assert.equal(asked.answers.length, 2); assert.equal(steps.length, 3);
  // A look that does not exist becomes the best fit instead of a failure.
  assert.ok((await make({ look: 'neon' })).change); assert.notEqual(asked.look, 'neon');

  // Nothing is saved, and it says why.
  saved = 0;
  const refused = async (extra: object, words: RegExp, ctx = {}) => { const no = await make({}, ctx, extra); assert.equal(no.change, undefined); assert.match(no.text, words); };
  await refused({ exists: async () => true }, /already has a website/);
  await refused({ busy: async () => true }, /already being made/);
  await refused({ facts: async () => ({ ...facts, services: [] }) }, /at least one service/);
  await refused({}, /stopped/i, { stopped: async () => true });
  await refused({ save: async () => { throw new Error('down'); } }, /not made/);
  assert.equal(saved, 0);

  // Only Webster can do it.
  assert.ok(isServerTool('np_create_website'));
  assert.ok(getAgent('team-webster', null, false).tools.includes('np_create_website'));
  for (const id of ['team-sage', 'team-maildred']) assert.ok(!getAgent(id, null, false).tools.includes('np_create_website'));
  console.log('website-create-chat: ok'); process.exit(0);
})().catch(e => { console.log(e); process.exit(1); });
