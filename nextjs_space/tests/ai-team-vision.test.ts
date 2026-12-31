import assert from 'node:assert/strict';
import Module from 'node:module';
import { readFileSync } from 'node:fs';
import { createVisionTool, redactVisionClone } from '../lib/ai-team/vision-tool';
import { visionPageAllowed, redactVisionText, VISION_MAX_REQUEST_BYTES, visionSignal } from '../lib/ai-team/vision-policy';
import { browserAgentsFor, getAgent, withTeamPageCapabilities } from '../lib/copilot/agents';
import { AI_AGENTS } from '../lib/ai-team/agents';
import { classifyIntent } from '../lib/ai-team/intent';

// Actual tool -> actual route -> actual provider adapter, with isolated auth/DB
// and capture/model boundaries. LIVE_VISION=1 separately tests the real gateway
// using only a synthetic JPEG. No real member data or database writes.
const originalFetch = globalThis.fetch;
const originalKey = process.env.ABACUSAI_API_KEY;
const loader = Module as unknown as { _load: (id: string, ...args: unknown[]) => unknown };
const originalLoad = loader._load;
let signedIn = true, ownsTask = true, limited = false, status = 'pending';
let providerCalls = 0, captureCalls = 0, failure = '';
const stubs: Record<string, unknown> = {
  '@/auth': { auth: async () => signedIn ? { user: { id: 'isolated-member' } } : null },
  '@/lib/support/shared': { allowMessage: () => !limited },
  '@/lib/db': { prisma: { copilotMessage: { findFirst: async (input: any) => {
    assert.equal(input.where.conversation.userId, 'isolated-member');
    return ownsTask ? { meta: { kind: 'page_task', status } } : null;
  } } } },
};
loader._load = function (id, ...args) { return id in stubs ? stubs[id] : originalLoad.call(this, id, ...args); };
const { POST } = require('../app/api/ai-team/page-agent/vision/route');
loader._load = originalLoad;
const image = 'data:image/jpeg;base64,/9j/AA==';
const payload = { question: 'Is the heading visible?', image, page: '/dashboard', messageId: 'isolated-task' };
function request(body: unknown = payload, origin = 'https://app.example') {
  return new Request('https://app.example/api/ai-team/page-agent/vision', { method: 'POST', headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}
class FakeElement {
  scrollWidth = 1440; scrollHeight = 3200;
  constructor(private excluded = false) {}
  closest() { return this.excluded ? this : null; }
}
const fakeLocation = { pathname: '/dashboard' };
const fakeTarget = new FakeElement();
const globals = ['HTMLElement', 'Element', 'location', 'document'] as const;
const previousGlobals = Object.fromEntries(globals.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
Object.assign(globalThis, { HTMLElement: FakeElement, Element: FakeElement, location: fakeLocation, document: { body: fakeTarget, querySelector: (selector: string) => selector === '#missing' ? null : selector === '#private' ? new FakeElement(true) : fakeTarget } });
const capture: any = async (_target: unknown, options: any) => {
  captureCalls++;
  assert.equal(options.height, 2400);
  assert.equal(options.filter(new FakeElement(true)), false);
  assert.equal(options.filter(new FakeElement()), true);
  assert.equal(options.onCloneNode, redactVisionClone);
  return image;
};
async function invoke(tool: ReturnType<typeof createVisionTool>, selector?: string) {
  return tool.execute.call({} as any, { question: 'Is the heading visible?', selector }, { signal: new AbortController().signal } as any);
}
async function main() {
  if (!originalKey) process.env.ABACUSAI_API_KEY = 'isolated-test-placeholder';
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('/api/')) return POST(request(JSON.parse(String(init?.body))));
    providerCalls++;
    assert.equal(String(url), 'https://apps.abacus.ai/v1/chat/completions');
    const body = JSON.parse(String(init?.body));
    assert.equal(body.messages[1].content[1].image_url.url, image);
    assert.equal(body.stream, false);
    assert(!JSON.stringify(body).includes('isolated-member'));
    if (failure === 'http') return new Response('unavailable', { status: 503 });
    if (failure === 'empty') return Response.json({ choices: [] });
    return Response.json({ choices: [{ message: { content: 'The heading is visible.' } }] });
  };
  for (const page of ['/patients', '/admin/reviews', '/desi', '/new-page', '//website', '/website-builder/../inbox', '/my-website', '/website-builder/id/stage', '/website?tab=inbox', '/inbox', '/inbox/123']) assert(!visionPageAllowed(page), page);
  for (const page of ['/dashboard', '/workspace', '/analytics', '/reviews', '/referrals']) assert(visionPageAllowed(page), page);
  assert.equal(redactVisionText('a@example.com 123-45-6789'), '[email] [ssn]');
  const nodes = [{ textContent: 'a@example.com' }, { textContent: 'Visible heading' }];
  let index = 0;
  redactVisionClone({ ownerDocument: { createTreeWalker: () => ({ nextNode: () => nodes[index++] || null }) } } as any);
  assert.equal(nodes[0].textContent, '[email]'); assert.equal(nodes[1].textContent, 'Visible heading');
  const browserAgents = browserAgentsFor('user', false);
  for (const agent of AI_AGENTS) {
    if (agent.standby) {
      assert.throws(() => getAgent(agent.copilotAgentId, 'user', false), /standby/i);
      assert(!browserAgents.some((a) => a.id === agent.copilotAgentId));
      continue;
    }
    const persona = getAgent(agent.copilotAgentId, 'user', false);
    if (!agent.available) {
      assert.deepEqual(persona.tools, []);
      assert(!browserAgents.some((a) => a.id === agent.copilotAgentId));
      continue;
    }
    assert(persona.tools.includes('page_task'), agent.id);
    const browserPersona = browserAgents.find((a) => a.id === agent.copilotAgentId);
    assert(browserPersona?.instructions.includes('look_at_screen'), agent.id);
  }
  const future = withTeamPageCapabilities({ ...getAgent('team-sage', 'user', false), id: 'team-future', tools: [], approvalTools: ['page_task'] });
  assert(future.tools.includes('page_task')); assert(!future.approvalTools.includes('page_task'));
  assert.equal(AI_AGENTS.find((a) => a.id === 'desi')?.available, false);
  assert.equal(AI_AGENTS.find((a) => a.id === 'revi')?.available, false);
  assert.equal(classifyIntent('Is the hero image cut off?'), 'task');
  signedIn = false; assert.equal((await POST(request())).status, 401); signedIn = true;
  assert.equal((await POST(request(payload, 'https://other.example'))).status, 403);
  assert.equal((await POST(request({ ...payload, page: '/admin' }))).status, 403);
  assert.equal((await POST(request({ ...payload, image: 'https://external.example/x.jpg' }))).status, 400);
  assert.equal((await POST(request({ ...payload, question: '' }))).status, 400);
  assert.equal((await POST(request({ ...payload, image: 'x'.repeat(VISION_MAX_REQUEST_BYTES) }))).status, 413);
  ownsTask = false; assert.equal((await POST(request())).status, 403); ownsTask = true;
  status = 'done'; assert.equal((await POST(request())).status, 403); status = 'pending';
  limited = true; assert.equal((await POST(request())).status, 429); limited = false;
  assert.equal(providerCalls, 0);
  const task = new AbortController();
  const tool = createVisionTool('isolated-task', task.signal, capture);
  assert.match(await invoke(tool), /heading is visible/);
  assert.match(await invoke(tool), /heading is visible/);
  assert.match(await invoke(tool), /two visual checks/);
  assert.equal(providerCalls, 2); assert.equal(captureCalls, 2);
  fakeLocation.pathname = '/admin'; assert.match(await invoke(createVisionTool('isolated-task', task.signal, capture)), /disabled/); fakeLocation.pathname = '/dashboard';
  assert.match(await invoke(createVisionTool('isolated-task', task.signal, capture), '#private'), /excluded/);
  assert.match(await invoke(createVisionTool('isolated-task', task.signal, capture), '#missing'), /missing/);
  task.abort(); assert.match(await invoke(createVisionTool('isolated-task', task.signal, capture)), /stopped/);
  const changedCapture: any = async () => { fakeLocation.pathname = '/inbox'; return image; };
  assert.match(await invoke(createVisionTool('isolated-task', new AbortController().signal, changedCapture)), /page changed/);
  fakeLocation.pathname = '/dashboard'; assert.equal(providerCalls, 2);
  failure = 'http'; assert.equal((await POST(request())).status, 502);
  failure = 'empty'; assert.equal((await POST(request())).status, 502); failure = '';
  delete process.env.ABACUSAI_API_KEY; assert.equal((await POST(request())).status, 503);
  if (originalKey) process.env.ABACUSAI_API_KEY = originalKey;
  const aborter = new AbortController(); const combined = visionSignal([aborter.signal]); aborter.abort(); assert(combined.signal.aborted); combined.dispose();
  console.log('PASS: shared/future agent capability, intent, tool-to-route-to-provider flow, privacy exclusions/redaction, owner/auth/origin gates, bounds, errors, cancellation and task cap.');
  if (process.env.LIVE_VISION === '1') {
    globalThis.fetch = originalFetch;
    const jpeg = readFileSync(new URL('./fixtures/vision-check.jpg', import.meta.url));
    const response = await POST(request({ ...payload, question: 'What color is the large rectangle? Read the heading.', image: `data:image/jpeg;base64,${jpeg.toString('base64')}` }));
    const data = await response.json();
    assert.equal(response.status, 200, data.error);
    assert.match(data.answer, /green/i); assert.match(data.answer, /VISION CHECK/i);
    console.log('PASS: real Abacus vision call through the route/provider adapter identified the synthetic green rectangle and VISION CHECK heading. Auth/database were isolated, not a browser test.');
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => {
  globalThis.fetch = originalFetch;
  if (originalKey) process.env.ABACUSAI_API_KEY = originalKey; else delete process.env.ABACUSAI_API_KEY;
  for (const key of globals) {
    if (previousGlobals[key]) Object.defineProperty(globalThis, key, previousGlobals[key]!);
    else Reflect.deleteProperty(globalThis, key);
  }
});
