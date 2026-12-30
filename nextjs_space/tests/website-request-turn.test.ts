import assert from 'node:assert/strict';
import Module from 'node:module';
process.env.ABACUSAI_API_KEY = 'made-up';
/** One turn with prepared AI answers: what the app does when the AI talks about a website instead of making it. */
let says: unknown[] = [], calls: { tool: string; params: any }[] = [], saved = false, works = true, asked = 0;
globalThis.fetch = (async (url: any) => {
  if (/\/models/.test(String(url))) return new Response(JSON.stringify({ data: [{ id: 'gemini-3.8-flash' }] }));
  asked += 1; const next = says.length > 1 ? says.shift() : says[0];
  return new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: typeof next === 'string' ? next : JSON.stringify(next) } }] }), { headers: { 'content-type': 'application/json' } });
}) as any;
const loader = Module as any, original = loader._load;
loader._load = function (id: string, ...args: any[]) {
  if (id === './tools') return { APPROVAL_SERVER_TOOLS: new Set(), isServerTool: (tool: string) => tool.startsWith('np_'), runServerTool: async (_: string, tool: string, params: any) => {
    calls.push({ tool, params });
    if (tool !== 'np_create_website') return { ok: true };
    if (!works) return { ok: false, changed: false, error: 'The Practice Information needs at least one service first.' };
    saved = true; return { ok: true, change: { id: '1', kind: 'website', title: 'Made the first draft of your website', lines: ['Pages: Home, About'], status: 'done', live: false, href: '/my-website', at: 1 } };
  } };
  return original.call(this, id, ...args);
};
const { runStep } = require('../lib/copilot/step');
loader._load = original;
const PAGE = 'Here is your website:\n\n# Clearwater\n\n## Home\nCare from home.\n\n## Services\nADHD';
const turn = async (answers: unknown[], { make = 'Make me a website' as string | null, has = false, can = true, agentId = 'team-webster' } = {}) => {
  says = [...answers]; calls = []; saved = has; works = can; asked = 0;
  const out = await runStep({ userId: 'me', role: 'user', internal: false, req: { agentId, goal: 'Make me a website', history: [], mode: 'agent' }, website: { make: make ?? undefined, saved: async () => saved } });
  return { text: out.decision.text as string, type: out.decision.type as string, made: calls.filter((call) => call.tool === 'np_create_website') };
};
(async () => {
  // The AI only talks: the website is made anyway, once, from the member's own words.
  for (const talk of [{ type: 'say', text: 'I created your website.' }, { type: 'done', text: 'Your website is ready.' }, { type: 'ask', text: 'What colors do you like?' }, { type: 'delegate', to: 'Sprout', text: '' }, { type: 'action', text: '', tool: 'page_task', params: { task: 'build it' } }, PAGE, '{broken']) {
    const out = await turn([talk]);
    assert.equal(out.made.length, 1, JSON.stringify(talk)); assert.equal(out.made[0].params.goal, 'Make me a website'); assert.ok(saved);
    assert.ok(!/## Home/.test(out.text), 'no page in the chat');
  }
  // Told once, it makes it itself, with its own choice of look.
  const own = await turn([{ type: 'say', text: 'I can do that.' }, { type: 'action', text: '', tool: 'np_create_website', params: { goal: 'calm', look: 'quiet-page' } }, { type: 'say', text: 'Your first draft is saved.' }]);
  assert.equal(own.made.length, 1); assert.equal(own.made[0].params.look, 'quiet-page'); assert.match(own.text, /first draft is saved/);
  // Making it was refused: no second try, and nobody says it exists.
  const no = await turn([{ type: 'action', text: '', tool: 'np_create_website', params: {} }, { type: 'done', text: 'Your website is created.' }], { can: false });
  assert.equal(no.made.length, 1); assert.match(no.text, /not made yet/);
  const ask = await turn([{ type: 'action', text: '', tool: 'np_create_website', params: {} }, { type: 'ask', text: 'Which services do you offer?' }], { can: false });
  assert.equal(ask.type, 'ask'); assert.match(ask.text, /Which services/);
  // Without a request, nothing is made, and a false "created" is still stopped for every kind of reply and every teammate.
  for (const agentId of ['team-webster', 'team-sage']) for (const type of ['say', 'done', 'ask']) {
    const out = await turn([{ type, text: 'I created your website.' }], { make: null, agentId });
    assert.equal(out.made.length, 0); assert.match(out.text, /not made yet/, `${agentId} ${type}`);
  }
  // With a website saved, the same words are true and stay. A page in the chat never does.
  assert.match((await turn([{ type: 'say', text: 'Your website is saved as a draft.' }], { make: null, has: true })).text, /saved as a draft/); assert.equal(asked, 1);
  assert.match((await turn([PAGE], { make: null, has: true })).text, /did not change/);
  assert.match((await turn([{ type: 'done', text: 'Changed your headline.' }], { make: null, has: true })).text, /haven't changed anything/);
  // A real AI answers a new sum. A prepared text, a dead connection or a missing key does not pass, and a good answer is remembered.
  const { checkAi, forgetAiCheck } = require('../lib/copilot/ai-check'); let sums = 0;
  const real = async ({ messages }: any) => { sums += 1; const [a, b] = messages[0].content.match(/\d+/g).map(Number); return `{"sum": ${a + b}}`; };
  assert.equal(await checkAi(async () => '{"type":"say","text":"This is a prepared answer."}'), 'none');
  assert.equal(await checkAi(async () => { throw new Error('down'); }), 'silent');
  assert.equal(await checkAi(real, 1000), 'real'); assert.equal(await checkAi(real, 2000), 'real'); assert.equal(sums, 1);
  assert.equal(await checkAi(real, 1000 + 11 * 60_000), 'real'); assert.equal(sums, 2);
  forgetAiCheck(); delete process.env.ABACUSAI_API_KEY; assert.equal(await checkAi(real), 'none'); assert.equal(sums, 2);
  console.log('website-request-turn: ok'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
