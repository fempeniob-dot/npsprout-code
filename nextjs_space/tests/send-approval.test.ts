// An agent working on the screen must stop at every button that sends, schedules or starts emails that go out by themselves.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { load, type CheerioAPI } from 'cheerio';
import type { Element as Tag } from 'domhandler';
import { sendLabel, sendsSomething } from '../lib/browser-vision/send-actions';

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
const at = (html: string, selector = '#x') => { const $ = load(html); return sendsSomething(new El($, $(selector)[0] as unknown as Tag) as unknown as Element, id => { const found = $(`[id="${id}"]`)[0]; return found ? new El($, found as unknown as Tag) : null; }); };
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
  ['components/follow-up-sequences-client.tsx', 'onClick={enrollContacts}', 1], ['components/follow-up-sequences-client.tsx', "onClick={() => updateRun(run.id, 'resume')}", 1],
  ['components/referral-builder-client.tsx', 'onClick={sendOutreachEmail}', 1], ['components/referral-contact-detail.tsx', 'onClick={sendTemplateEmail}', 1],
  ['components/postcard-studio.tsx', 'onClick={sendPostcards}', 1], ['components/card-creator.tsx', 'onClick={submitHandwrittenOrder}', 1],
  ['components/community-groups-client.tsx', 'onClick={schedulePost}', 1],
];
for (const [file, handler, count] of MARKED) {
  const uses = read(file).split(handler);
  assert.equal(uses.length - 1, count, `${file}: ${handler}`);
  for (const before of uses.slice(0, -1)) assert(/\bdata-agent-send\s+(?:[\w-]+=(?:"[^"]*"|\{[^{}]*\})\s+)*$/.test(before.slice(before.lastIndexOf('<'))), `${file}: ${handler} needs data-agent-send`);
}
// The opt-out sends nothing: it only picks the delivery method, and is used in that one place.
assert.equal(read('components/outreach/email-composer.tsx').split('data-agent-send="choice-only" onClick={() => setMode(o.v)}').length, 2);
for (const [file] of MARKED) assert.equal(read(file).split('choice-only').length - 1, file.endsWith('email-composer.tsx') ? 1 : 0, file);

// The runtime uses it for every tool that touches a control, in every approval mode, and has no way around it.
const runtime = read('lib/browser-vision/runtime.ts');
assert(/isSubmitBtn \|\| sends;/.test(runtime) && /sendsSomething\(el/.test(runtime));
assert(/const needsConsequentialGate = Boolean\(targetInfo\?\.consequential && MUTATING_TOOLS\.has\(name\)\)/.test(runtime));
assert(/if \(needsConsequentialGate \|\| needsManualGate\)/.test(runtime) && /if \(!args\.onApproveAction\) \{\s*throw/.test(runtime));
assert(/agent\.tools\.delete\('execute_javascript'\)/.test(runtime), 'scripted clicks stay off');
assert(!/press_key|KeyboardEvent|requestSubmit|\.submit\(/.test(runtime), 'there is no Enter key and no form submit for the agent to use');

console.log(`PASS ${ASKS.length} sending labels wait, ${ORDINARY.length} ordinary labels work, ${asks.length + works.length} kinds of control, ${MARKED.length} marked send handlers`);
