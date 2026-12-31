// An agent working on the screen must stop at every button that sends, schedules or starts emails that go out by themselves.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Module from 'node:module';
import { join } from 'node:path';
import { createElement } from 'react';
import { load as cheerio, type CheerioAPI } from 'cheerio';
import type { Element as Tag } from 'domhandler';
import * as sendActions from '../lib/browser-vision/send-actions';
import { fakeInbox } from './support/fake-inbox';
import { loadScreen, page, screen } from './support/press';

const { sendLabel, sendsSomething } = sendActions;
const root = join(__dirname, '..'), read = (file: string) => readFileSync(join(root, file), 'utf8');

// Every label on a sending button in the app today, and close relatives.
const ASKS = [
  'Send', 'Send reply', 'Send Email', 'Send template', 'Send now', 'Send test mail', 'Send a test to me', 'Send 1 card', 'Send 12 cards', 'Send to 12 people',
  'Send Handwritten Card (1 credit)', 'Send message', 'Resend', 'Re-send', 'Resend email', 'Approve and send', 'Save & send', '✉ Send', '  SEND  ',
  'Schedule', 'Schedule send', 'Schedule email', 'Schedule for Monday', 'Schedule approved post', 'Reschedule', 'Approve and schedule',
  'Start sequence', 'Start a sequence', 'Restart sequence', 'Resume', 'Resume sequence', 'Resume all', 'Resume sending', 'Unpause', 'Start follow-ups', 'Launch campaign', 'Turn on automatic follow-ups',
  'Enroll', 'Enroll 3 Contacts', 'Enroll 1 Contact', 'Email everyone I just added (4)', 'Mail it', 'Text them', 'Post now',
];
const ORDINARY = [
  'Sender details', 'Sender', 'Sent', 'Sent 3 days ago', 'Send settings', 'Send window', 'Send history', 'Schedule settings', 'Scheduled', 'Scheduled (3)', 'Your schedule', 'View schedule', 'Edit schedule',
  'Sequences', 'New sequence', 'Edit sequence', 'Pause', 'Stop', 'Reply', 'Save draft', 'Preview my mail', 'Review my mail', 'Confirm addresses', 'Next', 'Back', 'Cancel', 'Start my website', 'Continue', 'Continue to email preview',
  'Inbox', 'Contacts', 'Email templates', 'Mail history', 'Suggest a reply', 'Weekend hours', 'Add contact', 'Resume builder', 'Posted', '', null,
];
for (const label of ASKS) assert(sendLabel(label), `must wait for the member: ${label}`);
for (const label of ORDINARY) assert(!sendLabel(label), `must keep working: ${label}`);

// Real markup. Cheerio stands in for the page.
class El {
  constructor(private $: CheerioAPI, private tag: Tag) {}
  get tagName() { return this.tag.tagName.toUpperCase(); }
  get textContent() { return this.$(this.tag).text(); }
  getAttribute(name: string) { return this.$(this.tag).attr(name) ?? null; }
  closest(selector: string) { const found = this.$(this.tag).closest(selector)[0] as Tag | undefined; return found ? new El(this.$, found) : null; }
  querySelectorAll(selector: string) { return this.$(this.tag).find(selector).toArray().map(tag => new El(this.$, tag as Tag)); }
}
const at = (html: string, selector = '#x') => { const $ = cheerio(html); return sendsSomething(new El($, $(selector)[0] as unknown as Tag) as unknown as Element, id => { const found = $(`[id="${id}"]`)[0]; return found ? new El($, found as unknown as Tag) : null; }); };
const asks: [string, string][] = [
  ['icon only, named with aria-label', '<button id="x" aria-label="Send reply"><svg></svg></button>'],
  ['icon only, named with title', '<button id="x" title="Schedule"><svg></svg></button>'],
  ['icon only, named by its picture', '<button id="x"><svg aria-label="Send"></svg></button>'],
  ['named by another element', '<span id="n">Send</span><button id="x" aria-labelledby="n"><svg></svg></button>'],
  ['the icon inside the button is clicked', '<button>Send<svg id="x"></svg></button>'],
  ['the words inside the button are clicked', '<button><span id="x">Start sequence</span></button>'],
  ['a card with the button inside it', '<div role="button" id="x"><p>Dr. Lee</p><button>Send</button></div>'],
  ['submit input', '<form><input id="x" type="submit" value="Send"></form>'],
  ['menu item', '<div role="menuitem" id="x">Resume sequence</div>'],
  ['link that acts as a button', '<a id="x" href="#">Send now</a>'],
  ['renamed but marked', '<button id="x" data-agent-send="true">Off it goes</button>'],
  ['inside a marked button', '<button data-agent-send="true">Go <i id="x"></i></button>'],
  ['contains a marked button', '<li role="button" id="x">Row <button data-agent-send="true">Go</button></li>'],
  ['typed into a submit input', '<input id="x" type="image" aria-label="Send">'],
];
for (const [name, html] of asks) assert(at(html), name);
const works: [string, string][] = [
  ['text box called Send a message', '<textarea id="x" aria-label="Send a message"></textarea>'],
  ['date box called Send on', '<input id="x" type="datetime-local" aria-label="Send on">'],
  ['list with a Schedule choice', '<select id="x"><option>Send now</option><option>Schedule</option></select>'],
  ['link to the send page', '<a id="x" href="/referrals/outreach">Send mail</a>'],
  ['choosing how to send', '<button id="x" data-agent-send="choice-only">Send now</button>'],
  ['Scheduled tab', '<button id="x" role="tab">Scheduled</button>'],
  ['Sender details', '<button id="x">Sender details</button>'],
  ['Schedule settings', '<button id="x">Schedule settings</button>'],
  ['Pause', '<button id="x">Pause</button>'],
  ['next to a send button, not inside it', '<div><button id="x">Cancel</button><button>Send</button></div>'],
];
for (const [name, html] of works) assert(!at(html), name);

// Each button whose click reaches a sending route carries the marker, whatever it is called.
const MARKED: [string, string, number][] = [
  ['components/outreach/email-composer.tsx', 'onClick={doSend}', 1], ['components/outreach/email-composer.tsx', 'onClick={sendTest}', 1],
  ['components/outreach/outreach-tab.tsx', "onClick={() => runAction(r.id, 'resume')}", 1],
  ['components/np-inbox/np-inbox-client.tsx', 'onClick={sendReply}', 2],
  ['components/np-inbox/messages-view.tsx', 'onClick={send}', 1], ['components/np-inbox/messages-view.tsx', 'onClick={sendTemplate}', 1],
  ['components/follow-up-sequences-client.tsx', "onClick={() => updateRun(run.id, 'resume')}", 1],
  ['components/referral-builder-client.tsx', 'onClick={sendOutreachEmail}', 1], ['components/referral-contact-detail.tsx', 'onClick={sendTemplateEmail}', 1],
  ['components/postcard-studio.tsx', 'onClick={sendPostcards}', 1], ['components/card-creator.tsx', 'onClick={submitHandwrittenOrder}', 1],
  ['components/community-groups-client.tsx', 'onClick={schedulePost}', 1],
];
for (const [file, handler, count] of MARKED) {
  const uses = read(file).split(handler);
  assert.equal(uses.length - 1, count, `${file}: ${handler}`);
  for (const before of uses.slice(0, -1)) assert(/\bdata-agent-send\s+(?:[\w-]+=(?:"[^"]*"|\{[^{}]*\})\s+)*$/.test(before.slice(before.lastIndexOf('<'))), `${file}: ${handler} needs data-agent-send`);
}
// Enroll Contacts only opens reviews: nothing on that page asks the server to start several people at once.
for (const file of ['components/follow-up-sequences-client.tsx', 'components/referral-contact-detail.tsx', 'components/referral-builder-client.tsx']) assert(!/contactIds\b[^\n]*\n?[^\n]*follow-up-sequences|follow-up-sequences'[^}]*method: 'POST'/.test(read(file)), `${file} starts no sequence by itself`);
// The opt-out sends nothing: it only picks the delivery method, and is used in that one place.
assert.equal(read('components/outreach/email-composer.tsx').split('data-agent-send="choice-only" onClick={() => setMode(o.v)}').length, 2);
for (const [file] of MARKED) assert.equal(read(file).split('choice-only').length - 1, file.endsWith('email-composer.tsx') ? 1 : 0, file);

// The runtime uses it for every tool that touches a control, in every approval mode, and has no way around it.
const runtime = read('lib/browser-vision/runtime.ts');
assert(/isSubmitBtn \|\| sends;/.test(runtime) && /sendsSomething\(el/.test(runtime));
assert(/const needsConsequentialGate = Boolean\(targetInfo\?\.consequential && MUTATING_TOOLS\.has\(name\)\)/.test(runtime));
assert(/const waited = needsConsequentialGate \|\| needsManualGate;/.test(runtime) && /if \(waited\) \{/.test(runtime) && /if \(!args\.onApproveAction\) \{\s*throw/.test(runtime));
assert(!/includeAttributes/.test(runtime), 'page-agent sends the model a fixed list of attributes, without ours');
assert(/agent\.tools\.delete\('execute_javascript'\)/.test(runtime), 'scripted clicks stay off');
assert(!/press_key|KeyboardEvent|requestSubmit|\.submit\(/.test(runtime), 'there is no Enter key and no form submit for the agent to use');

// Home, Needs your OK and the new Inbox, drawn for real with made-up data. The gate above is asked about every button on
// them: the ones that give the member's own OK are marked, and the ones that refuse, show or fix something work without a question.
const load = <T>(from: () => T): T => loadScreen(() => {
  const loader = Module as any, before = loader._load;
  loader._load = function (id: string, ...rest: any[]) { return id === 'next-auth/react' ? { useSession: () => ({ data: null }) } : before.call(this, id, ...rest); };
  return from();
});
const StandardHome = load(() => require('../components/ai-team/standard-home').default), NeedsOk = load(() => require('../components/ai-team/needs-ok').default);
const { FollowupApproval } = load(() => require('../components/ai-team/followups/followup-approval')), { FollowupRun } = load(() => require('../components/ai-team/followups/followup-run'));
const { UnifiedInbox } = load(() => require('../components/unified-inbox/unified-inbox'));

const ui = screen(), problems: string[] = [];
const safe = (text: unknown) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const ATTRIBUTES = ['data-agent-send', 'role', 'type', 'href', 'title', 'aria-label', 'aria-expanded', 'data-agent-about', 'data-agent-about-key'];
const html = (node: any): string => {
  if (typeof node === 'string') return safe(node);
  const inside = node.children.map(html).join('');
  if (typeof node.type !== 'string') return inside;
  return `<${node.type}${ATTRIBUTES.map(name => (node.props[name] === undefined || node.props[name] === null ? '' : ` ${name}="${safe(node.props[name])}"`)).join('')}>${inside}</${node.type}>`;
};
function buttons() {
  let top = ui.every('button')[0]; while (top.parent) top = top.parent;
  const $ = cheerio(html(top));
  return $('button').toArray().map(tag => ({
    label: $(tag).text(), folds: $(tag).attr('aria-expanded') !== undefined, marked: $(tag).attr('data-agent-send') === 'true',
    asks: sendsSomething(new El($, tag as unknown as Tag) as unknown as Element),
  }));
}
/** `marked`: the agent has to ask, by the mark. `free`: it may press these. A button in neither list has not been thought about. */
function check(where: string, marked: string[], free: string[], every = true) {
  const all = buttons();
  for (const label of marked) { const hits = all.filter(one => one.label === label); if (!hits.length || !hits.every(one => one.marked && one.asks)) problems.push(`${where}: "${label}" needs data-agent-send`); }
  for (const label of free) { const hits = all.filter(one => one.label === label); if (!hits.length || hits.some(one => one.marked || one.asks)) problems.push(`${where}: "${label}" must work without a question`); }
  for (const one of all) {
    if (one.folds && (one.marked || one.asks)) problems.push(`${where}: "${one.label}" only opens and closes`);
    if (every && !one.folds && ![...marked, ...free].includes(one.label)) problems.push(`${where}: decide whether "${one.label}" needs data-agent-send`);
  }
}
const openAll = async () => { for (const button of ui.every('button')) if (button.props['aria-expanded'] === false) button.props.onClick(); await ui.settle(); };

const g = globalThis as any, later = new Date(Date.now() + 7 * 86_400_000).toISOString();
const emails = (count: number, blocked: object | null = null) => ({
  contactId: 'c1', to: 'lena@example.com', contactName: 'Lena Park', practiceName: 'Example Clinic', test: false, blocked, footer: 'Example Practice\nOpt out',
  emails: Array.from({ length: count }, (_, i) => ({ name: `Step ${i + 1}`, channel: 'email', subject: `Hello ${i + 1}`, body: 'Hello', plannedFor: later, rightAway: i === 0 })),
});
const job = (tool: string, preview: object = {}) => ({ messageId: tool, conversationId: 'k1', agentId: 'webster', text: '', createdAt: later, action: { tool, title: 'A job', summary: '', preview } });
const question = { messageId: 'q1', conversationId: 'k1', agentId: 'sage', text: 'Shall I?', createdAt: later };
const change = (status: string) => ({ messageId: status, agentId: 'webster', at: Date.now(), text: 'Changed something', change: { id: status, kind: 'practice', title: 'Changed something', lines: [], status, live: true, href: '/', at: Date.now(), canUndo: true } });
// The timer that reads the list again every 20 seconds is not needed here.
Object.assign(g.window, { setInterval: () => 0, clearInterval: () => {} });
const show = async (what: any, needs: object[], done: object[] = []) => {
  g.fetch = async (url: string) => (String(url).includes('/today') ? { ok: true, json: async () => ({ needs, done, stats: [] }) } : String(url).includes('messageId=') ? { ok: true, status: 200, json: async () => ({ status: 'pending', preview: (needs as any[]).find(one => String(url).endsWith(`messageId=${one.messageId}`))?.action.preview }) } : { ok: false, json: async () => ({}) });
  await ui.show(createElement(what));
};

// ── What the question says, and whether it is still the same button ──
const LENA = 'Lena Park', MAIL = 'lena@example.com';
const readAt = (html: string, selector = '#x') => { const $ = cheerio(html); return sendActions.readControl(new El($, $(selector)[0] as unknown as Tag) as any, id => { const found = $(`[id="${id}"]`)[0]; return found ? new El($, found as unknown as Tag) : null; }); };
/** The question an agent asks for this button, and the whole reading behind it, from the screen that is drawn now. */
function drawn(label: string) {
  let top = ui.every('button')[0]; while (top.parent) top = top.parent;
  const $ = cheerio(html(top)), tag = $('button').toArray().find(item => $(item).text() === label);
  assert(tag, `there is no "${label}"`);
  const read = sendActions.readControl(new El($, tag as unknown as Tag) as any), code = $(tag).attr('data-agent-about-key') || '';
  assert(read.about.length <= 200, `too long: ${read.about}`);
  assert(/^[a-z0-9]{4,12}$/.test(code), `"${label}" needs a code for what is behind it`);
  return { read, code, asks: sendActions.askToPress(read.words, read.about) as string };
}

function comparing() {
  const { sameControl: same, nameJobs, shorten } = sendActions;
  const button = (more = 'data-agent-about="Put the site live" data-agent-about-key="k1"', words = 'Approve it') => readAt(`<button id="x" data-agent-send="true" ${more}>${words}</button>`);
  const shown = button();
  assert(same(shown, button()), 'nothing changed');
  assert(!same(shown, button(undefined, 'Approve all 2')), 'other words');
  assert(!same(shown, button('data-agent-about="Send the email" data-agent-about-key="k1"')), 'same words, another description');
  assert(!same(shown, button('data-agent-about="Put the site live" data-agent-about-key="k2"')), 'same words and description, another job');
  assert(!same(shown, null), 'the button is gone');
  assert(!same(shown, button('data-agent-about="Put the site live" data-agent-about-key="k1" disabled="true"')), 'switched off');
  assert(!same(shown, button('data-agent-about="Put the site live" data-agent-about-key="k1" aria-disabled="true"')), 'switched off for screen readers');
  assert(!same(readAt('<button id="x">Go</button>'), readAt('<fieldset disabled><button id="x">Go</button></fieldset>')), 'switched off by its group');
  assert(!same(readAt('<a id="x" href="/inbox">Open</a>'), readAt('<a id="x" href="/reviews">Open</a>')), 'a link to another page');
  const icon = (code: string) => readAt(`<button data-agent-send="true" data-agent-about="A job" data-agent-about-key="${code}">Go <svg id="x"></svg></button>`);
  assert.equal(sendActions.askToPress(icon('k1').words, icon('k1').about), 'Your agent wants to press "Go". This is for: A job.');
  assert(same(icon('k1'), icon('k1')) && !same(icon('k1'), icon('k2')), 'the icon inside the button is clicked');
  const card = (code: string) => readAt(`<div role="button" id="x">Row <button data-agent-send="true" data-agent-about="A job" data-agent-about-key="${code}">Go</button></div>`);
  assert(card('k1').about === 'A job' && !same(card('k1'), card('k2')), 'a card with the button inside it');

  assert.equal(sendActions.askToPress('Send', ''), 'Your agent wants to press "Send".');
  assert.equal(sendActions.askToPress('Go ahead', 'Shall I?'), 'Your agent wants to press "Go ahead". This is for: Shall I?');
  assert.equal(nameJobs(['One', 'Two', 'Three']), 'One; Two; Three');
  const titles = Array.from({ length: 9 }, (_, i) => `Job number ${i + 1} with a longer title`), listed = nameJobs(titles);
  assert.equal(listed, `${titles.slice(0, 5).join('; ')}; and 4 more`); assert(listed.length <= 200);
  const long = `Change ${'the opening hours and '.repeat(20)}more`;
  assert(/^Change the opening hours .*\w…$/.test(nameJobs([long])) && nameJobs([long]).length <= 200, 'one very long title shows that it was cut');
  assert(/…; and 2 more$/.test(nameJobs([long, 'Two', 'Three'])) && nameJobs([long, 'Two', 'Three']).length <= 200);
  assert.equal(nameJobs([]), ''); assert.equal(shorten('x'.repeat(300)).length, 200);
}

async function questions() {
  const titled = (id: string, title: string, preview: object = {}) => ({ ...job('np_change_website', preview), messageId: id, action: { tool: 'np_change_website', title, summary: '', preview } });
  const [one, two, three, four, five] = ['Add evening hours', 'Update your phone number', 'Add a page about sleep', 'Change the welcome text on the first page of your website and on the page about your services', 'Remove the old photo from the page about you and from the first page'].map((title, i) => titled(`job-${i + 1}`, title));
  await show(NeedsOk, [one]); const single = drawn('Approve it');
  assert.equal(single.asks, 'Your agent wants to press "Approve it". This is for: Add evening hours.');
  await show(NeedsOk, [two]); assert(!sendActions.sameControl(single.read, drawn('Approve it').read), 'another job behind "Approve it"');
  await show(NeedsOk, [titled('job-9', 'Add evening hours')]); assert(!sendActions.sameControl(single.read, drawn('Approve it').read), 'a job with the same title');
  await show(NeedsOk, [titled('job-1', 'Add evening hours', { lines: ['Changed "9" to "8"'] })]); assert(!sendActions.sameControl(single.read, drawn('Approve it').read), 'the same job with other content');
  await show(NeedsOk, [one, two, three]);
  assert.equal(drawn('Approve all 3').asks, 'Your agent wants to press "Approve all 3". This is for: Add evening hours; Update your phone number; Add a page about sleep.');
  await show(NeedsOk, [one, two, three, four, five]); const many = drawn('Approve all 5');
  assert.equal(many.asks, `Your agent wants to press "Approve all 5". This is for: ${[one, two, three, four].map(item => item.action.title).join('; ')}; and 1 more.`);
  await show(NeedsOk, [one, two, three, four, titled('job-6', 'Put your website live with everything that is waiting')]); const swapped = drawn('Approve all 5');
  assert.equal(swapped.asks, many.asks); assert(!sendActions.sameControl(many.read, swapped.read), 'the job that is only counted was swapped');
  await show(NeedsOk, [one, two, three, four, five]); assert(sendActions.sameControl(many.read, drawn('Approve all 5').read), 'the page loaded the same jobs again');
  assert(!/job-\d/.test(html(ui.every('button')[0].parent) + many.code + many.asks), 'no job id on the page');

  await show(StandardHome, [one]); assert.equal(drawn('Save it in my draft').asks, 'Your agent wants to press "Save it in my draft". This is for: Add evening hours.');
  await show(StandardHome, [], [change('done'), change('undone')]);
  assert.equal(drawn('Undo').asks, 'Your agent wants to press "Undo". This is for: Changed something.'); assert.equal(drawn('Put back').asks, 'Your agent wants to press "Put back". This is for: Changed something.');
  for (const where of [StandardHome, NeedsOk]) { await show(where, [question]); assert.equal(drawn('Go ahead').asks, 'Your agent wants to press "Go ahead". This is for: Shall I?'); }
  await show(NeedsOk, [{ ...question, text: `Shall I add this?\n\n${'A long story about it. '.repeat(30)}` }]); assert(/^Shall I add this\? A long story .*…$/.test(drawn('Go ahead').read.about));

  // ── Follow-up emails ──
  const nothing = () => {}, calls = { busy: false, onApprove: nothing, onChange: nothing, onNotNow: nothing, onAddAddress: nothing, onSetUpReplies: nothing };
  const mails = async (preview: object, label: string) => { await ui.show(createElement(FollowupApproval, { ...calls, preview })); return drawn(label); };
  const base = emails(3), planned = { ...base, emails: base.emails.map(email => ({ ...email, rightAway: false })) };
  const three_ = await mails(base, 'Approve all 3');
  assert.equal(three_.asks, `Your agent wants to press "Approve all 3". This is for: 3 emails to ${LENA} (${MAIL}). The first one can go out right away. The rest go out later on their own.`);
  assert.equal((await mails(planned, 'Approve all 3')).asks, `Your agent wants to press "Approve all 3". This is for: 3 emails to ${LENA} (${MAIL}).`);
  assert.equal((await mails(emails(1), 'Approve')).asks, `Your agent wants to press "Approve". This is for: 1 email to ${LENA} (${MAIL}). It can go out right away.`);
  assert.equal((await mails({ ...base, test: true }, 'Approve all 3')).asks, `Your agent wants to press "Approve all 3". This is for: 3 test emails to your own inbox, not to ${LENA}. The first one can go out right away. The rest go out later on their own.`);
  assert.equal((await mails({ ...emails(1), test: true }, 'Approve')).asks, `Your agent wants to press "Approve". This is for: 1 test email to your own inbox, not to ${LENA}. It can go out right away.`);
  assert.equal((await mails({ ...planned, test: true }, 'Approve all 3')).asks, `Your agent wants to press "Approve all 3". This is for: 3 test emails to your own inbox, not to ${LENA}.`);
  for (const [what, other] of [['another person', { ...base, contactId: 'c2' }], ['another address', { ...base, to: 'leo@example.com' }], ['other words in an email', { ...base, emails: base.emails.map((email, i) => (i === 2 ? { ...email, body: 'Bye' } : email)) }], ['not right away any more', planned]] as const) {
    assert(!sendActions.sameControl(three_.read, (await mails(other, 'Approve all 3')).read), what);
  }
  // The server works the times out again whenever the member comes back to the page.
  const again = { ...base, emails: base.emails.map(email => ({ ...email, plannedFor: new Date(new Date(email.plannedFor).setSeconds(1, 1)).toISOString() })) };
  assert(sendActions.sameControl(three_.read, (await mails(again, 'Approve all 3')).read), 'the same emails, loaded again');

  // ── The emails that are left, for "Resume follow-ups" and "Try again" ──
  const step = (state: string, i: number, more: object = {}) => ({ name: `S${i}`, channel: 'email', subject: `Hello ${i}`, body: 'Hello', state, at: state === 'not_sent' ? null : early, ...more });
  const early = new Date(Date.now() - 60_000).toISOString(), late = new Date(Date.now() + 5 * 86_400_000).toISOString();
  const RESUME = 'Resume follow-ups', AGAIN = 'Try again', REST = 'The rest go out later on their own.', TESTS = `to your own inbox, not to ${LENA}.`, TO = `to ${LENA} (${MAIL}).`;
  const runs = async (label: string, steps: object[], more: object = {}) => {
    const run = { runId: 'r1', contactId: 'c1', contactName: LENA, practiceName: null, to: MAIL, test: false, status: label === RESUME ? 'paused' : 'stopped', reason: label === RESUME ? 'member' : 'send_failed', sent: 1, left: steps.length, firstEmailSent: label === RESUME, seen: false, replyId: null, footer: 'Bye', steps, ...more };
    await ui.show(createElement(FollowupRun, { busy: false, onStop: nothing, onPause: nothing, onResume: nothing, onAddAddress: nothing, onSetUpReplies: nothing, onReply: nothing, onPlanStep: nothing, onSeen: nothing, onRetry: nothing, run })); return drawn(label);
  };
  const paused = [step('sent', 0), step('planned', 1), step('planned', 2, { at: late })], failed = [step('not_sent', 0), step('not_sent', 1), step('not_sent', 2)];
  const task = step('planned', 1, { channel: 'handwritten' });
  for (const [label, steps, more, text] of [
    [RESUME, paused, {}, `2 emails ${TO} The next one can go out right away. ${REST}`],
    [RESUME, paused, { test: true }, `2 test emails ${TESTS} The next one can go out right away. ${REST}`],
    [RESUME, paused.slice(0, 2), {}, `1 email ${TO} It can go out right away.`],
    [RESUME, paused.slice(0, 2), { test: true }, `1 test email ${TESTS} It can go out right away.`],
    [AGAIN, failed, {}, `3 emails ${TO} The first one can go out right away. ${REST}`],
    [AGAIN, failed, { test: true }, `3 test emails ${TESTS} The first one can go out right away. ${REST}`],
    [AGAIN, failed.slice(0, 1), {}, `1 email ${TO} It can go out right away.`],
    [AGAIN, failed.slice(0, 1), { test: true }, `1 test email ${TESTS} It can go out right away.`],
    // The app cannot tell: the sentence is there.
    [RESUME, [step('sent', 0), step('planned', 1, { at: null }), step('planned', 2, { at: null })], {}, `2 emails ${TO} The next one can go out right away. ${REST}`],
    // It knows that no email goes out right away: a later date, or a task first.
    [RESUME, [step('sent', 0), step('planned', 1, { at: late }), step('planned', 2, { at: late })], {}, `2 emails ${TO}`],
    [RESUME, [step('sent', 0), step('planned', 1, { at: late })], { test: true }, `1 test email ${TESTS}`],
    [RESUME, [step('sent', 0), task, step('planned', 2)], {}, `1 email ${TO}`],
    [RESUME, [step('test', 0), step('task', 1, { channel: 'handwritten' }), step('planned', 2)], { test: true }, `1 test email ${TESTS} It can go out right away.`],
  ] as [string, object[], object, string][]) assert.equal((await runs(label, steps, more)).asks, `Your agent wants to press "${label}". This is for: ${text}`);
  assert.equal((await runs(RESUME, [step('sent', 0), task])).asks, `Your agent wants to press "${RESUME}".`, 'only a task is left');
  for (const [label, steps] of [[RESUME, paused], [AGAIN, failed]] as const) {
    const shown = await runs(label, steps), edited = steps.map((one, i) => (i === 2 ? { ...one, body: 'Bye' } : one));
    assert(sendActions.sameControl(shown.read, (await runs(label, steps.map(one => ({ ...one })))).read), `${label}: loaded again`);
    for (const [what, other, more] of [['another run', steps, { runId: 'r2' }], ['another person', steps, { contactId: 'c2' }], ['another address', steps, { to: 'leo@example.com' }], ['other words in an email that is left', edited, {}], ['one email fewer', steps.slice(0, 2), {}], ['test mode', steps, { test: true }]] as [string, object[], object][]) {
      const now = await runs(label, other, more); assert(!sendActions.sameControl(shown.read, now.read), `${label}: ${what}`); assert.notEqual(now.code, shown.code, `${label}: the code, ${what}`);
    }
  }
  // The longest name and address: only those two are cut, never the sentences after them.
  const huge = { contactName: 'Lenamaria '.repeat(30), to: `${'l'.repeat(200)}@example.com` }, twelve = Array.from({ length: 12 }, (_, i) => step('planned', i)), dozen = { ...emails(12), ...huge };
  for (const [asks, which] of [[(await mails(dozen, 'Approve all 12')).read.about, 'first'], [(await runs(RESUME, twelve, huge)).read.about, 'next'], [(await runs(AGAIN, twelve.map(one => ({ ...one, state: 'not_sent', at: null })), huge)).read.about, 'first']]) assert(new RegExp(`^12 emails to Lenamaria .*\\w… \\(l{60,}…\\)\\. The ${which} one can go out right away\\. The rest go out later on their own$`).test(asks), asks);
  for (const [asks, which] of [[(await mails({ ...dozen, test: true }, 'Approve all 12')).read.about, 'first'], [(await runs(RESUME, twelve, { ...huge, test: true })).read.about, 'next']]) assert(new RegExp(`^12 test emails to your own inbox, not to Lenamaria .*\\w…\\. The ${which} one can go out right away\\. The rest go out later on their own$`).test(asks), asks);
}

// ── The real runtime and the real page-agent, on a made-up page with one button and a made-up model ──
class Live extends El {
  nodeType = 1; isConnected = true; isContentEditable = false; hidden = false; style = {}; clicks = 0; heard: string[] = []; ownerDocument: any = g.document;
  constructor(private page$: CheerioAPI, private mine: Tag, private hear: (event: any) => boolean) { super(page$, mine); }
  contains(other: unknown) { return other === this; }
  getClientRects() { return this.isConnected && !this.hidden ? [{}] : []; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 9, height: 9 }; }
  scrollIntoView() {} focus() {} blur() {}
  /** Like a browser: listeners on the window hear it first, and a button that was taken off the page reaches nobody. */
  dispatchEvent(event: any) { let stopped = false; const heard = { type: event.type, isTrusted: false, target: this, preventDefault() {}, stopImmediatePropagation() { stopped = true; } }; if (this.isConnected) { this.hear(heard); if (!stopped) this.heard.push(event.type); if (event.type === 'click' && !stopped) this.clicks += 1; } return !stopped; }
  click() { this.dispatchEvent({ type: 'click' }); }
  set(name: string, value: string | null) { if (value === null) this.page$(this.mine).removeAttr(name); else this.page$(this.mine).attr(name, value); }
  say(words: string) { this.page$(this.mine).text(words); }
}
const APPROVE = `<button id="x" data-agent-send="true" data-agent-about="3 emails to ${LENA} (${MAIL})" data-agent-about-key="secretcode1">Approve all 3</button>`;
const PLAIN = '<button id="x">Show more</button>';
type Change = (x: Live, swap: (html: string) => Live, stop: () => void) => void;
type Scene = { html?: string; manual?: boolean; act?: object[]; answer?: string; noQuestion?: boolean; frame?: boolean;
  /** `area`: started and stopped by messages, through the real work-area code. `free`: the press needs no question. */
  area?: boolean; free?: boolean;
  /** Changes the page while the question is open, on the way to the button after the yes, or while page-agent moves its pointer. */
  open?: Change; onTheWay?: Change; moving?: Change };
const marks: string[] = [];
const { runBrowserTask } = (() => {
  const loader = Module as any, before = loader._load;
  loader._load = function (id: string, ...rest: any[]) {
    if (id === './spotlight-cursor') return { SpotlightCursor: class { async moveTo(_: unknown, label: string) { marks.push(label); g.spot?.(label); } ripple() {} status(label: string) { marks.push(label); } fadeLater() {} dispose() {} } };
    if (id === './live-feed-publisher') return { publishLiveFeed: (feed: any) => (g.feed = feed) && ({ snapshot: async () => true, target() { g.spot?.('the work area'); }, action: (one: any) => { marks.push(JSON.stringify({ ...one, el: undefined })); return { id: 'a1' }; }, status() {}, failures: () => 0, dispose() {} }) };
    return before.call(this, id, ...rest);
  };
  try { return require('../lib/browser-vision/runtime'); } finally { loader._load = before; }
})();

async function scene({ html = APPROVE, manual, act = [{ click_element_by_index: { index: 0 } }], answer = 'approve', noQuestion, frame, area, free, open, onTheWay, moving }: Scene) {
  const listeners: [string, (event: any) => void][] = [], hear = (event: any) => { for (const [type, run] of [...listeners]) if (type === event.type) run(event); return true; };
  const make = (code: string) => { const $ = cheerio(code); return new Live($, $('#x')[0] as unknown as Tag, hear); };
  let x = make(html), index = x; const all = [x];
  const swap = (code: string) => { index = make(code); all.push(index); return index; };
  const asked: any[] = [], sent: string[] = [], told: string[] = [], events: string[] = [], activities: any[] = []; marks.length = 0;
  g.spot = (label: string) => { if ((asked.length || free) && !/^Approval needed$/.test(label)) onTheWay?.(x, swap, stop); };
  const opened: string[] = [], open_ = async (path: string) => { opened.push(path); g.location.pathname = path.split('?')[0]; };
  let stop = () => {}, detach = () => {};
  const old = { window: g.window, document: g.document, location: g.location, fetch: g.fetch, setTimeout: g.setTimeout, console: { ...console } };
  g.location = { pathname: '/needs-ok', origin: 'https://app.example', search: area ? '?agent-execution=w1' : '', href: 'https://app.example/needs-ok' };
  g.document = { title: 'A page', body: {}, querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, removeEventListener() {}, getElementById: () => null, createElement: () => ({}), elementFromPoint: () => null, defaultView: { frameElement: null } };
  g.window = { parent: null, location: g.location, fetch: null, addEventListener: (type: string, run: any) => listeners.push([type, run]), removeEventListener: (type: string, run: any) => { const at_ = listeners.findIndex(item => item[0] === type && item[1] === run); if (at_ >= 0) listeners.splice(at_, 1); }, dispatchEvent: (event: any) => { if (event.type === 'PageAgent::MovePointerTo' && (asked.length || free)) moving?.(x, swap, stop); return true; } };
  for (const one of all) one.ownerDocument = g.document;
  g.MutationObserver = class { observe() {} disconnect() {} }; g.HTMLElement ||= class {};
  g.PointerEvent ||= class extends Event {}; g.MouseEvent ||= class extends Event {};
  // page-agent's own pauses, a hundred times shorter.
  g.setTimeout = (run: any, ms = 0, ...rest: any[]) => old.setTimeout(run, ms / 100, ...rest);
  for (const name of ['log', 'debug', 'warn', 'error', 'group', 'groupEnd'] as const) (console as any)[name] = (...words: unknown[]) => void told.push(words.map(word => (typeof word === 'string' ? word : JSON.stringify(word) || String(word))).join(' '));
  let step = 0;
  g.window.fetch = g.fetch = async (url: string, init: any) => {
    const body = JSON.parse(init?.body || '{}'), json = (data: object) => new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });
    if (!url.endsWith('/llm')) { if (body.event) { events.push(body.event); told.push(init.body); } return json({ executionId: 'e1', userId: 'u1', feedChannel: 'f', maxScreenshots: 0, instructions: '' }); }
    sent.push(init.body);
    const action = act[step] || { finish_task: { status: 'blocked', text: 'Done here.' } }; step += 1;
    return json({ choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: `c${step}`, type: 'function', function: { name: 'AgentOutput', arguments: JSON.stringify({ action }) } }] }, finish_reason: 'tool_calls' }] });
  };
  // page-agent keeps watching the address for as long as the page lives. The test does not wait for that.
  const every = g.setInterval; g.setInterval = (...one: any[]) => every(...(one as [any])).unref(); old.window.location ||= g.location;
  const { PageController } = await import('@page-agent/page-controller'), real = PageController.prototype.getBrowserState;
  PageController.prototype.getBrowserState = async function (this: any) { x = index; this.isIndexed = true; this.selectorMap = { get: () => ({ ref: index }), clear() {} }; return { url: 'https://app.example/needs-ok', title: 'A page', header: '', content: `[0]<button>${x.textContent}</button>`, footer: '' }; } as any;
  try {
    const task = { task: 'Press it', agentId: 'someone-else', approvalMode: manual ? 'MANUAL' : 'AUTO' }, onActivity = (one: any) => { activities.push(one); told.push(JSON.stringify(one)); };
    const approve = (request: any) => { asked.push(request); if (asked.length === 1) open?.(x, swap, stop); return answer; };
    let outcome: any;
    if (area) {
      // The page around the work area: it only sends and hears messages.
      const { attachExecutionFrame, FRAME_PROTOCOL } = require('../components/ai-team/execution-frame');
      const say = (type: string, data?: unknown) => { for (const [on, run] of [...listeners]) if (on === 'message') run({ origin: g.location.origin, source: g.window.parent, data: { protocol: FRAME_PROTOCOL, id: 'w1', type, data } }); };
      outcome = await new Promise(resolve => {
        g.window.parent = { postMessage: ({ type, data }: any) => { if (type === 'done') resolve(data); if (type === 'activity') onActivity(data); if (type === 'approval-request') queueMicrotask(() => say('approval', approve(data))); } };
        stop = () => say('stop'); detach = attachExecutionFrame((path: string) => void open_(path)); say('start', task);
      });
    } else {
      const handle = runBrowserTask({ ...task, spotlight: !frame, onActivity, navigate: open_, ...(noQuestion ? {} : { onApproveAction: async (request: any) => approve(request) }) });
      stop = () => (frame ? g.feed.command('stop') : handle.stop()); outcome = await handle.done;
    }
    // What the agent reads next: the result of each step.
    const results = String(sent.length ? JSON.parse(sent[sent.length - 1]).messages.pop().content : '').split('Action Results: ').slice(1).map(part => part.split('\n')[0]);
    return { asked, results, events, activities, outcome, opened, marks: [...marks], heard: all.flatMap(one => one.heard), told: [...sent, ...told, ...marks].join('\n'), clicks: all.reduce((sum, one) => sum + one.clicks, 0), leaks: [...sent, ...told, ...marks, JSON.stringify(outcome)].filter(text => /Lena|lena@|secretcode|data-agent-about/i.test(text)), left: listeners.filter(([type]) => /pointer|mouse|click/.test(type)).length };
  } finally {
    detach();
    PageController.prototype.getBrowserState = real;
    Object.assign(g, { window: old.window, document: old.document, location: old.location, fetch: old.fetch, setTimeout: old.setTimeout, setInterval: every }); Object.assign(console, old.console);
  }
}

const CHANGED = 'The screen changed while you waited for the member, so nothing was pressed or changed. The member did not say no. Look at the page again before you choose the next step. If you still need this, choose it again and the member will be asked again.';
const ASK_FIRST = 'The screen changed before the click, so nothing was pressed. This button now needs an OK from the member. Look at the page again before you choose the next step. If you still need this, choose it again and the member will be asked first.';
const PRESSED_NOTHING = 'The screen changed, so nothing was pressed. Looking again.', LOOKING = 'The screen changed. Looking again.';
async function pressing(note: (name: string, run: () => Promise<void>) => Promise<void>) {
  const press = { click_element_by_index: { index: 0 } }, OTHER = APPROVE.replace('secretcode1', 'secretcode2');
  for (const frame of [false, true]) await note(`nothing changed${frame ? ', in the work area' : ''}`, async () => {
    const done = await scene({ frame });
    assert.equal(done.clicks, 1); assert.equal(done.asked.length, 1);
    assert.equal(done.asked[0].reason, `Your agent wants to press "Approve all 3". This is for: 3 emails to ${LENA} (${MAIL}).`);
    assert(/^✅/.test(done.results[0]), done.results[0]); assert.deepEqual(done.leaks, []); assert.equal(done.left, 0);
  });
  const changes: [string, NonNullable<Scene['open']>][] = [
    ['other words', x => x.say('Approve all 4')], ['same words, another job', x => x.set('data-agent-about-key', 'secretcode2')], ['another description', x => x.set('data-agent-about', `4 emails to ${LENA}`)],
    ['switched off', x => x.set('disabled', '')], ['the button is gone', x => { x.isConnected = false; }], ['the button is hidden', x => { x.hidden = true; }], ['the button was replaced by the same one', (x, swap) => { x.isConnected = false; swap(APPROVE); }],
    ['the index now means another button', (_, swap) => { swap(OTHER); }], ['the page became private', x => x.set('data-agent-private', '')],
  ];
  for (const when of ['open', 'onTheWay', 'moving'] as const) for (const [what, run] of changes) {
    // page-agent looks its button up once, at the start: a new index cannot reach the click any more.
    if (when === 'moving' && /index/.test(what)) continue;
    await note(`${what} (${when})`, async () => {
      const done = await scene({ [when]: run });
      assert.equal(done.asked.length, 1); assert.equal(done.clicks, 0, 'it was pressed'); assert.equal(done.results[0], CHANGED);
      // Not a failure, and nothing personal anywhere.
      assert(done.activities.filter(one => one.type === 'executed').every(one => one.ok)); assert(!done.events.includes('failed') && done.events.includes('reassessing'));
      assert(done.marks.includes(PRESSED_NOTHING) && !done.marks.includes(LOOKING), 'the words on the page');
      if (when === 'open') assert(!done.events.includes('clicking'), 'the history must not say it was clicked');
      assert.deepEqual(done.leaks, []); assert.equal(done.left, 0);
    });
  }
  await note('changed in the work area', async () => { const done = await scene({ frame: true, moving: x => x.say('Approve all 4') }); assert.equal(done.clicks, 0); assert(done.marks.some(mark => mark.includes(`"label":"${PRESSED_NOTHING}"`))); assert.equal(done.results[0], CHANGED); assert.deepEqual(done.leaks, []); });
  await note('it asks again, about the new job', async () => {
    const done = await scene({ act: [press, press], open: x => { x.set('data-agent-about', 'Add evening hours'); x.set('data-agent-about-key', 'secretcode2'); } });
    assert.equal(done.asked.length, 2); assert.equal(done.asked[1].reason, 'Your agent wants to press "Approve all 3". This is for: Add evening hours.'); assert.equal(done.clicks, 1);
  });
  await note('Manual approve mode', async () => {
    const same = await scene({ html: PLAIN, manual: true }); assert.equal(same.clicks, 1); assert.equal(same.asked[0].reason, 'Manual approve mode: confirm clicking "show more x".');
    for (const when of ['open', 'onTheWay', 'moving'] as const) { const done = await scene({ html: PLAIN, manual: true, [when]: (x: Live) => x.say('Delete it') }); assert.equal(done.clicks, 0, when); assert.equal(done.results[0], CHANGED); }
  });
  await note('typing and choosing in Manual approve mode', async () => {
    for (const [html, act] of [['<input id="x" aria-label="Title" value="Old">', { input_text: { index: 0, text: 'New' } }], ['<select id="x" aria-label="Day"><option>Monday</option></select>', { select_dropdown_option: { index: 0, text: 'Monday' } }]] as const) {
      for (const when of ['open', 'onTheWay']) { const done = await scene({ html, manual: true, act: [act], [when]: (x: Live) => x.set('aria-label', 'Something else') }); assert.equal(done.results[0], CHANGED, when); assert(done.marks.includes(LOOKING) && !done.marks.includes(PRESSED_NOTHING)); assert(!done.events.includes('typed') && !done.events.includes('selected')); }
    }
  });
  await note('without a question the button works as before', async () => { const done = await scene({ html: PLAIN }); assert.equal(done.asked.length, 0); assert.equal(done.clicks, 1); });
  // ── Stop: nothing on the page hears a click any more, and the task ends as stopped ──
  const MOVE = '<button id="x" data-agent-navigation="/reviews">Reviews</button>', INBOX = '<button id="x" data-agent-navigation="/inbox">Inbox</button>', wheres = [['on the page', {}], ['by its live view', { frame: true }], ['in the work area', { area: true }]] as [string, Partial<Scene>][];
  const stopped = (done: Awaited<ReturnType<typeof scene>>) => {
    assert.equal(done.clicks, 0, 'it was pressed'); assert.deepEqual(done.heard, [], 'the page heard the pointer'); assert.deepEqual(done.opened, [], 'it opened a page');
    assert.equal(done.outcome.status, 'stopped'); assert(done.outcome.stopped && !done.outcome.success); assert(done.events.includes('stopped') && !done.events.some(event => ['finished', 'errored', 'reassessing'].includes(event)), done.events.join());
    assert(!/The screen changed/.test(done.told)); assert(!done.marks.some(mark => mark.includes('✓')), 'the page says it was clicked'); assert.equal(done.left, 0, 'listeners stayed'); assert.deepEqual(done.leaks, []);
  };
  for (const [where, how] of wheres) {
    for (const [what, start] of [['after a question', {}], ['without a question', { html: PLAIN, free: true }], ['in Manual approve mode', { html: PLAIN, manual: true }]] as [string, Partial<Scene>][]) for (const when of ['onTheWay', 'moving'] as const) {
      await note(`Stop ${what}, ${where} (${when})`, async () => stopped(await scene({ ...how, ...start, [when]: (_: Live, __: unknown, stop: () => void) => stop() })));
    }
    await note(`Stop, and the button changes too, ${where}`, async () => stopped(await scene({ ...how, moving: (x, _, stop) => { x.say('Approve all 4'); stop(); } })));
    await note(`Stop while the question is open, ${where}`, async () => stopped(await scene({ ...how, open: (_, __, stop) => stop() })));
    // The inbox can hold patient messages, so agents never open it.
    await note(`a button that opens the inbox, ${where}`, async () => { const done = await scene({ ...how, html: INBOX, free: true }); assert.deepEqual(done.opened, []); assert.equal(done.clicks, 0); });
    await note(`a button that opens a page, ${where}`, async () => {
      const done = await scene({ ...how, html: MOVE, free: true }); assert.equal(done.opened.length, 1); assert.equal(done.clicks, 0);
      stopped(await scene({ ...how, html: MOVE, free: true, onTheWay: (_, __, stop) => stop() }));
      const asks = await scene({ ...how, html: MOVE, free: true, onTheWay: x => x.set('data-agent-send', 'true') }); assert.deepEqual(asks.opened, []); assert.equal(asks.results[0], ASK_FIRST);
    });
    // ── A button that starts to need a question ──
    for (const [what, change] of [['a send button', x => x.set('data-agent-send', 'true')], ['other words', x => x.say('Send email')], ['words an agent may never press', x => { x.say('Send email about billing'); }]] as [string, Change][]) for (const when of ['onTheWay', 'moving'] as const) {
      await note(`it turns into ${what}, ${where} (${when})`, async () => {
        const done = await scene({ ...how, html: PLAIN, free: true, [when]: change });
        assert.equal(done.clicks, 0, 'it was pressed'); assert.deepEqual(done.heard, []); assert.equal(done.results[0], ASK_FIRST); assert(!/wait/i.test(ASK_FIRST)); assert.equal(done.asked.length, 0);
        assert(done.marks.some(mark => mark.includes(PRESSED_NOTHING))); assert(!done.events.includes('failed')); assert.equal(done.left, 0);
      });
    }
    await note(`and then the member is asked, ${where}`, async () => { let once = false; const done = await scene({ ...how, html: PLAIN, free: true, act: [press, press], moving: x => { if (!once) x.set('data-agent-send', 'true'); once = true; } }); assert.equal(done.asked.length, 1); assert.equal(done.asked[0].reason, 'Your agent wants to press "Show more".'); assert.equal(done.clicks, 1); });
    await note(`an ordinary button may change, ${where}`, async () => {
      for (const change of [x => x.say('Show less'), x => x.set('aria-pressed', 'true'), x => x.set('title', 'More')] as Change[]) { const done = await scene({ ...how, html: PLAIN, free: true, moving: change }); assert.equal(done.clicks, 1); assert(/^✅/.test(done.results[0])); assert.equal(done.left, 0); }
      const gone = await scene({ ...how, html: PLAIN, free: true, moving: x => { x.isConnected = false; } }); assert(/^✅/.test(gone.results[0]), 'as before');
    });
    await note(`page-agent stumbles, ${where}`, async () => { for (const html of [PLAIN, APPROVE]) { const done = await scene({ ...how, html, free: html === PLAIN, moving: () => { throw new Error('Stumbled'); } }); assert.equal(done.clicks, 0); assert(/^❌/.test(done.results[0]), done.results[0]); assert.equal(done.left, 0); } });
  }
  await note('no description', async () => { const done = await scene({ html: '<button id="x" data-agent-send="true">Resume follow-ups</button>' }); assert.equal(done.asked[0].reason, 'Your agent wants to press "Resume follow-ups".'); assert.equal(done.clicks, 1); });
  // The longer name for screen readers repeats the title of the change.
  const undo = `<button id="x" data-agent-send="true" data-agent-about="Updated ${LENA}" data-agent-about-key="secretcode1" aria-label="Undo: Updated ${LENA}">Undo</button>`;
  await note('names stay in the question', async () => {
    for (const more of [{}, { answer: 'skip' }, { noQuestion: true }, { frame: true }]) {
      const done = await scene({ html: undo, ...more }); assert.deepEqual(done.leaks, [], JSON.stringify(more));
      if (!('noQuestion' in more)) assert.equal(done.asked[0].reason, `Your agent wants to press "Undo". This is for: Updated ${LENA}.`);
      if ('answer' in more) assert.equal(done.results[0], 'The member skipped this step ("Undo"). Do not retry it; continue with another step or finish.');
    }
  });
}

async function screens() {
  // ── Home ──
  for (const [tool, go, no] of [
    ['np_publish_website', 'Put it live', 'Not yet'], ['np_change_website', 'Save it in my draft', 'Throw it away'], ['np_update_practice_info', 'Change it', 'Leave it as it is'],
    ['np_send_outreach', 'Send email', 'Throw it away'], ['np_reply_inbox', 'Send reply', 'Throw it away'], ['np_enrich_referrals', 'Find their details', 'Not now'],
    ['np_create_followup_sequence', 'Save it', 'Throw it away'], ['np_something_new', 'Go ahead', 'Not now'],
  ]) { await show(StandardHome, [job(tool)]); await openAll(); check(`Home, ${tool}`, [go], [no]); }
  await show(StandardHome, [job('np_start_followups', emails(3))]); await openAll(); check('Home, follow-ups', ['Approve all 3'], ['Not now']);
  await show(StandardHome, [question]); check('Home, a question', ['Go ahead'], ['Not now']);
  await show(StandardHome, [], [change('done'), change('undone')]); check('Home, done for you', ['Put back', 'Undo'], []);

  // ── Needs your OK ──
  const site = job('np_publish_website'), details = job('np_update_practice_info'), found = job('np_enrich_referrals'), mail = job('np_send_outreach');
  for (const [needs, go] of [[[site], 'Approve it'], [[site, details, found], 'Approve all 3'], [[site, mail], 'Approve 1'], [[mail], 'Tick what you want done']] as const) {
    await show(NeedsOk, [...needs]); check(`Needs your OK, ${needs.length} waiting`, [go], []);
  }
  await show(NeedsOk, [site]); await openAll(); check('Needs your OK, opened', ['Approve it'], ['Not yet']);
  await show(NeedsOk, [job('np_start_followups', emails(3))]); check('Needs your OK, follow-ups', ['Approve all 3'], ['Not now']);
  await show(NeedsOk, [question]); check('Needs your OK, a question', ['Go ahead'], ['Not now']);

  // ── The new Inbox: the follow-ups, with the buttons in its own bar ──
  for (const mode of ['manual', 'agents']) {
    const server = fakeInbox(), count = (server.db.approvals[0] as any).action.preview.emails.length;
    page.pathname = '/inbox'; page.search = `view=${mode}`; g.fetch = server.fetch;
    await ui.show(createElement(UnifiedInbox)); await ui.open('Lena Park'); check(`Inbox, ${mode}`, [`Approve all ${count}`], ['Not now'], false);
  }

  // ── The follow-up buttons in every state ──
  const nothing = () => {}, calls = { busy: false, onApprove: nothing, onChange: nothing, onNotNow: nothing, onAddAddress: nothing, onSetUpReplies: nothing };
  for (const [preview, marked, free] of [
    [emails(1), ['Approve'], ['Not now']],
    [emails(3, { code: 'no_address', message: 'Add it.' }), [], ['Add address', 'Not now']],
    [emails(3, { code: 'no_reply_address', message: 'Set it up.' }), [], ['Set up reply address', 'Not now']],
  ] as [object, string[], string[]][]) { await ui.show(createElement(FollowupApproval, { ...calls, preview })); check('Follow-up emails', marked, free); }
  for (const state of ['failed', 'changed']) { await ui.show(createElement(FollowupApproval, { ...calls, preview: { ...emails(3), reading: { state, again: nothing } } })); check(`Follow-up emails, ${state}`, ['Approve all 3'], ['Load fresh review', 'Not now']); }
  const run = { runId: 'r1', contactId: 'c1', contactName: 'Lena Park', practiceName: null, to: 'lena@example.com', test: false, status: 'on', reason: null, sent: 1, left: 1, firstEmailSent: true, seen: false, replyId: null, footer: '', steps: [{ name: 'Two', channel: 'email', subject: 'Hello', body: 'Hello', state: 'planned', at: later }] };
  const after = { busy: false, onStop: nothing, onPause: nothing, onResume: nothing, onAddAddress: nothing, onSetUpReplies: nothing, onReply: nothing, onPlanStep: nothing, onSeen: nothing };
  for (const reason of ['email_changed', 'approval_missing', 'review_changed', 'send_uncertain', 'send_failed']) { await ui.show(createElement(FollowupRun, { ...after, run: { ...run, status: 'paused', reason } })); check(`Held, ${reason}`, [], ['Stop follow-ups']); }
  await ui.show(createElement(FollowupRun, { ...after, run })); check('Follow-ups that are on', [], ['Stop follow-ups']);
  await ui.show(createElement(FollowupRun, { ...after, run: { ...run, status: 'paused', reason: 'member' } })); check('Paused follow-ups', ['Resume follow-ups'], ['Stop follow-ups']);
  const note = async (name: string, run: () => unknown) => { try { await run(); } catch (error) { problems.push(`${name}: ${error instanceof Error ? error.message.split('\n').slice(0, 8).join(' ') : error}`); } };
  await note('Comparing', comparing);
  await note('Questions', questions);
  await ui.end();
  await pressing(note);
  assert.deepEqual(problems, []);
}

screens().then(() => console.log(`PASS ${ASKS.length} sending labels wait, ${ORDINARY.length} ordinary labels work, ${asks.length + works.length} kinds of control, ${MARKED.length} marked send handlers, every button on Home, Needs your OK and follow-ups, and a last look before each click`)).catch(error => { console.error(error); process.exit(1); });
