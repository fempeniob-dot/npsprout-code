import assert from 'node:assert/strict';
import React from 'react';
import { loadScreen, page, screen } from './support/press';
import { fakeInbox } from './support/fake-inbox';

// The Inbox on made-up people: every button is pressed, and what the server kept is checked.
const { UnifiedInbox } = loadScreen(() => require('../components/unified-inbox/unified-inbox'));
const ui = screen(), g = globalThis as any;
const start = async (mode: 'agents' | 'manual', server = fakeInbox(), more = '') => { page.pathname = '/inbox'; page.search = `view=${mode}${more}`; g.fetch = server.fetch; await ui.show(<UnifiedInbox />); return server; };
const reply = (server: any, id: string) => server.db.replies.find((one: any) => one.id === id);

async function main() {
  // ── The list ──
  let server = await start('manual'); ui.has('Waiting for you'); ui.has('3 messages are waiting for you'); ui.has('2 emails ready for your OK');
  assert.equal(ui.every('button').filter((one: any) => one.props.className === 'row' && ui.inner(one).startsWith('David Morales')).length, 1, 'one email is listed once, not twice');
  const filter = ui.every('select').find((one: any) => one.props['aria-label'] === 'Show');
  for (const [value, name] of [['site', 'Alex Sample'], ['text', 'Jordan Sample'], ['email', 'Priya Nair'], ['partner', 'David Morales']]) { filter.props.onChange({ target: { value } }); await ui.settle(); assert(ui.row(name), `${value} shows ${name}`); }
  assert(!ui.row('Jordan Sample')); filter.props.onChange({ target: { value: 'all' } }); await ui.settle();
  await ui.more('Search', 'More: Inbox'); await ui.submit('alex'); assert(ui.row('Alex Sample') && !ui.row('Sam Example')); await ui.press('Close search'); assert(ui.row('Sam Example'));
  await ui.more('Copy my practice email', 'More: Inbox'); assert.deepEqual(ui.copied, ['maya@npsprout.example']); await ui.press('More: Inbox'); assert.equal(ui.link('Use the older layout'), '/inbox?view=older');

  // ── Manual: reply to a partner ──
  server = await start('manual'); await ui.open('David Morales'); ui.has('How long is your wait right now?'); assert(!server.calls.some(call => call.path === '/api/inbox/draft'), 'Ava does not write on her own in Manual mode'); assert(server.db.mail[0].readAt, 'the copy in the practice mailbox is read too');
  await ui.press('Reply to David'); await ui.press('Send reply'); ui.has('Write your reply first.'); await ui.press('Cancel'); await ui.press('Reply to David'); await ui.press('Suggest a reply'); ui.has('Improve my reply'); assert(ui.every('textarea')[0].props.value.includes('7 days'));
  await ui.type('ib-reply', 'Hi David, about [add: days].'); await ui.press('Send reply'); ui.has('Fill in the part in brackets first'); assert.equal(server.state.sent.length, 0); await ui.type('ib-reply', 'Hi David, about 7 days.'); await ui.press('Send reply');
  assert.equal(server.state.sent.length, 1); assert.equal(server.state.sent[0].to, 'david@cedar.example'); assert.equal(server.state.sent[0].subject, 'Re: Referral wait times'); assert(server.state.sent[0].body.startsWith('Hi David, about 7 days.') && server.state.sent[0].body.includes('David Morales wrote:')); ui.has('You replied just now');
  assert(ui.canPress('Next: Lena') || ui.canPress('Next: Jordan')); await ui.more('Write again'); assert(ui.canPress('Send reply'));

  // ── Not sent, then sent once ──
  server = fakeInbox(); server.state.fail['/emails/send'] = new Error('offline'); await start('manual', server); await ui.open('David Morales'); await ui.press('Reply to David'); await ui.type('ib-reply', 'Hello David'); await ui.press('Send reply'); ui.has('This was not sent.'); assert.equal(ui.every('textarea')[0].props.value, 'Hello David'); await ui.press('Try again'); ui.has('You replied just now');
  const ids = server.calls.filter(call => call.path.endsWith('/emails/send')).map(call => call.body.requestId); assert.equal(ids[0], ids[1]); assert.equal(server.state.sent.length, 1);
  server = fakeInbox(); server.state.sandbox = 'maya@npsprout.example'; await start('manual', server); await ui.open('David Morales'); await ui.press('Reply to David'); await ui.type('ib-reply', 'Hello'); await ui.press('Send reply'); ui.has('Test mode is on. This went only to maya@npsprout.example, not to David.');

  // ── Agents: Ava writes, the member sends ──
  server = fakeInbox(); server.state.drafts.push('Hi David,\n\nShorter.\n\nMaya'); await start('agents', server); ui.has('Start with'); await ui.open('David Morales'); assert.equal(server.calls.filter(call => call.path === '/api/inbox/draft').length, 1); ui.has('Your reply, written by Ava'); ui.has('I wrote an answer for you to check.'); assert.equal(server.state.sent.length, 0, 'nothing is sent by itself');
  await ui.say('Make it shorter'); assert(ui.every('textarea')[0].props.value.includes('Shorter.')); await ui.press('Undo the change'); assert(ui.every('textarea')[0].props.value.includes('7 days')); await ui.say('Send it'); ui.has('I do not send anything myself.'); assert.equal(server.state.sent.length, 0);
  await ui.press('Not now'); ui.has('Reply ready for your OK'); await ui.open('David Morales'); await ui.press('Send reply'); assert.equal(server.state.sent.length, 1); ui.has('Your reply to David was sent.');
  server = fakeInbox(); server.state.drafts = []; await start('agents', server); await ui.open('David Morales'); ui.has('I cannot write right now.'); assert(ui.canPress('Reply to David'));
  // In test mode the partner got nothing, so Ava may not say it was sent. The list never shows what a possible patient wrote.
  server = fakeInbox(); server.state.sandbox = 'maya@npsprout.example'; await start('agents', server); ui.lacks('taking new patients'); ui.lacks('Thursday evenings'); ui.lacks('Please call me'); ui.has('Message from your website');
  await ui.open('David Morales'); await ui.press('Send reply'); ui.has('This reply did not go to David.'); ui.lacks('Your reply to David was sent.');
  const quiet = server.calls.length; await ui.say('My patient said thanks'); ui.has('That looks like patient information'); assert(!server.calls.slice(quiet).some(call => call.path === '/api/inbox/draft'));

  // ── Archive, unread, restore: both copies move ──
  server = await start('manual'); await ui.open('David Morales'); await ui.more('Mark as unread'); assert.equal(reply(server, 'r1').readAt, null); assert.equal(server.db.mail[0].readAt, null); await ui.open('David Morales'); await ui.more('Archive'); assert(reply(server, 'r1').archivedAt && server.db.mail[0].archivedAt); ui.has('Archived.'); assert(!ui.row('David Morales'));
  ui.every('select').find((one: any) => one.props['aria-label'] === 'Show').props.onChange({ target: { value: 'archived' } }); await ui.settle(); await ui.open('David Morales'); await ui.press('Move back to inbox'); assert.equal(reply(server, 'r1').archivedAt, null); assert.equal(server.db.mail[0].archivedAt, null);

  // ── The partner's page ──
  server = await start('manual'); await ui.open('David Morales'); await ui.more('Open contact'); ui.has('Allowed'); await ui.press('Plan a visit'); await ui.press('Save the visit'); ui.has('Pick a day for the visit.'); await ui.type('ib-one', '2020-01-01'); await ui.press('Save the visit'); ui.has('This day has passed.'); await ui.type('ib-one', '2099-01-05'); await ui.press('Save the visit'); assert.equal(server.people[0].nextFollowUpAt as any, '2099-01-05'); ui.has('Your visit is saved'); await ui.press('Message');
  await ui.more('Add a private note'); await ui.press('Save note'); ui.has('Write a note first.'); await ui.type('ib-one', 'Prefers fax'); await ui.press('Save note'); assert.equal(reply(server, 'r1').notes[0].description, 'Prefers fax'); await ui.more('Stop emails'); await ui.press('Keep emails on'); assert(!server.state.suppressed.has('david@cedar.example')); await ui.more('Stop emails'); await ui.press('Stop emails'); assert(server.state.suppressed.has('david@cedar.example')); ui.has('Emails to David are off'); assert(!ui.canPress('Reply to David'));

  // ── Opted out ──
  server = await start('agents'); await ui.open('Hannah Lindholm'); ui.has('Hannah Lindholm opted out'); assert(!ui.canPress('Reply to Hannah')); await ui.press('Plan a step without email'); ui.has('Which day?'); await ui.press('Cancel'); await ui.more('Open contact'); ui.has('Off. No emails go to Hannah'); const allow = ui.every('button').find((one: any) => ui.inner(one) === 'Allow emails again'); assert(allow.props['data-agent-private'], 'an on-screen agent cannot press it'); await ui.press('Message'); await ui.press('OK'); ui.has('Inbox');

  // ── A sender nobody knows ──
  server = await start('manual'); await ui.open('Priya Nair'); ui.has('1 link is hidden until you say who this is.'); await ui.press('Say who this is'); await ui.press('Save'); ui.has('Choose a contact first.'); await ui.press('Cancel'); await ui.press('Say who this is'); await ui.type('ib-who', 'c1'); await ui.press('Save'); assert.equal(reply(server, 'r2').contactId, 'c1'); assert(ui.canPress('Reply to David'));
  server = await start('manual'); await ui.open('Priya Nair'); await ui.press('Ignore'); assert(reply(server, 'r2').ignoredAt);

  // ── Other email, website, texts ──
  server = await start('manual'); await ui.open('City Library'); ui.has('1 file came with this email.'); await ui.press('Reply to City'); await ui.type('ib-reply', 'Thank you.'); await ui.press('Send reply'); assert.deepEqual(server.state.sent[0], { to: 'rooms@library.example', body: 'Thank you.' });
  await ui.press('Inbox'); await ui.open('Alex Sample'); ui.has('This may be a patient.'); assert(!ui.canPress('Suggest a reply')); await ui.press('Reply to Alex'); assert(!ui.canPress('Suggest a reply'), 'Ava never reads what may be a patient message'); await ui.type('ib-reply', 'Yes, by video.'); await ui.press('Send reply'); assert.equal(server.state.sent[1].to, 'alex@example.com'); assert.equal(server.db.site[0].stage, 'contacted');
  await ui.type('ib-stage', 'scheduled'); await ui.settle(); assert.equal(server.db.site[0].stage, 'scheduled'); await ui.more('Edit my private note'); await ui.type('ib-one', 'Call on Monday'); await ui.press('Save note'); assert.equal(server.db.site[0].notes, 'Call on Monday'); await ui.more('Archive'); assert.equal(server.db.site[0].stage, 'archived');
  await ui.open('Sam Example'); assert.equal(ui.link('Call Sam'), 'tel:5035550149');
  await ui.press('Inbox'); await ui.open('Jordan Sample'); assert.equal(server.db.texts[0].unreadCount, 0); await ui.press('Reply to Jordan'); await ui.type('ib-reply', 'Yes, until 7.'); await ui.press('Send text'); assert.equal(server.state.sent[2].to, '+15035550150'); await ui.press('Write another text'); await ui.more('Archive'); assert.equal(server.db.texts[0].status, 'closed');
  server = fakeInbox(); server.state.number = null; await start('manual', server); await ui.open('Jordan Sample'); await ui.press('Ask for a phone number'); assert(ui.heard.includes('np:open-support')); assert(!ui.canPress('Send text'));
  server = fakeInbox(); server.state.connected = false; await start('manual', server); await ui.open('Jordan Sample'); await ui.press('Reply to Jordan'); await ui.type('ib-reply', 'Hello'); await ui.press('Send text'); ui.has('This was saved here but not sent.');
  server = fakeInbox(); server.db.texts[0].contact.smsConsent = 'opted_out'; await start('manual', server); await ui.open('Jordan Sample'); ui.has('Jordan asked not to get texts'); assert(!ui.canPress('Reply to Jordan'));

  // ── Maildred's follow-ups ──
  server = await start('agents'); await ui.open('Lena Park'); ui.has('Maildred looks after the follow-ups.'); ui.has('Approve 2 emails to Lena Park?'); ui.has('3 waiting'); assert.equal(ui.every('button').filter((one: any) => ui.inner(one) === 'Approve all 2').length, 1, 'the buttons are in the bar only'); await ui.press('More'); assert.equal(ui.link('Talk to Maildred'), '/agents?agent=maildred'); await ui.press('More'); await ui.press('Not now'); ui.has('Nothing was sent. The emails are kept.'); await ui.press('Back to inbox');
  server = await start('agents'); await ui.open('Lena Park'); await ui.press('Approve all 2'); ui.has('Follow-ups are on'); await ui.press('Stop follow-ups'); assert.equal(server.db.runs[0].status, 'stopped'); await ui.press('Back to inbox'); await ui.open('Lena Park'); ui.has('Follow-ups stopped');

  // ── New email ──
  server = await start('manual'); await ui.press('New email'); await ui.press('Check and send'); ui.has('Choose who it is for.'); await ui.type('ib-to', 'c3'); await ui.press('Check and send'); ui.has('Add a subject and a message.'); await ui.type('ib-subject', 'Hello'); await ui.type('ib-text', 'A short note.'); await ui.press('Check and send'); ui.has('Send this to Lena Park?'); assert.equal(server.state.sent.length, 0); await ui.press('Keep editing'); await ui.press('Check and send'); await ui.press('Send email'); assert.deepEqual(server.state.sent, [{ to: 'lena@example.com', subject: 'Hello', body: 'A short note.' }]); ui.has('Your email to Lena Park is sent.');
  await ui.press('New email'); await ui.type('ib-to', 'c2'); await ui.type('ib-subject', 'Hello'); await ui.type('ib-text', 'A note.'); await ui.press('Check and send'); await ui.press('Send email'); ui.has('This was not sent. They opted out of your emails.');

  // ── Old links, empty, a part that does not load ──
  await start('manual', fakeInbox(), '&tab=messages&thread=t1'); ui.has('Text message, (503) 555-0150'); await start('manual', fakeInbox(), '&tab=inquiries&inquiry=s1'); ui.has('From your website'); await start('manual', fakeInbox(), '&msg=m1'); assert(ui.canPress('Reply to David'), 'the copy opens the partner reply'); await start('manual', fakeInbox(), '&msg=gone'); ui.has('This message did not open');
  await start('agents', fakeInbox({ empty: true })); ui.has('You are all caught up'); ui.has('Nothing is waiting for you.');
  server = fakeInbox(); server.state.fail['/api/np-inbox/inquiries'] = { status: 500, body: {} }; await start('manual', server); ui.has('Some messages did not load.'); assert(ui.row('David Morales')); await ui.press('Try again'); ui.lacks('Some messages did not load.');
  // An empty inbox: one New email button on a wide screen, and no second way to Ava on the list.
  server = fakeInbox({ empty: true }); await start('manual', server); ui.has('You are all caught up'); assert.equal(ui.every('div').filter((one: any) => /phoneBar/.test(one.props.className || '')).length, 1);
  await start('agents'); assert.equal(ui.every('button').filter((one: any) => ui.inner(one) === 'Ask Ava').length, 0);
  // Every button that sends is marked, so an on-screen agent has to ask first.
  await start('agents'); await ui.open('David Morales'); assert(ui.every('button').find((one: any) => ui.inner(one) === 'Send reply').props['data-agent-send']); await ui.press('Ask Ava'); assert.equal(ui.link('Manual mode'), '/inbox?view=manual');

  await ui.end(); console.log(`inbox-screens: ok, ${ui.pressed.size} different buttons pressed`); process.exit(0);
}
main().catch(error => { console.error(error); process.exit(1); });
