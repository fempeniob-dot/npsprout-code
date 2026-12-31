import assert from 'node:assert/strict';
import { makeStart } from '../lib/ai-team/website-start';
import { noticeWords } from '../components/ai-team/finished-notice';
import { outcomeOf } from '../lib/ai-team/builder-state';
import { factsFrom } from '../lib/website-start/facts';
import { plainWords } from '../lib/website-start/pages';
import { WebsiteExistsError } from '../lib/website-start/save';

const facts = factsFrom({ name: 'Sam Rivera' }, { credentials: ['PMHNP-BC'], specialties: ['Anxiety'], phone: '555-010-2000' });
const choice = { look: 'open-water', answers: [] }, never = async () => false;
let saved = 0, there = false;
const use = (extra = {}): any => ({ facts: async () => facts, words: async () => plainWords(facts), author: async () => ({ id: 'me', name: 'Sam' }), save: async () => { saved += 1; return 'w'; }, exists: async () => there, ...extra });
const run = async (stopped = never, extra = {}, start: unknown = choice) => { const steps: string[] = []; const made = await makeStart('me', start, stopped, label => steps.push(label), use(extra)); return { ...made, steps }; };
console.error = () => {};
(async () => {
  const good = await run();
  assert.equal(good.state, 'done'); assert.equal(saved, 1);
  // The answer brings the card with "Open my website", with the pages that were really saved.
  assert.equal(good.change?.title, 'Made the first draft of your website'); assert.match(good.change!.lines[0], /^Pages: Home, /); assert.equal(good.change!.live, false);
  assert.deepEqual(good.steps, ['Reading your Practice Information', 'Writing your pages', 'Checking the pages']);

  // Stopped at each point: nothing is saved, and Stop does not wait for the writing.
  saved = 0;
  for (let at = 1; at <= 2; at += 1) { let asked = 0; assert.equal((await run(async () => ++asked >= at)).state, 'stopped'); }
  let asked = 0; const begun = Date.now();
  assert.equal((await run(async () => ++asked > 1, { words: () => new Promise(done => setTimeout(() => done(plainWords(facts)), 20_000).unref()) })).state, 'stopped');
  assert.ok(Date.now() - begun < 5000); assert.equal(saved, 0);

  // Failed: says so, saves nothing.
  assert.equal((await run(never, { facts: async () => { throw new Error('down'); } })).state, 'failed');
  assert.equal((await run(never, { words: async () => { throw new Error('down'); } })).state, 'failed');
  assert.equal((await run(never, {}, { look: 'nothing', answers: [] })).state, 'failed');
  assert.equal((await run(never, { save: async () => { throw new Error('lost'); } })).state, 'failed'); assert.equal(saved, 0);
  // The answer got lost after saving: the website is there, so it is not called failed.
  there = true; assert.equal((await run(never, { save: async () => { throw new Error('lost'); } })).state, 'done');
  const second = await run(never, { save: async () => { throw new WebsiteExistsError(); } });
  assert.match(second.text, /already have a website/); assert.equal(second.change, undefined, 'no card for a draft that was not made');

  const job: any = { id: 'j', agentId: 'webster', at: 0, state: 'done', words: '', steps: [], ahead: 0, seen: false, start: true };
  assert.equal(noticeWords(job, 'finished').text, 'Your first draft is ready.');
  assert.equal(noticeWords({ ...job, state: 'failed' }, 'failed').text, 'Nothing was changed.');
  assert.equal(outcomeOf({ ...job, reply: { id: 'm', kind: 'say', text: '', change: good.change } }), 'reply', 'My Website shows the draft itself, not a change in it');
  console.log('website-start-job: ok'); process.exit(0);
})().catch(e => { console.log(e); process.exit(1); });
