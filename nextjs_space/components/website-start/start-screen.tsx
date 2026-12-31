'use client';
// Starting a first website: a look, one sentence, up to three questions, then Webster makes the draft.
// Only what the server says is shown as happening. The choice is kept there, so leaving the page loses nothing.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { LINK, PILL_GO, PILL_QUIET } from '@/components/ai-team/change-card';
import { DESIGN_STYLES, fontUrl, styleTokens, type DesignStyle } from '@/lib/visual-builder/design-styles';
import { START } from '@/lib/website-start/screen-words';
import { START_STEPS, type ActionAnswer, type StartAnswer, type StartChoice, type StartInfo, type StartStep, type WorkspaceAction } from '@/lib/website-workspace/contract';

const HEAD = 'font-display text-[24px] font-medium leading-tight tracking-[-0.02em] text-[#14362a] focus:outline-none lg:text-[28px]';
const FIELD = 'w-full rounded-[12px] border border-[#6b7a73] bg-white px-3.5 py-2.5 text-[16px] text-[#2b2824] focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794]';
const TAG = 'inline-block rounded-full bg-[#e6f1ea] px-2.5 py-0.5 text-[13px] font-medium text-[#1c6d41]';
const CHOSEN = 'border-[#23864f] outline outline-[3px] outline-[#23864f]', OPEN = 'border-[#6b7a73]';
/** The keyboard focus stays visible on a card that is already chosen. */
const FOCUS = 'focus-within:ring-[3px] focus-within:ring-[#7db794] focus-within:ring-offset-4';

const FONTS = fontUrl(DESIGN_STYLES.map(style => style.tokens['heading-font']).join());
const styles = new Map(DESIGN_STYLES.map(style => [style.id, style]));

async function send(action: WorkspaceAction): Promise<ActionAnswer | null> {
  try {
    const response = await fetch('/api/website-workspace', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action) });
    return await response.json();
  } catch { return null; }
}

/** A small picture of a look in its own colors and letters. It is not a screenshot. */
function Thumb({ style }: { style: DesignStyle }) {
  const t = styleTokens(style), dot = 'absolute rounded-full';
  return <span aria-hidden className="relative block min-h-[112px] w-[124px] shrink-0 overflow-hidden p-3 lg:h-[132px] lg:w-auto lg:p-3.5" style={{ background: t.wash, color: t.text }}>
    <span className={dot} style={{ width: 74, height: 74, right: -18, bottom: -22, background: t['art-a'] }} />
    <span className={dot} style={{ width: 40, height: 40, right: 34, bottom: -14, background: t['art-b'] }} />
    <span className={dot} style={{ width: 22, height: 22, right: 14, bottom: 44, background: t['art-c'] }} />
    <span className="relative block max-w-[100px] text-[15px] leading-[1.15] lg:max-w-[120px] lg:text-[18px]" style={{ fontFamily: t['heading-font'], fontWeight: 600 }}>{START.sample}</span>
    <span className="relative mt-2.5 block h-4 w-[52px]" style={{ background: t.primary, borderRadius: t['button-radius'] }} />
  </span>;
}

function Looks({ ids, chosen, best, onChoose }: { ids: string[]; chosen: string; best: string; onChoose: (id: string) => void }) {
  return <div role="radiogroup" aria-label={START.looks} className="grid gap-3 lg:grid-cols-3">
    {ids.flatMap(id => styles.get(id) || []).map(style => <label key={style.id} className={`flex cursor-pointer overflow-hidden rounded-[20px] border bg-white lg:flex-col ${FOCUS} ${chosen === style.id ? CHOSEN : OPEN}`}>
      <input type="radio" name="look" value={style.id} checked={chosen === style.id} onChange={() => onChoose(style.id)} className="sr-only" />
      <Thumb style={style} />
      <span className="block px-3 py-2.5 lg:px-3.5 lg:pb-3.5 lg:pt-3"><span className="block font-medium text-[#14362a]">{style.name}</span>
        <span className="mt-0.5 block text-[14px] text-[#6b655c]">{style.fits.charAt(0).toUpperCase() + style.fits.slice(1)}</span>
        {best === style.id && <span className={`${TAG} mt-2`}>{START.fits}</span>}</span>
    </label>)}
  </div>;
}

type Phase = { name: 'auto' | 'look' | 'all' | 'goal' | 'failed' } | { name: 'question'; index: number };
const wide = 'mx-auto flex min-h-full w-full max-w-[760px] flex-col gap-3.5 lg:gap-[18px]', narrow = wide.replace('760', '600');
/** On a phone the buttons stay in reach while the list scrolls. */
const Buttons = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center gap-2 max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:mt-auto max-lg:bg-[#f2f6f2] max-lg:pb-4 max-lg:pt-3">{children}</div>;

export default function StartScreen({ info, onChanged, focusOnMount = false }: { info: StartInfo; onChanged: () => Promise<unknown> | void; focusOnMount?: boolean }) {
  const [phase, setPhase] = useState<Phase>({ name: 'auto' }), [busy, setBusy] = useState<'start' | 'stop' | ''>('');
  const [look, setLook] = useState(info.kept?.look || (info.fits ? info.looks[0] : '')), [goal, setGoal] = useState(info.kept?.goal || '');
  const [answers, setAnswers] = useState<StartAnswer[]>(info.kept?.answers || []);
  const heading = useRef<HTMLHeadingElement>(null), entered = useRef(false), questions = info.questions, making = !!info.making;

  const shown = making ? 'making' : !info.enough ? 'noinfo' : phase.name === 'auto' ? (info.ended || 'look') : phase.name === 'question' ? `question-${phase.index}` : phase.name;
  useEffect(() => { if (entered.current || focusOnMount) heading.current?.focus(); entered.current = true; }, [shown, focusOnMount]);
  useEffect(() => {
    if (!making) { setBusy(old => (old === 'stop' ? '' : old)); return; }
    // From here on the server says how it stands, also when it ends.
    setPhase({ name: 'auto' }); setBusy('');
    const timer = window.setInterval(() => void onChanged(), 2500);
    return () => window.clearInterval(timer);
  }, [making]);

  const answer = (id: string) => answers.find(item => item.id === id);
  const put = (next: StartAnswer) => setAnswers(list => [...list.filter(item => item.id !== next.id), next]);
  const make = async (choice: StartChoice) => {
    if (busy) return;
    setBusy('start');
    const result = await send({ action: 'start', choice });
    await onChanged();
    // Without an answer it may have started all the same. If so, the page now says that it is being made.
    setBusy('');
    if (!result?.ok) setPhase({ name: 'failed' });
  };
  const all = (list = answers, wish = goal): StartChoice => ({ look, ...(wish.trim() ? { goal: wish.trim() } : {}), answers: list.filter(item => questions.some(question => question.id === item.id)).map(item => (item.text?.trim() ? { id: item.id, text: item.text.trim() } : { id: item.id, ...(item.option ? { option: item.option } : {}) })) });
  const after = (index: number, choice: StartChoice) => { if (index < questions.length) setPhase({ name: 'question', index }); else void make(choice); };
  const stop = async () => { setBusy('stop'); const result = await send({ action: 'stop' }); await onChanged(); if (!result?.ok) setBusy(''); };

  const spin = <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />;
  const title = (text: string, id?: string) => <h1 ref={heading} id={id} tabIndex={-1} className={HEAD}>{text}</h1>;
  const go = (label: string, press: () => void, ready = true) => <button type="button" disabled={!ready || !!busy} onClick={press} className={`${PILL_GO} disabled:!border-[#e9e6df] disabled:!bg-[#e9e6df] disabled:!text-[#5b564e]`}>{busy === 'start' && spin}{busy === 'start' ? START.starting : label}</button>;
  const quiet = (label: string, press: () => void) => <button type="button" disabled={!!busy} onClick={press} className={PILL_QUIET}>{label}</button>;
  const skip = (press: () => void) => <button type="button" disabled={!!busy} onClick={press} className={`${LINK} !px-2`}>{START.skip}</button>;
  const box = (heads: string, more: ReactNode, buttons: ReactNode, bad = false) => <div className={narrow}><div role={bad ? 'alert' : 'status'} className={`grid gap-4 rounded-[20px] border p-[18px] lg:p-[22px] ${bad ? 'border-[#f2d9d3] bg-[#fbefec]' : 'border-[#e7e1d6] bg-white'}`}>
    <h1 ref={heading} tabIndex={-1} className={`${HEAD} ${bad ? '!text-[#b42318]' : ''}`}>{heads}</h1>{more}<div className="flex flex-wrap items-center gap-2">{buttons}</div></div></div>;

  if (making) {
    const at = START_STEPS.indexOf(info.making!.step);
    const names: Record<StartStep, string> = { reading: at > 0 ? START.read : START.reading, writing: START.writing, checking: START.checking };
    return box(START.making, <>
      <ul className="grid gap-3">{START_STEPS.map((step, index) => <li key={step} className="flex items-center gap-2.5">
        {index < at ? <Check aria-hidden className="h-5 w-5 shrink-0 text-[#1c6d41]" /> : index === at ? <Loader2 aria-hidden className="h-5 w-5 shrink-0 animate-spin text-[#23864f] motion-reduce:animate-none" /> : <span aria-hidden className="h-5 w-5 shrink-0 rounded-full border-2 border-[#6b7a73]" />}
        <span><span className="sr-only">{index < at ? START.done : index === at ? START.now : ''}</span>{names[step]}</span></li>)}</ul>
      <p>{START.leave}</p></>, <button type="button" disabled={busy === 'stop'} onClick={() => void stop()} className={PILL_QUIET}>{busy === 'stop' ? START.stopping : START.stop}</button>);
  }
  if (!info.enough) return box(START.noInfo, <p>{START.noInfoMore}</p>, <a href="/practice-info" className={PILL_GO}>{START.addInfo}</a>);
  if (shown === 'stopped') return box(START.stopped, <p>{START.stoppedMore}</p>, <>{look && go(START.make, () => void make(all()))}{quiet(START.change, () => setPhase({ name: 'look' }))}</>);
  if (shown === 'failed') return box(START.failed, <p>{START.failedMore}</p>, <>{look && go(START.again, () => void make(all()))}{quiet(START.help, () => window.dispatchEvent(new CustomEvent('np:open-support')))}</>, true);

  if (shown === 'goal') {
    const next = questions.length ? START.next : START.make;
    return <div className={narrow}>{title(START.goal)}
      <div><label htmlFor="start-goal" className="mb-1.5 block font-medium">{START.goalLabel}</label><textarea id="start-goal" rows={3} maxLength={500} value={goal} placeholder={START.goalExample} aria-describedby="start-goal-more" onChange={event => setGoal(event.target.value)} className={`${FIELD} min-h-[84px]`} /><p id="start-goal-more" className="mt-1.5 text-[14px] text-[#6b655c]">{START.noPatients}</p></div>
      <Buttons>{go(next, () => after(0, all()), !!goal.trim())}{quiet(START.back, () => setPhase({ name: 'look' }))}{skip(() => { setGoal(''); after(0, all(answers, '')); })}</Buttons></div>;
  }
  if (phase.name === 'question' && questions[phase.index]) {
    const { index } = phase, question = questions[index], given = answer(question.id), typed = given?.text || '';
    return <div className={narrow}><div>{questions.length > 1 && <p className="mb-1 text-[14px] text-[#6b655c]">{START.question(index + 1, questions.length)}</p>}{title(question.ask, 'start-question')}</div>
      <div role="radiogroup" aria-labelledby="start-question" className="grid gap-2">{question.options.map((option, place) => {
        const on = !typed.trim() && given?.option === option.id;
        return <label key={option.id} className={`flex min-h-[52px] cursor-pointer items-center justify-between gap-2 rounded-[14px] border px-4 py-2.5 font-medium text-[#14362a] ${FOCUS} ${on ? `${CHOSEN} bg-[#e6f1ea]` : `${OPEN} bg-white`}`}>
          <input type="radio" name={question.id} value={option.id} checked={on} onChange={() => put({ id: question.id, option: option.id })} className="sr-only" /><span>{option.label}</span>{!place && <span className={`${TAG} shrink-0 ${on ? '!bg-white' : ''}`}>{START.recommended}</span>}
        </label>; })}</div>
      <div><label htmlFor="start-own" className="mb-1.5 block font-medium">{START.own}</label><input id="start-own" type="text" maxLength={300} value={typed} onChange={event => put({ id: question.id, text: event.target.value })} className={`${FIELD} min-h-[48px]`} /></div>
      <Buttons>{go(index + 1 < questions.length ? START.next : START.make, () => after(index + 1, all()), !!typed.trim() || !!given?.option)}
        {quiet(START.back, () => setPhase(index ? { name: 'question', index: index - 1 } : { name: 'goal' }))}
        {skip(() => { const rest = answers.filter(item => item.id !== question.id); setAnswers(rest); after(index + 1, all(rest)); })}</Buttons></div>;
  }

  const best = info.fits ? info.looks[0] : '', top = info.looks.slice(0, 3), every = shown === 'all';
  const ids = every ? info.looks : look && !top.includes(look) ? [look, ...top.slice(0, 2)] : top;
  return <div className={wide}>{FONTS && <link rel="stylesheet" href={FONTS} />}
    {title(every ? START.all : START.title)}<p className="max-w-[60ch]">{every ? START.allLead : START.lead}</p>
    <Looks ids={ids} chosen={look} best={best} onChoose={setLook} />
    <Buttons>{go(START.next, () => setPhase({ name: 'goal' }), !!look)}{quiet(every ? START.back : START.seeAll(info.looks.length), () => setPhase({ name: every ? 'look' : 'all' }))}</Buttons></div>;
}
