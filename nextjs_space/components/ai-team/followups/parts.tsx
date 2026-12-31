'use client';
// The pieces the follow-up screens share: the heading, the list of emails, the notice and the buttons.
import { forwardRef, useId, useState } from 'react';
import { ChevronDown, Clock, Loader2 } from 'lucide-react';
import { LONGEST, agentAbout, shorten, type AgentAbout } from '@/lib/browser-vision/send-actions';
import { CARD, PILL_GO, PILL_QUIET } from '../change-card';
import { APPROVED } from './words';

export const PANEL = 'mx-auto flex w-full max-w-[680px] flex-col gap-3 text-[16px] leading-normal text-[#2b2824] sm:gap-4';

/** Announced by a screen reader when the state changes. */
export const Heading = forwardRef<HTMLHeadingElement, { title: string; sub?: string | null; alert?: boolean }>(function Heading({ title, sub, alert }, ref) {
  return <div role={alert ? 'alert' : 'status'}>
    <h2 ref={ref} tabIndex={-1} className="font-display text-[24px] font-medium leading-tight tracking-[-0.02em] text-[#14362a] [overflow-wrap:anywhere] focus:outline-none sm:text-[28px]">{title}</h2>
    {sub && <p className="text-[#6b655c] [overflow-wrap:anywhere]">{sub}</p>}
  </div>;
});

export interface EmailRow { title: string; label: string; good?: boolean; off?: boolean; body: string; footer?: string }

export function EmailList({ rows }: { rows: EmailRow[] }) {
  return <ol className={`${CARD} divide-y divide-[#e7e1d6] overflow-hidden`}>{rows.map((row, i) => <Email key={i} row={row} />)}</ol>;
}

function Email({ row }: { row: EmailRow }) {
  const [open, setOpen] = useState(false), id = useId();
  const optOut = row.footer?.endsWith('Opt out');
  return <li>
    <button type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(value => !value)} className="flex min-h-[64px] w-full items-center gap-3.5 px-3.5 py-2 text-left leading-snug focus:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[#7db794] sm:min-h-[68px] sm:px-[18px] sm:py-2.5">
      <span className="min-w-0 flex-1">
        <span className={`mb-0.5 block text-[14px] ${row.good ? 'font-medium text-[#1c6d41]' : 'text-[#6b655c]'}`}>{row.label}</span>
        <span className={`block font-medium [overflow-wrap:anywhere] ${row.off ? 'text-[#6b655c]' : 'text-[#14362a]'}`}>{row.title}</span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 text-[14px] font-medium text-[#1c6d41]">{open ? APPROVED.close : APPROVED.read}<ChevronDown aria-hidden className={`h-5 w-5 ${open ? 'rotate-180' : ''}`} /></span>
    </button>
    {open && <div id={id} className="px-3.5 pb-3.5 [overflow-wrap:anywhere] sm:px-[18px] sm:pb-4">
      <p className="whitespace-pre-wrap">{row.body}</p>
      {row.footer && <p className="mt-3 whitespace-pre-wrap border-t border-[#e7e1d6] pt-2.5 text-[14px] text-[#6b655c]">{optOut ? <>{row.footer.slice(0, -'Opt out'.length)}<u>Opt out</u></> : row.footer}</p>}
    </div>}
  </li>;
}

/** Sits directly above the buttons. The clock means it does not rely on colour. */
export function Notice({ lead, children }: { lead: string; children?: React.ReactNode }) {
  return <div className="flex items-start gap-3 rounded-2xl bg-[#f6eae2] px-4 py-3 sm:py-3.5">
    <Clock aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-[#a35a3b]" />
    <p><strong className="font-bold text-[#14362a]">{lead}</strong>{children && <> {children}</>}</p>
  </div>;
}

export function Calm({ lead, children }: { lead?: string; children: React.ReactNode }) {
  return <div className="rounded-2xl border border-[#e7e1d6] bg-white px-4 py-3 sm:py-3.5"><p>{lead && <><strong className="font-bold text-[#14362a]">{lead}</strong>{' '}</>}{children}</p></div>;
}

export function Problem({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="rounded-2xl border border-[#f2d9d3] bg-[#fbefec] px-4 py-3 text-[#b42318]">{children}</p>;
}

export const Actions = ({ children }: { children: React.ReactNode }) => <div className="flex flex-wrap gap-2">{children}</div>;

/**
 * For the question an on-screen agent asks before it presses Approve, Resume or Try again. `count` is the emails that
 * have not gone out, `now` the one that can go out right away, and `behind` what must not change while the member reads it.
 */
export function aboutEmails({ count, contactName, to, test, now }: { count: number; contactName: string; to: string; test: boolean; now?: 'first' | 'next' | false }, behind: unknown): AgentAbout {
  if (!count) return agentAbout('', behind);
  const one = count === 1, emails = one ? 'email' : 'emails';
  const end = !now ? '' : one ? '. It can go out right away' : `. The ${now} one can go out right away. The rest go out later on their own`;
  const say = (name: string, address: string) => (test ? `${count} test ${emails} to your own inbox, not to ${name}` : `${count} ${emails} to ${name} (${address})`) + end;
  const text = say(shorten(contactName, 50), shorten(to, 80));
  if (text.length <= LONGEST) return agentAbout(text, behind);
  // Only the name and the address give way, never the sentences after them.
  const name = shorten(contactName, 40);
  return agentAbout(say(name, shorten(to, LONGEST - say(name, '').length)), behind);
}

/** `sends` marks a button that gives the member's own OK, so an on-screen agent has to ask before it presses it. `about` says what the OK is for. */
export function Action({ go, busy, off, spin, sends, about, onClick, children }: { go?: boolean; busy?: boolean; /** Switched off, without anything going on. */ off?: boolean; spin?: boolean; sends?: boolean; about?: AgentAbout; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" disabled={busy || off} aria-busy={spin && busy ? true : undefined} data-agent-send={sends || undefined} {...about} onClick={onClick} className={go ? PILL_GO : PILL_QUIET}>
    {spin && busy && <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{children}
  </button>;
}

export interface Detail { name: string; value: string }
/** Who gets it, from whom and where it really goes. One column on a phone. */
export function Details({ rows }: { rows: Detail[] }) {
  return <dl className={`${CARD} grid gap-x-6 gap-y-2 px-3.5 py-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:px-[18px] sm:py-4`}>{rows.map(row => <div key={row.name} className="min-w-0 sm:contents">
    <dt className="text-[#6b655c]">{row.name}</dt><dd className="min-w-0 font-medium text-[#14362a] [overflow-wrap:anywhere]">{row.value}</dd>
  </div>)}</dl>;
}

const BADGE = { good: 'bg-[#e6f1ea] text-[#14362a]', problem: 'bg-[#fbefec] text-[#b42318]', calm: 'bg-[#ece8e0] text-[#14362a]' };
export function StateBadge({ tone = 'calm', children }: { tone?: keyof typeof BADGE; children: React.ReactNode }) {
  return <span className={`max-w-full rounded-full px-2.5 py-0.5 text-[14px] font-semibold ${BADGE[tone]}`}>{children}</span>;
}

export function Progress({ label, at, all }: { label: string; at: number; all: number }) {
  const id = useId();
  return <div className="flex flex-col gap-2">
    <span id={id} className="font-medium text-[#14362a]">{label}</span>
    <progress aria-labelledby={id} value={at} max={all} className="h-1.5 w-full appearance-none overflow-hidden rounded-full bg-[#dfe7e1] [&::-moz-progress-bar]:bg-[#23864f] [&::-webkit-progress-bar]:bg-[#dfe7e1] [&::-webkit-progress-value]:bg-[#23864f]" />
  </div>;
}

/** While something loads: two quiet bars. */
export const Waiting = () => <div aria-busy="true" className={`${CARD} grid gap-3 p-4`}><span aria-hidden className="h-4 w-3/4 rounded-full bg-[#ece8e0]" /><span aria-hidden className="h-4 w-1/2 rounded-full bg-[#ece8e0]" /></div>;
