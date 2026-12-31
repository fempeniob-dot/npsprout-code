'use client';
// The Standard way of working starts here: what needs one tap, what the team did, and this month's numbers.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Loader2 } from 'lucide-react';
import { getAiAgent } from '@/lib/ai-team/agents';
import { isFollowups, oneTapWords } from '@/lib/ai-team/one-tap';
import type { Approval } from '@/lib/ai-team/server';
import type { DoneItem } from '@/lib/ai-team/today';
import type { PublicChange } from '@/lib/ai-team/direct-changes';
import { agentAbout, nameJobs } from '@/lib/browser-vision/send-actions';
import { CARD, JobDetails, LINK, PILL_GO, PILL_QUIET, useTurn } from './change-card';
import { FollowupJob } from './followups/followup-job';
import { Notes, Question } from './needs-ok';
import { AgentAvatar } from './primitives';
import { useToday } from './use-today';

const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const greeting = (hour: number) => (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');
export function introLine(needs: number, done: number) {
  if (needs) return `${NUMBER[needs] || needs} ${needs === 1 ? 'thing needs' : 'things need'} one tap.${done ? ' Your team did the rest.' : ''}`;
  return done ? 'That is everything for today.' : 'Nothing is waiting for you. Tell your team what you want done.';
}
function when(at: number) {
  const day = new Date(at), today = new Date(), yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (day.toDateString() === today.toDateString()) return day.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return day.toDateString() === yesterday.toDateString() ? 'Yesterday' : day.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
const H2 = 'font-display text-[22px] font-medium leading-tight tracking-[-0.02em] text-[#14362a]';

export default function StandardHome() {
  const { data, error, busy, notes, settle } = useToday();
  const { data: session } = useSession() || {};
  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => setHour(new Date().getHours()), []);
  const firstName = (session?.user?.name || '').trim().split(/\s+/)[0];
  return <section aria-label="Today" data-standard-home className="flex flex-col gap-7 text-[15px] text-[#2b2824]">
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="space-y-1.5">
        <h1 className="font-display text-[32px] font-medium leading-[1.1] tracking-[-0.03em] text-[#14362a] sm:text-[40px]">{hour === null ? 'Hello' : greeting(hour)}{firstName ? `, ${firstName}` : ''}</h1>
        <p className="min-h-[27px] text-[17px] text-[#5d574f]">{data ? introLine(data.needs.length, data.done.length) : ''}</p>
      </div>
      <Link href="/agents" className={PILL_QUIET}>Tell your team what to do</Link>
    </header>
    {error && <p role="alert" className="text-[#8a4a2e]">{error}</p>}
    <Notes notes={notes} />
    {!data && !error && <Loader2 aria-label="Loading" className="h-6 w-6 animate-spin text-[#23864f] motion-reduce:animate-none" />}
    {!!data?.needs.length && <div className="space-y-3">
      <div className="flex items-center justify-between gap-4"><h2 className={H2}>Needs one tap</h2>{data.needs.length > 1 && <Link href="/needs-ok" className={LINK}>See them together</Link>}</div>
      {data.needs.map(item => item.action ? <Waiting key={item.messageId} item={item} busy={!!busy[item.messageId]} onSettle={yes => void settle(item, yes)} /> : <Question key={item.messageId} item={item} busy={!!busy[item.messageId]} onAnswer={yes => void settle(item, yes)} />)}
    </div>}
    {!!data?.done.length && <div className="space-y-3">
      <h2 className={H2}>Done for you</h2>
      <ul className={`${CARD} divide-y divide-[#efeae1]`}>{data.done.map(item => <Done key={item.change?.id || item.messageId} item={item} />)}</ul>
    </div>}
    {data && <div className="space-y-3">
      <h2 className={H2}>This month</h2>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-[#e7e1d6] pt-5 md:grid-cols-4">{data.stats.map(stat => <div key={stat.label} className="flex flex-col-reverse justify-end gap-1"><dt className="text-[#5d574f]">{stat.label}</dt><dd className="font-display text-[32px] font-medium leading-none tracking-[-0.02em] text-[#14362a]">{stat.value}</dd></div>)}</dl>
    </div>}
  </section>;
}

function Waiting({ item, busy, onSettle }: { item: Approval; busy: boolean; onSettle: (yes: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const agent = getAiAgent(item.agentId), action = item.action!, words = oneTapWords(action), several = isFollowups(action);
  return <article data-one-tap="pending" className={`${CARD} px-4 py-4 sm:px-5`}>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <AgentAvatar agent={agent} size={48} />
      <div className="min-w-[200px] flex-1"><h3 className="font-sans text-[16px] font-semibold text-[#14362a]">{action.title}</h3><p className="text-[#5d574f]">{words.reasons[0] || (several ? action.summary : `${agent.name} has it ready.`)}</p></div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)} className={LINK}>{open ? 'Close' : several ? 'Read them' : words.email ? 'Read it' : 'Look inside'}</button>{!several && <button type="button" data-agent-send {...agentAbout(nameJobs([action.title]), [item.messageId, action])} disabled={busy} onClick={() => onSettle(true)} className={PILL_GO}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{words.go}</button>}</div>
    </div>
    {open && several && <div className="mt-4 border-t border-[#efeae1] pt-4"><FollowupJob messageId={item.messageId} action={action} status={busy ? 'executing' : 'pending'} onSettle={decision => onSettle(decision === 'APPROVE')} /></div>}
    {open && !several && <div className="mt-4 space-y-3 border-t border-[#efeae1] pt-4"><JobDetails action={action} /><button type="button" disabled={busy} onClick={() => onSettle(false)} className={PILL_QUIET}>{words.no}</button></div>}
  </article>;
}

function Done({ item }: { item: DoneItem }) {
  const [change, setChange] = useState<PublicChange | undefined>(item.change);
  useEffect(() => setChange(item.change), [item.change]);
  const agent = getAiAgent(item.agentId), undone = change?.status === 'undone';
  const [problem, setProblem] = useState('');
  return <li className="flex min-h-[60px] flex-wrap items-center gap-x-3 px-4 py-2 sm:px-5">
    <AgentAvatar agent={agent} size={30} />
    <p className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${undone ? 'text-[#6b655c] line-through' : ''}`}>{item.text}</p>
    <time dateTime={new Date(item.at).toISOString()} className="shrink-0 text-[14px] text-[#6b655c]">{when(item.at)}</time>
    {change?.canUndo ? <Turn messageId={item.messageId} change={change} onChange={setChange} onProblem={setProblem} /> : <span className="w-[72px]" aria-hidden />}
    {problem && <p role="alert" className="w-full pb-2 pl-[42px] text-[14px] text-[#8a4a2e] [overflow-wrap:anywhere]">{problem}</p>}
  </li>;
}
function Turn({ messageId, change, onChange, onProblem }: { messageId: string; change: PublicChange; onChange: (next: PublicChange) => void; onProblem: (text: string) => void }) {
  const { busy, error, turn, label } = useTurn(messageId, change, onChange);
  useEffect(() => onProblem(error), [error, onProblem]);
  // Both can change what visitors see straight away, such as the practice details, so an agent asks first.
  return <span className="flex w-[72px] shrink-0 justify-end"><button type="button" data-agent-send {...agentAbout(nameJobs([change.title]), [messageId, change])} disabled={busy} onClick={() => void turn()} aria-label={`${label}: ${change.title}`} className={`${LINK} whitespace-nowrap`}>{busy ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : change.status === 'done' ? 'Undo' : 'Put back'}</button></span>;
}
