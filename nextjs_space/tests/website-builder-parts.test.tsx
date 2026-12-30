import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';
import { sampleSite } from './fixtures/website-memory';
import { partsOf } from '../lib/visual-builder/parts';
import { BUILDER, FIRST, PHOTO, SCREEN_SIZE, VERSIONS } from '../lib/ai-team/builder-words';

// What the builder gained: the first draft and first time live, and the phone view. All on made-up data.
const site = sampleSite(), stored: Record<string, string> = {};
let wide = true, workspace: any, jobs: any[] = [], messages: any[] = [];
const posts: { url: string; body: any }[] = [], copied: string[] = [];
let clipboardWorks = true;
const address = { shown: 'npsprout.com/practice/willow', link: 'https://npsprout.com/practice/willow' };
const ready = (extra = {}) => ({ state: 'ready', websiteId: 'w', revision: 3, stamp: `${Math.random()}`, first: false, live: true, publicPath: '/practice/willow', address, places: [{ id: 'top', label: 'Top of Home' }, { id: 'about', label: 'About page' }], missing: [], pageId: 'home', pages: [{ id: 'home', name: 'Home', slug: '' }, { id: 'about', name: 'About', slug: 'about' }], parts: partsOf(site.project.pages[0]), html: '<html><head></head><body></body></html>', changes: [], look: [], unfinished: 0, ...extra });
const answers: Record<string, (body: any) => any> = {
  '/api/website-workspace': body => (body ? { ok: true } : workspace), '/api/ai-team/conversation': () => ({ conversationId: 'c', messages }), '/api/ai-team/jobs': body => (body ? { ok: true, jobs } : { jobs }),
  '/api/ai-team/me': () => ({ agents: [{ id: 'webster', status: 'ready' }], plan: {}, approvals: 0 }), '/api/ai-team/step': () => ({ conversationId: 'c', messageId: 'm9', agentId: 'webster', kind: 'say', text: 'Done.', tools: [] }), '/api/ai-team/stop': () => ({ ok: true }),
};
const globals: any = globalThis;
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.fetch = async (url: string, init?: any) => {
  const path = String(url).split('?')[0], body = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body;
  if (body) posts.push({ url: path, body });
  const answer = answers[path]; if (!answer) throw new Error(`Unexpected request to ${path}`);
  const data = await answer(body);
  if (data instanceof Error) throw data;
  const { __status: status = 200, ...rest } = data;
  return new Response(JSON.stringify(rest), { status, headers: { 'content-type': 'application/json' } });
};
const storage = { getItem: (key: string) => stored[key] ?? null, setItem: (key: string, value: string) => { stored[key] = value; }, removeItem: () => {} };
globals.localStorage = storage; globals.sessionStorage = storage;
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (text: string) => { if (!clipboardWorks) throw new Error('No clipboard'); copied.push(text); } } } });
globals.document = Object.assign(new EventTarget(), { visibilityState: 'visible', title: 'Your website', hasFocus: () => true, querySelector: () => null, querySelectorAll: () => [], documentElement: { dataset: {} } });
globals.window = Object.assign(new EventTarget(), { localStorage: storage, sessionStorage: storage, location: { href: 'https://np.test/my-website', search: '', pathname: '/my-website', origin: 'https://np.test' }, history: { replaceState() {} }, matchMedia: () => ({ matches: wide, addEventListener() {}, removeEventListener() {} }), setInterval: () => 0, clearInterval() {}, setTimeout, clearTimeout });
globals.location = globals.window.location;

const loader = Module as any, original = loader._load, nothing = () => null;
loader._load = function (id: string, ...rest: any[]) {
  if (id === 'next/navigation') return { useRouter: () => ({ push: () => {} }), usePathname: () => '/my-website' };
  if (id.endsWith('.module.css')) return { __esModule: true, default: {} };
  if (id === 'next/image') return { __esModule: true, default: nothing };
  if (id === '@/components/dashboard-shell') return { useBuilderFocus: () => ({ setBare: () => {} }) };
  if (id === './interface-control') return { useInterfaceControl: () => () => { throw new Error('No on-screen work here'); }, useAgentJobs: () => ({ jobs: [], pause() {}, resume() {} }) };
  if (id === './embedded-live-feed') return { useVisualSessions: () => [] };
  if (id === './chat-work-view') return { __esModule: true, default: nothing };
  if (id === './copy-website') return { copyWebsite: async () => ({}) };
  // The redrawing has its own test.
  if (id === './photo') return { preparePhoto: async (file: File) => prepared(file) };
  return original.call(this, id, ...rest);
};
const { default: WebsiteBuilder } = require('../components/website-builder/website-builder'), { refreshJobs } = require('../components/ai-team/use-jobs');
loader._load = original;

let tree: any;
const settle = () => act(async () => { for (let i = 0; i < 8; i += 1) await new Promise(done => setTimeout(done, 1)); });
const open = async () => { if (tree) await act(async () => tree.unmount()); posts.length = 0; await act(async () => { tree = create(<WebsiteBuilder userId="me" firstName="Sam" /> as any, { createNodeMock: (element: any) => (element.props['data-photo-input'] ? { click: () => { chooser += 1; }, value: '' } : null) }); }); await settle(); };
const words = (node: any): string => (node === null || node === undefined ? '' : typeof node === 'string' ? node : Array.isArray(node) ? node.map(words).join('') : words(node.children) + (['p', 'h3', 'li', 'button', 'div', 'span'].includes(node.type) ? ' ' : ''));
const screen = () => words(tree.toJSON()).replace(/\s+/g, ' ');
const has = (text: string) => screen().includes(text.replace(/\s+/g, ' '));
const buttons = (): ReactTestInstance[] => tree.root.findAll((node: any) => node.type === 'button');
const inner = (node: any): string => (typeof node === 'string' ? node : node.children.map(inner).join(''));
const found = (name: string) => buttons().find(item => item.props['aria-label'] === name || inner(item).trim() === name);
const button = (name: string) => { const item = found(name); assert.ok(item, `There is no "${name}" button in: ${screen()}`); return item!; };
const missing = (name: string) => assert.ok(!found(name), `"${name}" should not be there`);
const press = async (name: string) => { await act(async () => { button(name).props.onClick(); }); await settle(); };
const box = () => tree.root.find((node: any) => node.type === 'textarea' && node.props['aria-label'] === 'Message Webster');
const type = (text: string) => act(async () => box().props.onChange({ target: { value: text } }));
let chooser = 0;
let prepared = (file: File): any => ({ ok: true, blob: file });
const published = () => posts.filter(post => post.url === '/api/website-workspace').map(post => post.body);
const sent = () => posts.filter(post => post.url === '/api/ai-team/step').map(post => post.body);

const firstDraft = (extra = {}) => ready({ live: false, first: true, revision: 1, missing: ['about', 'contact'], ...extra });

async function firstDraftAndFirstTimeLive() {
  // The first draft says what is missing.
  workspace = firstDraft(); await open();
  assert.ok(has('Your first draft is ready') && has('Visitors cannot see it. 2 things are missing. They are marked on the page.'));
  assert.ok(has(FIRST.made) && has(BUILDER.neverLive)); button('Add what is missing'); button('Put it live');
  await press('Look around first'); assert.ok(!has('Your first draft is ready'), 'closed for this visit'); button('Put it live');
  await open(); assert.ok(has('Your first draft is ready'), 'and back on the next visit');
  workspace = firstDraft({ missing: ['about'] }); await open(); assert.ok(has('1 thing is missing. It is marked on the page.'));
  workspace = firstDraft({ missing: [] }); await open();
  assert.ok(has('Your first draft is ready') && has('Visitors cannot see it.') && !has('missing')); missing('Add what is missing'); button('Look around first');
  workspace = firstDraft({ revision: 2 }); await open(); assert.ok(!has('Your first draft is ready') && !has(FIRST.made));
  workspace = firstDraft({ first: false }); await open(); assert.ok(!has('Your first draft is ready'));
  workspace = firstDraft({ live: true }); await open(); assert.ok(!has('Your first draft is ready') && !has('Visitors cannot see it.'));
  workspace = firstDraft({ moved: { olderLive: false, checks: [], closed: false } }); await open(); assert.ok(!has('Your first draft is ready'));

  // With something missing, the first "Put it live" shows the five.
  workspace = firstDraft(); await open();
  await press('Put it live');
  assert.ok(has('Add 2 things before you put it live') && has('Tell me what is missing, or press Add.'));
  for (const name of ['Name and credentials', 'Headline', 'About text', 'Services', 'Phone number or email']) assert.ok(has(name), name);
  button('Put it live'); missing('Yes, put it live'); missing('Add: Headline'); button('Add: Phone number or email');
  await press('Not now'); assert.ok(!has('before you put it live')); assert.equal(published().length, 0);
  await press('Add what is missing'); assert.ok(has('Add 2 things before you put it live'));
  await press('Add: About text');
  assert.equal(box().props.value, FIRST.add.about, 'the request is begun in the box'); assert.equal(sent().length, 0, 'and not sent'); assert.ok(!has('before you put it live'));
  workspace = firstDraft({ revision: 4, missing: ['contact'] }); await open();
  await press('Put it live'); assert.ok(has('Add 1 thing before you put it live'));

  // With all five there, the going-live card, then the address to open and copy.
  workspace = firstDraft({ revision: 4, missing: [] }); await open();
  await press('Put it live');
  assert.ok(has('Put your website live?') && has('Visitors will see it for the first time at npsprout.com/practice/willow.') && has('The five required parts are there. Check every fact before visitors see it.'));
  missing('Put it live'); button('Not yet'); assert.equal(published().length, 0);
  answers['/api/website-workspace'] = body => { if (!body) return workspace; workspace = ready({ revision: 4, live: true }); return { ok: true }; };
  await press('Yes, put it live');
  assert.deepEqual(published(), [{ action: 'publish', websiteId: 'w', revision: 4, confirm: true }]);
  assert.ok(has('Your website is live') && has('Visitors can open it at npsprout.com/practice/willow.') && has('Your website is live. Tell me when you want to change something.'));
  assert.ok(!has(BUILDER.published) && !has(BUILDER.neverLive)); missing('Put it live');
  const link = tree.root.find((node: any) => node.type === 'a' && inner(node).includes('Open my website'));
  assert.equal(link.props.href, '/practice/willow'); assert.equal(link.props.target, '_blank');
  await press('Copy link'); assert.deepEqual(copied, [address.link]); assert.ok(has(FIRST.copied));
  clipboardWorks = false; await press('Copy link'); assert.ok(has(FIRST.notCopied) && has(address.link) && !has(FIRST.copied), 'the link can still be copied by hand'); clipboardWorks = true;

  // The server refuses too, and says what is missing.
  answers['/api/website-workspace'] = body => (body ? { __status: 409, ok: false, code: 'missing', error: 'Add these before visitors see your website.', missing: ['services'] } : workspace);
  workspace = firstDraft({ revision: 4, missing: [] }); await open();
  await press('Put it live'); await press('Yes, put it live');
  assert.ok(has('Add 1 thing before you put it live') && has('Add these before visitors see your website.') && !has('Your website is live')); button('Add: Services');

  // Later times keep today's card.
  answers['/api/website-workspace'] = body => (body ? { ok: true } : workspace);
  workspace = ready({ changes: [{ pages: ['Home'], pageId: 'home', ref: 'home:2', part: 'Hours', kind: 'changed', before: 'a', after: 'b', notes: [] }] }); await open();
  await press('Put it live'); await press('Yes, put it live');
  assert.ok(has(BUILDER.published) && !has('Copy link'));
}

async function phoneView() {
  const frame = () => tree.root.find((node: any) => node.type === 'iframe');
  workspace = ready(); await open();
  const group = tree.root.find((node: any) => node.type === 'div' && node.props['aria-label'] === SCREEN_SIZE.label);
  assert.equal(group.props.role, 'group');
  assert.equal(button('Computer').props['aria-pressed'], true, 'chosen when the builder opens'); assert.equal(button('Phone').props['aria-pressed'], false);
  assert.equal(frame().props.style.width, 1280);
  await press('Phone'); assert.equal(frame().props.style.width, 390, 'the real page at phone width'); assert.equal(button('Phone').props['aria-pressed'], true); button('Circle a part');
  await press('Computer'); assert.equal(frame().props.style.width, 1280);
  wide = false; await open(); missing('Phone'); missing('Computer'); wide = true;
}

async function readyAnswers() {
  const choices = ['Only on Saturday morning', 'All day Saturday', 'Every second Saturday'], at = new Date().toISOString();
  const question = { id: 'a1', role: 'assistant', kind: 'ask', content: 'Which Saturday hours should I add?', answers: choices, createdAt: at };
  const talk = [{ id: 'u1', role: 'user', content: 'Add Saturday', createdAt: at }, question];
  const usual = answers['/api/ai-team/step'];
  answers['/api/ai-team/step'] = body => { messages = [...messages, { id: 'u9', role: 'user', content: body.message, createdAt: at }, { id: 'm9', role: 'assistant', kind: 'say', content: 'Done.', createdAt: at }]; return usual(body); };
  const group = () => tree.root.findAll((node: any) => node.type === 'div' && node.props['aria-label'] === BUILDER.asks);

  // Computer: the answers are buttons under the question. Pressing one sends it like a typed message.
  workspace = ready(); messages = talk; await open();
  assert.equal(group().length, 1); assert.equal(group()[0].props.role, 'group'); for (const choice of choices) button(choice);
  missing('Go ahead'); // A question is not a thing to approve.
  assert.equal(box().props.placeholder, BUILDER.answer); assert.ok(!has(BUILDER.answerBelow));
  await type('a half typed note');
  await press('All day Saturday');
  assert.deepEqual(sent().map(body => body.message), ['All day Saturday']); assert.equal(box().props.value, 'a half typed note', 'unsent words stay');
  assert.ok(has('All day Saturday')); missing('Only on Saturday morning'); assert.equal(box().props.placeholder, BUILDER.placeholder);
  // Answered by typing: nothing to press any more.
  messages = [...talk, { id: 'u2', role: 'user', content: 'Mornings', createdAt: at }]; await open(); missing('All day Saturday'); assert.equal(group().length, 0);

  // Phone: in the card above the box, also after coming back, when the job was already seen.
  wide = false; messages = talk; jobs = []; await open();
  assert.equal(group().length, 1); assert.ok(has('Which Saturday hours should I add?') && has(BUILDER.answerBelow) && !has('Add Saturday '));
  assert.equal(box().props.placeholder, BUILDER.answerShort);
  await press('Every second Saturday'); assert.deepEqual(sent().map(body => body.message), ['Every second Saturday']);
  wide = true; messages = []; answers['/api/ai-team/step'] = usual;
}

const picture = () => new File(['pixels'], 'room.jpg', { type: 'image/jpeg' });
const choose = async (file = picture()) => { await act(async () => { tree.root.find((node: any) => node.type === 'input' && node.props['data-photo-input']).props.onChange({ target: { files: [file], value: 'x' } }); }); await settle(); };
const uploads = () => posts.filter(post => post.url === '/api/website-workspace/photo' && post.body instanceof FormData).map(post => JSON.parse(post.body.get('request') as string));
const job = (extra = {}) => ({ id: 'p1', agentId: 'webster', at: 1, state: 'running', words: 'Add a photo', steps: [], ahead: 0, seen: false, task: 'photo', ...extra });
const tell = async (next: any[]) => { jobs = next; await act(async () => { await refreshJobs(); }); await settle(); };
const change = (description: string) => ({ id: 'c1', kind: 'website', title: 'Added a photo', lines: [], parts: [{ pages: ['Home'], pageId: 'home', ref: 'home:1', part: 'Top', kind: 'changed', before: '', after: '', notes: [] }], status: 'done', live: false, canUndo: true, href: '/my-website', photo: { description } });
const reset = async (extra = {}) => { jobs = []; messages = []; await act(async () => { await refreshJobs(); }); workspace = ready(extra); await open(); };

async function addPhoto() {
  let photoAnswer: any = { ok: true };
  answers['/api/website-workspace/photo'] = body => (body instanceof FormData ? photoAnswer : { ok: true, description: body.description });

  await reset();
  assert.equal(button(PHOTO.add).props['data-add-photo'], true);
  await press(PHOTO.add); assert.equal(chooser, 1, 'the photo chooser of the computer or phone');
  await choose();
  assert.ok(has(PHOTO.useTitle) && has(PHOTO.useMore)); button('Use it as an example only'); button('Cancel');
  await press('Put it on my website');
  assert.ok(has('Where should this photo go?') && !has(PHOTO.useMore)); button('Top of Home'); button('Circle a place'); assert.equal(uploads().length, 0, 'nothing is sent before a place is chosen');
  await press('About page');
  assert.deepEqual(uploads(), [{ websiteId: 'w', use: 'website', at: { place: 'about' } }]);
  assert.equal(posts.find(post => post.url.endsWith('/photo'))!.body.get('photo').type, 'image/jpeg');
  assert.ok(has('Adding your photo to About page') && has(BUILDER.liveStays));
  await tell([job({ part: 'About' })]);
  assert.ok(has('Adding your photo to About') && !has('Changing your')); await press('Stop'); assert.ok(posts.some(post => post.url === '/api/ai-team/stop'));
  await tell([job({ part: 'About', state: 'done', reply: { id: 'm1', kind: 'say', text: 'I added your photo.', change: change('Two green chairs by a window.') } })]);
  assert.ok(has('Photo added to your draft') && has('Description for people who cannot see it: Two green chairs by a window.')); button('Undo');
  await press('Change description');
  const description = () => tree.root.find((node: any) => node.type === 'textarea' && node.props['aria-label'] === PHOTO.description);
  assert.equal(description().props.value, 'Two green chairs by a window.'); assert.equal(description().props.maxLength, 200);
  await act(async () => description().props.onChange({ target: { value: 'A quiet waiting room.' } })); await press('Save');
  assert.deepEqual(posts.at(-1)!.body, { messageId: 'm1', changeId: 'c1', description: 'A quiet waiting room.' });
  assert.ok(has('A quiet waiting room.')); missing('Save');

  // Webster cannot tell what it shows: the box is open.
  await reset(); await tell([job({ id: 'p2', state: 'done', reply: { id: 'm2', kind: 'ask', text: 'What does this photo show?', change: change('') } })]);
  assert.ok(has('Photo added to your draft')); assert.equal(description().props.value, ''); assert.equal(button('Save').props.disabled, true); button('Cancel');

  // A job that failed. The picture is still here, so it is sent again.
  await reset(); await choose(); await press('Put it on my website'); await press('Top of Home');
  await tell([job({ id: 'p3', state: 'failed', part: 'Home', reply: { id: 'm3', kind: 'say', text: 'No.' } })]);
  assert.ok(has('Your photo was not added') && has('Something went wrong. Your website has not changed.')); assert.equal(box().props.value, '', 'no made-up words in the box');
  await press('Try again'); assert.equal(uploads().length, 2);
  // Cancel closes it, also while the job is still in the list.
  await tell([job({ id: 'p4', state: 'failed', part: 'Home', reply: { id: 'm9', kind: 'say', text: 'No.' } })]);
  await press('Cancel'); assert.ok(!has('Your photo was not added'));

  // Files that do not work.
  await reset(); prepared = () => ({ ok: false, code: 'type' }); await choose();
  assert.ok(has('This file does not work here') && has('Choose a photo saved as JPG, PNG or WebP.'));
  chooser = 0; await press('Choose another photo'); assert.equal(chooser, 1); await press('Cancel'); assert.ok(!has('This file does not work here'));
  prepared = () => ({ ok: false, code: 'big' }); await choose(); assert.ok(has('This photo is too big') && has('Choose a photo of 25 MB or less.'));
  prepared = file => ({ ok: true, blob: file });
  // The server refuses: its own sentence.
  await reset(); photoAnswer = { __status: 409, ok: false, code: 'changed', error: 'Your website changed. Choose the place again.' };
  await choose(); await press('Put it on my website'); await press('Top of Home');
  assert.ok(has('Your photo was not added') && has('Your website changed. Choose the place again.') && !has('Your website has not changed.')); await press('Cancel');
  photoAnswer = { ok: true };

  // A part already circled: no question about the place.
  await reset(); await press('Circle a part'); await press('Pick from a list'); await press('Hours');
  await choose(); await press('Put it on my website');
  assert.deepEqual(uploads(), [{ websiteId: 'w', use: 'website', at: { ref: 'home:2', revision: 3 } }]);
  // "Circle a place" circles and then sends. Cancel while circling goes back to the places.
  await reset(); await choose(); await press('Put it on my website'); await press('Circle a place'); assert.ok(has(BUILDER.draw));
  await press('Cancel'); assert.ok(has('Where should this photo go?'));
  await press('Circle a place'); await press('Pick from a list'); await press('Hours');
  assert.deepEqual(uploads(), [{ websiteId: 'w', use: 'website', at: { ref: 'home:2', revision: 3 } }]);

  // An example only.
  await reset(); await choose(); await press('Use it as an example only');
  assert.ok(has('What should look like this?') && has(PHOTO.exampleMore)); button('Top of Home'); button('Circle a part'); missing('About page'); assert.equal(uploads().length, 0);
  await press('The whole website');
  assert.deepEqual(uploads(), [{ websiteId: 'w', use: 'example', at: { whole: true } }]);
  await tell([job({ id: 'e1', task: 'example' })]); assert.ok(has('Changing your website') && !has('Adding your photo'));
  await tell([job({ id: 'e1', task: 'example', state: 'done', reply: { id: 'm4', kind: 'say', text: 'Done.', change: { ...change(''), photo: undefined } } })]);
  assert.ok(has(BUILDER.done) && !has('Photo added')); button('Undo');

  // Pasting or dropping a picture on a computer opens the same card. Pasted words are left alone.
  await reset();
  const send = async (name: string, key: string, files: File[]) => {
    const event = Object.assign(new Event(name, { cancelable: true }), { [key]: { files, types: files.length ? ['Files'] : ['text/plain'], items: files.map(file => ({ kind: 'file', type: file.type })) } });
    await act(async () => { window.dispatchEvent(event); }); await settle(); return event;
  };
  assert.equal((await send('paste', 'clipboardData', [])).defaultPrevented, false);
  assert.equal((await send('paste', 'clipboardData', [picture()])).defaultPrevented, true); assert.ok(has(PHOTO.useTitle)); await press('Cancel');
  assert.equal((await send('drop', 'dataTransfer', [new File(['x'], 'a.pdf', { type: 'application/pdf' })])).defaultPrevented, false, 'other files stay with the chat');
  assert.equal((await send('drop', 'dataTransfer', [new File(['x'], 'notes.md')])).defaultPrevented, false, 'a file of no known type too');
  await send('drop', 'dataTransfer', [new File(['x'], 'room.HEIC')]); assert.ok(has(PHOTO.useTitle)); await press('Cancel');
  await send('drop', 'dataTransfer', [picture()]); assert.ok(has(PHOTO.useTitle));

  // Phone: the button is in the box, which asks for less.
  wide = false; await reset();
  assert.equal(button(PHOTO.add).props.title, PHOTO.add); assert.equal(box().props.placeholder, 'Ask Webster');
  await choose(); assert.ok(has(PHOTO.useTitle));
  wide = true;
}

async function otherVersions() {
  const part = (words: string) => `<html><head></head><body><script>steal()</script><h2>${words}</h2></body></html>`;
  const versions = { part: 'Hours', now: part('9 to 5'), options: [{ id: 'v1', html: part('Open weekdays') }, { id: 'v2', html: part('See us 9 to 5') }] };
  const done = (extra = {}) => job({ id: 'o1', task: 'versions', words: 'Other versions', part: 'Hours', state: 'done', reply: { id: 'm7', kind: 'say', text: 'Here are two.', versions }, ...extra });
  let make: any = { ok: true }, choice: any = { ok: true };
  answers['/api/website-workspace/versions'] = body => (body.action === 'make' ? make : choice);
  const asked = () => posts.filter(post => post.url === '/api/website-workspace/versions').map(post => post.body);
  const draw = async () => { await press('Circle a part'); await act(async () => { tree.root.find((node: any) => typeof node.props.onDrawn === 'function').props.onDrawn({ ref: 'home:2', others: [] }); }); };
  const frames = () => tree.root.findAll((node: any) => node.type === 'iframe' && node.props.srcDoc?.includes('<h2>'));

  // After circling, and also after choosing from the list.
  await reset(); await draw(); button('Yes, this part'); button('Show 2 other versions'); button('No, not this');
  await reset(); await press('Circle a part'); await press('Pick from a list'); await press('Hours'); button('Show 2 other versions');
  await press('Show 2 other versions');
  assert.deepEqual(asked(), [{ action: 'make', websiteId: 'w', ref: 'home:2', revision: 3 }]);
  assert.ok(has('Making 2 other versions') && has('Your draft stays as it is until you choose.')); missing('Stop');
  await tell([job({ id: 'o1', task: 'versions', part: 'Hours' })]);
  assert.ok(has('Making 2 other versions') && !has('Changing your')); button('Stop'); missing('Show 2 other versions');

  // Which one? Each is a page of its own that runs no script.
  await tell([done()]);
  assert.ok(has('Which one do you want?') && has('Your draft changes only after you choose.'));
  const groups = tree.root.findAll((node: any) => node.type === 'div' && node.props.role === 'group' && /^(What you have now|Version [12])$/.test(node.props['aria-label'] || ''));
  assert.deepEqual(groups.map((node: any) => node.props['aria-label']), ['What you have now', 'Version 1', 'Version 2']);
  assert.equal(frames().length, 3);
  for (const frame of frames()) { assert.equal(frame.props.sandbox, 'allow-same-origin'); assert.ok(!frame.props.srcDoc.includes('steal()') && frame.props.srcDoc.includes('Content-Security-Policy')); assert.equal(frame.props.style.width, 1280); }
  button('Keep this'); button('Use version 1');
  await press('Phone'); for (const frame of frames()) assert.equal(frame.props.style.width, 390); await press('Computer');
  // Coming back shows the same thing.
  await open(); assert.ok(has('Which one do you want?'));
  choice = { __status: 409, ok: false, code: 'changed', error: 'Your website changed. Ask for versions again.' };
  await press('Use version 2'); assert.ok(has('Your website changed. Ask for versions again.') && has('Which one do you want?'));
  choice = { ok: true, change: { ...change(''), photo: undefined } };
  posts.length = 0; await press('Use version 2');
  assert.deepEqual(asked(), [{ action: 'use', messageId: 'm7', versionId: 'v2' }]);
  assert.ok(!has('Which one do you want?') && has(BUILDER.done)); button('Undo');

  // Keeping what is there changes nothing.
  await reset(); await tell([done()]); choice = { ok: true }; posts.length = 0;
  await press('Keep this'); assert.deepEqual(asked(), [{ action: 'keep', messageId: 'm7' }]); assert.ok(!has('Which one do you want?') && !has(BUILDER.done));

  // Not made.
  await reset(); await press('Circle a part'); await press('Pick from a list'); await press('Hours'); await press('Show 2 other versions');
  await tell([job({ id: 'o2', task: 'versions', part: 'Hours', state: 'failed', reply: { id: 'm8', kind: 'say', text: 'No.' } })]);
  assert.ok(has('The other versions were not made') && has('Something went wrong. Your draft has not changed.')); assert.equal(box().props.value, '');
  posts.length = 0; await press('Try again'); assert.deepEqual(asked(), [{ action: 'make', websiteId: 'w', ref: 'home:2', revision: 3 }]);
  await tell([job({ id: 'o3', task: 'versions', part: 'Hours', state: 'failed', reply: { id: 'm10', kind: 'say', text: 'No.' } })]);
  await press('Cancel'); assert.ok(!has('The other versions were not made'));
  await reset(); make = { __status: 409, ok: false, code: 'changed', error: 'Your website changed. Circle the part again.' };
  await press('Circle a part'); await press('Pick from a list'); await press('Hours'); await press('Show 2 other versions');
  assert.ok(has('The other versions were not made') && has('Your website changed. Circle the part again.') && !has('Your draft has not changed.')); await press('Cancel'); assert.ok(!has('were not made'));
  make = { ok: true };

  // Phone: one at a time.
  wide = false; await reset(); await tell([done()]);
  assert.ok(has('Version 1 of 2')); assert.equal(frames().length, 1); assert.equal(frames()[0].props.style.width, 390); assert.ok(frames()[0].props.srcDoc.includes('Open weekdays'));
  button('Use version 1'); button('Keep what I have'); missing('Previous version');
  await press('Next version'); assert.ok(has('Version 2 of 2') && frames()[0].props.srcDoc.includes('See us 9 to 5')); button('Use version 2'); missing('Next version'); button('Previous version');
  posts.length = 0; await press('Keep what I have'); assert.deepEqual(asked(), [{ action: 'keep', messageId: 'm7' }]);
  wide = true;
}

async function main() {
  await firstDraftAndFirstTimeLive();
  await phoneView();
  await readyAnswers();
  await addPhoto();
  await otherVersions();
  console.log('website builder parts: ok'); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
