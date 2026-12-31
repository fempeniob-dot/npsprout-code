import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { memoryDatabase, sampleSite } from './fixtures/website-memory';
import postcss from 'postcss';
import { applyChanges, WebsiteChangesSchema, WebsiteEditError, type WebsiteChange } from '../lib/visual-builder/edit';
import { renderDocument, validateDocument } from '../lib/visual-builder/render';
import { partsOf, withRefs } from '../lib/visual-builder/parts';
import { REF_ATTRIBUTE } from '../lib/visual-builder/ref-attribute';
import { pickPart, type Box, type Point } from '../lib/visual-builder/pen';
import { asksForMore, checkFocus, followFocus, type Focus } from '../lib/visual-builder/focus';
import { draftChanges } from '../lib/visual-builder/draft-changes';
import { findCircled, markCircled } from '../lib/visual-builder/circled';
import { focusOf, nextView, outcomeOf, stripOf, workOf, type BuilderView } from '../lib/ai-team/builder-state';
import { BUILDER, JOBS } from '../lib/ai-team/builder-words';
import type { JobView } from '../lib/ai-team/jobs';
import type { WebsiteDocument } from '../lib/visual-builder/types';

const site = sampleSite(), home = (doc: WebsiteDocument) => doc.project.pages[0];
const go = (doc: WebsiteDocument, ...changes: WebsiteChange[]) => validateDocument(applyChanges(doc, WebsiteChangesSchema.parse(changes)).document);
const refuses = (change: Partial<WebsiteChange>, message?: RegExp) => assert.throws(() => go(site, { op: 'set_code', ref: 'home:2', ...change } as WebsiteChange), (e: unknown) => e instanceof WebsiteEditError && (!message || message.test(e.message)), JSON.stringify(change));

async function main() {
  // ── Hidden labels: in the preview only ──
  const live = renderDocument(site, 'home', 'willow'), shown = renderDocument(withRefs(site, 'home'), 'home', 'willow', true);
  assert.ok(!live.includes(REF_ATTRIBUTE), 'visitors never get the labels');
  assert.equal(renderDocument(site, 'home', 'willow'), live, 'making a preview leaves the website itself alone');
  const parts = partsOf(home(site));
  for (const part of parts) assert.ok(shown.includes(`${REF_ATTRIBUTE}="${part.ref}"`), part.ref);
  assert.deepEqual(parts.filter(part => part.section).map(part => [part.ref, part.label]), [['home:0', 'Menu at the top'], ['home:1', 'Top banner'], ['home:2', 'Hours'], ['home:3', 'Bottom of the page']]);
  assert.ok(renderDocument(go(site, { op: 'set_text', ref: 'home:2.1', text: 'Changed by its label' }), 'home', 'willow').includes('Changed by its label'), 'the labels are the refs the editor uses');

  // ── The pen ──
  const box = (ref: string, parent: string | null, x: number, y: number, width: number, height: number, section = false): Box => ({ ref, parent, section, leaf: !section, x, y, width, height });
  const boxes = [box('a', null, 0, 0, 400, 100, true), box('a.0', 'a', 20, 10, 200, 30), box('a.1', 'a', 20, 60, 200, 20), box('b', null, 0, 100, 400, 100, true), box('b.0', 'b', 20, 120, 200, 20)];
  const ring = (x: number, y: number, width: number, height: number): Point[] => Array.from({ length: 24 }, (_, i) => ({ x: x + width / 2 + (width / 2) * Math.cos((i / 24) * 2 * Math.PI) * 1.4, y: y + height / 2 + (height / 2) * Math.sin((i / 24) * 2 * Math.PI) * 1.4 }));
  assert.equal(pickPart(ring(20, 10, 200, 30), boxes)?.ref, 'a.0', 'one line');
  assert.equal(pickPart(ring(20, 10, 200, 70), boxes)?.ref, 'a', 'two lines mean the section around them');
  assert.equal(pickPart([{ x: 100, y: 130 }], boxes)?.ref, 'b.0', 'a tap');
  assert.equal(pickPart([{ x: 900, y: 900 }], boxes), null);
  assert.equal(pickPart([], boxes), null);
  assert.ok(pickPart(ring(20, 10, 200, 30), boxes)!.others.includes('a'), 'the section is offered after "No"');

  // ── An edit stays inside the circled part ──
  const focus = (extra: Partial<Focus> = {}): Focus => ({ websiteId: 'w', ref: 'home:2', revision: 4, ...extra });
  const text = (ref: string): WebsiteChange => ({ op: 'set_text', ref, text: 'x' });
  checkFocus(focus(), 'w', 4, [text('home:2.1')]);
  for (const [f, changes, revision] of [[focus(), [text('home:1.0')], 4], [focus(), [{ op: 'set_look', tokens: { primary: '#1c6d41' } }], 4], [focus({ ref: 'home:2' }), [text('home:20.1')], 4], [focus(), [text('home:2.1')], 5], [focus({ gone: true }), [text('home:2.1')], 4], [focus({ websiteId: 'other' }), [text('home:2.1')], 4]] as [Focus, WebsiteChange[], number][]) assert.throws(() => checkFocus(f, 'w', revision, changes), WebsiteEditError);
  checkFocus(focus({ more: true }), 'w', 4, [text('home:1.0')]);
  assert.equal(asksForMore('Make this blue on every page'), true);
  assert.equal(asksForMore("Make this blue but don't touch the other pages"), false);
  assert.equal(asksForMore('Add Saturday'), false);
  const moving = focus(); followFocus(moving, [text('home:2.1')]); assert.equal(moving.revision, 5);

  // A request that waited finds its part again, or says it can't. It never lands on another part.
  const mark = markCircled(site, 'home:2')!;
  assert.equal(findCircled(go(site, { op: 'add_section', page: 'home', kind: 'text', heading: 'New to us?', intro: 'Start here.', before: 'home:1' }), 'home:2', mark), 'home:3');
  assert.equal(findCircled(go(site, { op: 'delete_section', ref: 'home:2' }), 'home:2', mark), null);
  assert.equal(findCircled(go(site, { op: 'set_text', ref: 'home:2.1', text: 'Closed' }), 'home:2', mark), 'home:2');

  // ── HTML and CSS for one section ──
  const coded = go(site, { op: 'set_code', ref: 'home:2', html: '<h2>Hours</h2><div class="grid"><p>Weekdays</p><p>Saturday</p></div>', css: '.grid{display:grid;gap:12px}.grid p:hover{color:#14362a}@media (max-width:700px){.grid{display:block}}' });
  const out = renderDocument(coded, 'home', 'willow');
  assert.ok(out.includes('Saturday') && /\.vb-code-\d+\s*\{[^}]*\.grid/.test(out));
  assert.ok(coded.ownCss && postcss.parse(coded.ownCss).nodes.every(n => (n.type === 'rule' && /^\.vb-code-\d+$/.test(n.selector)) || (n.type === 'atrule' && /^(-webkit-)?(keyframes|property)$/.test(n.name))), 'every rule is tied to its own section');
  assert.deepEqual(draftChanges(site, coded).map(change => change.part), ['Hours'], 'nothing outside the section changed');
  const blocked = (change: Partial<WebsiteChange>, kind: 'html' | 'css') => {
    try {
      const r = applyChanges(site, WebsiteChangesSchema.parse([{ op: 'set_code', ref: 'home:2', ...change } as WebsiteChange]));
      const rendered = renderDocument(validateDocument(r.document), 'home', 'w');
      const bodyOnly = rendered.slice(rendered.indexOf('<body'), rendered.indexOf('<script'));
      if (kind === 'html') assert.ok(r.notes.length > 0 && !/alert\(|onclick|a\.example\.com|javascript:|onload|<object|<script|<iframe/i.test(bodyOnly), JSON.stringify(change));
      else assert.ok((r.notes.length > 0 || !r.document.ownCss) && !/alert\(|a\.example\.com|javascript:|expression|Best clinic|@import|@font-face|& \+ section|\.vb-section|<script|<\/style/i.test(r.document.ownCss || ''), JSON.stringify(change));
    } catch (e) { assert.ok(e instanceof WebsiteEditError, JSON.stringify(change)); }
  };
  for (const html of ['<script>alert(1)</script>', '<p onclick="x()">Hi</p>', '<iframe src="https://a.example.com"></iframe>', '<form><input></form>', '<a href="javascript:alert(1)">Hi</a>', '<svg onload="x()"></svg>', '<style>body{}</style>', '<img src="https://a.example.com/a.png" alt="x">', '<object data="x"></object>', '<p>We guarantee a cure</p>']) blocked({ html }, 'html');
  for (const css of ['body{color:red}', ':root{--primary:red}', 'html .x{color:red}', '& + section{display:none}', '@import "https://a.example.com/a.css";', '@font-face{font-family:x;src:url(x)}', '.x{background:url(https://a.example.com/a.png)}', '.x{background:url(javascript:alert(1))}', '.vb-section{color:red}', '.x{color:red}} body{display:none', '.x{width:expression(alert(1))}', ".x::before{content:'Best clinic'}", '</style><script>alert(1)</script>']) blocked({ css }, 'css');

  // ── The list to confirm, and "Nothing else changed" ──
  assert.deepEqual(draftChanges(site, site), []);
  const saturday = go(site, { op: 'set_text', ref: 'home:2.1', text: 'Monday to Friday, 9 am to 5 pm. Saturday, 9 am to 1 pm' });
  const one = draftChanges(site, saturday);
  assert.equal(one.length, 1); assert.deepEqual([one[0].pages, one[0].part, one[0].kind], [['Home'], 'Hours', 'changed']); assert.match(one[0].after!, /Saturday/);
  assert.equal(draftChanges(site, go(saturday, { op: 'set_page', page: 'about', description: 'About the practice' })).length, 2, 'a change nobody sees on the page is still listed');

  // ── What the screen shows ──
  let view: BuilderView = { name: 'idle' };
  view = nextView(view, { type: 'circle' }); view = nextView(view, { type: 'drawn', pick: null }); assert.equal(view.name, 'draw', 'an empty circle keeps the pen');
  view = nextView(view, { type: 'drawn', pick: { ref: 'home:2', others: ['home:1'] } }); assert.equal(focusOf(view), 'home:2');
  const wrong = nextView(view, { type: 'no' }); assert.equal(wrong.name, 'wrong'); assert.equal(focusOf(wrong), undefined, 'after "No" nothing is chosen');
  assert.equal(focusOf(nextView(view, { type: 'yes' })), 'home:2');
  assert.equal(nextView(view, { type: 'moved' }).name, 'idle', 'a new draft or page clears the circle');
  assert.equal(nextView({ name: 'publish' }, { type: 'moved' }).name, 'publish');
  const job = (extra: Partial<JobView>): JobView => ({ id: 'j', agentId: 'webster', at: 1, state: 'running', words: 'Add Saturday', steps: [], ahead: 0, seen: false, ...extra });
  const change = { id: 'c', kind: 'website', title: 't', lines: [], status: 'done', live: false, canUndo: true, parts: [{ pages: ['Home'], part: 'Hours', kind: 'changed', notes: [] }] } as any;
  assert.equal(stripOf(workOf([job({})])), null, 'a question is not called a change');
  assert.deepEqual(stripOf(workOf([job({ part: 'Hours' })])), { busy: true, line: 'working', part: 'Hours' });
  assert.deepEqual(stripOf(workOf([job({ state: 'done', reply: { id: 'r', kind: 'say', text: '', change } })])), { busy: false, line: 'done', part: 'Hours' });
  assert.equal(outcomeOf(job({ state: 'interrupted' })), 'interrupted');
  assert.equal(workOf([job({ id: 'old', state: 'done' }), job({})]).ended, undefined, 'old news goes away when new work starts');
  assert.equal(workOf([job({ agentId: 'maildred' })]).running, undefined);

  // ── Approved wording, word for word ──
  assert.equal(BUILDER.olderMore, 'Your website was made in an older editor. Open My website to move it first, then I can change it for you. Nothing on it has changed.');
  assert.equal(BUILDER.undoRefused, 'This part was changed again, so Undo cannot reverse it. Open Earlier versions.');
  assert.equal(BUILDER.next, 'Webster will do this next.');
  assert.equal(JOBS.canceled, 'Request canceled. It made no changes.');
  assert.ok(!JSON.stringify([BUILDER, JOBS]).match(/Move my website|Standard|Nothing is sent until you approve it/));

  // ── Undo, Put it live and Earlier versions, on the real save code with a database in memory ──
  const tables: Record<string, any[]> = {
    user: [{ id: 'me', name: 'Sam' }], websiteSettings: [{ id: 'w', userId: 'me', slug: 'willow' }], visualBuilderAsset: [], practiceReview: [], visualWebsiteRevision: [], copilotConversation: [],
    visualWebsite: [{ id: 'w', userId: 'me', draft: site, revision: 1, published: site, publishedRevision: 1, publishedVersionId: null, publishedAt: new Date(), snapshotMinutes: 60, snapshotStructure: true, snapshotAI: true }],
  };
  const db = memoryDatabase(tables), row = () => tables.visualWebsite[0], hours = (doc: WebsiteDocument) => renderDocument(validateDocument(doc), 'home', 'willow').match(/Hours[\s\S]*?<p[^>]*>([^<]*)/)![1];
  const loader = Module as any, original = loader._load;
  loader._load = function (id: string, ...rest: any[]) { return id === '@/lib/db' ? { prisma: db } : id === '@/auth' ? { auth: async () => ({ user: { id: 'me' } }) } : id === '@/lib/preview-actor' ? { freeUserPreviewActive: () => false } : original.call(this, id, ...rest); };
  const { planWebsiteChange, carryOut, publishDraft, turnWebsiteChange } = require('../lib/ai-team/website-actions'), { mutateWebsite } = require('../lib/visual-builder/revisions');
  loader._load = original;
  const me = { id: 'me', name: 'Sam' }, edit = async (words: string) => carryOut(await planWebsiteChange('me', { revision: row().revision, changes: [{ op: 'set_text', ref: 'home:2.1', text: words }] }), me);
  const first = await edit('Open Saturday');
  assert.equal(hours(row().draft), 'Open Saturday'); assert.notEqual(hours(row().published), 'Open Saturday', 'a change never goes live by itself'); assert.equal(first.live, false);
  await assert.rejects(publishDraft('me', me, row().revision - 1), 'a yes for an older list publishes nothing');
  await publishDraft('me', me, row().revision);
  assert.equal(hours(row().published), 'Open Saturday');
  await turnWebsiteChange(first, me, 'UNDO');
  assert.match(hours(row().draft), /^Monday/, 'Undo still works after publishing'); assert.equal(hours(row().published), 'Open Saturday', 'and only touches the draft');
  await turnWebsiteChange(first, me, 'REDO');
  const second = await edit('Closed on Mondays');
  await assert.rejects(turnWebsiteChange(first, me, 'UNDO'), (e: Error) => e.message === BUILDER.undoRefused);
  assert.equal(hours(row().draft), 'Closed on Mondays', 'a refused Undo changes nothing');
  await publishDraft('me', me, row().revision);
  const before = tables.visualWebsiteRevision.length, original1 = tables.visualWebsiteRevision[0];
  await db.$transaction((tx: any) => mutateWebsite(tx, 'w', me, { action: 'restore', confirm: true, versionId: original1.id, revision: row().revision }));
  assert.match(hours(row().draft), /^Monday/); assert.equal(hours(row().published), 'Closed on Mondays', 'visitors see it only after Put it live');
  assert.ok(tables.visualWebsiteRevision.slice(before).some(version => hours(version.document) === 'Closed on Mondays'), 'the version it replaced is kept');
  await publishDraft('me', me, row().revision); assert.match(hours(row().published), /^Monday/);
  await assert.rejects(planWebsiteChange('me', { revision: row().revision, changes: [{ op: 'set_text', ref: 'home:1.0', text: 'x' }] }, { focus: focus({ revision: row().revision }) }), /reaches outside/, 'the server keeps to the circled part');
  assert.ok(second.id);

  // ── Names of the two modes, and the choice people already saved ──
  const stored: Record<string, string> = { 'np-work-mode': 'standard' };
  (globalThis as any).localStorage = { getItem: (key: string) => stored[key] ?? null, setItem: (key: string, value: string) => { stored[key] = value; } };
  loader._load = function (id: string, ...rest: any[]) { return id === 'next/navigation' ? { usePathname: () => '/dashboard', useRouter: () => ({}) } : id === 'next/link' ? { __esModule: true, default: (props: any) => React.createElement('a', props) } : original.call(this, id, ...rest); };
  const { ModeSwitch } = require('../components/ai-team/mode-switch'); loader._load = original;
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  let tree: any; act(() => { tree = create(<ModeSwitch /> as any); });
  const links = tree.root.findAllByType('a');
  assert.deepEqual(links.map((link: any) => [link.props.children, link.props['aria-label'], link.props['aria-current']]), [['Agents', 'Agents mode', undefined], ['Manual', 'Manual mode', 'page']]);
  act(() => links[1].props.onClick()); assert.equal(stored['np-work-mode'], 'standard', 'saved as before, so nobody loses their choice');
  console.log('website builder: ok');
}
main().catch(e => { console.error(e); process.exitCode = 1; });
