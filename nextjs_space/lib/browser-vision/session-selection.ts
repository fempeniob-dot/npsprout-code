import type { FeedSession } from './live-feed-types';
/** A pinned session may disappear; never substitute another agent/session's screen. */
export function selectFeedSession(sessions: FeedSession[], agentId: string, executionId?: string | null) {
  const own = sessions.filter(session => session.agentId === agentId);
  return executionId ? own.find(session => session.executionId === executionId) : own[0];
}
