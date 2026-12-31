import assert from 'node:assert/strict';
import React from 'react';
import { clipboard, loadScreen, page, screen } from './support/press';
import { facts, fakeStudio } from './support/fake-studio';

// Content Studio on made-up drafts: every button is pressed and the saved result is checked.
const { ContentStudio } = loadScreen(() => require('../components/studio/content-studio'));
const ui = screen(), g = globalThis as any;
const start = async (mode: 'agents' | 'manual', server = fakeStudio()) => { page.pathname = '/admin/future-roadmaps/content-studio/workspace'; page.search = `view=${mode}`; g.fetch = server.fetch; await ui.show(<ContentStudio />); return server; };
const last = (server: any, action: string) => [...server.calls].reverse().find((call: any) => call.body?.action === action);
const engine = (extra: object = {}) => ({ schemaVersion: 1, mode: 'pt_blog', tier: 'full', status: 'reviewed', score: 94, blocking: false, mechanical: [], scrub: {}, rounds: 0, models: {}, startedAt: new Date().toISOString(), ...extra }) as any;

async function main() {
  // ── No drafts yet, both modes ──
  await start('agents'); ui.has('Write your first post'); ui.has('What would you like to write about?'); await ui.press('New draft'); ui.has('What is it about?');
  let server = await start('manual'); ui.has('The checks run on every draft.'); assert.equal(ui.link('Agents mode'), '/admin/future-roadmaps/content-studio/workspace?view=agents'); assert.equal(ui.link('Back to Admin Hub'), '/admin/future-roadmaps/content-studio');

  // ── Write it yourself ──
  await ui.press('New draft'); await ui.press('Save for review'); ui.has('Add a title and some text.');
  await ui.type('cs-title', 'Winter hours'); await ui.type('cs-own', 'My patient told me about it'); await ui.press('Save for review'); ui.has('Take out the patient details'); assert.equal(last(server, 'create'), undefined);
  await ui.type('cs-place', 'gbp'); await ui.type('cs-own', 'Our winter hours start on January 4.'); await ui.press('Save for review');
  assert.deepEqual(last(server, 'create').body.draft, { title: 'Winter hours', body: 'Our winter hours start on January 4.', channel: 'gbp' }); ui.has('Google profile'); ui.has('Ready for your OK');

  // ── Approve, copy, download, posted ──
  await ui.press('Approve'); ui.has('Read it and tick the box first.'); assert.equal(last(server, 'approve'), undefined);
  await ui.tick(); await ui.press('Approve'); assert.equal(server.rows.get('d1')!.item.status, 'ready_to_post'); assert(ui.heard.includes('content-approved')); ui.has('approved by Maya Chen');
  await ui.press('Copy the text'); assert.deepEqual(ui.copied, ['Our winter hours start on January 4.']); ui.has('Copied. Post it on your Google profile');
  await ui.press('Copy again'); await ui.press('I posted it myself'); ui.has('Did you post this yourself?'); await ui.press('Not yet'); assert.equal(server.rows.get('d1')!.item.status, 'ready_to_post');
  await ui.press('I posted it myself'); await ui.press('I posted it myself'); assert.equal(server.rows.get('d1')!.item.status, 'posted'); ui.has('NP Sprout has not checked it.'); await ui.press('Back to drafts');
  server = fakeStudio(); server.add({}); await start('manual', server); await ui.press('Open the first draft'); await ui.tick(); await ui.press('Approve'); await ui.press('Download'); assert(ui.heard.includes('download')); ui.has('Downloaded.');
  clipboard.blocked = true; await ui.press('Copy again'); ui.has('Your browser blocked copying.'); clipboard.blocked = false;
  // A tick is for the text that was read, not for a later one.
  server = fakeStudio(); const changed = server.add({}); await start('manual', server); await ui.open('Sleep and mood'); await ui.tick(); server.bump(changed, 'Another text.'); g.window.dispatchEvent({ type: 'focus' }); await ui.settle(); ui.has('Another text.'); await ui.press('Approve'); ui.has('Read it and tick the box first.');

  // ── Three things to fix: ask Revi, keep one, edit ──
  server = fakeStudio(); const blog = server.add({ channel: 'psychology_today', title: 'Burnout', body: 'We take Cigna and Aetna. Some people use sertraline.', engine: engine({ status: 'blocked', blocking: true, score: 78, reason: 'The opening is slow.' }) });
  await start('agents', server); ui.has('3 to check'); await ui.press('Open the first draft'); ui.has('3 things to check. First:'); ui.has('Cigna is not in your practice facts.'); ui.has('You accept Aetna and PacificSource.'); ui.has('Psychology Today blog post');
  await ui.more('All checks'); ui.has('Must be fixed'); ui.has('Writing score: 78 of 100.'); await ui.press('Close');
  await ui.press('Edit it myself'); await ui.press('Cancel'); await ui.press('Ask Revi to fix it');
  const note = ui.every('textarea')[0].props.value; assert(note.includes('Take out Cigna.') && note.includes('Take out the medication name.')); await ui.type('cs-note', 'x'); await ui.press('Send to Revi'); ui.has('Say what should change.');
  await ui.type('cs-note', 'Take out Cigna.'); await ui.press('Send to Revi');
  const sent = server.calls.find(call => call.body?.rewriteId)!.body; assert.equal(sent.rewriteId, blog); assert.equal(sent.variant, 'blog', 'a blog post stays a blog post'); ui.has('It is ready.'); await ui.press('Ask for changes'); await ui.press('Cancel');
  server = fakeStudio(); const med = server.add({ body: 'Some people use sertraline.' }); await start('manual', server); await ui.open('Sleep and mood'); ui.has('Last thing to check:'); await ui.press('Keep it'); await ui.press('Save my reason'); ui.has('at least 10 characters'); await ui.press('Cancel'); await ui.press('Keep it');
  await ui.type('cs-keep', 'This is a general education post.'); await ui.press('Save my reason'); assert.equal(server.rows.get(med)!.item.dismissed.medication, 'This is a general education post.'); ui.has('You kept this medication name');
  await ui.more('Edit the text'); ui.has('Saving a change clears the reasons you saved.'); await ui.type('cs-edit', 'A calmer text.'); await ui.press('Save changes'); assert.equal(server.rows.get(med)!.item.body, 'A calmer text.'); ui.lacks('Save changes');
  // A missing fact, missing practice facts.
  server = fakeStudio(); server.add({ body: 'Your first visit lasts [TBD: length].' }); await start('agents', server); await ui.press('Open the first draft'); ui.has('A fact is missing here.'); await ui.press('Fill it in'); await ui.type('cs-edit', 'Your first visit lasts 60 minutes.'); await ui.press('Save changes'); assert(ui.canPress('Approve'));
  server = fakeStudio({ facts: facts({ licenseStates: [] }) }); server.add({}); await start('agents', server); await ui.press('Open the first draft'); assert.equal(ui.link('Add practice facts'), '/practice-info?view=form');
  // Text about a patient is never offered to Revi.
  server = fakeStudio(); server.add({ body: 'My patient told me she sleeps better.' }); await start('agents', server); await ui.press('Open the first draft'); ui.has('This may describe a patient.'); assert(!ui.canPress('Ask Revi to fix it')); assert(ui.canPress('Edit the text'));

  // ── The writing check: running, failed, old ──
  server = fakeStudio(); server.add({ engine: engine({ status: 'reviewing', score: undefined }) }); const other = server.add({ title: 'Other' }); await start('manual', server); await ui.open('Sleep and mood'); ui.has('The writing is being checked.'); await ui.press('More'); assert(!ui.canPress('Edit the text'), 'no edits while the check may still change the text'); await ui.press('More'); await ui.press('Open another draft'); ui.has('Other'); void other;
  server = fakeStudio(); const failed = server.add({ engine: engine({ status: 'failed', blocking: true, score: undefined }) }); await start('manual', server); await ui.open('Sleep and mood'); ui.has('The writing check did not finish.'); await ui.press('Check it again'); assert.equal(server.rows.get(failed)!.item.engine!.status, 'reviewed'); assert(ui.canPress('Approve'));
  server = fakeStudio(); const old = server.add({ engine: engine({ status: 'blocked', blocking: true, score: 70, reason: 'Slow.' }) }); server.bump(old, 'A new text.'); await start('manual', server); await ui.open('Sleep and mood'); ui.has('You changed the text.'); assert(ui.canPress('Check it again'));

  // ── Reject, archive, bring back, all posts, versions ──
  server = fakeStudio(); const one = server.add({}); await start('manual', server); await ui.open('Sleep and mood'); await ui.more('Reject'); await ui.press('Reject this draft'); ui.has('Give a short reason.'); await ui.press('Cancel'); await ui.more('Reject'); await ui.type('cs-why', 'Off topic'); await ui.press('Reject this draft'); assert.equal(server.rows.get(one)!.item.rejectReason, 'Off topic'); ui.has('Rejected.');
  server = fakeStudio(); const two = server.add({}); server.bump(two, 'A second text.'); await start('manual', server); await ui.open('Sleep and mood'); await ui.more('Earlier versions'); ui.has('This is an older version.'); ui.has(server.state.text); await ui.press('Back to the draft'); ui.has('A second text.');
  await ui.more('Archive'); assert.equal(server.rows.get(two)!.archived, true); ui.has('Archived. You can find it in All posts.'); await ui.more('All posts', 'More: Content Studio'); await ui.open('Sleep and mood'); await ui.press('Bring it back'); assert.equal(server.rows.get(two)!.archived, false);

  // ── Older calendar, voice, tour, older layout ──
  server = fakeStudio(); await start('manual', server); await ui.more('Older calendar posts', 'More: Content Studio'); assert.equal(ui.link('Open the calendar'), '/content-calendar'); await ui.open('A short video idea'); ui.has('does not write for tiktok yet'); await ui.press('Older calendar posts'); await ui.open('What happens in a first visit'); await ui.press('Copy into my drafts'); assert.equal(server.rows.size, 1); ui.has('Copied post');
  await ui.more('Voice and practice facts', 'More: Content Studio'); await ui.type('cs-audience', 'Adults in Oregon'); await ui.type('cs-tone', 'calm'); await ui.type('cs-avoid', 'cure'); await ui.press('Save my voice'); assert.deepEqual(server.state.voice, { tone: 'calm', audience: 'Adults in Oregon', avoidWords: 'cure' }); ui.has('Saved.'); assert.equal(ui.link('Change practice facts'), '/practice-info?view=form'); ui.has('Oregon and Washington');
  await ui.more('Show me around', 'More: Content Studio'); assert(ui.heard.includes('tour content-studio-live')); await ui.press('More: Content Studio'); assert(ui.link('Use the older layout').endsWith('?view=older'));

  // ── A practice fact changed after approval ──
  server = fakeStudio(); server.add({ status: 'ready_to_post', stale: true, approval: { by: 'Maya Chen', at: '', version: 1 } }); await start('agents', server); ui.has('Needs a new OK'); await ui.press('Open the first draft'); ui.has('Your practice facts changed after you approved this.'); await ui.tick(); await ui.press('Approve'); ui.has('You can post it now.');

  // ── Changed in another window: the typed text is never lost ──
  server = fakeStudio(); const clash = server.add({}); await start('manual', server); await ui.open('Sleep and mood'); await ui.more('Edit the text'); await ui.type('cs-edit', 'My own words.'); server.bump(clash, 'Words from the other window.'); g.window.dispatchEvent({ type: 'focus' }); await ui.settle(); await ui.press('Save changes');
  ui.has('This draft was changed in another window.'); assert.equal(server.rows.get(clash)!.item.body, 'Words from the other window.'); await ui.press('Copy my text'); assert.deepEqual(ui.copied, ['My own words.']); await ui.press('Copy again'); await ui.press('Load the newest draft'); ui.has('Words from the other window.');

  // ── New drafts by Revi: form, chat, stop, limits ──
  server = await start('agents'); await ui.press('New draft'); await ui.press('Write my draft'); ui.has('Say what it is about.'); await ui.type('cs-topic', 'My patient told me she cannot sleep'); await ui.press('Write my draft'); ui.has('Nothing was sent to Revi.'); assert(!server.calls.some(call => call.path.endsWith('/generate')));
  await ui.type('cs-topic', 'Sleep in winter'); await ui.type('cs-kind', 'profile'); await ui.type('cs-count', '2'); await ui.press('Write 2 drafts'); assert.equal(server.rows.size, 2); ui.has('2 new drafts are ready.'); const asked = server.calls.find(call => call.path.endsWith('/generate'))!.body; assert.deepEqual([asked.topic, asked.channel, asked.variant, asked.count], ['Sleep in winter', 'psychology_today', 'profile', 2]);
  await ui.say('Write about light and mood for LinkedIn'); assert.equal([...server.rows.values()].pop()!.item.channel, 'linkedin');
  await ui.say('Make it shorter'); assert.equal(server.calls.filter(call => call.body?.rewriteId).pop()!.body.topic, 'Make it shorter');
  let count = server.calls.length; await ui.say('Post this on Friday at 9'); ui.has('I cannot post or schedule for you.'); await ui.say('My patient said it helped'); ui.has('That looks like patient information'); assert.equal(server.calls.length, count, 'nothing was sent');
  server = fakeStudio(); let finish = () => {}; server.state.slow = new Promise(done => { finish = done; }); await start('agents', server); await ui.press('New draft'); await ui.type('cs-topic', 'Sleep'); await ui.press('Write my draft'); ui.has('Revi is writing your draft'); await ui.press('Stop'); assert(last(server, 'cancel')); assert.equal(server.rows.size, 0); assert.equal(ui.every('textarea')[0].props.value, 'Sleep', 'the topic is kept'); finish();
  server = fakeStudio(); for (let i = 0; i < 10; i++) server.add({ title: `Draft ${i}` }); await start('agents', server); await ui.press('New draft'); await ui.type('cs-topic', 'One more'); await ui.press('Write my draft'); ui.has('Make room for new drafts'); await ui.press('Go to my drafts'); ui.has('Draft 0');
  server = fakeStudio(); server.state.fail['/generate'] = { status: 429, body: { error: 'Generation limit reached.' } }; await start('agents', server); await ui.press('New draft'); await ui.type('cs-topic', 'Sleep'); await ui.press('Write my draft'); ui.has('Revi can write again in an hour'); await ui.press('Write it myself'); ui.has('Title, only you see it'); await ui.press('Ask Revi to write it'); ui.has('What is it about?');
  await start('agents', fakeStudio({ enabled: false })); await ui.press('New draft'); ui.has('Revi cannot write right now');
  // A lost connection asks again with the same id, so it is never written twice.
  server = fakeStudio(); server.state.fail['/generate'] = new Error('offline'); await start('agents', server); await ui.press('New draft'); await ui.type('cs-topic', 'Sleep'); await ui.press('Write my draft'); ui.has('I could not reach NP Sprout.'); await ui.press('Write my draft'); const ids = server.calls.filter(call => call.body?.requestId).map(call => call.body.requestId); assert.equal(ids.length, 2); assert.equal(ids[0], ids[1]);
  // The list does not load.
  server = fakeStudio(); server.state.fail['/api/content-studio'] = { status: 500, body: { error: 'Broken' } }; await start('manual', server); ui.has('Your drafts did not load'); await ui.press('Try again'); ui.has('Write your first post');
  // Phone: conversation and work are one tap apart.
  await start('agents'); await ui.press('Ask Revi'); await ui.press('Back to Content Studio'); assert.equal(ui.every('button').filter((one: any) => ui.inner(one) === 'Ask Revi').length, 0);

  await ui.end(); console.log(`studio-screens: ok, ${ui.pressed.size} different buttons pressed`); process.exit(0);
}
main().catch(error => { console.error(error); process.exit(1); });
