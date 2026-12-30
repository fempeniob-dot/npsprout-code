'use client';
// Website requests that wait their turn, and work that was cut off. Both come from the saved jobs.
import { useState } from 'react';
import { Clock } from 'lucide-react';
import { BUILDER, JOBS } from '@/lib/ai-team/builder-words';
import type { PublicChange } from '@/lib/ai-team/direct-changes';
import type { JobView } from '@/lib/ai-team/jobs';
import { getAiAgent } from '@/lib/ai-team/agents';
import { CARD, ChangeCard, PILL_GO, PILL_QUIET } from './change-card';
import { act } from './use-jobs';

const BOX = `${CARD} flex flex-col gap-2 px-4 py-3 text-[15px] text-[#2b2824]`, TITLE = 'font-display text-[17px] font-medium leading-tight tracking-[-0.02em] text-[#14362a]';

/** `onCanceled` runs only after the server confirmed that the request was taken back before it started. */
export function WaitingCard({ job, onCanceled }: { job: JobView; onCanceled: (words: string) => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const cancel = async () => {
    setBusy(true); setError('');
    const ok = await act('cancel', job.id);
    if (ok) { onCanceled(job.words); return; }
    // Too late means it is running now, and the Working card with Stop has taken its place.
    if (ok === null) setError(BUILDER.notSent);
    setBusy(false);
  };
  return <article data-waiting-request className={BOX}>
    <div className="flex items-center gap-2.5"><Clock aria-hidden className="h-5 w-5 shrink-0 text-[#23864f]" /><h3 className={TITLE}>{JOBS.waiting}</h3></div>
    <p>{JOBS.behind(job.ahead)}</p>
    <p className="truncate text-[#6b655c]" title={job.words}>“{job.words}”</p>
    {error && <p role="alert" className="text-[#8a4a2e]">{error}</p>}
    <div><button type="button" disabled={busy} onClick={() => void cancel()} className={PILL_QUIET}>{JOBS.cancel}</button></div>
  </article>;
}

/**
 * Never looks like work in progress, and never offers to try again: the same work could be done twice. It lists
 * what was saved, each with its Undo, or says that nobody knows. In a chat the saved changes are already on the
 * message above, so there it is only shown when nobody knows.
 */
export function CutOffCard({ job }: { job: Pick<JobView, 'id' | 'agentId'> & Partial<JobView> }) {
  const [turned, setTurned] = useState<Record<string, PublicChange>>({}), agent = getAiAgent(job.agentId), { reply, words } = job;
  if (reply?.changes?.length) return <article data-cut-off role="status" className={BOX}>
    <h3 className={TITLE}>{JOBS.failed(agent.name)}</h3>
    <p>{JOBS.rest}</p>
    {words && <p className="text-[#6b655c] [overflow-wrap:anywhere]">{JOBS.asked(words)}</p>}
    {reply.changes.map(change => <ChangeCard key={change.id} agent={agent} messageId={reply.id} change={turned[change.id] || change} onChange={next => setTurned(old => ({ ...old, [next.id]: next }))} />)}
  </article>;
  return <article data-cut-off role="status" className={BOX}>
    <h3 className={TITLE}>{JOBS.unknown(agent.name)}</h3>
    <p>{agent.id === 'webster' ? JOBS.website.unknown.text : JOBS.check}</p>
    {agent.id === 'webster' && <div><a href="/my-website" className={PILL_GO}>{JOBS.website.unknown.link}</a></div>}
  </article>;
}
