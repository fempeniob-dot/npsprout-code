export type TaskStatus = 'pending' | 'running' | 'done' | 'failed' | 'blocked' | 'unverified' | 'stopped' | 'skipped' | 'paused' | 'waiting';
export type TaskOutcomeStatus = 'completed' | 'failed' | 'blocked' | 'unverified' | 'stopped';
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  pending: 'Ready to run', running: 'Working', done: 'Completed and verified', failed: 'Failed', blocked: 'Blocked — needs attention', unverified: 'Result not verified', stopped: 'Stopped by you', skipped: 'Skipped', paused: 'Paused', waiting: 'Waiting for your input',
};
/** Do not turn unknown, paused, or still-running persisted states into success. */
export function taskStatus(value: unknown): TaskStatus {
  if (value === 'finished' || value === 'completed') return 'done';
  if (value === 'waiting_for_user' || value === 'waiting_for_approval') return 'waiting';
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(TASK_STATUS_LABEL, value) ? value as TaskStatus : 'unverified';
}
export function outcomeStatus(success: boolean, status?: unknown, stopped = false): TaskOutcomeStatus {
  if (stopped || status === 'stopped') return 'stopped';
  if (status === 'blocked' || status === 'unverified' || status === 'failed') return status;
  return success ? 'completed' : 'failed';
}
export function toolFailed(output: unknown): boolean {
  return /(?:^error\b|\b(?:verification|input|action|visual inspection) failed\b|^failed\b|❌|limit reached|^Completion deferred:)/i.test(String(output || ''));
}
