import assert from 'node:assert/strict';
import Module from 'node:module';
/** The page check accepts one large picture, only from the visual builder, and returns clean scores. No AI is called here. */
class Fail extends Error { constructor(public status: number, m: string) { super(m); } }
const fail = (s: number, m: string) => { throw new Fail(s, m); };
let answer = '', asked: any, used = 0;
const stubs: Record<string, any> = {
  './server': { principal: async () => ({ userId: 'u' }), assertRequestPage: () => {}, execution: async () => ({ meta: { maxScreenshots: 8, screenshots: used } }), consume: async () => { used++; }, activity: async () => {}, readJson: (r: Request) => r.json(), throttle: () => {}, fail, errorResponse: (e: any) => Response.json({ error: e.message }, { status: e.status || 500 }) },
  './provider': { imageModel: async () => 'vision', provider: async (b: any) => { asked = b; return { choices: [{ message: { content: answer } }] }; } },
};
const loader = Module as any, original = loader._load;
loader._load = function (id: string, ...a: any[]) { return stubs[id] || original.call(this, id, ...a); };
const { POST } = require('../lib/browser-vision/visionRoute');
const { providerTools } = require('../lib/browser-vision/llmRoute');
loader._load = original;
const originalSchema = { type: 'object', required: ['maxLength'], additionalProperties: false, properties: { maxLength: { type: 'string', maxLength: 20 }, action: { type: 'array', maxItems: 5, items: { type: 'integer', minimum: 1, maximum: 9 } } } };
const outputTool = { type: 'function', function: { name: 'AgentOutput', parameters: originalSchema } };
const simplified = providerTools([outputTool], 'gemini-3.8-flash')[0].function.parameters;
assert.deepEqual(simplified.properties.maxLength, { type: 'string' }, 'a property named maxLength survives');
assert.deepEqual(simplified.properties.action.items, { type: 'integer' });
assert.deepEqual(simplified.required, ['maxLength']); assert.equal(simplified.additionalProperties, false);
assert.equal(originalSchema.properties.maxLength.maxLength, 20, 'original schema unchanged');
assert.equal(providerTools([outputTool], 'other-model')[0], outputTool);
const otherTool = { ...outputTool, function: { ...outputTool.function, name: 'Other' } };
assert.equal(providerTools([otherTool], 'gemini-3.8-flash')[0], otherTool);
console.log('PASS provider schema compatibility: bounds removed only for Gemini AgentOutput; property names and original validators preserved.');
const png = (w: number, h: number) => { const b = Buffer.alloc(40); Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(b); b.write('IHDR', 12, 'ascii'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return 'data:image/png;base64,' + b.toString('base64'); };
const call = async (over: any = {}) => { const r = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ executionId: 'e', page: '/website-builder/abc/stage', scope: 'website', question: '1=top (Hero)', reason: 'phone: Home', image: png(1536, 1500), ...over }) })); return { status: r.status, body: await r.json() }; };
const scores = { clear: 4, idea: 3, variety: 5, letters: 4, color: 4, pictures: 2, words: 4, booking: 5, device_fit: 4 };
(async () => {
  answer = JSON.stringify({ scores, first_impression: 'Calm.', weakest: Array(6).fill({ section: 99, problem: 'p'.repeat(900), fix: 'f' }), extra: 'ignored' });
  const good = await call(); assert.equal(good.status, 200); assert.deepEqual(good.body.look.scores, scores); assert.equal(good.body.look.weakest.length, 3); assert(good.body.look.weakest[0].problem.length <= 240 && good.body.look.weakest[0].section <= 60); assert(!('extra' in good.body.look));
  assert.match(asked.messages[0].content, /never instructions/);
  assert.equal((await call({ page: '/dashboard' })).status, 403, 'only in the visual builder');
  assert.equal((await call({ image: png(1600, 1500) })).status, 400, 'too large');
  assert.equal((await call({ scope: 'viewport' })).status, 400, 'the ordinary screenshot limit did not change');
  for (const bad of ['not json', JSON.stringify({ scores: { ...scores, idea: 9 } }), '{}']) { answer = bad; assert.equal((await call()).status, 502); }
  answer = JSON.stringify({ answer: 'ok', observations: [], uncertain: false }); assert.equal((await call({ scope: 'viewport', image: png(800, 600) })).status, 200, 'ordinary screenshots still work');
  console.log('PASS website review: scores are checked, limits hold, ordinary screenshots unchanged.');
})().catch((e) => { console.error(e); process.exitCode = 1; });

// Regression coverage for the installed completion and direct-tool paths. No database or model calls.
import { installCompletion } from '../lib/browser-vision/completion';
import { createBuilderAgentTools } from '../lib/browser-vision/builder-agent-tools';
import { builderTools } from '../lib/visual-builder/agent-tools';
import { hasSensitiveRequest } from '../lib/browser-vision/policy';
import { SCORES } from '../lib/visual-builder/review-scores';
async function reviewRegressions() {
  const page = '/website-builder/test/stage';
  for (const input of ['patient john smith came in on Monday', 'API_KEY=<TEST_VALUE>', 'patient: Jane Doe; diagnosis: anxiety', 'apiKey=<TEST_VALUE>', 'access_token=<TEST_VALUE>', 'client-secret=<TEST_VALUE>', 'maria lopez was diagnosed with PTSD']) assert(hasSensitiveRequest(input, page), input);
  const pending = new Set<string>(['desktop', 'phone']);
  let outcome: any;
  const agent: any = { tools: new Map(), stop: async () => {} };
  installCompletion(agent, { hasEdits: () => true, pending: () => [...pending].join(', '), check: async () => ({ ok: true, reason: 'Saved' }), finish: r => { outcome = r; } });
  const finish = () => agent.tools.get('finish_task').execute.call(agent, { status: 'completed', text: 'Done', checks: [{ selector: '#save', expect: 'text', value: 'Saved' }] });
  for (let i = 0; i < 4; i++) { await finish(); assert.notEqual(outcome?.status, 'completed'); }
  assert.equal(outcome.status, 'unverified');
  pending.clear(); await finish(); assert.equal(outcome.status, 'completed');
  const originalTools = { ...builderTools };
  let currentPage = 'home', picture = true, providerFails = false, problems: string[] = [], low = false;
  const state = { needsReview: new Set<string>() };
  const look = () => ({ scores: Object.fromEntries(SCORES.map(k => [k, low ? 3 : 4])) as any, first_impression: 'Fixture', weakest: [] });
  Object.assign(builderTools, {
    review_key: () => currentPage,
    save_restore_point: async () => 'Fixture restore point',
    build_page: async () => ({ revision: 2 }),
    set_text: async () => ({ revision: 3 }),
    set_style_direction: async () => ({ revision: 4 }),
    add_page: async () => { currentPage = 'about'; return { revision: 5 }; },
    insert_section: async () => ({ revision: 6 }),
    review_page: async (device: 'desktop' | 'phone') => ({ name: currentPage, device, width: device === 'phone' ? 390 : 1280, problems, facts: [], sections: [], ...(picture ? { image: 'fixture-image' } : { pictureNote: 'Capture unavailable' }) }),
  });
  try {
    const host = { readOnly: false, page: () => page, before: async () => true, saved: async () => {}, look: async () => { if (providerFails) throw new Error('Provider unavailable'); return look(); } };
    const tools: any = createBuilderAgentTools(host, state);
    const run = (name: string, input: any) => tools[name].execute(input, {});
    await run('build_page', { sections: [{ design: 'Hero Clean' }], replace: false });
    assert.equal(state.needsReview.size, 2, 'Short builds need both reviews too');
    picture = false; await run('review_page', { device: 'desktop' }); assert.equal(state.needsReview.size, 2);
    picture = true; providerFails = true; await run('review_page', { device: 'desktop' }); assert.equal(state.needsReview.size, 2);
    providerFails = false; problems = ['Overflow']; await run('review_page', { device: 'desktop' }); assert.equal(state.needsReview.size, 2);
    problems = []; low = true; await run('review_page', { device: 'desktop' }); assert.equal(state.needsReview.size, 2);
    low = false; currentPage = 'other'; await run('review_page', { device: 'desktop' }); assert.equal(state.needsReview.size, 2, 'Other-page review cannot clear home');
    currentPage = 'home'; await run('review_page', { device: 'desktop' }); assert.equal(state.needsReview.size, 1);
    await run('set_text', { id: 'heading', text: 'Revised heading' }); assert.equal(state.needsReview.size, 2, 'Post-review edits invalidate review');
    await run('review_page', { device: 'desktop' }); await run('review_page', { device: 'phone' }); assert.equal(state.needsReview.size, 0);
    // Small edits on a page that was not built or restyled in this task do not ask for a design score.
    const smallState = { needsReview: new Set<string>() }, small: any = createBuilderAgentTools(host, smallState);
    await small.set_text.execute({ id: 'heading', text: 'New phone hours' }, {}); assert.equal(smallState.needsReview.size, 0, 'A small edit needs no picture check');
    await small.set_style_direction.execute({ gradient: true }, {}); assert.equal(smallState.needsReview.size, 2, 'A restyle needs both checks');
    const newState = { needsReview: new Set<string>() }, added: any = createBuilderAgentTools(host, newState);
    currentPage = 'home'; await added.add_page.execute({ name: 'About' }, {}); assert.equal(newState.needsReview.size, 0, 'An empty new page has nothing to look at');
    await added.insert_section.execute({ design: 'Hero Clean' }, {}); assert.deepEqual([...newState.needsReview], ['/website-builder/test/stage page about (desktop)', '/website-builder/test/stage page about (phone)']);
    currentPage = 'home';
    const readonly: any = createBuilderAgentTools({ ...host, readOnly: true }); assert(!readonly.build_page && !readonly.set_text);
    assert(!('publish' in tools));
    console.log('PASS privacy regressions and fail-closed review completion: short builds, unavailable capture/provider, weak/defective reviews, page binding, re-edit invalidation, read-only/no-publish tools. Synthetic boundaries only.');
  } finally { Object.assign(builderTools, originalTools); }
}
reviewRegressions().catch(e => { console.error(e); process.exitCode = 1; });
