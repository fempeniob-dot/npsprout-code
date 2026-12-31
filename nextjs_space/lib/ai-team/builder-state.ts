import { CHANGING_WEBSITE } from './live-steps';
import { isActive, type JobView } from './jobs';

/**
 * What the website builder is showing, and what each action leads to. No page and no requests, so it can
 * be tested. What the member points at lives here; what Webster is doing comes from the saved jobs, so it
 * is the same after closing the page and coming back.
 */
export type BuilderView =
  | { name: 'idle' }
  | { name: 'draw' }
  | { name: 'found'; ref: string; others: string[] }
  | { name: 'wrong'; ref: string; others: string[] }
  | { name: 'list' }
  | { name: 'chosen'; ref: string }
  | { name: 'publish' }
  | { name: 'versions' };
export type BuilderEvent =
  | { type: 'circle' | 'list' | 'publish' | 'versions' | 'close' | 'yes' | 'no' | 'moved' | 'sent' }
  | { type: 'drawn'; pick: { ref: string; others: string[] } | null }
  | { type: 'choose'; ref: string };

/** The part a message is about. Typing while "Is that right?" is open counts as yes; after "No" it doesn't. */
export const focusOf = (view: BuilderView) => (view.name === 'found' || view.name === 'chosen' ? view.ref : undefined);
export const outlined = (view: BuilderView) => ('ref' in view ? view.ref : undefined);

export function nextView(view: BuilderView, event: BuilderEvent): BuilderView {
  switch (event.type) {
    case 'circle': return { name: 'draw' };
    case 'list': return { name: 'list' };
    case 'publish': return { name: 'publish' };
    case 'versions': return { name: 'versions' };
    case 'close': case 'sent': return { name: 'idle' };
    case 'drawn': return view.name === 'draw' && event.pick ? { name: 'found', ...event.pick } : view;
    case 'yes': return view.name === 'found' ? { name: 'chosen', ref: view.ref } : view;
    case 'no': return view.name === 'found' ? { name: 'wrong', ref: view.ref, others: view.others } : view;
    case 'choose': return { name: 'chosen', ref: event.ref };
    // Another page, or a newer draft: the old ref may now be a different part, so it is never kept.
    case 'moved': return view.name === 'publish' || view.name === 'versions' ? view : { name: 'idle' };
  }
}

/** Webster's side of the builder: the job he is on, those in line, and the last one that ended. */
export type Work = { running?: JobView; waiting: JobView[]; ended?: JobView };
export function workOf(jobs: JobView[], ended?: JobView): Work {
  const his = jobs.filter(job => job.agentId === 'webster'), waiting = his.filter(job => job.state === 'waiting'), running = his.find(job => job.state === 'running');
  // While something new is in progress, the previous answer is old news.
  return { running, waiting, ended: running ? undefined : his.filter(job => !isActive(job)).at(-1) ?? ended };
}
/** True once it is certain he is changing the website and not only answering a question. */
// Other versions change nothing until the member chooses one. A picture goes straight into the draft.
export const isChanging = (job: JobView) => job.task !== 'versions' && (!!job.task || !!job.part || job.steps.includes(CHANGING_WEBSITE));

export type Outcome = 'done' | 'failed' | 'interrupted' | 'reply';
export function outcomeOf(job: JobView): Outcome {
  if (job.state === 'interrupted') return 'interrupted';
  if (job.state === 'failed') return 'failed';
  // A first draft is the whole website on this screen, not a change in it. Its card belongs in the chat.
  return job.reply?.change && !job.start ? 'done' : 'reply';
}

/** The line at the top of another agent's chat on a phone, where the website is out of sight. */
export type Strip = { busy: boolean; line: 'working' | 'done' | 'ask' | 'failed' | 'unknown'; part?: string };
export function stripOf({ running, ended }: Work): Strip | null {
  if (running) return isChanging(running) ? { busy: true, line: 'working', part: running.part } : null;
  if (!ended) return null;
  const outcome = outcomeOf(ended), part = ended.part || ended.reply?.change?.parts?.[0]?.part;
  if (outcome === 'reply') return ended.reply?.kind === 'ask' ? { busy: false, line: 'ask' } : null;
  return { busy: false, line: outcome === 'interrupted' ? 'unknown' : outcome, ...(outcome === 'done' && part ? { part } : {}) };
}
