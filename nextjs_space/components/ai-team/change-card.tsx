'use client';
// The two cards of a team that does the work: what was done (with Undo), and what waits for one tap.
import { useId, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import type { AiAgent } from '@/lib/ai-team/agents';
import type { PublicChange } from '@/lib/ai-team/direct-changes';
import { oneTapWords, SETTLED, type WaitingAction, isFollowups } from '@/lib/ai-team/one-tap';
import { FollowupJob } from './followups/followup-job';
import { AgentAvatar } from './primitives';
import { turnChange } from './team-api';

export const PILL = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-[18px] text-[15px] transition disabled:opacity-60 focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794] focus-visible:ring-offset-2';
export const PILL_GO = `${PILL} border-[#23864f] bg-[#23864f] font-semibold text-white hover:bg-[#1c6d41]`;
export const PILL_QUIET = `${PILL} border-[#c9d3cb] bg-white font-medium text-[#14362a] hover:bg-[#f2f6f2]`;
export const LINK = 'inline-flex min-h-[44px] items-center rounded-full px-1 text-[15px] font-medium text-[#1c6d41] hover:text-[#14362a] focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794]';
export const CARD = 'rounded-[20px] border border-[#e7e1d6] bg-white';

export function Chip({ tone, children }: { tone: 'good' | 'clay' | 'quiet'; children: React.ReactNode }) {
  const color = tone === 'good' ? 'bg-[#e6f1ea] text-[#1c6d41]' : tone === 'clay' ? 'bg-[#f6eae2] text-[#8a4a2e]' : 'bg-[#f2f6f2] text-[#5d574f]';
  return <span className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-[13px] font-semibold ${color}`}>{children}</span>;
}

function CardHead({ agent, children }: { agent: AiAgent; children: React.ReactNode }) {
  return <div className="flex items-center gap-3">
    <AgentAvatar agent={agent} size={36} />
    <h3 className="min-w-0 flex-1 truncate font-sans text-[15px] font-semibold text-[#14362a]">{agent.name}</h3>
    {children}
  </div>;
}

export function changeChip(change: PublicChange) {
  if (change.status === 'undone') return { tone: 'clay' as const, label: 'Undone' };
  if (change.kind !== 'website') return { tone: 'good' as const, label: 'Done' };
  return change.live ? { tone: 'good' as const, label: 'Live now' } : { tone: 'quiet' as const, label: 'Saved, not public yet' };
}
const back = (change: PublicChange) => change.kind === 'website' ? 'Your draft is back to how it was.' : change.kind === 'practice' ? 'Your practice details are back to how they were.' : 'Your partner list is back to how it was.';

/** Said when the server gave no reason of its own. */
export const turnFailed = (change: PublicChange) => `Could not ${change.status === 'done' ? 'undo this' : 'put this back'}. ${change.kind === 'website' ? 'Check your website before trying again.' : 'Try again.'}`;

export function useTurn(messageId: string | undefined, change: PublicChange, onChange: (next: PublicChange) => void) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const turn = async () => {
    if (!messageId || busy) return;
    setBusy(true); setError('');
    const result = await turnChange(messageId, change.id, change.status === 'done' ? 'UNDO' : 'REDO');
    if (result.change) onChange(result.change);
    if (result.error !== undefined) setError(result.error || turnFailed(change));
    setBusy(false);
  };
  return { busy, error, turn, label: change.status === 'done' ? 'Undo' : 'Put it back' };
}

/** The reply without its list of changes when a card right below shows the same list. The saved reply keeps it, so the agent still knows. */
export const replyWords = (text: string, changes?: PublicChange[]) => (changes?.some(change => change.kind !== 'referral' && change.lines.length) ? text.replace(/\n\n(What changed:|All \d+ changes:)\n[^]*$/, '').trim() || text : text);

/** The same words changed on several pages are one line: Changed "By video" to "Evenings" on Home, Services. */
export function joinLines(lines: string[]) {
  const out: { what: string; pages: string[] }[] = [];
  for (const line of lines) {
    const [, what = line, pages] = /^(Changed "[^]*" to "[^]*") on ([^"]+)$/.exec(line) || [];
    const same = pages && out.find(item => item.what === what && item.pages.length);
    if (same) same.pages.push(...pages.split(', ').filter(page => !same.pages.includes(page)));
    else out.push({ what, pages: pages ? pages.split(', ') : [] });
  }
  return out.map(({ what, pages }) => (pages.length ? `${what} on ${pages.join(', ')}` : what));
}

/** Up to four changes are all shown. A longer list starts with three, so the buttons stay in sight. */
function Lines({ lines }: { lines: string[] }) {
  const [open, setOpen] = useState(false), id = useId(), all = joinLines(lines), long = all.length > 4;
  return <>
    <ul id={id} className="mt-1.5 space-y-1">{(long && !open ? all.slice(0, 3) : all).map((line, i) => <li key={i} className={`[overflow-wrap:anywhere] ${long && !open ? 'line-clamp-2' : ''}`}>{line}</li>)}</ul>
    {long && <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)} className={LINK}>{open ? 'Show fewer' : `Show all ${all.length} changes`}</button>}
  </>;
}

/** One job an agent already did, checked, and how to take it back. `here`: the member already looks at the website. */
export function ChangeCard({ agent, messageId, change, here = false, onChange }: { agent: AiAgent; messageId?: string; change: PublicChange; here?: boolean; onChange: (next: PublicChange) => void }) {
  const { busy, error, turn, label } = useTurn(messageId, change, onChange);
  const website = change.kind === 'website' && !change.viewHref;
  const chip = changeChip(change), done = change.status === 'done';
  return <article data-change-card={change.status} aria-label={`${agent.name}: ${change.title}`} className={`${CARD} flex flex-col gap-3 px-[18px] py-4`}>
    <CardHead agent={agent}><Chip tone={chip.tone}>{chip.label}</Chip></CardHead>
    <div aria-live="polite" className="text-[15px] leading-relaxed text-[#2b2824]">
      {done ? <>
        <p className="font-semibold text-[#14362a]">{change.title}</p>
        {!!change.lines.length && <Lines lines={change.lines} />}
      </> : <p className="text-[#6b655c]">{back(change)}</p>}
    </div>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {done && website && !here && <a href={change.href} className={PILL_GO}>Open my website</a>}
      {change.canUndo && messageId && <button type="button" onClick={() => void turn()} disabled={busy} className={PILL_QUIET}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{label}</button>}
      {done && !website && <a href={change.viewHref || change.href} {...(change.viewHref ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className={LINK}>{change.viewHref ? 'See it' : 'Open it'}</a>}
      {done && change.live && change.kind === 'website' && <span className="inline-flex items-center gap-1.5 text-[14px] text-[#5d574f]"><Check aria-hidden className="h-4 w-4 text-[#23864f]" />Checked: visitors see it</span>}
    </div>
    {error && <p role="alert" className="text-[14px] text-[#8a4a2e]">{error}</p>}
  </article>;
}

/** The words, the reasons and the email itself: everything needed to decide, nothing technical. */
export function JobDetails({ action }: { action: WaitingAction }) {
  const words = oneTapWords(action);
  return <div className="space-y-2 text-[15px] leading-relaxed text-[#2b2824]">
    {!!words.lines.length && <ul className="space-y-1">{words.lines.map((line, i) => <li key={i} className="[overflow-wrap:anywhere]">{line}</li>)}</ul>}
    {words.reasons.map((reason, i) => <p key={i} className="text-[#5d574f]">{reason}</p>)}
    {words.email && <div className="rounded-[14px] bg-[#f2f6f2] px-4 py-3">
      <p className="[overflow-wrap:anywhere]"><span className="text-[#5d574f]">To </span>{words.email.to}</p>
      {words.email.subject && <p className="[overflow-wrap:anywhere]"><span className="text-[#5d574f]">Subject </span>{words.email.subject}</p>}
      <p className="mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap border-t border-[#dce5dc] pt-2 [overflow-wrap:anywhere]">{words.email.body}</p>
    </div>}
  </div>;
}

/** A finished job that waits for the member: one button does it, the other throws it away. */
export function OneTapCard({ agent, action, status, messageId, onSettle }: { agent: AiAgent; action: WaitingAction; status: string; messageId?: string; onSettle: (decision: 'APPROVE' | 'CANCEL' | 'REOPEN') => void }) {
  if (isFollowups(action)) return <FollowupJob messageId={messageId} action={action} status={status} onSettle={onSettle} />;
  const words = oneTapWords(action), waiting = status === 'pending', busy = status === 'executing';
  return <article data-one-tap={status} aria-label={`${agent.name}: ${action.title}`} className={`${CARD} flex flex-col gap-3 px-[18px] py-4`}>
    <CardHead agent={agent}><Chip tone={waiting || status === 'failed' ? 'clay' : status === 'executed' ? 'good' : 'quiet'}>{waiting ? 'Needs your OK' : SETTLED[status] || status}</Chip></CardHead>
    <p className="text-[15px] font-semibold text-[#14362a]">{action.title}</p>
    {(waiting || busy) && <JobDetails action={action} />}
    {(waiting || busy) && <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => onSettle('APPROVE')} className={PILL_GO}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{words.go}</button>
      <button type="button" disabled={busy} onClick={() => onSettle('CANCEL')} className={PILL_QUIET}>{words.no}</button>
    </div>}
  </article>;
}

/** Each step in plain words while the agent works, the current one last, and a way to stop. */
export function WorkingCard({ agent, steps, stopping, onStop }: { agent: AiAgent; steps: string[]; stopping: boolean; onStop: () => void }) {
  const shown = steps.length ? steps : ['Getting started'];
  return <article data-agent-steps aria-live="polite" className={`${CARD} flex flex-col gap-3 px-[18px] py-4`}>
    <CardHead agent={agent}><Chip tone="quiet">{stopping ? 'Stopping' : 'Working'}</Chip></CardHead>
    <ul className="space-y-2 text-[15px] text-[#2b2824]">{shown.map((step, i) => {
      const current = i === shown.length - 1;
      return <li key={i} className={`flex items-center gap-2.5 ${current ? '' : 'text-[#5d574f]'}`}>
        {current ? <Loader2 aria-hidden className="h-[18px] w-[18px] shrink-0 animate-spin text-[#23864f] motion-reduce:animate-none" /> : <Check aria-hidden className="h-[18px] w-[18px] shrink-0 text-[#23864f]" />}{step}
      </li>;
    })}</ul>
    <div><button type="button" onClick={onStop} disabled={stopping} className={PILL_QUIET}>{stopping ? 'Stopping after this step' : 'Stop'}</button></div>
  </article>;
}
