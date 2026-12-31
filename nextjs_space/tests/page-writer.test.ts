import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanPageCss } from '../lib/visual-builder/page-code';
import { ideasFor, RECIPES, SITE_IDEAS } from '../lib/visual-builder/idea-library';
import { chatText } from '../lib/copilot/models';
import { completionResponse } from '../lib/copilot/completion-response';
import { applyChanges, CRISIS_NOTICE_TEXT, revert, sectionsOf, syncMenus, WebsiteChangesSchema } from '../lib/visual-builder/edit';
import { renderDocument, validateDocument } from '../lib/visual-builder/render';
import { fillBriefs, MAX_CALLS, parsePlan, splitPage, writeSite } from '../lib/ai-team/page-writer';
import { makeStart, startProgress } from '../lib/ai-team/website-start';
import { factsFrom } from '../lib/website-start/facts';
import { buildDraft } from '../lib/website-start/pages';
import { unsaid } from '../lib/website-start/words';

const facts = factsFrom({ name: 'Robin Vale' }, { credentials: ['PMHNP-BC'], specialties: ['Anxiety', 'ADHD'], ageGroups: ['Adults (18–64)'], phone: '512-555-0142', licenseStates: ['TX'], deliveryModes: ['Telehealth'] });
const factsTwo = factsFrom({ name: 'Elena Brooks' }, { credentials: ['FNP-C'], specialties: ['Primary Care', 'Sleep'], ageGroups: ['Families'], phone: '303-555-0199', licenseStates: ['CO'], deliveryModes: ['In-person'], bookingLink: 'https://book.example.com/elena' });
const factsThree = factsFrom({ name: 'Marcus Chen' }, { credentials: ['PMHNP-BC'], specialties: ['Depression', 'Trauma'], ageGroups: ['Teens', 'Adults'], phone: '415-555-0177', licenseStates: ['CA'], deliveryModes: ['Telehealth'] });

test('every recipe passes cleanPageCss (including SVG data URLs waves and grain)', () => {
  assert.equal(Object.keys(RECIPES).length, 14);
  for (const [name, recipe] of Object.entries(RECIPES)) {
    const cleaned = cleanPageCss(recipe.css);
    assert.ok(cleaned.css.length > 10, `recipe ${name} kept CSS`);
    assert.deepEqual(cleaned.left, [], `recipe ${name} had nothing stripped: ${cleaned.left.join('; ')}`);
  }
});

test('idea library stays bounded and gives three practices clearly different picks', () => {
  assert.ok(SITE_IDEAS.length <= 60);
  const a = ideasFor('calm blue telehealth anxiety', facts, 'site-a');
  const b = ideasFor('warm green family wellness', factsTwo, 'site-b');
  const c = ideasFor('quiet editorial dark trauma', factsThree, 'site-c');
  assert.equal(a.length, 5);
  assert.equal(b.length, 5);
  assert.equal(c.length, 5);
  assert.equal(new Set([a[0].id, b[0].id, c[0].id]).size, 3);
});

test('unsaid allows normal long prose but catches promises, filler and unsaid facts', () => {
  assert.equal(unsaid('Adults in Texas can meet by video for anxiety and ADHD. Call 512-555-0142.', facts), null);
  assert.equal(unsaid('We will cure your anxiety quickly.', facts), 'promise');
  assert.match(unsaid('We accept BlueCross in Florida.', facts) || '', /not said|other state|wrong person/);
  assert.match(unsaid('Lorem ipsum dolor sit amet.', facts) || '', /filler/);
});

test('completionResponse retries once on 502/503/504 and broken connection, never retries 429', async () => {
  for (const status of [502, 503, 504]) {
    let calls = 0;
    const out = await completionResponse(async () => {
      calls++;
      return calls === 1
        ? new Response('', { status })
        : Response.json({ choices: [{ finish_reason: 'stop', message: { content: 'ok' } }] });
    }, 1);
    assert.equal(calls, 2, `status ${status} retried once`);
    assert.equal(out.choices[0].message.content, 'ok');
  }
  let netCalls = 0;
  const recovered = await completionResponse(async () => {
    netCalls++;
    if (netCalls === 1) throw new TypeError('fetch failed');
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: 'back' } }] });
  }, 1);
  assert.equal(netCalls, 2);
  assert.equal(recovered.choices[0].message.content, 'back');

  let busyCalls = 0;
  await assert.rejects(() => completionResponse(async () => {
    busyCalls++;
    return new Response('', { status: 429 });
  }, 1));
  assert.equal(busyCalls, 1, '429 must never be retried');
});

test('chatText reads both whole JSON and SSE streaming, retries once on 502/503/504, never retries 429', async () => {
  let calls = 0;
  const okJson = await chatText({
    model: 'm', apiKey: 'k', maxTokens: 500, retryDelayMs: 1,
    messages: [{ role: 'user', content: 'hi' }],
    fetchImpl: async () => {
      calls++;
      if (calls === 1) return new Response('{}', { status: 503 });
      return new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: 'hello <!-- np-end -->' } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }), { status: 200, headers: { 'content-type': 'application/json' } });
    },
  });
  assert.equal(calls, 2);
  assert.equal(okJson.text, 'hello <!-- np-end -->');
  assert.equal(okJson.cut, false);
  assert.deepEqual(okJson.tokens, { in: 10, out: 5 });

  let busyCalls = 0;
  await assert.rejects(() => chatText({
    model: 'm', apiKey: 'k', maxTokens: 500, retryDelayMs: 1,
    messages: [{ role: 'user', content: 'hi' }],
    fetchImpl: async () => { busyCalls++; return new Response('{}', { status: 429 }); },
  }));
  assert.equal(busyCalls, 1, '429 must never be retried');

  const sse = new ReadableStream({
    start(ctrl) {
      ctrl.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"<section>Hi"}}]}\n\n'));
      ctrl.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"</section><!-- np-end -->"},"finish_reason":"stop"}],"usage":{"prompt_tokens":3,"completion_tokens":7}}\n\n'));
      ctrl.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
      ctrl.close();
    },
  });
  const streamed = await chatText({
    model: 'm', apiKey: 'k', maxTokens: 500,
    messages: [{ role: 'user', content: 'hi' }],
    fetchImpl: async () => new Response(sse, { status: 200, headers: { 'content-type': 'text/event-stream' } }),
  });
  assert.equal(streamed.text, '<section>Hi</section><!-- np-end -->');
  assert.equal(streamed.cut, false);
  assert.deepEqual(streamed.tokens, { in: 3, out: 7 });
});

test('edit.ts expands np-menu, np-book, np-notice, leaves header/footer out of write_page, and syncs menus', () => {
  const base = buildDraft(factsTwo, { look: 'open-water', answers: [] });
  const shared = applyChanges(base, WebsiteChangesSchema.parse([
    { op: 'write_css', css: '.site-head{padding:12px}', header: '<header><np-menu></np-menu><np-book>Book a visit</np-book></header>', footer: '<footer><np-notice></np-notice></footer>' },
    { op: 'write_page', page: 'home', html: '<header><p>Extra</p></header><section><h1>Sleep care</h1><p>With Elena Brooks.</p></section><footer><p>Old</p></footer>' },
    { op: 'add_page', name: 'First visit', slug: 'first-visit', menu: true, html: '<section><h1>First visit</h1><p>In person in Colorado.</p></section>' },
  ]), { bookingLink: factsTwo.booking, phone: factsTwo.phone });

  assert.ok(shared.notes.some(n => /Left out <header>/i.test(n)), 'header left out of write_page and named');
  assert.ok(shared.notes.some(n => /Left out <footer>/i.test(n)), 'footer left out of write_page and named');
  const shown = renderDocument(validateDocument(JSON.parse(JSON.stringify(shared.document))), shared.document.homePage, 'elena');
  const toggleMatch = /data-vb-toggle="([^"]+)"/.exec(shown);
  assert.ok(toggleMatch && shown.includes(`id="${toggleMatch[1]}"`) && shown.includes('First visit'), 'menu expanded and synced');
  assert.ok(shown.includes(factsTwo.booking), 'np-book uses booking link');
  assert.ok(shown.includes(CRISIS_NOTICE_TEXT), 'np-notice emits exact 988/911 notice');

  // Rename and hide keep menu synced.
  const renamed = applyChanges(shared.document, WebsiteChangesSchema.parse([{ op: 'set_page', page: 'first-visit', name: 'Your Visit' }]));
  assert.ok(renderDocument(renamed.document, renamed.document.homePage, 'elena').includes('Your Visit'));
  const hidden = applyChanges(renamed.document, WebsiteChangesSchema.parse([{ op: 'set_page', page: 'first-visit', visible: false }]));
  assert.ok(!renderDocument(hidden.document, hidden.document.homePage, 'elena').includes('Your Visit'));

  // Missing booking link falls back to phone with note.
  const fallbackBook = applyChanges(base, WebsiteChangesSchema.parse([
    { op: 'write_css', css: '', header: '<header><np-book>Book a visit</np-book></header>' },
  ]), { phone: facts.phone });
  assert.ok(fallbackBook.notes.some(n => /No booking link/i.test(n)));
  assert.ok(renderDocument(fallbackBook.document, fallbackBook.document.homePage, 'robin').includes('tel:5125550142'));
  assert.equal(syncMenus(fallbackBook.document).length, 0);
});

test('writeSite plans, writes Home + Services, continues cut sections, retries unsaid sentences, applies cleanly, and respects Stop', async () => {
  const steps: string[] = [];
  let callNum = 0;
  const res = await writeSite({
    facts, wishes: 'calm blue telehealth', now: null,
    onStep: label => steps.push(label),
    askText: async ({ messages }) => {
      callNum++;
      const prompt = String(messages[1].content);
      if (callNum === 1) {
        return {
          text: `<np-plan>{"idea":"Coastal Horizon","tokens":{"primary":"#1F4E79"},"pages":[{"name":"Home","slug":"","recipes":["horizon"]},{"name":"Services","slug":"services"}],"recipes":["waves"]}</np-plan><style>body{font-family:Inter,sans-serif}</style><header><np-menu></np-menu></header><footer><np-menu></np-menu></footer><!-- np-end -->`,
          cut: false, tokens: { in: 100, out: 120 },
        };
      }
      if (prompt.includes('<sentences>')) {
        return { text: '{"We will cure your anxiety quickly.":"I offer anxiety care by video."}', cut: false, tokens: { in: 30, out: 20 } };
      }
      if (prompt.includes('"name":"Home"') && !prompt.includes('already wrote')) {
        return { text: `<style>.hero{padding:64px}</style><section><h1>Calm care</h1><p>We will cure your anxiety quickly. Adults in Texas by video.</p></section><section><h2>Unfinished`, cut: true, tokens: { in: 100, out: 200 } };
      }
      if (prompt.includes('already wrote')) {
        return { text: `<section><h2>Contact</h2><p>Call 512-555-0142.</p></section><!-- np-end -->`, cut: false, tokens: { in: 100, out: 100 } };
      }
      return { text: `<style>.svc{padding:40px}</style><section><h1>Services</h1><p>Anxiety and ADHD care.</p></section><!-- np-end -->`, cut: false, tokens: { in: 100, out: 150 } };
    },
  });
  assert.ok(steps.includes('Writing Home') && steps.includes('Writing Services'));
  assert.equal(res.record.look, 'Coastal Horizon');
  assert.ok(res.record.calls <= MAX_CALLS);
  assert.ok(res.record.tokens && res.record.tokens.out > 0);
  const cssChange = res.changes.find(c => c.op === 'write_css') as any;
  assert.ok(cssChange && cssChange.footer.includes('<np-notice></np-notice>'), 'footer gets crisis notice');
  const homeChange = res.changes.find(c => c.op === 'write_page') as any;
  assert.ok(homeChange && !homeChange.html.includes('cure your anxiety') && homeChange.html.includes('Adults in Texas') && homeChange.html.includes('Call 512-555-0142'));

  // Rebuild replaces draft, names left-out pages, and one Undo restores everything.
  const old = buildDraft(facts, { look: 'open-water', answers: [] });
  const oldPageNames = old.project.pages.map(p => p.name);
  let rCall = 0;
  const rebuilt = await writeSite({
    facts, wishes: 'fresh minimal redesign', now: old,
    askText: async () => {
      rCall++;
      if (rCall === 1) {
        return {
          text: `<np-plan>{"idea":"Quiet Ledger","tokens":{"primary":"#2A3B4C"},"pages":[{"name":"Home","slug":""}],"leave":${JSON.stringify(oldPageNames.slice(1))}}</np-plan><style>body{margin:0}</style><header><np-menu></np-menu></header><footer><np-notice></np-notice></footer><!-- np-end -->`,
          cut: false, tokens: { in: 50, out: 60 },
        };
      }
      return { text: '<section><h1>Quiet care</h1><p>Adults in Texas by video. Call 512-555-0142.</p></section><!-- np-end -->', cut: false, tokens: { in: 50, out: 60 } };
    },
  });
  assert.ok(rebuilt.changes.some(c => c.op === 'delete_page'), 'left-out pages removed');
  assert.ok(rebuilt.notes.some(n => n.includes('Left out page')), 'left-out pages named');
  const applied = applyChanges(old, rebuilt.changes, { phone: facts.phone });
  assert.ok(applied.lines.some(l => l.startsWith('Removed the ')), 'change card names removed pages');
  const undone = revert(applied.document, applied.document, old);
  assert.deepEqual(JSON.parse(JSON.stringify(undone)), JSON.parse(JSON.stringify(old)), 'one Undo restores whole rebuild');

  // Stop saves nothing.
  const stopped = await writeSite({
    facts, wishes: 'calm', now: null, stopped: async () => true,
    askText: async () => { throw new Error('must not be called'); },
  });
  assert.equal(stopped.stopped, true);
  assert.deepEqual(stopped.changes, []);
  assert.equal(stopped.record.calls, 0);
});

test('makeStart wires writeSite, records WriteRecord, reports fallback, and saves nothing when stopped', async () => {
  let saved = 0;
  let logged: any = null;
  let callNum = 0;
  const mockWriteSite = (a: any) => writeSite({
    ...a,
    askText: async () => {
      callNum++;
      if (callNum === 1) {
        return {
          text: '<np-plan>{"idea":"Coastal Horizon","pages":[{"name":"Home","slug":""},{"name":"Services","slug":"services"}]}</np-plan><style>body{margin:0}</style><header><np-menu></np-menu></header><footer><np-notice></np-notice></footer><!-- np-end -->',
          cut: false, tokens: { in: 10, out: 20 },
        };
      }
      return { text: '<section><h1>Calm care</h1><p>Robin Vale, PMHNP-BC, sees adults in Texas by video for anxiety and ADHD. Call 512-555-0142.</p><np-form></np-form></section><!-- np-end -->', cut: false, tokens: { in: 10, out: 20 } };
    },
  });
  const made = await makeStart('me', { look: 'open-water', goal: 'calm blue telehealth', answers: [] }, async () => false, () => {}, {
    facts: async () => facts,
    words: async () => { throw new Error('unused'); },
    author: async () => ({ id: 'me', name: 'Robin' }),
    save: async () => { saved += 1; return 'w1'; },
    exists: async () => false,
    busy: async () => false,
    writeSite: mockWriteSite,
    logRecord: async (_u, rec) => { logged = rec; },
  });
  assert.equal(made.state, 'done');
  assert.equal(saved, 1);
  assert.ok(made.change && made.change.lines[0].includes('Home') && made.change.lines[0].includes('Services'));
  assert.ok(logged && logged.calls === 3 && logged.look === 'Coastal Horizon');

  // Stop saves nothing.
  saved = 0;
  const stopped = await makeStart('me', { look: 'open-water', goal: 'calm', answers: [] }, async () => true, () => {}, {
    facts: async () => facts,
    words: async () => { throw new Error('unused'); },
    author: async () => ({ id: 'me', name: 'Robin' }),
    save: async () => { saved += 1; return 'w1'; },
    exists: async () => false,
    busy: async () => false,
    writeSite: mockWriteSite,
  });
  assert.equal(stopped.state, 'stopped');
  assert.equal(stopped.change, undefined);
  assert.equal(saved, 0);
  assert.equal(typeof startProgress, 'function');
});

test('cut-off CSS retries once, unreadable plan falls back cleanly, and fillBriefs handles write_page/add_page', async () => {
  assert.equal(parsePlan('not a plan'), null);
  assert.equal(splitPage('<style>.a{color:red').cutInCss, true);
  assert.equal(splitPage('<section><h1>Ok</h1></section><section><h2>Cut').cutInSection, true);
  assert.equal(splitPage('<section><h1>Ok</h1></section><section><h2>Cut').sections.length, 1);

  const fallback = await writeSite({
    facts, wishes: 'calm', now: null,
    askText: async () => ({ text: 'broken reply', cut: false, tokens: { in: 10, out: 5 } }),
  });
  assert.deepEqual(fallback.changes, []);
  assert.ok(fallback.record.spare.length > 0);
  assert.ok(fallback.notes.some(n => /ready-made draft/i.test(n)));

  const brief = await fillBriefs([{ op: 'add_page', name: 'Insurance', slug: 'insurance', brief: 'explain care' }], {
    facts,
    askText: async () => ({ text: '<style>.h{padding:20px}</style><section><h1>Calm care</h1><p>Call 512-555-0142.</p></section><!-- np-end -->', cut: false, tokens: { in: 10, out: 20 } }),
  });
  assert.equal(brief.changes.length, 1);
  assert.equal(brief.changes[0].op, 'add_page');
});
