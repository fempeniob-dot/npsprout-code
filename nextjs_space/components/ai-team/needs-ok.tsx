'use client';
// Everything that waits for the member, ticked and approved together or one by one.
import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { getAiAgent } from '@/lib/ai-team/agents';
import { approveLabel, isFollowups, oneTapWords, STOPS_FOR } from '@/lib/ai-team/one-tap';
import type { Approval } from '@/lib/ai-team/server';
import { agentAbout, nameJobs, shorten } from '@/lib/browser-vision/send-actions';
import { CARD, JobDetails, LINK, PILL_GO, PILL_QUIET } from './change-card';
import { FollowupJob } from './followups/followup-job';
import { AgentAvatar } from './primitives';
import { useToday } from './use-today';

export function Notes({ notes }: { notes: { id: string; ok: boolean; text: string }[] }) {
  return <div aria-live="polite" className="space-y-2">{notes.map(note => <p key={note.id} className={`rounded-[14px] px-4 py-3 text-[15px] ${note.ok ? 'bg-[#e6f1ea] text-[#14362a]' : 'bg-[#f6eae2] text-[#8a4a2e]'}`}>{note.text}</p>)}</div>;
}

const emailOf = (item: Approval) => (item.action ? oneTapWords(item.action).email : undefined);
export default function NeedsOk() {
  const { data, error, busy, notes, settle } = useToday();
  const [picked, setPicked] = useState<Record<string, boolean>>({}), [running, setRunning] = useState(false);
  // Follow-ups are several emails that go out by themselves, so they are read and approved on their own, never ticked.
  const jobs = data?.needs.filter(item => item.action && !isFollowups(item.action)) || [], followups = data?.needs.filter(item => isFollowups(item.action)) || [], questions = data?.needs.filter(item => !item.action) || [];
  // Emails start unticked: each one is picked by the member, never sent because it was in the list.
  const isTicked = (item: Approval) => picked[item.messageId] ?? !emailOf(item);
  const ticked = jobs.filter(isTicked), mail = jobs.filter(emailOf).length;
  const approve = async () => {
    setRunning(true);
    // One at a time, in the order shown: each is checked by the server, and one that fails never stops the rest.
    for (const item of ticked) await settle(item, true);
    setRunning(false);
  };
  return <div className="mx-auto flex max-w-[860px] flex-col gap-7 py-3 text-[15px] text-[#2b2824] sm:py-5">
    <header className="space-y-1.5">
      <h1 className="font-display text-[32px] font-medium leading-[1.1] tracking-[-0.03em] text-[#14362a] sm:text-[40px]">Needs your OK</h1>
      <p className="text-[17px] text-[#5d574f]">{!data ? 'Checking.' : jobs.length ? (mail ? 'Tick what you want done. Emails start unticked.' : 'Leave something unticked and it stays here.') : followups.length ? 'Read them first, then approve them once.' : questions.length ? 'Your team has a question for you.' : 'Nothing is waiting for you.'}</p>
    </header>
    {error && <p role="alert" className="text-[#8a4a2e]">{error}</p>}
    <Notes notes={notes} />
    {!!jobs.length && <section aria-label="Ready jobs" className={`${CARD} divide-y divide-[#efeae1]`}>
      {jobs.map(item => <Job key={item.messageId} item={item} ticked={isTicked(item)} busy={!!busy[item.messageId]} locked={running} onTick={value => setPicked(old => ({ ...old, [item.messageId]: value }))} onDrop={() => void settle(item, false)} />)}
    </section>}
    {jobs.length > 0 && <div><button type="button" data-agent-send {...agentAbout(nameJobs(ticked.map(item => item.action!.title)), ticked.map(item => [item.messageId, item.action]))} disabled={running || !ticked.length} onClick={() => void approve()} className={`${PILL_GO} px-6`}>{running && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{approveLabel(ticked.length, ticked.filter(emailOf).length, jobs.length)}</button></div>}
    {followups.map(item => <FollowupJob key={item.messageId} messageId={item.messageId} action={item.action!} status={busy[item.messageId] ? 'executing' : 'pending'} onSettle={decision => void settle(item, decision === 'APPROVE')} />)}
    {questions.map(item => <Question key={item.messageId} item={item} busy={!!busy[item.messageId]} onAnswer={yes => void settle(item, yes)} />)}
    <section className="border-t border-[#e7e1d6] pt-6">
      <h2 className="font-display text-[22px] font-medium tracking-[-0.02em] text-[#14362a]">Your team only stops here for these</h2>
      <ul className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">{STOPS_FOR.map(line => <li key={line} className="flex gap-2.5"><Check aria-hidden className="mt-1 h-4 w-4 shrink-0 text-[#c2714f]" />{line}</li>)}</ul>
      <p className="mt-4 text-[#5d574f]">Everything else gets done when you ask, and you can undo it.</p>
    </section>
  </div>;
}

function Job({ item, ticked, busy, locked, onTick, onDrop }: { item: Approval; ticked: boolean; busy: boolean; locked: boolean; onTick: (value: boolean) => void; onDrop: () => void }) {
  const [open, setOpen] = useState(false);
  const agent = getAiAgent(item.agentId), action = item.action!, email = emailOf(item);
  return <div className="px-4 py-3 sm:px-5">
    <div className="flex items-center gap-3">
      <label className="flex min-h-[52px] min-w-0 flex-1 cursor-pointer items-center gap-3">
        <input type="checkbox" checked={ticked} disabled={locked} onChange={event => onTick(event.target.checked)} className="h-6 w-6 shrink-0 rounded accent-[#23864f]" />
        <AgentAvatar agent={agent} size={40} />
        <span className="min-w-0"><span className="block font-semibold text-[#14362a]">{action.title}</span>{email
          ? <><span className="block text-[14px] text-[#5d574f] [overflow-wrap:anywhere]">To {email.to}</span>{email.subject && <span className="block text-[14px] text-[#5d574f] [overflow-wrap:anywhere]">Subject: {email.subject}</span>}</>
          : <span className="block text-[14px] text-[#5d574f]">{agent.name}</span>}</span>
      </label>
      {busy ? <Loader2 aria-label="Working on it" className="h-5 w-5 animate-spin text-[#23864f] motion-reduce:animate-none" /> : <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)} className={LINK}>{open ? 'Close' : email ? 'Read it' : 'Look inside'}</button>}
    </div>
    {open && <div className="space-y-3 pb-2 pt-2 sm:pl-9"><JobDetails action={action} /><button type="button" disabled={busy || locked} onClick={onDrop} className={PILL_QUIET}>{oneTapWords(action).no}</button></div>}
  </div>;
}

export function Question({ item, busy, onAnswer }: { item: Approval; busy: boolean; onAnswer: (yes: boolean) => void }) {
  const agent = getAiAgent(item.agentId);
  return <section aria-label={`${agent.name} asks`} className={`${CARD} flex gap-4 p-4 sm:p-5`}>
    <AgentAvatar agent={agent} size={48} />
    <div className="min-w-0 flex-1 space-y-3">
      <p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]"><strong className="font-semibold text-[#14362a]">{agent.name} asks: </strong>{item.text}</p>
      <div className="flex flex-wrap gap-2"><button type="button" data-agent-send {...agentAbout(shorten(item.text), [item.messageId, item.text])} disabled={busy} onClick={() => onAnswer(true)} className={PILL_GO}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}Go ahead</button><button type="button" disabled={busy} onClick={() => onAnswer(false)} className={PILL_QUIET}>Not now</button></div>
    </div>
  </section>;
}
