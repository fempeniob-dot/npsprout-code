import type { AiAgent } from './agents';
import type { JobTask, ReadyAnswers, Versions } from '@/lib/website-workspace/contract';
import type { DirectChange, PublicChange } from './direct-changes';

/**
 * One request to an agent, from the member pressing Send until its answer is saved. It is kept on the
 * member's own message, so it outlives the page: there is no table for it and nothing to migrate.
 * This file only decides. It reads no database and no clock of its own, so every rule can be tested.
 */
/**
 * Three ways work can break off, and only the first may be tried again:
 * `failed`: it is certain that nothing was saved. `partly`: something was saved, and the reply lists it with
 * its Undo. `interrupted`: nobody can say whether something was saved.
 */
export type JobState = 'waiting' | 'running' | 'done' | 'failed' | 'partly' | 'interrupted' | 'stopped' | 'cancelled';
export type Job = {
  state: JobState;
  /** Changes with every start. Work that finds another value here has been replaced and has to stop. */
  run: string;
  /** Website work happens one at a time for each member. Everything else never waits. */
  lane?: 'website';
  /** When the running work last showed a sign of life, in milliseconds. */
  beat: number;
  words: string; steps: string[]; part?: string;
  /** Saved so far, kept here until they are on the reply, so a restart in between can't hide them. */
  changes?: DirectChange[];
  /** Set when nothing was saved because the page did not pass its check. */
  check?: boolean;
  /** Set when nothing was saved because the AI did not answer. */
  noAnswer?: boolean;
  replyId?: string; seen: boolean;
  setup: { approvalMode?: string; page?: { url?: string; title?: string }; chain?: string[]; outsideText?: boolean; mark?: unknown };
};

export const BEAT_MS = 10_000;
/** Several missed beats in a row. The server that was doing this work is gone. */
export const STALE_MS = 45_000;

const STATES = new Set<JobState>(['waiting', 'running', 'done', 'failed', 'partly', 'interrupted', 'stopped', 'cancelled']);
export function readJob(meta: unknown): Job | null {
  const job = (meta as { job?: Job } | null)?.job;
  return job && typeof job === 'object' && STATES.has(job.state) && typeof job.run === 'string' ? { ...job, steps: Array.isArray(job.steps) ? job.steps : [], setup: job.setup || {} } : null;
}
/** What a job is really doing. One that stopped showing signs of life is never reported as still working. */
export const stateNow = (job: Job, now: number): JobState => (job.state === 'running' && now - job.beat > STALE_MS ? 'interrupted' : job.state);

export type Queued = { id: string; at: number; job: Job };
export const inOrder = <T extends { id: string; at: number }>(list: T[]) => [...list].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
/** Who goes next: first come, first served, one at a time, and a job that was cut off holds nobody up. */
export function nextUp(queue: Queued[], now: number): { cutOff: string[]; start: string | null } {
  const list = inOrder(queue).map(item => ({ id: item.id, state: stateNow(item.job, now), stored: item.job.state }));
  return {
    cutOff: list.filter(item => item.stored === 'running' && item.state === 'interrupted').map(item => item.id),
    start: list.some(item => item.state === 'running') ? null : list.find(item => item.state === 'waiting')?.id ?? null,
  };
}

export const started = (job: Job, run: string, now: number): Job | null => (job.state === 'waiting' ? { ...job, state: 'running', run, beat: now, steps: [], seen: false } : null);
/** Only a request that has not started can be cancelled, so "It made no changes" is always true. */
export const cancelled = (job: Job): Job | null => (job.state === 'waiting' ? { ...job, state: 'cancelled', seen: true } : null);
/**
 * Trying again is a new start of the same request, with the same circled part, never a second copy of it. Only
 * when it is certain that nothing was saved: anything else could do the same work twice. A failed job without
 * a reply was handed to another agent, whose own job is the one to try again.
 */
export function again(job: Job, now: number): Job | null {
  if (stateNow(job, now) !== 'failed' || !job.replyId) return null;
  const { replyId: _reply, check: _check, noAnswer: _noAnswer, changes: _changes, ...rest } = job;
  return { ...rest, state: 'waiting', run: '', steps: [], seen: false };
}
/** Changes only the run it belongs to: late news from a replaced run is dropped. */
export const during = (run: string, change: (job: Job) => Partial<Job>) => (job: Job): Job | null => (job.state === 'running' && job.run === run ? { ...job, ...change(job) } : null);

/** What a browser gets to see of a job. `partly` arrives as `interrupted`, with the saved changes on the reply. */
export type JobView = {
  id: string; agentId: AiAgent['id']; at: number; state: JobState; words: string; steps: string[]; part?: string;
  /** How many website requests are before this one. */
  ahead: number; seen: boolean; check?: boolean; noAnswer?: boolean;
  /** The first draft of a new website. */
  start?: boolean;
  /** Work started with a button of the website builder. */
  task?: JobTask;
  reply?: { id: string; kind: string; text: string; change?: PublicChange; changes?: PublicChange[]; answers?: ReadyAnswers; versions?: Versions };
};
export const isActive = (job: Pick<JobView, 'state'>) => job.state === 'running' || job.state === 'waiting';
/** A waiting request with nobody working in front of it needs the server to look again. */
export const needsLook = (jobs: JobView[]) => jobs.some(job => job.state === 'waiting' && !jobs.some(other => other.state === 'running' && other.agentId === job.agentId));

export type Ending = 'finished' | 'failed' | 'unknown';
/** Which notice an ended job deserves, if any. Questions and stopped work are shown by the agent's own status. */
export function endingOf(job: JobView): Ending | null {
  if (job.seen) return null;
  if (job.state === 'interrupted') return 'unknown';
  if (job.state === 'failed') return 'failed';
  return job.state === 'done' && job.reply?.kind !== 'ask' ? 'finished' : null;
}
