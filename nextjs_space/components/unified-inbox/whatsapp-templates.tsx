'use client';
// The WhatsApp template screen: choose an approved template, fill in its blanks, read the finished message, send it.
// Nothing is sent from here without a tap on Send template.
import { useRef, useState, type ReactNode } from 'react';
import { Acts, Btn, Field, Head, kit as s } from '@/components/workspace-kit/kit';
import type { ChannelStatus, WhatsAppTemplateView } from '@/lib/messaging/channel-contracts';
import type { useInbox } from './use-inbox';

/** The server cuts longer words off, so the field does not take them. */
const BLANK_MAX = 200;
/** One line, the way the message is sent: WhatsApp takes no line breaks or long gaps inside a blank. */
const tidy = (words: string | undefined) => (words || '').replace(/\s+/g, ' ').trim();
/** The text with the words in it. A blank that is still empty shows its label. */
export const fillTemplate = (body: string, words: string[] = []) => body.replace(/\{\{(\d+)\}\}/g, (_, n) => tidy(words[Number(n) - 1]) || `[blank ${n}]`);

type Load = { step: 'loading' } | { step: 'list'; templates: WhatsAppTemplateView[]; stale: boolean } | { step: 'error'; error: string } | { step: 'off'; error: string; status?: ChannelStatus };

/** What is on the template screen. It is empty again each time the screen opens, and opening it never sends. */
export function useTemplates(inbox: Pick<ReturnType<typeof useInbox>, 'templates' | 'loadChannels'>) {
  const [load, setLoad] = useState<Load>({ step: 'loading' }), [pick, setPick] = useState(''), [words, setWords] = useState<string[]>([]);
  const [err, setErr] = useState<{ text: string; unsure?: boolean } | null>(null), latest = useRef(0);

  const start = async () => {
    const mine = ++latest.current;
    setLoad({ step: 'loading' }); setPick(''); setWords([]); setErr(null);
    const got = await inbox.templates();
    // Not connected, or it needs attention: the channel list knows which.
    const list = !got.ok && got.status === 409 ? await inbox.loadChannels() : null;
    if (mine !== latest.current) return;
    if (got.ok) setLoad({ step: 'list', templates: Array.isArray(got.data.templates) ? got.data.templates : [], stale: got.data.stale === true });
    else setLoad(got.status === 409 ? { step: 'off', error: got.error, status: list?.ok ? list.data.channels?.find(one => one.kind === 'whatsapp')?.status : undefined } : { step: 'error', error: got.error });
  };
  const chosen = load.step === 'list' ? load.templates.find(one => one.id === pick) || null : null;
  const params = chosen ? Array.from({ length: chosen.paramCount }, (_, i) => tidy(words[i])) : [];
  return {
    load, start, chosen, params, words, err, setErr,
    /** Which opening of the screen this is, so a late answer never lands on another one. */
    turn: () => latest.current,
    /** Another template starts with empty blanks: nothing typed for the earlier one goes along unseen. */
    choose: (id: string) => { if (id === pick) return; setPick(id); setWords([]); setErr(null); },
    write: (at: number, text: string) => { setErr(null); setWords(have => { const next = [...have]; next[at] = text; return next; }); },
    text: chosen ? fillTemplate(chosen.body, params) : '',
    missing: !chosen ? 'Choose a template first.' : params.every(Boolean) ? '' : params.length === 1 ? 'Fill in the blank first.' : 'Fill in every blank first.',
  };
}

export function renderTemplates({ state, name, who, crumb, busy, again, onSend, onBack, onChannel }: {
  state: ReturnType<typeof useTemplates>;
  /** The person's name or number, and how they are named in a sentence. */
  name: string; who: string;
  crumb: ReactNode;
  busy: boolean;
  /** A way to connect WhatsApp again, when that is why it was not sent. */
  again: ReactNode;
  onSend: () => void;
  onBack: () => void;
  onChannel: () => void;
}): { body: ReactNode; bar: ReactNode } {
  const { load, chosen, params, words, err, missing } = state, back = <Btn onClick={onBack}>Back to the message</Btn>;

  if (load.step === 'loading') return { body: <>{crumb}<Head title="Choose a template" /><p role="status" className={`${s.sub} ${s.gap}`}><span className={s.spin} /> Loading your templates…</p></>, bar: <Acts><Btn onClick={onBack}>Cancel</Btn></Acts> };
  if (load.step === 'error') return { body: <>{crumb}<Head title="Your templates did not load" /><p role="alert" className={`${s.err} ${s.gap}`}>{load.error}</p></>, bar: <Acts><Btn go onClick={() => void state.start()}>Try again</Btn>{back}</Acts> };
  if (load.step === 'off') {
    const attention = load.status === 'needs_attention';
    return { body: <>{crumb}<Head title={attention ? 'WhatsApp needs attention' : 'WhatsApp is not connected'} /><p role="alert" className={s.gap}>{load.error}</p></>, bar: <Acts><Btn go onClick={onChannel}>{attention ? 'Connect WhatsApp again' : 'Connect WhatsApp'}</Btn>{back}</Acts> };
  }
  const stale = load.stale && <p className={`${s.hint} mt-3`}>Meta did not answer just now, so this list may be out of date.</p>;
  if (!load.templates.length) return { body: <>{crumb}<Head title="No approved templates yet" sub="Meta approves each WhatsApp template before you can send it." />{stale}</>, bar: <Acts><Btn go onClick={onBack}>Back to the message</Btn></Acts> };

  const samples = load.templates.filter(one => one.sample).length, all = samples === load.templates.length;
  return {
    body: <>
      {crumb}
      <Head title="Choose a template" sub={`To ${name} on WhatsApp.${all ? ' Sample templates.' : ''}`} />
      {stale}
      <fieldset data-sensitive="true" data-agent-private="true" className={`${s.card} min-w-0`}>
        <legend className="sr-only">Approved templates</legend>
        {load.templates.map(one => <div key={one.id}>
          <label className={`${s.att} min-h-[44px]`}>
            <input type="radio" name="wa-template" value={one.id} checked={chosen?.id === one.id} disabled={busy} onChange={() => state.choose(one.id)} />
            <span className="min-w-0 [overflow-wrap:anywhere]"><b className="block font-semibold text-[#2b2824]">{one.title}{one.sample && !all ? ' (sample)' : ''}</b><span lang={one.language.replace('_', '-') || undefined} className="block whitespace-pre-wrap text-[#6b655c]">{fillTemplate(one.body)}</span></span>
          </label>
          {chosen?.id === one.id && params.length > 0 && <div className="mb-6 grid gap-4 pl-9">
            {params.map((_, i) => <Field key={i} id={`wa-blank-${i + 1}`} label={`Blank ${i + 1}`}><input id={`wa-blank-${i + 1}`} type="text" autoComplete="off" className={s.in} maxLength={BLANK_MAX} disabled={busy} aria-describedby="wa-health" value={words[i] || ''} onChange={event => state.write(i, event.target.value)} /></Field>)}
            <p id="wa-health" className={s.hint}>Do not send health details here.</p>
            <section><h2 className="mb-2 font-semibold text-[#14362a]">The message {who} will get</h2><div lang={one.language.replace('_', '-') || undefined} className={`${s.bub} !mt-0 !max-w-full`}>{state.text}</div></section>
          </div>}
        </div>)}
      </fieldset>
    </>,
    bar: <>
      {err && <p role="alert" className={s.say}>{!err.unsure && <><b className={s.err}>This was not sent.</b>{' '}</>}{err.text} Your choice is still here.</p>}
      <Acts>
        {missing ? <button type="button" aria-disabled="true" aria-describedby="wa-missing" data-agent-send="true" className={`${s.b} ${s.wait}`}>Send template</button> : <Btn go sends busy={busy} onClick={onSend}>{err ? 'Try again' : 'Send template'}</Btn>}
        <Btn onClick={onBack}>Cancel</Btn>{again}
      </Acts>
      {missing && <p id="wa-missing" className={s.hint}>{missing}</p>}
    </>,
  };
}
