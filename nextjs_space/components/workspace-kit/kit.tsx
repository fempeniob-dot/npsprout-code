'use client';
// The pieces Content Studio (Revi) and the Inbox (Ava) share, so both read as one app.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowLeft, ChevronDown, ChevronLeft, Menu, Send } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { AgentAvatar, useAiTeam } from '@/components/ai-team/primitives';
import { ModeSwitch, OkPill, type WorkMode } from '@/components/ai-team/mode-switch';
import { STATUS_LABEL, agentAtWork, type AiAgent } from '@/lib/ai-team/agents';
import s from './kit.module.css';

export { s as kit };
const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

interface BtnProps { onClick: () => void; go?: boolean; bad?: boolean; wait?: boolean; busy?: boolean; disabled?: boolean; sends?: boolean; private?: boolean; children: ReactNode }
/** `wait` looks switched off but can still be pressed, so it can say what is missing. `sends` keeps on-screen agents from pressing it. */
export function Btn({ onClick, go, bad, wait, busy, disabled, sends, private: hidden, children }: BtnProps) {
  return <button type="button" disabled={busy || disabled} aria-disabled={wait || undefined} aria-busy={busy || undefined} onClick={onClick} {...(sends ? { 'data-agent-send': true } : {})} {...(hidden ? { 'data-agent-private': true } : {})}
    className={cx(s.b, go && s.go, bad && s.bad, wait && s.wait)}>{children}</button>;
}
export function BtnLink({ href, go, children }: { href: string; go?: boolean; children: ReactNode }) {
  return <Link href={href} className={cx(s.b, go && s.go)}>{children}</Link>;
}
export function Text({ onClick, narrow, children }: { onClick: () => void; narrow?: boolean; children: ReactNode }) {
  return <button type="button" onClick={onClick} className={cx(s.l, narrow && s.narrow)}>{children}</button>;
}

interface MenuChoice { label: string; onClick?: () => void; href?: string }
export type MenuItem = MenuChoice | '' | false | null | undefined;
/** Rare actions live here, so the action bar keeps one clear next step. */
export function More({ items, about }: { items: MenuItem[]; /** Tells two menus on one screen apart for a screen reader. */ about?: string }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (event: Event) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('click', out); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('click', out); document.removeEventListener('keydown', key); };
  }, [open]);
  const shown = items.filter(Boolean) as MenuChoice[];
  if (!shown.length) return null;
  return <div ref={box} className={s.menu}>
    <button ref={trigger} type="button" aria-label={about ? `More: ${about}` : undefined} aria-expanded={open} onClick={() => setOpen(value => !value)} className={s.l}>More<ChevronDown aria-hidden size={20} /></button>
    {open && <div>{shown.map(item => item.href
      ? <Link key={item.label} href={item.href}>{item.label}</Link>
      : <button key={item.label} type="button" onClick={() => { setOpen(false); item.onClick?.(); }}>{item.label}</button>)}</div>}
  </div>;
}

export function Popup({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <Dialog.Root open onOpenChange={value => { if (!value) onClose(); }}><Dialog.Portal>
    <Dialog.Overlay className={s.shade} />
    <Dialog.Content aria-describedby={undefined} className={cx(s.vars, s.dlg)}><Dialog.Title asChild><h2>{title}</h2></Dialog.Title>{children}</Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}

export function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return <div><label className={s.f} htmlFor={id}>{label}</label>{children}{error ? <p role="alert" className={cx(s.hint, s.err)}>{error}</p> : hint && <p className={s.hint}>{hint}</p>}</div>;
}

/** The title of a panel. It is read aloud and takes the focus when the panel changes. */
export function Head({ title, sub }: { title: string; sub?: ReactNode }) {
  return <div role="status"><h1 tabIndex={-1}>{title}</h1>{sub && <p className={s.sub}>{sub}</p>}</div>;
}

export function Crumb({ back, onBack, always, talk, agent, children }: { back?: string; onBack?: () => void; always?: boolean; talk?: () => void; agent: string; children?: ReactNode }) {
  return <div className={s.crumb}>
    {back && onBack ? <BackLink always={always} onClick={onBack}>{back}</BackLink> : <span />}
    <span className={s.right}>{talk && <Text narrow onClick={talk}>Ask {agent}</Text>}{children}</span>
  </div>;
}
const BackLink = ({ always, onClick, children }: { always?: boolean; onClick: () => void; children: ReactNode }) => <Text narrow={!always} onClick={onClick}><ChevronLeft aria-hidden size={20} />{children}</Text>;

/** One work panel: what it is about, then a bar with the next step. `at` moves the view to the top and the focus to the title. */
export function Panel({ label, at, body, bar }: { label: string; at: string; body: ReactNode; bar?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (box.current) { box.current.scrollTop = 0; box.current.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true }); }
  }, [at]);
  return <section aria-label={label} className={cx(s.pane, s.panel)}><div ref={box} className={s.scroll}><div className={s.col}>{body}</div></div>{bar ? <div className={s.bar}><div>{bar}</div></div> : <span />}</section>;
}
/** `phoneBar` is for a bar the work panel already shows. A phone shows the list alone, so only there it is needed twice. */
export function ListPane({ label, body, bar, phoneBar }: { label: string; body: ReactNode; bar?: ReactNode; phoneBar?: boolean }) {
  return <section aria-label={label} className={cx(s.pane, s.list)}><div className={s.scroll}>{body}</div>{bar ? <div className={cx(s.bar, phoneBar && s.phoneBar)}><div className={s.acts}>{bar}</div></div> : <span />}</section>;
}
export const Acts = ({ center, children }: { center?: boolean; children: ReactNode }) => <div className={cx(s.acts, center && s.center)}>{children}</div>;
export const Middle = ({ title, sub }: { title: string; sub: ReactNode }) => <div className={s.empty}><Head title={title} sub={sub} /></div>;

export interface Said { me?: boolean; text: string }
export function Chat({ agent, lines, placeholder, busy, onSay }: { agent: string; lines: Said[]; placeholder: string; busy?: boolean; onSay: (text: string) => void }) {
  const [text, setText] = useState(''), end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (end.current) end.current.scrollTop = end.current.scrollHeight; }, [lines.length, busy]);
  const send = (event: FormEvent) => { event.preventDefault(); const value = text.trim(); if (!value || busy) return; setText(''); onSay(value); };
  return <section aria-label={`Conversation with ${agent}`} className={cx(s.pane, s.chat)}>
    <div ref={end} className={s.scroll} aria-live="polite">{lines.map((line, i) => <div key={i} className={cx(s.msg, line.me ? s.fromMe : s.fromAgent)}>{line.text}</div>)}{busy && <div className={cx(s.msg, s.fromAgent)}><span className={s.spin} aria-label="Working on it" /></div>}</div>
    <div className={s.bar}><form className={s.ask} onSubmit={send}>
      <input className={s.in} aria-label={`Message ${agent}`} autoComplete="off" maxLength={1000} placeholder={placeholder} value={text} onChange={event => setText(event.target.value)} />
      <button type="submit" className={s.round} aria-label={`Send to ${agent}`}><Send aria-hidden size={20} /></button>
    </form></div>
  </section>;
}

const WHERE: Partial<Record<AiAgent['id'], string>> = { sage: '/agents?agent=sage', webster: '/my-website', maildred: '/agents?agent=maildred', ava: '/inbox?view=agents' };
/** The same team as on the Agents page. The agent whose work this is stays selected; the others open their own page. */
function Rail({ current, status }: { current: 'ava' | 'revi'; status: string }) {
  const { statusOf } = useAiTeam(true, 20000);
  return <nav aria-label="Your team" className={s.rail}>{(['sage', 'webster', 'maildred', 'ava', 'revi', 'desi'] as const).map(id => {
    const agent = agentAtWork(id), href = WHERE[id];
    const inside = (note: string, dim = false) => <><AgentAvatar agent={agent} size={44} dim={dim} />{agent.name}<small>{note}</small></>;
    if (id === current) return <span key={id} className={s.ag} aria-current="page">{inside(status)}</span>;
    if (href) return <Link key={id} href={href} className={s.ag}>{inside(id === 'sage' ? 'Team lead' : id === 'ava' ? 'Inbox' : STATUS_LABEL[statusOf(id)])}</Link>;
    return <span key={id} className={cx(s.ag, s.agOff)}>{inside('Coming soon', true)}</span>;
  })}</nav>;
}

export interface WorkspaceProps {
  name: string; mode: WorkMode; agentId: 'ava' | 'revi'; status: string;
  /** Agents mode on a small screen shows the conversation or the work, never both. */
  talking: boolean; onTalk: (value: boolean) => void;
  /** Manual mode on a small screen shows the list or the panel. */
  open: boolean;
  chat: ReactNode; list: ReactNode; panel: ReactNode;
  homes: Record<WorkMode, string>;
  /** A page inside the Admin Hub cannot open the member menu, so it gets a way back. */
  back?: { href: string; label: string };
  coach?: string;
}
export function Workspace({ name, mode, agentId, status, talking, onTalk, open, chat, list, panel, homes, back, coach }: WorkspaceProps) {
  const agents = mode === 'agents', agent = agentAtWork(agentId);
  return <div data-workspace={agentId} data-mode={mode} data-coach={coach} className={cx(s.vars, s.ws, agents ? s.full : s.boxed)}>
    <div className={s.frame}>
      {agents || back ? <header className={s.top}>
        {back ? <Link href={back.href} aria-label={back.label} className={s.round}><ArrowLeft aria-hidden size={20} /></Link>
          : <button type="button" aria-label="Open menu" className={s.round} onClick={() => window.dispatchEvent(new Event('np:open-menu'))}><Menu aria-hidden size={20} /></button>}
        {agents && <Link href="/agents" aria-label="NP Sprout" className={s.logo}><BrandLogo className="h-7 w-auto" /></Link>}
        <ModeSwitch mode={mode} homes={homes} />
        <span className={s.sp} />
        {agents && <button type="button" className={s.pick} aria-label={talking ? `Back to ${name}` : `Ask ${agent.name}`} onClick={() => onTalk(!talking)}>{talking ? name : <><AgentAvatar agent={agent} size={30} />{agent.name}<ChevronDown aria-hidden size={18} /></>}</button>}
        {/* The counter covers what agents want to send or change. Drafts in Content Studio are not in it, so a 0 would be wrong there. */}
        {agents && agentId !== 'revi' && <span className={s.okPill}><OkPill /></span>}
      </header> : <span />}
      <div className={cx(s.work, agents ? s.agents : s.manual, agents && talking && s.talk, !agents && open && s.open)}>
        {agents ? <><Rail current={agentId} status={status} />{chat}</> : list}{panel}
      </div>
    </div>
  </div>;
}
