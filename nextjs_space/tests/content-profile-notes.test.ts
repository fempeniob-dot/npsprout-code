// Psychology Today profiles: the member's notes must never be inside the text that
// Copy and Export use. No model calls, no network, no database. Run:
//   yarn tsx tests/content-profile-notes.test.ts
import assert from 'node:assert/strict';
import { liveChecks, transition } from '../lib/content-studio/contracts';
import { generateWithEngine } from '../lib/content-studio/generation';
import { SAMPLE_PRACTICE } from '../lib/advanced/mock-data';
import type { ContentItem } from '../lib/advanced/content';

let passed = 0;
let failed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  try { await fn(); passed++; console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e instanceof Error ? e.message.split('\n')[0] : e}`); }
}
const facts = SAMPLE_PRACTICE;
const at = '2026-12-31T10:00:00.000Z';
const copy = 'I help adults who feel stretched thin.\n\nWe look at what has helped and decide on next steps together.';
const oldNotes = `${copy}\n\n---\nProfile field checklist (fill these on Psychology Today — the copy alone does not win page 1):\n- [ ] Verified badge (license verified)\n\nScore: 10/10 (draft 1)\nNotes: hook type used`;
const draft = (over: Partial<ContentItem> = {}): ContentItem => ({ id: 'fixture', kind: 'social', channel: 'psychology_today', title: 'Introduction', body: copy, scheduledFor: at, status: 'needs_review', version: 1, source: 'manual', dismissed: {}, history: [], ...over });
const hasNotesFlag = (body: string) => liveChecks(draft({ body }), facts).some(f => f.rule === 'notes-in-text' && f.severity === 'blocker');

// The writer's answer is faked here; anything else that tries to reach the network fails.
process.env.ABACUSAI_API_KEY = 'test-only';
process.env.CONTENT_LIGHT_REVIEW = 'false';
delete process.env.CONTENT_STUDIO_GENERATION_ENABLED;
const answer = (text: string) => { globalThis.fetch = (async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ posts: [{ text, category: 'profile', hook: 'Introduction', bestTime: 'Score: 10/10 (draft 1)', engagementTip: 'Mirror hook. Missing: typical wait time' }] }) } }] }), { status: 200 })) as typeof fetch; };

(async () => {
  await test('a profile draft holds only the text for patients', async () => {
    answer(copy);
    const { posts } = await generateWithEngine({ platform: 'psychology_today', variant: 'profile', count: 1, topic: 'my introduction', facts });
    assert.equal(posts[0].text, copy);
  });
  await test('the notes are kept beside the text', async () => {
    answer(copy);
    const { reports } = await generateWithEngine({ platform: 'psychology_today', variant: 'profile', count: 1, topic: 'my introduction', facts });
    const notes = (reports[0].postingNotes || []).join('\n');
    assert.match(notes, /Verified badge/); assert.match(notes, /Languages/); assert.match(notes, /Score: 10\/10/); assert.match(notes, /typical wait time/);
  });
  await test('other channels are unchanged and get no notes', async () => {
    answer(copy);
    const { posts, reports } = await generateWithEngine({ platform: 'facebook', count: 1, topic: 'better sleep', facts });
    assert.equal(posts[0].text, copy); assert.equal(reports[0].postingNotes, undefined);
  });
  await test('an older draft with notes in its text cannot be approved', () => {
    assert.ok(hasNotesFlag(oldNotes));
    assert.throws(() => transition(draft({ body: oldNotes }), { action: 'approve', attested: true, id: 'fixture', expectedVersion: 1 }, facts, at), /blocker/);
  });
  await test('an older approved draft with notes cannot be copied, exported or marked posted', () => {
    const approved = draft({ body: oldNotes, status: 'ready_to_post', approval: { by: 'Test', at, version: 1 } });
    for (const action of ['copy', 'export'] as const) assert.throws(() => transition(approved, { action, id: 'fixture', expectedVersion: 1 }, facts, at));
    assert.throws(() => transition(approved, { action: 'mark_posted', attested: true, id: 'fixture', expectedVersion: 1 }, facts, at));
  });
  await test('a leftover score line or checkbox line is still caught', () => {
    assert.ok(hasNotesFlag(`${copy}\nScore: 10/10 (draft 1)`)); assert.ok(hasNotesFlag(`${copy}\nScore: not reported`)); assert.ok(hasNotesFlag(`${copy}\n- [ ] Languages`));
  });
  await test('normal text is not flagged', () => {
    for (const body of [copy, `${copy}\n\n---\nI keep a checklist for first visits.`, 'We may use a score from a short questionnaire. Score: a number that guides our talk.', '- Rest\n- Water']) assert.ok(!hasNotesFlag(body), body);
  });
  await test('deleting the notes makes an older draft approvable again', () => {
    const edited = transition(draft({ body: oldNotes }), { action: 'edit', body: copy, id: 'fixture', expectedVersion: 1 }, facts, at);
    assert.equal(transition(edited, { action: 'approve', attested: true, id: 'fixture', expectedVersion: edited.version }, facts, at).status, 'ready_to_post');
  });
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
