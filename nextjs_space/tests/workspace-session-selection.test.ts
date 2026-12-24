import assert from 'node:assert/strict';
import { selectFeedSession } from '../lib/browser-vision/session-selection';
import type { FeedSession } from '../lib/browser-vision/live-feed-types';
const sessions = [
  { executionId: 'research', agentId: 'team-webster', page: '/workspace', state: 'running', startedAt: '2026-12-22T00:00:00Z' },
  { executionId: 'editing', agentId: 'team-webster', page: '/website-builder', state: 'running', startedAt: '2026-12-22T00:00:00Z' },
  { executionId: 'other-agent', agentId: 'team-revi', page: '/workspace', state: 'running', startedAt: '2026-12-22T00:00:00Z' },
] as FeedSession[];
assert.equal(selectFeedSession(sessions, 'team-webster', 'editing')?.executionId, 'editing');
assert.equal(selectFeedSession(sessions, 'team-webster', 'other-agent'), undefined);
assert.equal(selectFeedSession(sessions, 'team-webster', 'expired'), undefined);
assert.equal(selectFeedSession(sessions, 'team-webster')?.executionId, 'research');
assert.equal(selectFeedSession([], 'team-webster'), undefined);
console.log('PASS: five session-selection checks; explicit sessions cannot fall back or cross agent boundaries.');
