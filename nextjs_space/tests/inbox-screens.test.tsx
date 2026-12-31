import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import React from 'react';
import { loadScreen, page, screen } from './support/press';
import { fakeInbox } from './support/fake-inbox';
import { fakeInboxChannels } from './support/fake-inbox-channels';

// The Inbox on made-up people: every button is pressed, and what the server kept is checked.
const { UnifiedInbox } = loadScreen(() => require('../components/unified-inbox/unified-inbox'));
const { WebsiteChatPanel } = loadScreen(() => require('../components/website-builder/settings/panels'));
const { INBOX_POLL_MS } = loadScreen(() => require('../components/unified-inbox/use-inbox'));
const ui = screen(), g = globalThis as any;
const start = async (mode: 'agents' | 'manual', server: any = fakeInbox(), more = '') => { page.pathname = '/inbox'; page.search = `view=${mode}${more}`; g.fetch = server.fetch; await ui.show(<UnifiedInbox />); return server; };
const reply = (server: any, id: string) => server.db.replies.find((one: any) => one.id === id);

async function testWidgetMemberMode() {
  const src = fs.readFileSync(path.join(process.cwd(), 'public/brand-voice-widget-v1.js'), 'utf8');
  class Node {
    tagName: string; className = ''; textContent = ''; id = ''; type = ''; value = ''; placeholder = ''; maxLength = 0;
    style: Record<string, string> = {}; attrs: Record<string, string> = {}; children: Node[] = [];
    listeners: Record<string, ((e?: any) => void)[]> = {}; parent: Node | null = null;
    classList = {
      _set: new Set<string>(),
      toggle: (cls: string, force?: boolean) => { const on = force ?? !this.classList._set.has(cls); if (on) this.classList._set.add(cls); else this.classList._set.delete(cls); this.className = Array.from(this.classList._set).join(' '); },
      contains: (cls: string) => this.classList._set.has(cls),
    };
    constructor(tag = 'div') { this.tagName = tag.toUpperCase(); }
    appendChild(child: Node) { child.parent = this; this.children.push(child); return child; }
    removeChild(child: Node) { this.children = this.children.filter(c => c !== child); return child; }
    get firstChild() { return this.children[0] || null; }
    setAttribute(k: string, v: string) { this.attrs[k] = v; }
    getAttribute(k: string) { return this.attrs[k] ?? null; }
    removeAttribute(k: string) { delete this.attrs[k]; }
    addEventListener(k: string, fn: (e?: any) => void) { (this.listeners[k] ||= []).push(fn); }
    dispatch(k: string, ev: any = {}) { (this.listeners[k] || []).forEach(fn => fn({ preventDefault() {}, ...ev })); }
    focus() { focused = this; }
    attachShadow() { return this; }
    set innerHTML(_v: string) { /* static svg only on admin bubble */ }
    scrollTop = 0; scrollHeight = 0;
  }
  let focused: Node | null = null;
  const body = new Node('body');
  const script = new Node('script');
  script.setAttribute('data-key', 'bvw_testKey1234567890');
  (script as any).src = 'https://app.example/brand-voice-widget-v1.js';
  const docListeners: Record<string, ((e?: any) => void)[]> = {};
  const calls: { url: string; method: string; body?: any }[] = [];
  let nextPost: () => Promise<any> = async () => ({ ok: true, json: async () => ({ config: cfg, messages: [], awaitingTeam: true }) });
  let nextGet: () => any = () => ({ config: cfg, messages: [], awaitingTeam: false }), poll: () => void = () => {};
  const cfg = { mode: 'member', title: 'Message us', greeting: 'Hello. Write your question here. Please leave out health details.', online: true, color: '#23864f', sos: true };
  const doc = {
    currentScript: script,
    hidden: false,
    body,
    querySelector: () => script,
    createElement: (tag: string) => new Node(tag),
    createTextNode: (t: string) => { const n = new Node('#text'); n.textContent = t; return n; },
    addEventListener: (k: string, fn: (e?: any) => void) => { (docListeners[k] ||= []).push(fn); },
  };
  const win = {
    location: { href: 'https://site.example/' },
    crypto: { getRandomValues: (a: Uint8Array) => a.fill(7) },
    localStorage: { getItem: () => null, setItem: () => {} },
    document: doc,
    URL,
    setTimeout: (fn: () => void) => { fn(); return 1; },
    setInterval: (fn: () => void) => { poll = fn; return 1; },
    clearInterval: () => {},
    fetch: async (url: string, init?: any) => {
      const method = init?.method || 'GET';
      const body = init?.body ? JSON.parse(init.body) : undefined;
      calls.push({ url: String(url), method, body });
      if (method === 'GET') return { ok: true, json: async () => nextGet() };
      return nextPost();
    },
  };
  vm.runInNewContext(src, { window: win, document: doc, URL, console, setTimeout: win.setTimeout, setInterval: win.setInterval, clearInterval: win.clearInterval, fetch: win.fetch });
  await new Promise(r => setTimeout(r, 10));
  const walk = (n: Node): Node[] => [n, ...n.children.flatMap(walk)];
  const host = body.children[0];
  const all = () => walk(host);
  const textOf = (n: Node): string => n.textContent + n.children.map(textOf).join('');
  const launch = all().find(n => n.className === 'launch')!;
  assert.equal(launch.textContent, 'Chat with us');
  assert.equal(launch.style.display, 'inline-flex');
  launch.dispatch('click');
  await new Promise(r => setTimeout(r, 10));
  const panel = all().find(n => n.tagName === 'SECTION')!;
  assert(panel.classList.contains('open') && panel.classList.contains('member'));
  assert(all().some(n => n.tagName === 'A' && n.getAttribute('href') === 'tel:911' && n.textContent === 'Call 911'));
  assert(all().some(n => n.tagName === 'A' && n.getAttribute('href') === 'tel:988' && n.textContent === 'Call or text 988'));
  assert(textOf(host).includes('This chat is not for emergencies.'));
  assert(textOf(host).includes('Please leave out health details.'));
  // Failed send preserves visitor text
  const input = all().find(n => n.id === 'np-chat-input')!;
  const chatForm = all().find(n => n.tagName === 'FORM')!;
  input.value = 'Do you see adults?';
  nextPost = async () => ({ ok: false, json: async () => ({ error: 'Network down' }) });
  chatForm.dispatch('submit');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(input.value, 'Do you see adults?', 'failed send preserves typed text');
  assert(textOf(host).includes('Your message was not sent. It is still here. Try again.'));
  poll(); await new Promise(r => setTimeout(r, 10));
  assert(textOf(host).includes('Your message was not sent. It is still here. Try again.'), 'the next check does not wipe the "not sent" message');
  // Crisis response shows role="alert"
  nextPost = async () => ({ ok: true, json: async () => ({ config: cfg, messages: [{ id: 'c1', from: 'crisis_notice', text: 'If you are in danger, call 911 now. You can also call or text 988 to reach the Suicide and Crisis Lifeline.', at: new Date().toISOString() }], awaitingTeam: true }) });
  chatForm.dispatch('submit');
  await new Promise(r => setTimeout(r, 10));
  assert(all().some(n => n.getAttribute('role') === 'alert' && textOf(n).includes('call 911 now') && textOf(n).includes('988')));
  const alertNode = all().find(n => n.className === 'm alert')!;
  nextGet = () => ({ config: cfg, messages: [{ id: 'c1', from: 'crisis_notice', text: 'If you are in danger, call 911 now. You can also call or text 988 to reach the Suicide and Crisis Lifeline.', at: 'x' }], awaitingTeam: true });
  poll(); await new Promise(r => setTimeout(r, 10));
  assert.equal(all().find(n => n.className === 'm alert'), alertNode, 'an unchanged chat is not drawn again, so a screen reader does not repeat the alert');
  // Away contact capture validation + submit
  const awayLink = all().find(n => n.className === 'away-link')!;
  awayLink.dispatch('click');
  const awayInput = all().find(n => n.id === 'np-chat-contact')!;
  const awayForm = all().filter(n => n.tagName === 'FORM')[1];
  awayInput.value = 'not-a-contact';
  awayForm.dispatch('submit');
  assert.equal(awayInput.getAttribute('aria-invalid'), 'true');
  assert(textOf(host).includes('Enter an email address or a phone number.'));
  // The server kept an urgent message but could not use the contact: never say that it was saved.
  input.value = 'urgent words'; awayInput.value = 'jo@example';
  nextPost = async () => ({ ok: true, json: async () => ({ config: cfg, messages: [], awaitingTeam: true, contactSaved: false }) });
  awayForm.dispatch('submit');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(calls[calls.length - 1].body.text, 'urgent words', 'a typing mistake in the contact never holds back the message');
  assert(!textOf(host).includes('Your message and contact details were sent.'));
  assert(textOf(host).includes('Enter an email address or a phone number.'));
  awayInput.value = 'visitor@example.com';
  nextPost = async () => { throw new TypeError('Failed to fetch'); };
  awayForm.dispatch('submit');
  await new Promise(r => setTimeout(r, 10));
  assert(!textOf(host).includes('Failed to fetch')); assert(textOf(host).includes('Your message was not sent. It is still here. Try again.'));
  nextPost = async () => ({ ok: true, json: async () => ({ config: cfg, messages: [], awaitingTeam: true, contactSaved: true }) });
  awayForm.dispatch('submit');
  await new Promise(r => setTimeout(r, 10));
  assert(textOf(host).includes('Thank you. Your message and contact details were sent.'));
  // Escape closes and returns focus to launcher
  (docListeners.keydown || []).forEach(fn => fn({ key: 'Escape', preventDefault() {} }));
  assert(!panel.classList.contains('open'));
  assert.equal(focused, launch, 'Escape returns focus to launcher');
  launch.dispatch('click'); await new Promise(r => setTimeout(r, 10));
  assert.equal(chatForm.style.display, 'grid', 'after leaving a contact the visitor can open the chat and write again');
  assert(!/\.(innerHTML)\s*=.*(m\.text|greeting|title|error)/.test(src), 'widget never injects dynamic text with innerHTML');
}

async function main() {
  // ── The 8-second check runs only while the tab is seen ──
  const realInterval = g.setInterval; let tick: (() => void) | null = null;
  g.setInterval = (fn: () => void, ms: number) => { if (ms === INBOX_POLL_MS) tick = fn; return realInterval(() => {}, 1e8); };
  const polled = await start('manual'); g.setInterval = realInterval; assert(tick, 'the inbox checks again by itself');
  const before = polled.calls.length; g.document.visibilityState = 'hidden'; (tick as any)(); await ui.settle(); assert.equal(polled.calls.length, before, 'a hidden tab does not check');
  g.document.visibilityState = 'visible'; (tick as any)(); await ui.settle(); assert(polled.calls.length > before, 'a visible tab checks');

  // ── The list ──
  assert.equal(INBOX_POLL_MS, 8000, 'active-tab poll runs every 8 seconds');
  let server = await start('manual'); ui.has('Waiting for you'); ui.has('3 messages are waiting for you'); ui.has('2 emails ready for your OK');
  assert.equal(ui.every('button').filter((one: any) => one.props.className === 'row' && ui.inner(one).startsWith('David Morales')).length, 1, 'one email is listed once, not twice');
  const filter = ui.every('select').find((one: any) => one.props['aria-label'] === 'Show');
  for (const [value, name] of [['site', 'Alex Sample'], ['text', 'Jordan Sample'], ['email', 'Priya Nair'], ['partner', 'David Morales']]) { filter.props.onChange({ target: { value } }); await ui.settle(); assert(ui.row(name), `${value} shows ${name}`); }
  assert(!ui.row('Jordan Sample')); filter.props.onChange({ target: { value: 'all' } }); await ui.settle();
  await ui.more('Search', 'More: Inbox'); await ui.submit('alex'); assert(ui.row('Alex Sample') && !ui.row('Sam Example')); await ui.press('Close search'); assert(ui.row('Sam Example'));
  await ui.more('Copy my practice email', 'More: Inbox'); assert.deepEqual(ui.copied, ['maya@npsprout.example']); await ui.press('More: Inbox'); assert.equal(ui.link('Use the older layout'), '/inbox?view=older');

  // ── Manual: reply to a partner ──
  server = await start('manual'); await ui.open('David Morales'); ui.has('How long is your wait right now?'); assert(!server.calls.some((call: any) => call.path === '/api/inbox/draft'), 'Ava does not write on her own in Manual mode'); assert(server.db.mail[0].readAt, 'the copy in the practice mailbox is read too');
  await ui.press('Reply to David'); await ui.press('Send reply'); ui.has('Write your reply first.'); await ui.press('Cancel'); await ui.press('Reply to David'); await ui.press('Suggest a reply'); ui.has('Improve my reply'); assert(ui.every('textarea')[0].props.value.includes('7 days'));
  await ui.type('ib-reply', 'Hi David, about [add: days].'); await ui.press('Send reply'); ui.has('Fill in the part in brackets first'); assert.equal(server.state.sent.length, 0); await ui.type('ib-reply', 'Hi David, about 7 days.'); await ui.press('Send reply');
  assert.equal(server.state.sent.length, 1); assert.equal(server.state.sent[0].to, 'david@cedar.example'); assert.equal(server.state.sent[0].subject, 'Re: Referral wait times'); assert(server.state.sent[0].body.startsWith('Hi David, about 7 days.') && server.state.sent[0].body.includes('David Morales wrote:')); ui.has('You replied just now');
  assert(ui.canPress('Next: Lena') || ui.canPress('Next: Jordan')); await ui.more('Write again'); assert(ui.canPress('Send reply'));

  // ── Not sent, then sent once ──
  server = fakeInbox(); server.state.fail['/emails/send'] = new Error('offline'); await start('manual', server); await ui.open('David Morales'); await ui.press('Reply to David'); await ui.type('ib-reply', 'Hello David'); await ui.press('Send reply'); ui.has('I cannot tell if this was sent.'); ui.lacks('This was not sent.'); assert.equal(ui.every('textarea')[0].props.value, 'Hello David'); await ui.press('Try again'); ui.has('You replied just now');
  const ids = server.calls.filter((call: any) => call.path.endsWith('/emails/send')).map((call: any) => call.body.requestId); assert.equal(ids[0], ids[1]); assert.equal(server.state.sent.length, 1);
  server = fakeInbox(); server.state.sandbox = 'maya@npsprout.example'; await start('manual', server); await ui.open('David Morales'); await ui.press('Reply to David'); await ui.type('ib-reply', 'Hello'); await ui.press('Send reply'); ui.has('Test mode is on. This went only to maya@npsprout.example, not to David.');

  // ── Agents: Ava writes, the member sends ──
  server = fakeInbox(); server.state.drafts.push('Hi David,\n\nShorter.\n\nMaya'); await start('agents', server); ui.has('Start with'); await ui.open('David Morales'); assert.equal(server.calls.filter((call: any) => call.path === '/api/inbox/draft').length, 1); ui.has('Your reply, written by Ava'); ui.has('I wrote an answer for you to check.'); assert.equal(server.state.sent.length, 0, 'nothing is sent by itself');
  await ui.say('Make it shorter'); assert(ui.every('textarea')[0].props.value.includes('Shorter.')); await ui.press('Undo the change'); assert(ui.every('textarea')[0].props.value.includes('7 days')); await ui.say('Send it'); ui.has('I do not send anything myself.'); assert.equal(server.state.sent.length, 0);
  await ui.press('Not now'); ui.has('Reply ready for your OK'); await ui.open('David Morales'); await ui.press('Send reply'); assert.equal(server.state.sent.length, 1); ui.has('Your reply to David was sent.');
  server = fakeInbox(); server.state.drafts = []; await start('agents', server); await ui.open('David Morales'); ui.has('I cannot write right now.'); assert(ui.canPress('Reply to David'));
  server = fakeInbox(); server.state.sandbox = 'maya@npsprout.example'; await start('agents', server); ui.lacks('taking new patients'); ui.lacks('Thursday evenings'); ui.lacks('Please call me'); ui.has('Message from your website');
  await ui.open('David Morales'); await ui.press('Send reply'); ui.has('This reply did not go to David.'); ui.lacks('Your reply to David was sent.');
  const quiet = server.calls.length; await ui.say('My patient said thanks'); ui.has('That looks like patient information'); assert(!server.calls.slice(quiet).some((call: any) => call.path === '/api/inbox/draft'));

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
  server = fakeInbox({ empty: true }); await start('manual', server); ui.has('You are all caught up'); assert.equal(ui.every('div').filter((one: any) => /phoneBar/.test(one.props.className || '')).length, 1);
  await start('agents'); assert.equal(ui.every('button').filter((one: any) => ui.inner(one) === 'Ask Ava').length, 0);
  await start('agents'); await ui.open('David Morales'); assert(ui.every('button').find((one: any) => ui.inner(one) === 'Send reply').props['data-agent-send']); await ui.press('Ask Ava'); assert.equal(ui.link('Manual mode'), '/inbox?view=manual');

  // ── Item 66 Part 1: real channel labels, crisis pinning, away email reply, privacy tags ──
  const chServer = fakeInboxChannels({ includeChannelsThreads: true, crisis: true, flags: { webChat: true, meta: true } });
  await start('manual', chServer);
  ui.has('A website chat may be a crisis');
  ui.has('May be a crisis. Read now');
  ui.lacks('I do not feel safe tonight.');
  ui.has('Website chat'); ui.has('Messenger'); ui.has('Instagram'); ui.has('WhatsApp');
  ui.has('Website visitor'); ui.lacks('undefined');
  // Message list carries data-sensitive + data-agent-private
  assert(ui.every('ul').some((one: any) => one.props['data-sensitive'] === 'true' && one.props['data-agent-private'] === 'true'), 'message list is marked sensitive');
  // Crisis thread is pinned first inside Waiting for you
  const rowsList = ui.every('button').filter((one: any) => one.props.className === 'row');
  assert(ui.inner(rowsList[0]).includes('May be a crisis. Read now'), 'crisis thread is pinned to the top');
  // Filter by channel
  const chFilter = ui.every('select').find((one: any) => one.props['aria-label'] === 'Show');
  for (const [val, who] of [['web', 'Morgan Sample'], ['fb', 'Sam Rivera'], ['ig', 'Casey'], ['wa', 'Taylor Brooks']]) {
    chFilter.props.onChange({ target: { value: val } }); await ui.settle(); assert(ui.row(who), `${val} shows ${who}`);
  }
  chFilter.props.onChange({ target: { value: 'all' } }); await ui.settle();
  // Open crisis thread
  await ui.press('Read now');
  ui.has('This message may be about a crisis.');
  ui.has('The visitor was shown 911 and 988.');
  assert(ui.every('div').some((one: any) => one.props['data-sensitive'] === 'true' && one.props['data-agent-private'] === 'true'), 'thread card is marked sensitive');
  // Open closed Instagram 24h window
  await ui.open('Casey'); ui.has("You can't reply now."); ui.has('Instagram allows a reply for 24 hours');
  // Away website-chat visitor who left an email: Reply by email + stable clientRequestId retry
  await ui.open('Morgan Sample');
  ui.has('Left an email: morgan@example.com');
  await ui.press('Reply by email');
  assert(ui.every('textarea').some((one: any) => one.props['data-sensitive'] === 'true' && one.props['data-agent-private'] === 'true'), 'composer is marked sensitive');
  chServer.state.fail['POST /api/messaging/threads/w2/reply'] = new Error('timeout');
  await ui.type('ib-reply', 'Yes, Tuesday evenings are open.');
  await ui.press('Send email');
  ui.has('I cannot tell if this was sent.'); ui.lacks('This was not sent.');
  assert.equal(ui.every('textarea')[0].props.value, 'Yes, Tuesday evenings are open.');
  await ui.press('Try again');
  ui.has('Sent by email');
  const replyReqs = chServer.channelCalls.filter(c => c.method === 'POST' && c.path.includes('/threads/w2/reply'));
  assert.equal(replyReqs.length, 2);
  assert.equal(replyReqs[0].body.clientRequestId, replyReqs[1].body.clientRequestId, 'retry reuses same clientRequestId');
  assert.equal(replyReqs[1].body.via, 'email');

  // The link in a crisis alert opens the chat and also shows it in the list
  await start('manual', fakeInboxChannels({ includeChannelsThreads: true, crisis: true }), '&tab=messages&thread=cr1');
  ui.has('This message may be about a crisis.'); assert(ui.every('button').some((one: any) => one.props.className === 'row' && ui.inner(one).includes('May be a crisis. Read now')), 'the crisis chat is in the list');
  // A contact detail that the server could not save is still shown
  const lost = fakeInboxChannels({ includeChannelsThreads: true });
  (lost.db.texts.find((one: any) => one.id === 'w1') as any).messages.push({ id: 'sys1', direction: 'outbound', kind: 'system', body: 'The visitor left a phone number for a reply: +15035550177. It was not added to this contact, because another one is already saved or it belongs to another contact.', channel: null, authorType: 'system', authorName: 'System', deliveryStatus: 'received', error: null, createdAt: new Date().toISOString() });
  await start('manual', lost); await ui.open('Website visitor'); ui.has('+15035550177'); ui.lacks('On your website now');
  await ui.press('Reply to the visitor'); await ui.type('ib-reply', 'Yes.'); await ui.press('Send reply'); assert(!ui.canPress('Write another text'), 'a website chat is not called a text'); assert(ui.canPress('Write again'));
  await start('manual', chServer);

  // ── Item 74: a conversation can be marked as unread ──
  const later = fakeInboxChannels({ includeChannelsThreads: true });
  const calls = (method: string, id: string) => later.channelCalls.filter(c => c.method === method && c.path.includes(`/threads/${id}`));
  await start('manual', later); await ui.open('Casey'); await ui.more('Mark as unread');
  ui.has('Marked as unread.'); assert.deepEqual(calls('PATCH', 'ig1').map(c => c.body), [{ unread: true }]);
  const casey: any = later.db.texts.find((one: any) => one.id === 'ig1');
  assert.equal(casey.status, 'open', 'it is not archived'); assert.equal(casey.unreadCount, 1, 'it is not read again right away'); assert(ui.inner(ui.row('Casey')).includes('Waiting for your reply'));
  // Marked unread after an answer: the list does not say that the person still waits
  await ui.open('Sam Rivera'); await ui.press('Reply to Sam'); await ui.type('ib-reply', 'Yes, we do.'); await ui.press('Send reply'); await ui.more('Mark as unread');
  assert(ui.row('Sam Rivera')); assert(!ui.inner(ui.row('Sam Rivera')).includes('Waiting for your reply'), 'an answered person is not called waiting');
  // It did not work: the message stays open and says so
  await ui.open('Casey'); later.state.fail['PATCH /api/messaging/threads/ig1'] = { status: 500, body: { error: 'That did not save.' } }; await ui.more('Mark as unread'); ui.has('That did not save.'); ui.lacks('Marked as unread.');
  await ui.more('Archive'); await start('manual', later); assert(!ui.row('Casey'));
  await start('manual', later, '&tab=messages&thread=ig1'); await ui.press('More'); assert(!ui.canPress('Mark as unread'), 'an archived conversation has no Mark as unread');

  // Loading it again would mark it as read, so nothing loads it after "Mark as unread": not a load that was still busy, not a new message, not the 8-second check
  const still = fakeInboxChannels({ includeChannelsThreads: true }), sam: any = still.db.texts.find((one: any) => one.id === 'fb1'), order: string[] = [];
  let hold = '', free = () => {}, check: (() => void) | null = null;
  const slow = { ...still, fetch: async (path: string, init?: any) => {
    const what = `${init?.method || 'GET'} ${path}`, one = path.endsWith('/threads/fb1');
    if (one && hold && what.startsWith(hold)) { hold = ''; await new Promise<void>(done => { free = done; }); }
    const got = await still.fetch(path, init); if (one) order.push(init?.method || 'GET'); return got;
  } };
  const wrote = (id: string) => { sam.lastMessageAt = new Date().toISOString(); sam.unreadCount += 1; sam.messages.push({ id, direction: 'inbound', kind: 'message', body: `New words ${id}`, channel: 'fb', authorType: 'contact', authorName: null, deliveryStatus: 'received', error: null, createdAt: sam.lastMessageAt }); };
  g.setInterval = (fn: () => void, ms: number) => { if (ms === INBOX_POLL_MS) check = fn; return realInterval(() => {}, 1e8); };
  await start('manual', slow); g.setInterval = realInterval;
  await ui.open('Sam Rivera'); assert.deepEqual(order, ['GET']);
  hold = 'GET'; wrote('late1'); check!(); await ui.settle(); await ui.more('Mark as unread'); assert.deepEqual(order, ['GET'], 'it waits for the load that is still busy');
  hold = 'PATCH'; free(); await ui.settle(); wrote('late2'); check!(); await ui.settle(); free(); await ui.settle(); check!(); await ui.settle();
  assert.deepEqual(order, ['GET', 'GET', 'PATCH'], 'it is never loaded again'); ui.has('Marked as unread.'); assert(sam.unreadCount > 0);
  // It was refused while a new message came in: the message is shown after all
  await ui.open('Sam Rivera'); still.state.fail['PATCH /api/messaging/threads/fb1'] = { status: 500, body: { error: 'That did not save.' } }; hold = 'PATCH'; await ui.more('Mark as unread'); wrote('late3'); check!(); await ui.settle(); free(); await ui.settle(); ui.has('That did not save.'); ui.has('New words late3');

  // ── Item 74: only an email or phone number was left: new, but nobody waits for an answer ──
  const left = fakeInboxChannels({ includeChannelsThreads: true }); (left.db.texts.find((one: any) => one.id === 'w1') as any).messages = [{ id: 'sys2', direction: 'outbound', kind: 'system', body: 'The visitor left an email for a reply.', channel: null, authorType: 'system', authorName: 'System', deliveryStatus: 'received', error: null, createdAt: new Date().toISOString() }];
  const groupOf = (name: string) => ui.every('section').map((one: any) => ui.inner(one)).filter((text: string) => text.includes(name)).pop() || '';
  await start('manual', left); assert(groupOf('Website visitor').startsWith('New')); assert(!ui.inner(ui.row('Website visitor')).includes('Waiting for your reply')); assert(groupOf('Morgan Sample').startsWith('Waiting for you'));

  // ── Item 74: a change that the server refuses (preview mode, or not this member's conversation) says why ──
  for (const [status, error] of [[403, 'You are looking at a preview, so nothing is saved.'], [404, 'This conversation was not found.']] as const) {
    const no = fakeInboxChannels({ includeChannelsThreads: true }), refuse = (what: string) => { no.state.fail[what] = { status, body: { error } }; };
    const fresh = async () => { await start('manual', no); await ui.open('Sam Rivera'); ui.lacks(error); };
    for (const name of ['Mark as unread', 'Archive']) { await fresh(); refuse('PATCH /api/messaging/threads/fb1'); await ui.more(name); ui.has(error); }
    await fresh(); refuse('PATCH /api/messaging/threads/fb1'); await ui.more('Assign to a staff member'); await ui.type('ib-staff', 'st1'); await ui.press('Assign'); ui.has(error);
    await fresh(); refuse('POST /api/messaging/threads/fb1/notes'); await ui.more('Add a private note'); await ui.type('ib-one', 'Callback'); await ui.press('Save note'); ui.has(error);
    await fresh(); refuse('POST /api/messaging/threads/fb1/bookings'); await ui.more('Bookings'); await ui.press('Make a booking'); await ui.type('ib-book-when', '2099-01-10T10:00'); await ui.press('Save booking'); ui.has(error);
    await fresh(); refuse('POST /api/messaging/threads/fb1/merge'); await ui.more('Join with another conversation'); await ui.type('ib-join', 't1'); await ui.press('Join them'); ui.has(error);
    await fresh(); refuse('POST /api/messaging/threads/fb1/reply'); await ui.press('Reply to Sam'); await ui.type('ib-reply', 'Yes.'); await ui.press('Send reply'); ui.has(error); assert.equal(ui.every('textarea')[0].props.value, 'Yes.');
  }

  // ── Item 74: a possible crisis leaves the top only after a reply that was sent ──
  const PIN = 'May be a crisis. Read now', topRow = () => ui.inner(ui.every('button').filter((one: any) => one.props.className === 'row')[0]);
  const crisisRow = () => ui.every('button').filter((one: any) => one.props.className === 'row').map((one: any) => ui.inner(one)).find((text: string) => text.includes('Website visitor') && !text.includes('Waiting for your reply'))!;
  for (const noWaiting of [false, true]) {
    const urgent = fakeInboxChannels({ includeChannelsThreads: true, crisis: true, noWaiting });
    await start('manual', urgent); assert(topRow().includes(PIN));
    await ui.press('Read now'); await ui.press('Inbox'); assert(topRow().includes(PIN), 'reading it is not an answer');
    urgent.ways.chat = false;
    await ui.press('Read now'); await ui.press('Reply to the visitor'); await ui.type('ib-reply', 'Please call me now.'); await ui.press('Send reply');
    await start('manual', urgent); assert(topRow().includes(PIN), 'a reply that was not sent is not an answer');
    urgent.ways.chat = true;
    await ui.press('Read now'); await ui.press('Reply to the visitor'); await ui.type('ib-reply', 'Please call me now, I am here.'); await ui.press('Send reply'); ui.has('This message may be about a crisis.');
    await start('manual', urgent);
    if (noWaiting) { assert(topRow().includes(PIN), 'it stays when the server does not say'); continue; }
    ui.lacks(PIN); ui.lacks('A website chat may be a crisis'); assert(!topRow().includes('You replied')); assert(crisisRow().includes('You replied'));
    // The visitor writes again: back to the top
    (urgent.db.texts.find((one: any) => one.id === 'cr1') as any).messages.push({ id: 'mcr9', direction: 'inbound', kind: 'message', body: 'Are you there?', channel: 'web', authorType: 'contact', authorName: null, deliveryStatus: 'received', error: null, createdAt: new Date(Date.now() + 1000).toISOString() });
    await start('manual', urgent); assert(topRow().includes(PIN), 'a new message puts it back on top');
  }

  // ── Item 74: an email that was not sent can go in the website chat only ──
  const ONLY = 'Send in the chat only', HOW = 'The visitor sees it only if they come back to the chat.', words = 'Yes, Tuesday evenings are open.';
  const writeMail = async (server: ReturnType<typeof fakeInboxChannels>) => { await start('manual', server); await ui.open('Morgan Sample'); await ui.press('Reply by email'); ui.lacks(HOW); assert(!ui.canPress(ONLY)); await ui.type('ib-reply', words); await ui.press('Send email'); };
  const replies = (server: ReturnType<typeof fakeInboxChannels>) => server.channelCalls.filter(c => c.method === 'POST' && c.path.includes('/threads/w2/reply')).map(c => c.body);
  let webServer = fakeInboxChannels({ includeChannelsThreads: true }); webServer.ways.email = false;
  await writeMail(webServer); ui.has('This was not sent.'); ui.has('The email service did not accept it.'); ui.has(HOW); assert(ui.canPress('Try again')); ui.lacks('sent by email, not sent');
  const only = ui.every('button').find((one: any) => ui.inner(one) === ONLY); assert(only.props['data-agent-send'], 'an AI helper knows that this button sends');
  only.props.onClick(); only.props.onClick(); await ui.settle();
  assert.deepEqual(replies(webServer).map(one => one.via), ['email', 'channel'], 'two quick presses send once'); assert.equal(replies(webServer)[1].body, words); assert.notEqual(replies(webServer)[0].clientRequestId, replies(webServer)[1].clientRequestId);
  assert.equal(webServer.state.sent.length, 1); ui.has(`Sent in the website chat. ${HOW}`); ui.lacks('Sent by email.'); assert(!ui.canPress(ONLY));
  // "Try again" still sends the email
  webServer = fakeInboxChannels({ includeChannelsThreads: true }); webServer.ways.email = false; await writeMail(webServer); webServer.ways.email = true; await ui.press('Try again'); ui.has('Sent by email.'); assert.deepEqual(replies(webServer).map(one => one.via), ['email', 'email']); assert.equal(replies(webServer)[0].clientRequestId, replies(webServer)[1].clientRequestId);
  // No answer came back: the email may have gone, so the chat is not offered
  webServer = fakeInboxChannels({ includeChannelsThreads: true }); webServer.state.fail['POST /api/messaging/threads/w2/reply'] = new Error('timeout'); await writeMail(webServer); ui.has('I cannot tell if this was sent.'); ui.lacks('This was not sent.'); assert(!ui.canPress(ONLY)); ui.lacks(HOW);
  // The chat is off: nothing is lost, and both ways are still there
  webServer = fakeInboxChannels({ includeChannelsThreads: true }); webServer.ways.email = false; webServer.ways.chat = false; await writeMail(webServer); await ui.press(ONLY);
  ui.has('Website chat is off, so this visitor cannot see your reply.'); assert.equal(ui.every('textarea')[0].props.value, words); assert(ui.canPress(ONLY)); assert(ui.canPress('Send email')); assert(!ui.canPress('Try again'), 'it is clear which button sends the email');
  // The answer about the chat was lost: pressing again keeps the same id, so it cannot show twice
  webServer.ways.chat = true; webServer.state.fail['POST /api/messaging/threads/w2/reply'] = new Error('timeout'); await ui.press(ONLY); assert(ui.canPress(ONLY)); await ui.press(ONLY);
  const inChat = replies(webServer).filter(one => one.via === 'channel'); assert.equal(inChat.length, 3); assert.equal(new Set(inChat.map(one => one.clientRequestId)).size, 1); assert.equal(webServer.state.sent.length, 1);
  await start('manual', chServer);

  // ── Item 66 Part 1: restored More thread tools ──
  await ui.open('Sam Rivera');
  ui.has('You can reply until');
  await ui.more('Saved replies'); ui.has('Choosing one puts it in the box. Nothing is sent.'); await ui.press('Office hours');
  assert.equal(ui.every('textarea')[0].props.value, 'Our office is open Monday to Friday.');
  await ui.more('Assign to a staff member'); await ui.type('ib-staff', 'st1'); await ui.press('Assign');
  ui.has('Assigned to Jamie Sample.');
  await ui.more('Add a private note'); await ui.type('ib-one', 'Callback requested'); await ui.press('Save note');
  ui.has('Callback requested');
  await ui.more('Bookings'); ui.has('No bookings for this person yet.'); await ui.press('Make a booking'); await ui.type('ib-book-when', '2099-01-10T10:00'); await ui.press('Save booking');
  assert.equal(chServer.threadBookings.get('fb1')?.length, 1);
  await ui.more('Join with another conversation'); ui.lacks('You can separate them later.'); await ui.type('ib-join', 't1'); await ui.press('Join them');
  assert.deepEqual(chServer.mergedPairs, [{ into: 'fb1', other: 't1' }]);

  // ── Item 66 Part 2: the Texts row on the Channels screen ──
  const textsRow = () => ui.every('li').find((one: any) => ui.inner(one).startsWith('Text messages'));
  const inRow = (name: string) => textsRow().findAll((one: any) => one.type === 'button').some((one: any) => ui.inner(one) === name);
  const channelsOf = async (sms: any, on = true) => {
    const made = fakeInboxChannels({ includeChannelsThreads: true, flags: { sms: on } });
    Object.assign(made.channels.find(one => one.kind === 'sms')!, sms); await start('manual', made); await ui.more('Channels', 'More: Inbox'); return made;
  };
  await channelsOf({}, false); assert(ui.inner(textsRow()).includes('Not available yet')); assert.equal(textsRow().findAll((one: any) => one.type === 'button').length, 0);
  await channelsOf({ status: 'not_connected', canSimulate: false }); assert(ui.inner(textsRow()).includes('Not connected')); assert(!ui.canPress('Connect test number'), 'a member never sees the test number'); assert(inRow('Ask for a number')); await ui.press('Ask for a number'); assert(ui.heard.includes('np:open-support'));
  await channelsOf({ status: 'waiting' }); assert(ui.inner(textsRow()).includes('Waiting')); assert(!inRow('Ask for a number'));
  await channelsOf({ status: 'needs_attention', accountName: '(503) 555-0199', lastError: 'Texting credentials need attention.' }); assert(ui.inner(textsRow()).includes('Needs attention')); ui.has('Texts are not working right now.'); ui.lacks('credentials'); assert(!inRow('Ask for a number')); assert(inRow('Ask for help')); await ui.press('Ask for help'); assert(ui.heard.includes('np:open-support'));
  await channelsOf({ status: 'connected', accountName: '(503) 555-0199' }); assert(ui.inner(textsRow()).includes('Connected')); assert(ui.inner(textsRow()).includes('(503) 555-0199')); assert.equal(textsRow().findAll((one: any) => one.type === 'button').length, 0);
  // Only in a test copy: a made-up number, asked for once, with a clear answer when it is refused
  const pretend = await channelsOf({ status: 'not_connected', canSimulate: true }); pretend.state.number = null; assert(!ui.canPress('Ask for a number'));
  pretend.state.fail['PATCH /api/messaging/channels'] = { status: 403, body: { error: 'Simulated texting is not enabled.' } }; await ui.press('Connect test number'); ui.has('Simulated texting is not enabled.'); assert(ui.canPress('Connect test number'));
  const connect = ui.every('button').find((one: any) => ui.inner(one) === 'Connect test number'); connect.props.onClick(); connect.props.onClick(); await ui.settle();
  assert.deepEqual(pretend.channelCalls.filter(c => c.method === 'PATCH').map(c => c.body), [{ kind: 'sms', action: 'connect_simulated' }, { kind: 'sms', action: 'connect_simulated' }], 'the refused one, then one for two quick presses');
  ui.lacks('Simulated texting is not enabled.'); assert(ui.inner(textsRow()).includes('(555) 019-0001')); assert(!ui.canPress('Connect test number'));
  await ui.press('Inbox'); await ui.open('Jordan Sample'); assert(ui.canPress('Reply to Jordan'), 'texting works right away');

  // ── Item 66 Part 2: send a text ──
  let check8: (() => void) | null = null;
  const texting = async (noWaiting = false) => {
    const made = fakeInboxChannels({ flags: { sms: true }, noWaiting });
    g.setInterval = (fn: () => void, ms: number) => { if (ms === INBOX_POLL_MS) check8 = fn; return realInterval(() => {}, 1e8); };
    await start('manual', made); g.setInterval = realInterval; await ui.open('Jordan Sample'); return made;
  };
  const next8 = async () => { check8!(); await ui.settle(); }, box = () => ui.every('textarea')[0];
  const jordan = (made: any) => made.db.texts.find((one: any) => one.id === 't1'), sends = (made: any) => made.channelCalls.filter((c: any) => c.method === 'POST' && c.path.includes('/threads/t1/reply')).map((c: any) => c.body);
  let phone = await texting(); await ui.press('Reply to Jordan'); ui.has('0 of 1,600 characters'); assert.equal(box().props.maxLength, 1600);
  await ui.type('ib-reply', 'x'.repeat(1600)); ui.has('1,600 of 1,600 characters'); assert.equal(box().props['aria-describedby'], 'ib-count');
  // The phone company refuses it: the words stay, and Try again uses the same id
  phone.ways.text = false; await ui.type('ib-reply', 'Yes, until 7.'); ui.has('13 of 1,600 characters'); await ui.press('Send text'); ui.has('This was not sent.'); ui.has('The phone company did not accept it.'); assert.equal(box().props.value, 'Yes, until 7.'); ui.lacks('Your last text was not sent.');
  phone.ways.text = true; const again = ui.every('button').find((one: any) => ui.inner(one) === 'Try again'); assert(again.props['data-agent-send']); again.props.onClick(); again.props.onClick(); await ui.settle();
  assert.equal(sends(phone).length, 2, 'two quick presses send once'); assert.equal(sends(phone)[0].clientRequestId, sends(phone)[1].clientRequestId); assert.equal(phone.state.sent.length, 1); assert.equal(jordan(phone).messages.filter((one: any) => one.direction === 'outbound').length, 1); ui.lacks('not sent'); assert(ui.canPress('Write another text'));

  // ── Item 66 Part 2: a text that was sent fails later ──
  const reads = () => phone.channelCalls.filter(c => c.method === 'GET' && c.path.endsWith('/threads/t1')).length;
  await ui.press('Write another text'); await ui.type('ib-reply', 'Half a sent');
  jordan(phone).messages.at(-1).deliveryStatus = 'failed'; ui.lacks('not sent'); await next8();
  ui.has(', not sent'); ui.has('Your last text was not sent.'); assert.equal(box().props.value, 'Half a sent', 'the words being typed stay'); assert(ui.canPress('Send text'));
  let seen = reads(); await next8(); assert.equal(reads(), seen, 'nothing is on its way, so the conversation is not loaded again');
  await ui.press('Send text'); ui.lacks('Your last text was not sent.');
  // The check itself fails: the conversation and the words stay on the screen
  await ui.press('Write another text'); await ui.type('ib-reply', 'More words'); phone.state.fail['GET /api/messaging/threads/t1'] = { status: 500, body: { error: 'Down.' } }; await next8(); ui.lacks('This message did not open'); assert.equal(box().props.value, 'More words');
  jordan(phone).messages.at(-1).deliveryStatus = 'delivered'; await next8(); seen = reads(); await next8(); assert.equal(reads(), seen, 'a delivered text cannot fail any more');
  // After "Mark as unread" the check never loads it again
  phone = await texting(); await ui.press('Reply to Jordan'); await ui.type('ib-reply', 'Yes.'); await ui.press('Send text'); await ui.more('Mark as unread'); seen = reads(); await next8(); assert.equal(reads(), seen); assert(jordan(phone).unreadCount > 0);

  // ── Item 66 Part 2: the list shows a reply that failed, also when the conversation is closed and read ──
  const LOST = 'Your reply was not sent', inGroup = (made: any, line: string, group: string) => { const text = ui.every('section').map((one: any) => ui.inner(one)).filter((one: string) => one.includes('Jordan Sample')).pop() || ''; assert(text.startsWith(group), `Jordan is under ${group}`); assert.equal(ui.inner(ui.row('Jordan Sample')).includes(line), true, line); assert.equal(jordan(made).unreadCount, 0, 'it was read'); };
  for (const missing of [false, true]) {
    phone = await texting(missing); await ui.press('Inbox'); await next8(); inGroup(phone, 'Text message', 'Earlier'); ui.lacks(LOST);
    await ui.open('Jordan Sample'); await ui.press('Reply to Jordan'); await ui.type('ib-reply', 'Yes, until 7.'); await ui.press('Send text'); await ui.press('Inbox'); inGroup(phone, 'Text message', 'Earlier');
    jordan(phone).messages.at(-1).deliveryStatus = 'failed'; await next8();
    if (missing) { inGroup(phone, 'Text message', 'Earlier'); ui.lacks(LOST); continue; }
    inGroup(phone, LOST, 'Waiting for you'); assert(!ui.inner(ui.row('Jordan Sample')).includes('Waiting for your reply'));
    await ui.open('Jordan Sample'); ui.has('Your last text was not sent.'); await ui.more('Mark as unread'); assert(ui.inner(ui.row('Jordan Sample')).includes(LOST));
    await ui.open('Jordan Sample'); await ui.press('Write another text'); await ui.type('ib-reply', 'Until 7 today.'); await ui.press('Send text'); await ui.press('Inbox'); inGroup(phone, 'Text message', 'Earlier'); ui.lacks(LOST);
    // An archived conversation is not put back on the list of things to do
    jordan(phone).messages.at(-1).deliveryStatus = 'failed'; jordan(phone).status = 'closed'; await next8(); assert(!ui.row('Jordan Sample'));
    const shows = ui.every('select').find((one: any) => one.props['aria-label'] === 'Show'); shows.props.onChange({ target: { value: 'archived' } }); await ui.settle(); assert(ui.row('Jordan Sample')); ui.lacks(LOST);
  }
  // A possible crisis keeps its own line and stays first
  phone = fakeInboxChannels({ crisis: true, flags: { sms: true } }); const danger: any = phone.db.texts.find((one: any) => one.id === 'cr1');
  danger.unreadCount = 0; danger.messages.push({ ...danger.messages[0], id: 'mcr3', direction: 'outbound', authorType: 'staff', deliveryStatus: 'failed', createdAt: new Date().toISOString() });
  jordan(phone).messages.push({ ...jordan(phone).messages[0], id: 'x9', direction: 'outbound', authorType: 'staff', deliveryStatus: 'failed', createdAt: new Date().toISOString() });
  await start('manual', phone); assert(topRow().includes(PIN)); assert(!topRow().includes(LOST)); assert(ui.inner(ui.row('Jordan Sample')).includes(LOST));

  // ── Item 66 Part 2: a lost connection is described in one way, also while nothing can be reached ──
  phone = await texting(); await ui.press('Reply to Jordan'); await ui.type('ib-reply', 'Are you there?'); phone.state.fail['POST /api/messaging/threads/t1/reply'] = new Error('offline'); phone.state.fail['GET /api/messaging/threads/t1'] = new Error('offline'); await ui.press('Send text');
  ui.has('I cannot tell if this was sent.'); ui.lacks('This was not sent.'); ui.lacks('did not open'); assert.equal(box().props.value, 'Are you there?'); await ui.press('Try again'); assert.equal(phone.state.sent.length, 1); assert.equal(sends(phone)[0].clientRequestId, sends(phone)[1].clientRequestId); ui.lacks('I cannot tell');
  server = fakeInbox(); await start('manual', server); await ui.press('New email'); await ui.type('ib-to', 'c3'); await ui.type('ib-subject', 'Hello'); await ui.type('ib-text', 'A note.'); await ui.press('Check and send'); server.state.fail['/emails/send'] = new Error('offline'); await ui.press('Send email'); ui.has('I cannot tell if this was sent.'); ui.lacks('This was not sent.'); await ui.press('Try again'); assert.equal(server.state.sent.length, 1);

  // ── Item 66 Part 2: STOP and START ──
  const texted = (made: any, id: string, body: string, consent: string) => { const one = jordan(made); one.contact.smsConsent = consent; one.lastMessageAt = new Date(Date.now() + Number(id)).toISOString(); one.messages.push({ id: `in${id}`, direction: 'inbound', kind: 'message', body, channel: null, authorType: 'contact', authorName: null, deliveryStatus: 'received', error: null, createdAt: one.lastMessageAt }); };
  phone = await texting(); await ui.press('Reply to Jordan'); await ui.type('ib-reply', 'One more thing'); texted(phone, '1000', 'STOP', 'opted_out'); await next8();
  ui.has('Jordan asked not to get texts, so you cannot text back here.'); assert(!ui.canPress('Send text') && !ui.canPress('Reply to Jordan') && !ui.canPress('Write another text')); assert.equal(ui.every('textarea').length, 0);
  await ui.press('More'); assert(!ui.canPress('Saved replies')); assert(ui.canPress('Add a private note')); await ui.press('More');
  texted(phone, '2000', 'START', 'opted_in'); await next8(); assert.equal(box().props.value, 'One more thing', 'the words come back when texts are allowed again'); assert(ui.canPress('Send text'));
  // STOP arrives between two checks: the server refuses, and the screen says why
  jordan(phone).contact.smsConsent = 'opted_out'; await ui.press('Send text'); assert.equal(phone.state.sent.length, 0); ui.has('Jordan asked not to get texts'); assert(!ui.canPress('Try again'));
  await start('manual', chServer); await ui.open('Sam Rivera');

  // ── Item 66 Part 3: connect Messenger and Instagram ──
  const went: string[] = [], cleaned: string[] = [];
  g.window.location = { origin: 'https://app.npsprout.example', href: '', assign: (to: string) => went.push(to) }; g.window.history = { replaceState: (_: unknown, __: string, to: string) => cleaned.push(to) };
  const greens = () => ui.every('button').filter((one: any) => /\bgo\b/.test(one.props.className || '')).map((one: any) => ui.inner(one));
  const twice = async (name: string) => { const one = ui.every('button').filter((node: any) => ui.inner(node) === name)[0]; assert(one, name); one.props.onClick(); one.props.onClick(); await ui.settle(); };
  const asks = (made: any) => made.channelCalls.filter((c: any) => c.path === '/api/messaging/channels/connect').map((c: any) => c.body);
  const metaRow = (name: string) => ui.every('li').find((one: any) => ui.inner(one).startsWith(name)).findAll((one: any) => one.type === 'button')[0];
  const metaServer = (status: string, extra: any = {}) => { const made = fakeInboxChannels({ includeChannelsThreads: true, flags: { meta: true } }); for (const kind of ['facebook', 'instagram']) Object.assign(made.channels.find(one => one.kind === kind)!, { status, accountName: null, lastError: null }, extra); return made; };
  const channelPage = async (made: any, name: string) => { went.length = 0; await start('manual', made); await ui.more('Channels', 'More: Inbox'); metaRow(name).props.onClick(); await ui.settle(); };
  for (const [name, button, need, by] of [['Messenger', 'Continue to Facebook', 'You need a Facebook Page that you manage for your practice.', 'Meta'], ['Instagram', 'Continue to Instagram', 'You need a professional Instagram account for your practice.', 'Instagram']]) {
    const made = metaServer('not_connected'); if (name === 'Instagram') made.signIn.authorizeUrl = 'https://www.instagram.com/oauth/authorize?state=made-up';
    await channelPage(made, name); ui.has(`Connect ${name}`); ui.has(need); ui.has(`You sign in with ${by}`); assert.deepEqual(greens(), [button], 'one main button'); assert.equal(ui.every('input').length, 0);
    await ui.press('Cancel'); ui.has('Choose where messages come from.'); assert.equal(asks(made).length, 0);
    metaRow(name).props.onClick(); await ui.settle(); await twice(button);
    assert.deepEqual(asks(made), [{ kind: name === 'Messenger' ? 'facebook' : 'instagram' }], 'two quick presses ask once'); assert.deepEqual(went, [made.signIn.authorizeUrl]);
  }
  // Only Facebook, Instagram or our own address
  for (const [to, fine] of [['/inbox/pretend?x=1', true], ['https://app.npsprout.example/api/pretend', true], ['https://facebook.com.evil.example/', false], ['http://www.facebook.com/', false], ['https://www.facebook.com@evil.example/', false], ['https://www.facebook.com:444/', false], ['//evil.example/x', false], ['/\\evil.example', false], ['javascript:alert(1)', false], ['https://m.facebook.com/', false], ['', false], [undefined, false], [{}, false]] as const) {
    const made = metaServer('not_connected'); made.signIn.authorizeUrl = to; await channelPage(made, 'Messenger'); await ui.press('Continue to Facebook');
    if (fine) { assert.deepEqual(went, [new URL(to as string, 'https://app.npsprout.example').href]); continue; }
    assert.deepEqual(went, [], `never goes to ${String(to)}`); ui.has('Messenger did not connect'); ui.has('Nothing changed.'); assert.deepEqual(greens(), ['Connect again']);
  }
  // The server refuses: its reason is shown, and the button can be pressed again. The list decides if it is connected after all.
  let meta = metaServer('not_connected'); await channelPage(meta, 'Messenger'); meta.state.fail['POST /api/messaging/channels/connect'] = { status: 403, body: { error: 'Changes cannot be saved in preview mode.' } }; await ui.press('Continue to Facebook'); ui.has('Changes cannot be saved in preview mode.'); assert.deepEqual(went, []); await ui.press('Continue to Facebook'); assert.equal(went.length, 1);
  meta = metaServer('not_connected'); await channelPage(meta, 'Messenger'); Object.assign(meta.channels.find(one => one.kind === 'facebook')!, { status: 'connected', accountName: 'Willow Street (sample Page)' }); await ui.press('Continue to Facebook'); ui.has('Messenger is connected'); assert.deepEqual(went, []);
  // The member leaves while the server is still answering: nothing takes them away
  meta = metaServer('not_connected'); let letGo = () => {}; const lazy = { ...meta, fetch: async (to: string, init?: any) => { if (String(to).endsWith('/connect')) await new Promise<void>(done => { letGo = done; }); return meta.fetch(to, init); } };
  await channelPage(lazy, 'Messenger'); await ui.press('Continue to Facebook'); await ui.press('Cancel'); letGo(); await ui.settle(); assert.deepEqual(went, []); ui.has('Choose where messages come from.');
  metaRow('Messenger').props.onClick(); await ui.settle(); await ui.press('Continue to Facebook'); letGo(); await ui.settle(); assert.equal(went.length, 1);

  // ── Item 66 Part 3: coming back from the sign-in ──
  const comeBack = async (status: string, query: string, made = metaServer(status, status === 'connected' ? { accountName: 'Willow Street (sample Page)' } : {})) => { went.length = 0; cleaned.length = 0; g.window.location.href = `https://app.npsprout.example/inbox?view=manual&${query}`; await start('manual', made, `&${query}`); return made; };
  await comeBack('connected', 'connect=facebook&result=connected'); ui.has('Messenger is connected'); ui.has('Willow Street (sample Page)'); ui.has('24 hours after their last message'); assert.deepEqual(cleaned, ['/inbox?view=manual'], 'both are gone from the address'); assert.deepEqual(greens(), ['Back to inbox']);
  await comeBack('not_connected', 'connect=facebook&result=connected'); ui.lacks('Messenger is connected'); ui.has('Messenger did not connect');
  await comeBack('connected', 'connect=instagram&result=expired'); ui.has('Instagram is connected'); ui.lacks('did not connect');
  await comeBack('not_available', 'connect=instagram&result=failed'); ui.has('Instagram is not available yet');
  for (const [kind, result, says, main] of [
    ['facebook', 'several_accounts', 'You shared more than one Page. Connect again and choose only one.', 'Connect again'], ['instagram', 'several_accounts', 'You shared more than one account.', 'Connect again'],
    ['facebook', 'no_account', 'You did not share a Facebook Page.', 'Connect again'], ['instagram', 'no_account', 'You did not share a professional Instagram account.', 'Connect again'],
    ['facebook', 'missing_permission', 'You did not allow every permission', 'Connect again'], ['facebook', 'expired', 'This sign-in can no longer be used.', 'Connect again'], ['facebook', 'failed', 'Something went wrong during the sign-in.', 'Connect again'],
    ['facebook', 'already_used', 'This Page is already connected to another practice.', 'Ask for help'], ['instagram', 'already_used', 'This account is already connected to another practice.', 'Ask for help'],
  ]) { await comeBack('not_connected', `connect=${kind}&result=${result}`); ui.has(`${kind === 'facebook' ? 'Messenger' : 'Instagram'} did not connect`); ui.has(says); assert.deepEqual(greens(), [main], result); assert(ui.canPress('Back to channels')); }
  let returned = await comeBack('not_connected', 'connect=facebook&result=cancelled'); ui.has('Messenger is not connected yet'); ui.has('You stopped the sign-in. Nothing changed.'); ui.lacks('did not connect'); assert(!ui.every('p').some((one: any) => one.props.role === 'alert')); await twice('Connect again'); assert.equal(asks(returned).length, 1); assert.equal(went.length, 1);
  await comeBack('needs_attention', 'connect=facebook&result=cancelled'); ui.has('Messenger needs attention'); assert.deepEqual(greens(), ['Connect again']);
  // It is shown once
  await comeBack('not_connected', 'connect=facebook&result=failed'); await ui.press('Back to channels'); metaRow('Messenger').props.onClick(); await ui.settle(); ui.has('Connect Messenger'); ui.lacks('did not connect');
  // Values that we do not know are ignored
  for (const query of ['connect=whatsapp&result=connected', 'connect=facebook&result=hello', 'connect=facebook', 'result=failed', 'connect=toString&result=toString']) { await comeBack('connected', query); ui.lacks('is connected'); ui.lacks('did not connect'); ui.has('waiting for you'); assert.deepEqual(cleaned, ['/inbox?view=manual']); }
  await start('manual', metaServer('connected')); assert.equal(cleaned.length, 1, 'a normal address is left alone');
  // The list does not load: nothing is claimed
  const down = metaServer('connected'); down.state.fail['GET /api/messaging/channels'] = { status: 500, body: { error: 'The channels did not load.' } }; await comeBack('', 'connect=facebook&result=connected', down); ui.has('The channels did not load.'); ui.lacks('is connected'); await ui.press('Try again'); ui.has('Messenger is connected');
  // Back button of the browser: the page it kept can be used again
  returned = metaServer('not_connected'); await channelPage(returned, 'Messenger'); await ui.press('Continue to Facebook'); assert(!ui.canPress('Continue to Facebook') || ui.every('button').some((one: any) => one.props.disabled)); g.window.dispatchEvent(Object.assign(new g.CustomEvent('pageshow'), { persisted: true })); await ui.settle(); await ui.press('Continue to Facebook'); assert.equal(went.length, 2);

  // ── Item 66 Part 3: needs attention, and Disconnect ──
  meta = metaServer('needs_attention', { lastError: 'The permission for NP Sprout has ended.' }); await channelPage(meta, 'Instagram'); ui.has('Instagram needs attention'); ui.has('The permission for NP Sprout has ended.'); assert.deepEqual(greens(), ['Connect again']); assert(ui.canPress('Back to channels')); await twice('Connect again'); assert.deepEqual(asks(meta), [{ kind: 'instagram' }]);
  meta = metaServer('connected', { accountName: 'Willow Street (sample Page)' }); await channelPage(meta, 'Messenger'); await ui.press('Disconnect'); ui.has('Disconnect Messenger?'); assert(greens().includes('Keep connected')); assert(!greens().includes('Disconnect')); await twice('Disconnect'); assert.deepEqual(meta.channelCalls.filter(c => c.method === 'PATCH').map(c => c.body), [{ kind: 'facebook', action: 'disconnect' }]); ui.has('Choose where messages come from.');
  // WhatsApp stays as it is
  meta = metaServer('not_connected'); Object.assign(meta.channels.find(one => one.kind === 'whatsapp')!, { status: 'not_connected' }); await channelPage(meta, 'WhatsApp'); ui.has('Connect WhatsApp'); assert.deepEqual(greens(), ['Back to channels']);

  // ── Item 66 Part 3: conversations in Messenger and Instagram ──
  let checkMeta: (() => void) | null = null;
  const metaThread = async (who = 'Sam Rivera') => {
    const made = metaServer('connected'); g.setInterval = (fn: () => void, ms: number) => { if (ms === INBOX_POLL_MS) checkMeta = fn; return realInterval(() => {}, 1e8); };
    await start('manual', made); g.setInterval = realInterval; await ui.open(who); return made;
  };
  const checkNow = async () => { checkMeta!(); await ui.settle(); }, samOf = (made: any) => made.db.texts.find((one: any) => one.id === 'fb1'), samReplies = (made: any) => made.channelCalls.filter((c: any) => c.method === 'POST' && c.path.endsWith('/threads/fb1/reply')).map((c: any) => c.body), samReads = (made: any) => made.channelCalls.filter((c: any) => c.method === 'GET' && c.path.endsWith('/threads/fb1')).length;
  const CLOSED = "You can't reply now. Messenger allows a reply for 24 hours after their last message. You can write again when Sam does.";
  let dm = await metaThread(); const closing = new Date(samOf(dm).window.closesAt); ui.has(`You can reply until ${closing.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}${closing.toDateString() === new Date().toDateString() ? '' : ' tomorrow'}.`);
  let readsNow = samReads(dm); await checkNow(); assert.equal(samReads(dm), readsNow, 'an open conversation with nothing on its way is not loaded again');
  // The time ends while the screen is open: the box closes at the next check, and the words stay
  await ui.press('Reply to Sam'); await ui.type('ib-reply', 'Yes, we do.'); samOf(dm).window.closesAt = new Date(Date.now() - 1000).toISOString();
  // (the screen learned the old time, so it reads again when that time has passed)
  const realNow = Date.now; Date.now = () => realNow() + 25 * 3600000; await checkNow(); Date.now = realNow;
  ui.has(CLOSED); assert.equal(ui.every('textarea').length, 0); ui.has('Your reply, not sent'); ui.has('Yes, we do.'); ui.lacks('template'); assert(!ui.canPress('Send reply') && !ui.canPress('Try again')); await ui.press('More'); assert(!ui.canPress('Saved replies')); await ui.press('More');
  samOf(dm).window.closesAt = new Date(Date.now() + 3600000).toISOString(); samOf(dm).lastMessageAt = new Date().toISOString(); await checkNow(); assert.equal(ui.every('textarea')[0].props.value, 'Yes, we do.', 'they wrote again, so the words are back in the box'); ui.lacks('Your reply, not sent');
  // The time ends between two checks: the server refuses, the screen says why, and the words stay
  samOf(dm).window.closesAt = new Date(Date.now() - 1000).toISOString(); await ui.press('Send reply'); ui.has('This was not sent.'); ui.has(CLOSED); assert.equal(ui.text().split(CLOSED).length, 2, 'the reason is there once'); ui.has('Your reply, not sent'); ui.has('Yes, we do.'); assert.equal(dm.state.sent.length, 0);
  // A closed Instagram conversation
  dm = await metaThread('Casey'); ui.has('You can write again when Casey does.'); ui.lacks('Your reply, not sent'); assert(!ui.canPress('Reply to Casey')); await ui.press('More'); assert(!ui.canPress('Saved replies')); assert(ui.canPress('Archive')); ui.lacks('template'); await ui.press('More');
  // A failed reply: the same id on "Try again", and no offer to connect while the channel is fine
  dm = await metaThread(); dm.ways.meta = false; await ui.press('Reply to Sam'); await ui.type('ib-reply', 'Yes, we do.'); await ui.press('Send reply'); ui.has('This was not sent.'); assert.equal(ui.every('textarea')[0].props.value, 'Yes, we do.'); assert(!ui.canPress('Connect Messenger again'));
  // The permission ended: a way to "Connect again", also when the first failure had another reason
  Object.assign(dm.channels.find(one => one.kind === 'facebook')!, { status: 'needs_attention', lastError: 'The permission for NP Sprout has ended.' }); await ui.press('Try again'); assert(ui.canPress('Connect Messenger again')); assert.deepEqual(greens(), ['Try again']);
  await ui.press('Connect Messenger again'); ui.has('Messenger needs attention'); assert.deepEqual(greens(), ['Connect again']); assert.equal(asks(dm).length, 0, 'opening it does not sign in yet');
  await ui.press('Channels'); await ui.press('Inbox'); await ui.open('Sam Rivera'); assert.equal(ui.every('textarea')[0].props.value, 'Yes, we do.', 'the words are still there'); assert(ui.canPress('Connect Messenger again'));
  Object.assign(dm.channels.find(one => one.kind === 'facebook')!, { status: 'connected' }); dm.ways.meta = true; await twice('Send reply'); assert.equal(samReplies(dm).length, 3); assert.equal(new Set(samReplies(dm).map((one: any) => one.clientRequestId)).size, 1); assert.equal(dm.state.sent.length, 1); assert(!ui.canPress('Connect Messenger again'));
  // It fails later, or nobody can tell
  await ui.press('Write again'); await ui.type('ib-reply', 'Half a sent'); samOf(dm).messages.at(-1).deliveryStatus = 'failed'; await checkNow(); ui.has('Your last reply was not sent.'); ui.lacks('Your last text'); assert.equal(ui.every('textarea')[0].props.value, 'Half a sent');
  dm.state.fail['POST /api/messaging/threads/fb1/reply'] = new Error('offline'); await ui.press('Send reply'); ui.has('I cannot tell if this was sent.'); ui.lacks('This was not sent.'); await ui.press('Try again'); const lastTwo = samReplies(dm).slice(-2); assert.equal(lastTwo[0].clientRequestId, lastTwo[1].clientRequestId); assert.equal(dm.state.sent.length, 2);
  // Nobody can tell, and then the time ends: the words stay, and the screen does not say that they were not sent
  dm = await metaThread(); await ui.press('Reply to Sam'); await ui.type('ib-reply', 'Yes, we do.'); dm.state.fail['POST /api/messaging/threads/fb1/reply'] = new Error('offline'); await ui.press('Send reply'); samOf(dm).window.closesAt = new Date(Date.now() - 1000).toISOString(); Date.now = () => realNow() + 25 * 3600000; await checkNow(); Date.now = realNow; ui.has(CLOSED); ui.has('I cannot tell if this was sent.'); ui.has('Yes, we do.'); ui.lacks('not sent');
  await start('manual', chServer); await ui.open('Sam Rivera');

  // ── Item 66 Part 1: Channels screen, Website chat setup, Disconnect confirm ──
  await ui.press('Inbox');
  await ui.more('Channels', 'More: Inbox');
  ui.has('Choose where messages come from.');
  ui.has('Connected'); ui.has('Needs attention'); ui.has('Not available yet');
  assert.equal(ui.every('input').filter((n: any) => /token/i.test(n.props.placeholder || '')).length, 0, 'never asks for pasted tokens');
  await ui.press('Set up');
  ui.has('Chat on my website');
  ui.has('Off. Visitors do not see it.');
  const sw = ui.every('input').find((n: any) => n.props.role === 'switch');
  assert(sw, 'website chat uses role="switch"');
  sw.props.onChange({ target: { checked: true } }); await ui.settle();
  ui.has('On in your draft. Not live yet.');
  assert.equal(ui.link('Open website builder'), '/my-website?live=1');
  // Live, then switched off in the draft: visitors still see it, so the screen must say so
  Object.assign(chServer.channels.find(c => c.kind === 'website')!, { status: 'on', live: true });
  await ui.press('Channels'); await ui.press('Inbox'); await ui.more('Channels', 'More: Inbox'); await ui.press('Settings');
  ui.has('On. Visitors can see it.'); assert(ui.canPress('See what visitors see'));
  Object.assign(chServer.channels.find(c => c.kind === 'website')!, { status: 'off', live: true });
  await ui.press('Channels'); await ui.press('Inbox'); await ui.more('Channels', 'More: Inbox'); await ui.press('Set up');
  ui.lacks('Visitors do not see it.'); ui.has('Off in your draft. Visitors still see it.'); assert.equal(ui.link('Open website builder'), '/my-website?live=1');
  // Manage connected Facebook Page -> Disconnect confirm keeps earlier conversations
  await ui.press('Channels');
  await ui.press('Manage Messenger');
  ui.has('Messenger is connected');
  await ui.press('Disconnect');
  ui.has('Earlier conversations stay in the inbox.');
  await ui.press('Keep connected');
  assert.equal(chServer.channels.find(c => c.kind === 'facebook')?.status, 'connected');
  await ui.press('Disconnect');
  const confirmBtn = ui.every('button').filter((n: any) => ui.inner(n) === 'Disconnect')[0];
  assert(confirmBtn, 'Disconnect confirmation button present');
  confirmBtn.props.onClick(); await ui.settle();
  assert.equal(chServer.channels.find(c => c.kind === 'facebook')?.status, 'not_connected');

  // ── Item 66 Part 1: the same switch in the website builder settings ──
  const asked: any[] = [], chat = { enabled: false, live: false, needsPublish: false }; let refuse = false, reloaded = 0;
  g.fetch = async (url: string, init: any) => { asked.push({ url, method: init.method, body: JSON.parse(init.body) }); return new Response(JSON.stringify(refuse ? { error: 'Website chat is not available yet.' } : { ok: true }), { status: refuse ? 400 : 200 }); };
  const panelOf = (now: typeof chat) => <WebsiteChatPanel settings={{ websiteChat: now } as any} reload={async () => { reloaded += 1; }} close={() => {}} see={() => {}} />;
  const flip = async (checked: boolean) => { ui.every('input').find((n: any) => n.props.role === 'switch').props.onChange({ target: { checked } }); await ui.settle(); };
  await ui.show(panelOf(chat)); ui.has('Off. Visitors do not see it.'); ui.has('call 911'); await flip(true);
  assert.equal(asked[0].method, 'PATCH'); assert.deepEqual(asked[0].body, { websiteChat: true }); assert.equal(reloaded, 1);
  refuse = true; await flip(true); ui.has('Website chat is not available yet.'); assert.equal(reloaded, 1);
  await ui.show(panelOf({ enabled: true, live: false, needsPublish: true })); ui.has('On in your draft. Not live yet.');
  await ui.show(panelOf({ enabled: true, live: true, needsPublish: false })); ui.has('On. Visitors can see it.');
  await ui.show(panelOf({ enabled: false, live: true, needsPublish: true })); ui.has('Off in your draft. Visitors still see it.');

  // The older layout: list, conversation, reply box and contact details are marked, so on-screen agents skip them
  assert.equal(fs.readFileSync(path.join(process.cwd(), 'components/np-inbox/messages-view.tsx'), 'utf8').split('data-sensitive="true"').length - 1, 4);

  // ── Item 66 Part 1: Visitor widget member mode (visitor.html contract) ──
  await testWidgetMemberMode();

  await ui.end(); console.log(`inbox-screens: ok, ${ui.pressed.size} different buttons pressed`); process.exit(0);
}
main().catch(error => { console.error(error); process.exit(1); });
