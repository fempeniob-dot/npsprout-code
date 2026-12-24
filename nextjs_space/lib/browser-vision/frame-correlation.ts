import type { BrowserSnapshot } from './screenshot-contract';
import type { FeedAction } from './live-feed-types';
export type CorrelatedFrame = Partial<BrowserSnapshot> & { image: string; at: number };
/** Execution documents cannot restart/replay in the same task. Reject a second publisher and late frames. */
export function correlatedFrame(previous: CorrelatedFrame | null, next: CorrelatedFrame, executionId: string, agentId: string): boolean {
  if (next.browser_session_id !== executionId || next.task_id !== executionId || next.agent_id !== agentId) return false;
  if (!next.screenshot_id || !Number.isFinite(next.at) || !Number.isInteger(next.sequence_number) || next.sequence_number! < 1) return false;
  if (next.action && (next.action.id !== next.action_id || next.action.executionId !== executionId || next.action.agentId !== agentId)) return false;
  if (!previous) return true;
  return (!previous.publisherId || previous.publisherId === next.publisherId) && next.at >= previous.at && next.sequence_number! > (previous.sequence_number || 0);
}
export function newerAction(previous: FeedAction | null, next: FeedAction, executionId: string, agentId: string): boolean {
  if (!next.id || next.executionId !== executionId || next.agentId !== agentId || !Number.isFinite(next.at) || !Number.isInteger(next.sequence)) return false;
  if (!previous) return true;
  if (next.sequence > previous.sequence) return next.at >= previous.at;
  return next.id === previous.id && next.sequence === previous.sequence && next.at >= previous.at && previous.status === 'started' && next.status !== 'started';
}
