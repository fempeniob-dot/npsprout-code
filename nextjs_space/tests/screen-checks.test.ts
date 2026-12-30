import assert from 'node:assert/strict';
import Module from 'node:module';
/** Screenshots, model schemas and finishing a task on the screen. No AI is called here. */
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
const call = async (over: any = {}) => { const r = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ executionId: 'e', page: '/dashboard', scope: 'viewport', question: 'What is visible?', reason: 'Inspect', image: png(800, 600), ...over }) })); return { status: r.status, body: await r.json() }; };
import { installCompletion } from '../lib/browser-vision/completion';
(async () => {
  answer = JSON.stringify({ answer: 'ok', observations: [], uncertain: false });
  assert.equal((await call()).status, 200, 'ordinary screenshots work');
  assert.equal((await call({ image: png(1536, 1500) })).status, 400, 'the screenshot limit holds');
  assert.equal((await call({ scope: 'website' })).status, 400, 'the old website picture check is gone');
  console.log('PASS screenshots: ordinary ones work, large ones and the old website check are refused.');

  const pending = new Set<string>(['desktop', 'phone']);
  let outcome: any;
  const agent: any = { tools: new Map(), stop: async () => {} };
  installCompletion(agent, { hasEdits: () => true, pending: () => [...pending].join(', '), check: async () => ({ ok: true, reason: 'Saved' }), finish: r => { outcome = r; } });
  const finish = () => agent.tools.get('finish_task').execute.call(agent, { status: 'completed', text: 'Done', checks: [{ selector: '#save', expect: 'text', value: 'Saved' }] });
  for (let i = 0; i < 4; i++) { await finish(); assert.notEqual(outcome?.status, 'completed'); }
  assert.equal(outcome.status, 'unverified');
  pending.clear(); await finish(); assert.equal(outcome.status, 'completed');
  console.log('PASS completion: unfinished checks are never reported as done.');
})().catch(e => { console.error(e); process.exitCode = 1; });
