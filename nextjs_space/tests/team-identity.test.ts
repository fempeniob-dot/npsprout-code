// Memory-only identity and standby contract. No member data or model calls.
import assert from 'node:assert/strict';
import Module from 'node:module';
import { existsSync } from 'node:fs';
import { AI_AGENTS, agentAtWork, getAiAgent, DEFAULT_AGENT_ID } from '../lib/ai-team/agents';
import { getAgent, browserAgentsFor } from '../lib/copilot/agents';
import { knowledgeAgent } from '../lib/ai-team/knowledge-policy';
import { automaticTeamExecution } from '../lib/ai-team/execution-policy';
import { bubbleStatus } from '../lib/ai-team/bubble-presence';
import { createPreviewStore, changePreview } from '../lib/ai-team/knowledge-preview';

async function main() {
  const sprout = getAiAgent(DEFAULT_AGENT_ID), ava = getAiAgent('ava');
  assert.equal(sprout.name, 'Sprout');
  assert.equal(sprout.copilotAgentId, 'team-sage', 'keep existing conversation identity');
  for (const id of ['sprout', 'team-sprout', 'sage', 'team-sage']) assert.equal(getAiAgent(id), sprout);
  assert.equal(getAgent('team-sage', 'user', false).name, 'Sprout');
  assert.equal(AI_AGENTS.length, 6);
  for (const agent of AI_AGENTS) assert.ok(existsSync(`public${agent.mascot}`), agent.mascot);
  assert.equal(ava.standby, true); assert.equal(ava.available, false);
  assert.deepEqual(ava.starters, []);
  // At work in the Inbox she is awake; as a chat teammate she stays on standby, with the sleeping picture.
  const atWork = agentAtWork('ava'); assert.equal(atWork.role, 'Inbox'); assert.equal(atWork.standby, true); assert.notEqual(atWork.mascot, ava.mascot); assert.ok(existsSync(`public${atWork.mascot}`));
  assert.equal(ava.role, 'Standby'); assert.equal(agentAtWork('webster'), getAiAgent('webster'));
  assert.equal(getAiAgent('desi').available, false);
  for (const id of ['ava', 'team-ava']) {
    assert.throws(() => getAgent(id, 'admin', true), /standby/);
    assert.throws(() => knowledgeAgent(id), /standby/);
    assert.equal(automaticTeamExecution(id), false);
  }
  assert.ok(!browserAgentsFor('admin', true).some(a => a.id === 'team-ava'));
  assert.equal(bubbleStatus(ava, 'working', [{ agentId: 'team-ava', running: true, control: 'running', question: '' }], [], true), 'standby');
  const preview = createPreviewStore();
  assert.deepEqual(preview.ava, { skills: [], sources: [], tools: [], activity: [] });
  assert.equal(changePreview(preview, 'ava', { kind: 'source', name: 'not allowed' }), preview);

  // Exercise real route handlers. Any data/model access fails the test.
  const loader = Module as any, original = loader._load;
  let signedIn = true, dataCalls = 0;
  const db = new Proxy({}, { get() { dataCalls++; throw new Error('Standby must not access member data'); } });
  const stubs: Record<string, unknown> = {
    '@/auth': { auth: async () => signedIn ? { user: { id: 'memory-only' } } : null },
    '@/lib/db': { prisma: db },
    '@/lib/support/shared': { allowMessage: () => true },
    '@/lib/ai-team/engine': { teamTurn: () => { throw new Error('Standby must not invoke a model'); } },
  };
  loader._load = function(id: string, ...args: any[]) { return id in stubs ? stubs[id] : original.call(this, id, ...args); };
  const { POST } = require('../app/api/ai-team/step/route');
  const { GET } = require('../app/api/ai-team/conversation/route');
  loader._load = original;
  for (const agentId of ['ava', 'team-ava']) {
    const result = await POST(new Request('http://localhost/api/ai-team/step', { method: 'POST', body: JSON.stringify({ agentId, message: 'Perform a task' }) }));
    assert.equal(result.status, 403); assert.match((await result.json()).error, /standby/);
    const conversation = await GET(new Request(`http://localhost/api/ai-team/conversation?agent=${agentId}`));
    assert.equal(conversation.status, 403);
  }
  signedIn = false;
  assert.equal((await POST(new Request('http://localhost/api/ai-team/step', { method: 'POST', body: '{}' }))).status, 401);
  assert.equal((await GET(new Request('http://localhost/api/ai-team/conversation?agent=ava'))).status, 401);
  assert.equal(dataCalls, 0);
  console.log('PASS: Sprout identity/history, six mascot assets, Ava standby/knowledge/execution guards, real chat routes deny access before data/model calls.');
}
main().catch(e => { console.error(e); process.exitCode = 1; });
