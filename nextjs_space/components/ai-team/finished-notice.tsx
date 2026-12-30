'use client';
// Says that an agent finished while the member was somewhere else. It never moves them and never takes the focus.
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getAiAgent } from '@/lib/ai-team/agents';
import { JOBS } from '@/lib/ai-team/builder-words';
import { endingOf, type Ending, type JobView } from '@/lib/ai-team/jobs';
import { LINK, PILL_QUIET } from './change-card';
import { AgentAvatar } from './primitives';
import { act, isWatched, useJobs } from './use-jobs';

/** The words for one notice. The website wording is only for a website change; an answer is just a result to open. */
export function noticeWords(job: JobView, ending: Ending) {
  const set = job.agentId === 'webster' && (ending !== 'finished' || job.reply?.change?.kind === 'website') ? JOBS.website : JOBS.other;
  return { title: JOBS[ending](getAiAgent(job.agentId).name), ...(job.start && ending === 'finished' ? JOBS.start : set[ending]) };
}
export const OPEN_AGENT = 'np:show-agent';

export default function FinishedNotice() {
  const jobs = useJobs(), router = useRouter(), pathname = usePathname(), [closed, setClosed] = useState<string[]>([]);
  const ended = jobs.filter(job => endingOf(job) && !closed.includes(job.id));
  const shown = ended.find(job => !isWatched(job.agentId));
  // On screen already: remember that, and say nothing.
  const watched = ended.filter(job => isWatched(job.agentId)).map(job => job.id).join();
  useEffect(() => { if (watched) for (const id of watched.split(',')) { setClosed(list => [...list, id]); void act('seen', id); } }, [watched]);
  const close = (id: string) => { setClosed(list => [...list, id]); void act('seen', id); };

  const words = shown && noticeWords(shown, endingOf(shown)!);
  const open = () => {
    if (!shown) return;
    close(shown.id);
    // The builder shows it in place when it is already open, without loading the page again.
    const here = new CustomEvent(OPEN_AGENT, { detail: { agentId: shown.agentId, job: shown }, cancelable: true });
    if (!window.dispatchEvent(here)) return;
    if (shown.agentId === 'webster') router.push('/my-website');
    else if (pathname === '/agents') window.dispatchEvent(new CustomEvent('np:open-ai-team', { detail: { agent: shown.agentId } }));
    else router.push(`/agents?agent=${shown.agentId}`);
  };
  // The region is always there, so a screen reader announces what appears in it.
  return <div role="status" data-finished-notice className="pointer-events-none fixed inset-x-2.5 top-[66px] z-[70] sm:left-auto sm:right-4 sm:w-[360px]">
    {shown && words && <div className="pointer-events-auto flex gap-3 rounded-[20px] border border-[#e7e1d6] bg-white p-4 text-[15px] text-[#2b2824] shadow-[0_12px_32px_-16px_rgba(31,28,22,.25)]">
      <AgentAvatar agent={getAiAgent(shown.agentId)} size={32} />
      <div className="min-w-0 flex-1">
        <p className="font-display text-[17px] font-medium leading-tight tracking-[-0.02em] text-[#14362a]">{words.title}</p>
        <p className="mt-1">{words.text}</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2"><button type="button" onClick={open} className={LINK}>{words.link}</button><button type="button" onClick={() => close(shown.id)} className={PILL_QUIET}>{JOBS.close}</button></div>
      </div>
    </div>}
  </div>;
}
