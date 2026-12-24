import assert from 'node:assert/strict';
import { AI_AGENTS } from '../lib/ai-team/agents';
import { bubbleStatus } from '../lib/ai-team/bubble-presence';
import type { FeedSession } from '../lib/browser-vision/live-feed-types';

const sage = AI_AGENTS[0];
const job = { agentId: sage.copilotAgentId, running: true, control: 'running', question: '' };
const session: FeedSession = { agentId: sage.copilotAgentId, executionId: 'fixture', page: '/dashboard', state: 'running', startedAt: '2026-01-01T00:00:00Z' };
assert.equal(bubbleStatus(sage, 'ready', [], [], false), 'ready');
assert.equal(bubbleStatus(sage, 'ready', [], [], true), 'working');
assert.equal(bubbleStatus(sage, 'ready', [job], [], false), 'working');
assert.equal(bubbleStatus(sage, 'working', [{ ...job, control: 'paused' }], [], true), 'paused');
assert.equal(bubbleStatus(sage, 'working', [{ ...job, control: 'user_control' }], [], true), 'paused');
assert.equal(bubbleStatus(sage, 'working', [{ ...job, question: 'Approve?' }], [], true), 'needs_approval');
assert.equal(bubbleStatus(sage, 'ready', [], [session], false), 'working');
assert.equal(bubbleStatus(sage, 'working', [], [{ ...session, state: 'paused' }], true), 'paused');
assert.equal(bubbleStatus(sage, 'working', [], [{ ...session, userControl: true }], true), 'paused');
for (const state of ['waiting_for_approval', 'waiting_for_user'] as const) {
  assert.equal(bubbleStatus(sage, 'working', [], [{ ...session, state }], true), 'needs_approval');
}
for (const state of ['finished', 'failed', 'stopped'] as const) {
  assert.equal(bubbleStatus(sage, 'ready', [], [{ ...session, state }], false), 'ready');
}
assert.equal(bubbleStatus(sage, 'ready', [{ ...job, agentId: 'team-webster' }], [], false), 'ready');
assert.equal(bubbleStatus(AI_AGENTS[4], 'working', [], [], true), 'unavailable');
console.log('PASS: 16 bubble-presence checks; no database, model, or external calls.');
