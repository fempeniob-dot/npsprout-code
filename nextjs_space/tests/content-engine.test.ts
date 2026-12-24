// Blog Best content engine: scrub, mechanical checks, verdict parsing and the
// mocked pipeline (no model calls, no database). Run:
//   yarn tsx --require dotenv/config tests/content-engine.test.ts
import assert from 'node:assert/strict';
import { SAMPLE_PRACTICE } from '../lib/advanced/mock-data';
import { scrubContent, slopHits } from '../lib/content-engine/scrub';
import { countWords, hardIssues, keyPointsBullets, mechanicalChecks } from '../lib/content-engine/mechanical';
import { invalidVerdict, mechanicalVerdict, verdictSchema } from '../lib/content-engine/reviewer';
import { buildBrief } from '../lib/content-engine/research';
import { continueReview, lightReview, runEngine, scrubOnly, type EngineDeps, type EngineInput } from '../lib/content-engine/pipeline';
import { ENGINE_MODELS, type Verdict } from '../lib/content-engine/types';
import { engineInputFor, isPtBlog } from '../lib/content-studio/generation';
import type { chatJson } from '../lib/content-engine/llm';

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) { await fn(); passed++; console.log(`PASS ${name}`); }
const facts = SAMPLE_PRACTICE;

// --- fixtures ---------------------------------------------------------------
const para = (n: number, seed: string) => Array.from({ length: n }, (_, i) => `${seed} sentence number ${i + 1} keeps things short and clear for the reader.`).join(' ');
function blog(words = 850, opts: { h1?: boolean; bullets?: number; link?: string; story?: boolean } = {}) {
  const bullets = opts.bullets ?? 3;
  const perSection = Math.max(20, Math.round(words / 6));
  const lines = [
    opts.h1 === false ? '## Sleep and anxiety' : '# Sleep and anxiety: what helps',
    '',
    'Key Points:',
    ...Array.from({ length: bullets }, (_, i) => `- Point ${i + 1} is a full sentence about sleep and anxiety.`),
    '',
    para(perSection / 12, 'Intro'),
    '',
    '## Why sleep matters',
    para(perSection / 12, 'Why'),
    opts.link ? `Source: ${opts.link}` : '',
    '',
    '## What you can try tonight',
    para(perSection / 12, 'Try'),
    '',
    '## When to get help',
    para(perSection / 12, 'Help'),
    opts.story ? 'One of my patients told me she finally slept after years of worry.' : '',
    '',
    '## How I work',
    para(perSection / 12, 'Work'),
    '',
    '## Questions people ask',
    para(perSection / 12, 'Ask'),
  ];
  let text = lines.join('\n');
  while (countWords(text) < words) text += `\nAnother short sentence keeps the count honest and plain.`;
  return text;
}
const passVerdict = (over: Partial<Verdict> = {}): Verdict => ({ schema_version: 1, overall_score: 94, rating: 'Excellent', categories: { structure: 20 }, p0_open: [], issues: [], counts: {}, not_applicable: [], top_3_priorities: [], blocking: false, reason: 'Clean.', ...over });
const failVerdict = (over: Partial<Verdict> = {}): Verdict => passVerdict({ overall_score: 72, rating: 'Needs Work', blocking: true, reason: 'Hook is weak; two long sentences.', top_3_priorities: ['Rewrite the hook'], ...over });

// Mocked chat keyed by model so brief / writer / reviewer calls can be scripted.
// Light review shares the writer's default model; give it a distinct name so the mock can tell the calls apart.
process.env.CONTENT_LIGHT_REVIEW_MODEL = 'light-review-test-model';

function mockChat(script: { brief?: () => unknown; writer: (call: number, user: string) => unknown; reviewer: (call: number, user: string) => unknown }) {
  const calls = { brief: 0, writer: 0, reviewer: 0 };
  const chat = (async (args: { model: string; user: string }) => {
    if (args.model === ENGINE_MODELS.brief()) { calls.brief++; return { value: script.brief?.() ?? {}, raw: '', model: args.model }; }
    if (args.model === ENGINE_MODELS.draft()) { calls.writer++; return { value: script.writer(calls.writer, args.user), raw: '', model: args.model }; }
    calls.reviewer++; return { value: script.reviewer(calls.reviewer, args.user), raw: '', model: args.model };
  }) as unknown as typeof chatJson;
  return { chat, calls };
}
const searchOk = (link: string) => async () => ({ ok: true as const, results: [{ title: 'Sleep', link, snippet: 'About one third of adults report short sleep.', source: 'cdc.gov' }] as never, places: [], knowledgeGraph: null, peopleAlsoAsk: [] });
const baseInput = (deps: EngineDeps, over: Partial<EngineInput> = {}): EngineInput => ({ mode: 'pt_blog', tier: 'full', topic: 'Sleep and anxiety', facts, count: 1, deps, ...over });

(async () => {
  await test('scrub removes invisible characters, em dashes and AI phrases, keeps real text', () => {
    const { text, stats } = scrubContent('In today\u2019s fast-paced world, sleep matters\u2014a lot.\u200b It is important to note that rest helps.');
    assert.equal(stats.invisibleRemoved, 1);
    assert.equal(stats.emdashesReplaced, 1);
    assert.ok(stats.aiPhrasesReplaced >= 1);
    assert.ok(!text.includes('\u2014') && !text.includes('\u200b'));
    assert.ok(/rest helps/i.test(text));
    assert.ok(slopHits('Let\u2019s delve into this tapestry of ideas.').length >= 1);
  });

  await test('mechanical checks: well-formed blog passes, broken blog blocks on P0-6', () => {
    assert.equal(keyPointsBullets(blog()), 3);
    assert.equal(hardIssues(mechanicalChecks(blog(), { mode: 'pt_blog', topic: 'Sleep and anxiety' })).length, 0);
    const short = hardIssues(mechanicalChecks(blog(300), { mode: 'pt_blog', topic: 'sleep' }));
    assert.ok(short.some(i => i.code === 'P0-6' && /Word count/.test(i.message)));
    assert.ok(hardIssues(mechanicalChecks(blog(850, { h1: false }), { mode: 'pt_blog', topic: 'sleep' })).some(i => /H1/.test(i.message)));
    assert.ok(hardIssues(mechanicalChecks(blog(850, { bullets: 2 }), { mode: 'pt_blog', topic: 'sleep' })).some(i => /Key Points has 2/.test(i.message)));
  });

  await test('mechanical checks: citation domains, evidence list, 988, patient stories, reviewed-by', () => {
    assert.ok(hardIssues(mechanicalChecks(blog(850, { link: 'https://healthline.com/sleep' }), { mode: 'pt_blog', topic: 'sleep' })).some(i => i.code === 'P0-1'));
    const cdc = 'https://www.cdc.gov/sleep/about/index.html';
    assert.equal(hardIssues(mechanicalChecks(blog(850, { link: cdc }), { mode: 'pt_blog', topic: 'sleep', evidenceUrls: [cdc] })).length, 0);
    assert.ok(hardIssues(mechanicalChecks(blog(850, { link: cdc }), { mode: 'pt_blog', topic: 'sleep', evidenceUrls: ['https://www.cdc.gov/other'] })).some(i => /not in the brief/.test(i.message)));
    assert.ok(hardIssues(mechanicalChecks('Thoughts of suicide can feel heavy. Reach out.', { mode: 'short_form', topic: 'crisis' })).some(i => i.code === 'P0-5'));
    assert.equal(hardIssues(mechanicalChecks('Thoughts of suicide can feel heavy. Call or text 988 any time.', { mode: 'short_form', topic: 'crisis' })).filter(i => i.code === 'P0-5').length, 0);
    assert.ok(hardIssues(mechanicalChecks(blog(850, { story: true }), { mode: 'pt_blog', topic: 'sleep' })).some(i => i.code === 'P0-3'));
    assert.ok(hardIssues(mechanicalChecks('Medically reviewed by Jane Doe. Sleep helps.', { mode: 'short_form', topic: 'sleep' })).some(i => i.code === 'P0-8'));
    assert.ok(hardIssues(mechanicalChecks('x'.repeat(300), { mode: 'short_form', topic: 'sleep', maxChars: 280 })).some(i => /character limit/.test(i.message)));
    const own = `Book at ${facts.bookingUrl || 'https://example.com/book'}`;
    assert.equal(hardIssues(mechanicalChecks(own, { mode: 'short_form', topic: 'sleep', sourceText: facts.bookingUrl || 'https://example.com/book' })).length, 0);
  });

  await test('repurpose checks require the disclaimer, credit line and word target', () => {
    const issues = hardIssues(mechanicalChecks(para(10, 'Repurposed'), { mode: 'repurpose', topic: 't', targetWords: 450 }));
    assert.ok(issues.some(i => /not medical advice/.test(i.message)) && issues.some(i => /Adapted from/.test(i.message)) && issues.some(i => /Word count/.test(i.message)));
  });

  await test('verdict schema is lenient about shape but strict about the decision rule', () => {
    const parsed = verdictSchema.parse({ schema_version: '1', overall_score: '95', blocking: false, issues: [{ severity: 'Severe', problem: 'x' }] });
    assert.equal(parsed.overall_score, 95); assert.equal(parsed.issues[0].severity, 'Medium');
    assert.ok(!verdictSchema.safeParse({ overall_score: 95 }).success);
    assert.equal(invalidVerdict('bad').blocking, true);
    const mv = mechanicalVerdict([{ code: 'P0-6', hard: true, message: 'Too short.' }]);
    assert.equal(mv.blocking, true); assert.equal(mv.source, 'mechanical'); assert.equal(mv.p0_open[0].code, 'P0-6');
  });

  await test('research brief keeps only evidence URLs that were in the search results', async () => {
    const cdc = 'https://www.cdc.gov/sleep/about/index.html';
    const { chat } = mockChat({ brief: () => ({ template: 'how-to-guide', evidence: [{ claim: 'A third of adults sleep too little.', url: cdc, tier: 1 }, { claim: 'Invented', url: 'https://www.nih.gov/made-up', tier: 1 }], fallbacks_and_skips: [] }), writer: () => ({}), reviewer: () => ({}) });
    const { brief } = await buildBrief({ topic: `Sleep brief test ${Date.now()}`, mode: 'pt_blog', deps: { chat, search: searchOk(cdc) } });
    assert.equal(brief.evidence.length, 1); assert.equal(brief.evidence[0].url, cdc);
    assert.ok(brief.fallbacks_and_skips.some(s => /dropped/.test(s)));
    const empty = await buildBrief({ topic: `No results ${Date.now()}`, mode: 'pt_blog', deps: { chat, search: async () => ({ ok: false as const, reason: 'no_key' as const }) } });
    assert.equal(empty.brief.evidence.length, 0); assert.ok(/not configured/.test(empty.brief.research?.skipped || ''));
  });

  await test('full tier: blocked first verdict triggers one repair, then passes (reviewed, score, 1 round)', async () => {
    const cdc = 'https://www.cdc.gov/sleep/about/index.html';
    const { chat, calls } = mockChat({
      brief: () => ({ evidence: [{ claim: 'c', url: cdc, tier: 1 }] }),
      writer: call => ({ posts: [{ text: call === 1 ? blog(820) + '\n\nIn today\u2019s fast-paced world \u2014 rest.' : blog(860), hook: 'Sleep and anxiety' }], meta: { title: 'Sleep and anxiety: what helps', self_score: 9 } }),
      reviewer: call => (call === 1 ? failVerdict() : passVerdict()),
    });
    const result = await runEngine(baseInput({ chat, search: searchOk(cdc) }), { stage: 'full' });
    const report = result.reports[0];
    assert.equal(report.status, 'reviewed'); assert.equal(report.blocking, false); assert.equal(report.score, 94); assert.equal(report.rounds, 1);
    assert.equal(calls.writer, 2); assert.equal(calls.reviewer, 2); assert.equal(calls.brief, 1);
    assert.ok(report.scrub.emdashesReplaced >= 1);
    assert.ok(!result.posts[0].text.includes('\u2014'));
    assert.equal(report.models.review, ENGINE_MODELS.review());
  });

  await test('full tier: still failing after 3 repairs stays blocked; invalid verdict blocks without repair', async () => {
    const a = mockChat({ writer: () => ({ posts: [{ text: blog(800), hook: 'h' }] }), reviewer: () => failVerdict() });
    const r1 = await runEngine(baseInput({ chat: a.chat, search: async () => ({ ok: false as const, reason: 'error' as const }) }, { topic: `Blocked ${Date.now()}` }), { stage: 'full' });
    assert.equal(r1.reports[0].status, 'blocked'); assert.equal(r1.reports[0].rounds, 3); assert.equal(a.calls.writer, 4); assert.equal(a.calls.reviewer, 4);
    const b = mockChat({ writer: () => ({ posts: [{ text: blog(800), hook: 'h' }] }), reviewer: () => ({ garbage: true }) });
    const r2 = await runEngine(baseInput({ chat: b.chat, search: async () => ({ ok: false as const, reason: 'error' as const }) }, { topic: `Invalid ${Date.now()}` }), { stage: 'full' });
    assert.equal(r2.reports[0].status, 'blocked'); assert.equal(r2.reports[0].verdict?.source, 'invalid'); assert.equal(b.calls.writer, 1);
  });

  await test('full tier: mechanical failures are repaired before the reviewer is called', async () => {
    const m = mockChat({ writer: call => ({ posts: [{ text: call === 1 ? blog(300) : blog(800), hook: 'h' }] }), reviewer: () => passVerdict() });
    const r = await runEngine(baseInput({ chat: m.chat, search: async () => ({ ok: false as const, reason: 'error' as const }) }, { topic: `Mech ${Date.now()}` }), { stage: 'full' });
    assert.equal(r.reports[0].status, 'reviewed'); assert.equal(r.reports[0].rounds, 1); assert.equal(m.calls.reviewer, 1);
  });

  await test('staged flow: stage draft returns reviewing, continueReview finishes; reviewer outage stays blocked', async () => {
    const m = mockChat({ writer: () => ({ posts: [{ text: blog(800), hook: 'h' }] }), reviewer: () => passVerdict() });
    const input = baseInput({ chat: m.chat, search: async () => ({ ok: false as const, reason: 'error' as const }) }, { topic: `Staged ${Date.now()}` });
    const staged = await runEngine(input, { stage: 'draft' });
    assert.equal(staged.reports[0].status, 'reviewing'); assert.equal(m.calls.reviewer, 0);
    const done = await continueReview(input, staged.posts[0].text, staged.reports[0]);
    assert.equal(done.report.status, 'reviewed'); assert.equal(done.report.score, 94);
    const broken = mockChat({ writer: () => ({ posts: [{ text: blog(800), hook: 'h' }] }), reviewer: () => { throw new Error('boom'); } });
    const failed = await continueReview({ ...input, deps: { chat: broken.chat } }, staged.posts[0].text, staged.reports[0]);
    assert.equal(failed.report.status, 'blocked'); assert.equal(failed.report.blocking, true); assert.ok(/Reviewer unavailable/.test(failed.report.reason || '')); assert.equal(failed.text, staged.posts[0].text);
  });

  await test('light tier: one reviewer call for the batch; CONTENT_LIGHT_REVIEW=false skips the model', async () => {
    const m = mockChat({ writer: () => ({}), reviewer: () => passVerdict({ overall_score: 91 }) });
    const input: EngineInput = { mode: 'short_form', tier: 'light', topic: 'Sleep tips', facts, count: 2, deps: { chat: m.chat }, platform: { name: 'facebook', maxChars: 500, hashtags: false, tone: 'warm' } };
    const posts = [1, 2].map(i => ({ text: `Tip ${i}: a steady bedtime helps \u2014 try it tonight.`, category: 'education', hook: `Tip ${i}`, bestTime: '', engagementTip: '' }));
    const out = await lightReview(input, posts);
    assert.equal(m.calls.reviewer, 1); assert.equal(out.reports.length, 2);
    assert.ok(out.reports.every(r => r.status === 'reviewed' && r.score === 91 && r.tier === 'light'));
    assert.ok(out.posts.every(p => !p.text.includes('\u2014')));
    process.env.CONTENT_LIGHT_REVIEW = 'false';
    try {
      const skipped = await lightReview(input, posts);
      assert.equal(m.calls.reviewer, 1); assert.ok(skipped.reports.every(r => r.status === 'skipped' && r.blocking === false));
      const tooLong = await lightReview(input, [{ ...posts[0], text: 'x'.repeat(600) }]);
      assert.equal(tooLong.reports[0].blocking, true);
    } finally { delete process.env.CONTENT_LIGHT_REVIEW; }
  });

  await test('scrub tier and Studio routing helpers', () => {
    const r = scrubOnly('Sleep matters \u2014 truly. Medically reviewed by Dr. X.', { topic: 'sleep', facts });
    assert.equal(r.report.tier, 'scrub'); assert.equal(r.report.status, 'skipped'); assert.equal(r.report.blocking, true); assert.ok(!r.text.includes('\u2014'));
    assert.ok(isPtBlog({ platform: 'psychology_today', variant: 'blog' }));
    assert.ok(!isPtBlog({ platform: 'psychology_today', variant: 'profile' }) && !isPtBlog({ platform: 'facebook', variant: 'blog' }));
    const full = engineInputFor({ platform: 'psychology_today', variant: 'blog', count: 1, topic: 't', facts });
    assert.equal(full.mode, 'pt_blog'); assert.equal(full.tier, 'full');
    const light = engineInputFor({ platform: 'x', count: 1, topic: 't', facts });
    assert.equal(light.mode, 'short_form'); assert.equal(light.tier, 'light'); assert.equal(light.platform?.maxChars, 280);
  });

  console.log(`\n${passed} content-engine tests passed`);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
