'use client';
// Allows emails again to a partner who opted out, only after the partner's written request is shown.
// The member does this. The dialog and its backdrop carry data-agent-private, so an on-screen agent cannot read or press them.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { PILL, PILL_GO, PILL_QUIET } from '../../ai-team/change-card';
import { firstNameOf, pastDay } from '../../ai-team/followups/words';
import { findRequests, readRequest, saveRequest, type OpenedEmail, type Requests } from './requests';
import { APPROVED, OPEN } from './words';

export interface AllowAgainDialogProps {
  contactId: string;
  open: boolean;
  /** "Keep blocked", Escape and "OK". */
  onClose: () => void;
  /** The server answered allowed: true. The dialog stays open on its last screen until onClose. */
  onAllowed: () => void;
}

/** Everything read or typed is dropped when the dialog closes, because the flow is unmounted with it. */
export function AllowAgainDialog(props: AllowAgainDialogProps) {
  return props.open ? <Flow key={props.contactId} {...props} /> : null;
}

type Step = 'loading' | 'notLoaded' | 'refused' | 'ask' | 'found' | 'email' | 'add' | 'done';

const TITLE = 'font-display text-[24px] font-medium leading-tight tracking-[-0.02em] text-[#14362a] [overflow-wrap:anywhere] focus:outline-none';
const ACTIONS = 'mt-1 flex flex-col gap-2 sm:flex-row sm:flex-wrap';
const GO = `${PILL_GO} aria-disabled:opacity-60`;
const QUIET = `${PILL_QUIET} aria-disabled:opacity-60`;
const WAIT = `${PILL} cursor-not-allowed border-[#e9e6df] bg-[#e9e6df] font-semibold text-[#5b564e]`;
const FIELD = 'w-full rounded-xl bg-white px-3.5 py-2.5 text-[16px] focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794]';
const edge = (bad: boolean) => (bad ? 'border-2 border-[#a32a1e]' : 'border border-[#6b7a73]');

const pad = (n: number) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

function Flow({ contactId, onClose, onAllowed }: AllowAgainDialogProps) {
  const [step, setStep] = useState<Step>('loading');
  const [info, setInfo] = useState<Requests | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState<'read' | 'save' | null>(null);
  const [picked, setPicked] = useState('');
  const [tickets, setTickets] = useState<Record<string, string>>({});
  const [email, setEmail] = useState<OpenedEmail | null>(null);
  const [text, setText] = useState(''), [date, setDate] = useState('');
  const [wrong, setWrong] = useState<{ text?: string; date?: string }>({});
  const working = useRef(false), told = useRef(false);
  const keepRef = useRef<HTMLButtonElement>(null), okRef = useRef<HTMLButtonElement>(null), titleRef = useRef<HTMLHeadingElement>(null);
  const why = useId(), textId = useId(), dateId = useId();

  const done = () => {
    setEmail(null); setTickets({}); setText(''); setDate(''); setProblem(''); setStep('done');
    if (!told.current) { told.current = true; onAllowed(); }
  };

  /** `again` = the list on screen turned out to be old, so the member stays past the first question. */
  const load = async (again?: string) => {
    setProblem(''); setStep('loading');
    const answer = await findRequests(contactId, OPEN.notLoaded);
    if (!answer.ok) { setProblem(answer.error); setStep('notLoaded'); return; }
    const found = answer.data;
    setInfo(found); setTickets({}); setPicked('');
    if (found.allowed) return done();
    if (found.blockedForEveryone || !found.optedOutAt) {
      setProblem(found.blockedForEveryone ? OPEN.forEveryone : OPEN.notBlocked(firstNameOf(found.partner.name))); setStep('refused'); return;
    }
    if (again === undefined) { setStep('ask'); return; }
    setProblem(again); setStep(found.emails.length ? 'found' : 'add');
  };
  useEffect(() => { void load(); }, []);

  const focusStart = () => (step === 'done' ? okRef : step === 'email' ? titleRef : keepRef).current?.focus();
  useEffect(() => { focusStart(); }, [step]);

  const first = info ? firstNameOf(info.partner.name) : '';
  const day = info?.optedOutAt ? pastDay(info.optedOutAt) : '';
  const emails = info?.emails ?? [];
  const current = emails.find(e => e.id === picked) ?? emails[0];
  const read = current ? Boolean(tickets[current.id]) : false;

  // While a save is on its way, closing would look like "nothing was saved", which may not be true.
  const keep = () => { if (busy !== 'save') onClose(); };

  const open = async (id: string) => {
    if (working.current) return;
    working.current = true; setBusy('read'); setProblem('');
    const answer = await readRequest(contactId, id, OPEN.notOpened);
    working.current = false; setBusy(null);
    if (answer.ok) {
      setPicked(id); setTickets(old => ({ ...old, [id]: answer.data.ticket })); setEmail(answer.data.email); setStep('email');
    } else if (answer.code === 'not_found') await load(answer.error);
    else setProblem(answer.error);
  };

  const save = async (body: object) => {
    if (working.current) return;
    working.current = true; setBusy('save'); setProblem(''); setWrong({});
    const failed = APPROVED.notSaved(first);
    const answer = await saveRequest({ contactId, ...body }, failed);
    working.current = false; setBusy(null);
    if (answer.ok) { if (answer.data.allowed === true) done(); else setProblem(failed); return; }
    const { code, error } = answer;
    if (code === 'text_missing' || code === 'text_too_long') setWrong({ text: error });
    else if (code === 'date_missing' || code === 'date_in_future' || code === 'date_too_early') setWrong({ date: error });
    else if (code === 'blocked_for_everyone' || code === 'not_blocked') { setProblem(error); setStep('refused'); }
    else if (code === 'not_found') await load(error);
    else {
      // The proof that the email was opened is too old: it has to be read again.
      if (code === 'not_opened') setTickets({});
      setProblem(error);
    }
  };

  const allowFound = () => { if (current && read) void save({ replyId: current.id, ticket: tickets[current.id] }); };
  const allowTyped = () => {
    const missing = { text: text.trim() ? undefined : APPROVED.noText(first), date: !date ? APPROVED.noDate(first) : date > today() ? APPROVED.future : undefined };
    setProblem(''); setWrong(missing);
    if (!missing.text && !missing.date) void save({ text: text.trim(), date, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  };

  const keepButton = (className = QUIET) => <button ref={keepRef} data-focus="keep" type="button" aria-disabled={busy === 'save' || undefined} onClick={keep} className={className}>{APPROVED.keep}</button>;
  const heading = (title: string) => <Dialog.Title ref={titleRef} data-focus="title" tabIndex={-1} className={TITLE}>{title}</Dialog.Title>;
  const says = (children: ReactNode) => <Dialog.Description className="[overflow-wrap:anywhere]">{children}</Dialog.Description>;
  const problemBox = problem && step !== 'refused' && <p role="alert" className="rounded-2xl border border-[#f2d9d3] bg-[#fbefec] px-4 py-3 text-[#b42318]">{problem}</p>;
  const card = (item: Requests['emails'][number]) => <div key={item.id} className="flex items-center gap-3 rounded-2xl border border-[#e7e1d6] py-2 pl-4 pr-2">
    <p className="min-w-0 flex-1 [overflow-wrap:anywhere]"><strong className="font-bold">{APPROVED.emailFrom(item.from)}</strong><span className="block text-[14px] text-[#6b655c]">{pastDay(item.receivedAt)}</span></p>
    <button type="button" aria-disabled={busy !== null || undefined} onClick={() => void open(item.id)} className={QUIET}>{tickets[item.id] ? APPROVED.readAgain : APPROVED.read}</button>
  </div>;

  let body: ReactNode = null;
  if (step === 'loading' || step === 'notLoaded' || step === 'refused') {
    body = <>
      {heading(APPROVED.askTitle)}
      {says(step === 'loading' ? OPEN.loading : problem)}
      <div className={ACTIONS}>
        {keepButton(GO)}
        {step === 'notLoaded' && <button type="button" onClick={() => void load()} className={QUIET}>{OPEN.tryAgain}</button>}
      </div>
    </>;
  } else if (step === 'ask') {
    body = <>
      {heading(APPROVED.askTitle)}
      {says(APPROVED.ask(first, day))}
      <div className={ACTIONS}>
        {keepButton(GO)}
        <button type="button" onClick={() => setStep(emails.length ? 'found' : 'add')} className={QUIET}>{APPROVED.asked(first)}</button>
      </div>
    </>;
  } else if (step === 'found' && current) {
    body = <>
      {heading(APPROVED.foundTitle(first))}
      {says(<span id={why}>{APPROVED.found(first, day)}</span>)}
      {card(current)}
      <button type="button" onClick={() => { setProblem(''); setStep('add'); }} className="min-h-[44px] self-start text-[15px] font-medium text-[#1c6d41] underline focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794]">{APPROVED.different}</button>
      {problemBox}
      <div className={ACTIONS}>
        {/* Not "disabled": a keyboard can still reach it, and a screen reader hears why it is not available. */}
        <button type="button" aria-disabled={!read || busy !== null || undefined} aria-describedby={read ? undefined : why} aria-busy={busy === 'save' || undefined} onClick={allowFound} className={read ? GO : WAIT}>{APPROVED.yes}</button>
        {keepButton()}
      </div>
    </>;
  } else if (step === 'email' && email) {
    body = <>
      {heading(APPROVED.emailFrom(email.from))}
      {says(<>{pastDay(email.receivedAt)} · {email.fromEmail}</>)}
      <div className="rounded-2xl border border-[#e7e1d6] px-4 py-3 [overflow-wrap:anywhere]">
        {email.subject && <p className="mb-2 font-bold">{email.subject}</p>}
        <p className="whitespace-pre-wrap">{email.text}</p>
      </div>
      <div className={ACTIONS}>
        <button type="button" onClick={() => { setEmail(null); setStep('found'); }} className={QUIET}>{APPROVED.close}</button>
        {keepButton()}
      </div>
    </>;
  } else if (step === 'add') {
    // Emails older than the newest one are offered here.
    const others = emails.filter(e => e.id !== current?.id);
    body = <>
      {heading(APPROVED.addTitle(first))}
      {others.map(card)}
      <div>
        <label htmlFor={textId} className="mb-1.5 block font-medium">{APPROVED.what(first)}</label>
        <textarea id={textId} rows={3} maxLength={4000} value={text} readOnly={busy === 'save'} aria-invalid={wrong.text ? true : undefined} aria-describedby={wrong.text ? `${textId}-hint ${textId}-error` : `${textId}-hint`} onChange={event => setText(event.target.value)} className={`${FIELD} min-h-[96px] ${edge(!!wrong.text)}`} />
        <p id={`${textId}-hint`} className="mt-1.5 text-[14px] text-[#6b655c]">{APPROVED.onlyRequest}</p>
        {wrong.text && <p id={`${textId}-error`} role="alert" className="mt-1.5 text-[14px] font-medium text-[#a32a1e]">{wrong.text}</p>}
      </div>
      <div>
        <label htmlFor={dateId} className="mb-1.5 block font-medium">{APPROVED.when(first)}</label>
        <input id={dateId} type="date" max={today()} value={date} readOnly={busy === 'save'} aria-invalid={wrong.date ? true : undefined} aria-describedby={wrong.date ? `${dateId}-error` : undefined} onChange={event => setDate(event.target.value)} className={`${FIELD} min-h-[48px] max-w-[220px] ${edge(!!wrong.date)}`} />
        {wrong.date && <p id={`${dateId}-error`} role="alert" className="mt-1.5 text-[14px] font-medium text-[#a32a1e]">{wrong.date}</p>}
      </div>
      {problemBox}
      <div className={ACTIONS}>
        <button type="button" aria-disabled={busy !== null || undefined} aria-busy={busy === 'save' || undefined} onClick={allowTyped} className={GO}>{APPROVED.allow}</button>
        {keepButton()}
      </div>
    </>;
  } else if (step === 'done') {
    body = <>
      <div role="status" className="flex flex-col gap-2.5">
        {heading(APPROVED.doneTitle(first))}
        {says(APPROVED.done)}
      </div>
      <div className={ACTIONS}><button ref={okRef} data-focus="ok" type="button" onClick={onClose} className={GO}>{APPROVED.ok}</button></div>
    </>;
  }
  // The first screens ask a question that changes nothing by itself, so they are announced as alerts.
  const alertDialog = step === 'loading' || step === 'notLoaded' || step === 'refused' || step === 'ask';

  return <Dialog.Root open onOpenChange={next => { if (!next) keep(); }}>
    <Dialog.Portal>
      <Dialog.Overlay data-agent-private className="fixed inset-0 z-[80] bg-[#14362a]/55" />
      <Dialog.Content
        data-agent-private
        role={alertDialog ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        {...(step === 'add' ? { 'aria-describedby': undefined } : {})}
        onOpenAutoFocus={event => { event.preventDefault(); focusStart(); }}
        // A click beside the dialog is not an answer.
        onInteractOutside={event => event.preventDefault()}
        className="fixed left-1/2 top-1/2 z-[80] flex max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[460px] -translate-x-1/2 -translate-y-1/2 flex-col gap-3.5 overflow-y-auto rounded-[20px] bg-white p-5 text-[16px] leading-normal text-[#2b2824] sm:p-6"
      >
        {body}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
