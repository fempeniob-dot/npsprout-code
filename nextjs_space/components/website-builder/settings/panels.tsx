'use client';
// What opens inside each row of the settings page. Word for word from the approved design.
import { useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Loader2 } from 'lucide-react';
import { PILL, PILL_GO, PILL_QUIET, LINK } from '@/components/ai-team/change-card';
import { SETTINGS } from '@/lib/ai-team/builder-words';
import { SEARCH_DESCRIPTION_MAX, SEARCH_TITLE_MAX, type DomainView, type SettingsView } from '@/lib/website-workspace/contract';
import { Buttons, Field, LONG, MUTED, ROW, Tiles, send } from './parts';

/** `reload` reads the settings again after a save. `close` closes the row and puts the focus back on it. */
type Panel = { settings: SettingsView; reload: () => Promise<void>; close: () => void };

const SETTINGS_URL = '/api/website-workspace/settings', DOMAIN_URL = '/api/website-settings/custom-domain';

/** Copies and says so, or shows the words to select by hand. */
function useCopy() {
  const [said, setSaid] = useState('');
  const copy = async (text: string) => {
    setSaid('');
    try { await navigator.clipboard.writeText(text); setSaid(SETTINGS.linkCopied); } catch { setSaid(SETTINGS.linkNotCopied(text)); }
  };
  return { said, copy };
}
const Said = ({ text }: { text: string }) => <p role="status" className={text ? `${MUTED} ${LONG}` : 'sr-only'}>{text}</p>;

function Done({ title, more, children }: { title: string; more?: string; children: React.ReactNode }) {
  return <>
    <p role="status" className="flex gap-2.5 rounded-[14px] bg-[#e6f1ea] px-3.5 py-3"><Check aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-[#1c6d41]" /><span><b className="font-semibold">{title}</b>{more ? ` ${more}` : ''}</span></p>
    <div className={ROW}>{children}</div>
  </>;
}

export function AddressPanel({ settings, reload, close }: Panel) {
  const [value, setValue] = useState(settings.address.slug), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const [problem, setProblem] = useState<{ text: string; network: boolean } | null>(null);
  const save = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setProblem(null);
    const { ok, data } = await send(SETTINGS_URL, 'PATCH', { address: value.trim() });
    if (ok) { await reload(); setDone(true); }
    else setProblem({ text: data?.error || SETTINGS.addressNotSaved, network: !data });
    setBusy(false);
  };
  if (done) return <Done title={SETTINGS.addressSaved}><button type="button" onClick={close} className={PILL_QUIET}>{SETTINGS.close}</button></Done>;
  return <form onSubmit={save} className="grid gap-3">
    <Field label={SETTINGS.newAddress} prefix={settings.address.prefix} value={value} onChange={next => { setValue(next); setProblem(null); }}
      error={problem && !problem.network ? problem.text : undefined} hint={problem && !problem.network ? undefined : SETTINGS.addressHint} />
    <p className="rounded-[14px] bg-[#f6eae2] px-3.5 py-3"><b className="font-semibold">{SETTINGS.oldStops}</b> {SETTINGS.oldStopsMore}</p>
    {problem?.network && <p role="alert" className="text-[14px] font-medium text-[#b42318]">{problem.text}</p>}
    <Buttons main={problem?.network ? SETTINGS.retry : SETTINGS.changeAddress} disabled={busy || !value.trim() || value.trim() === settings.address.slug} onCancel={close} />
  </form>;
}

export function SharePanel({ settings }: { settings: SettingsView }) {
  const [qr, setQr] = useState(''), [failed, setFailed] = useState(false), { said, copy } = useCopy();
  const link = settings.address.link;
  useEffect(() => {
    let gone = false;
    setQr(''); setFailed(false);
    QRCode.toDataURL(link, { width: 448, margin: 1, color: { dark: '#143529', light: '#ffffff' } })
      .then(url => { if (!gone) setQr(url); }, () => { if (!gone) setFailed(true); });
    return () => { gone = true; };
  }, [link]);
  return <>
    <div className={ROW}>
      <button type="button" onClick={() => void copy(link)} className={PILL_GO}>{SETTINGS.copyLink}</button>
      {qr ? <a href={qr} download="website-qr-code.png" className={PILL_QUIET}>{SETTINGS.download}</a> : <button type="button" disabled className={PILL_QUIET}>{SETTINGS.download}</button>}
    </div>
    <Said text={said} />
    <div className="flex flex-wrap items-center gap-4">
      {qr && <img src={qr} alt={SETTINGS.qrLabel} width={112} height={112} className="h-28 w-28 rounded-xl border border-[#e7e1d6] bg-white p-1" />}
      {failed && <p role="alert" className="text-[#8a4a2e]">{SETTINGS.qrFailed}</p>}
      <p className={`min-w-[150px] flex-1 ${MUTED}`}>{SETTINGS.qr}</p>
    </div>
  </>;
}

function RecordCard({ record, number, copy }: { record: Extract<DomainView, { state: 'records' }>['records'][number]; number: number; copy: (text: string) => void }) {
  return <div className="grid gap-1 rounded-[14px] border border-[#e7e1d6] px-3.5 py-3">
    <h3 className="flex flex-wrap justify-between gap-2 font-display text-[17px] font-medium text-[#14362a]">{SETTINGS.record(number, record.type)}<span className={`font-sans ${MUTED}`}>{record.found ? SETTINGS.found : SETTINGS.notFound}</span></h3>
    {[[SETTINGS.recordName, record.host, SETTINGS.copyName], [SETTINGS.recordValue, record.value, SETTINGS.copyValue]].map(([label, text, action]) => <div key={label} className="grid grid-cols-[52px_1fr_44px] items-center gap-2">
      <span className={MUTED}>{label}</span><span className={LONG}>{text}</span>
      <button type="button" aria-label={SETTINGS.copyOfRecord(action, number)} onClick={() => copy(text)} className={`${PILL} h-11 w-11 border-[#c9d3cb] bg-white !px-0 text-[#14362a]`}><Copy aria-hidden className="h-5 w-5" /></button>
    </div>)}
  </div>;
}

export function DomainPanel({ settings, reload, close, askRemove }: Panel & { askRemove: () => void }) {
  const view = settings.domain;
  const [other, setOther] = useState(false), [name, setName] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [checked, setChecked] = useState('');
  const { said, copy } = useCopy();
  const run = async (method: 'POST' | 'PATCH', body?: unknown) => {
    setBusy(true); setError(''); setChecked('');
    const { ok, data } = await send(DOMAIN_URL, method, body);
    if (ok) { await reload(); setOther(false); setName(''); if (method === 'PATCH') setChecked(SETTINGS.checkedDomain); }
    else setError(data?.error || (method === 'POST' ? SETTINGS.notSaved : SETTINGS.domainFailed));
    setBusy(false);
  };
  const problem = error && <p role="alert" className="text-[14px] font-medium text-[#b42318]">{error}</p>;
  const another = <button type="button" onClick={() => { setOther(true); setError(''); }} className={PILL_QUIET}>{SETTINGS.another}</button>;
  const remove = <button type="button" onClick={askRemove} className={LINK}>{SETTINGS.remove}</button>;

  if (view.state === 'none' || other) return <form onSubmit={event => { event.preventDefault(); void run('POST', { domain: name.trim() }); }} className="grid gap-3">
    <p>{SETTINGS.connect}</p>
    <Field label={SETTINGS.yourDomain} value={name} onChange={next => { setName(next); setError(''); }} error={error || undefined} hint={SETTINGS.connectHint} />
    <Buttons main={SETTINGS.continue} disabled={busy || !name.trim()} onCancel={() => (view.state === 'none' ? close() : setOther(false))} />
  </form>;
  if (view.state === 'records') return <>
    <p>{SETTINGS.addRecords} <b className={`font-semibold ${LONG}`}>{view.name}</b>.{view.hourly ? ` ${SETTINGS.hourly}` : ''}</p>
    {view.records.map((record, index) => <RecordCard key={record.type} record={record} number={index + 1} copy={text => void copy(text)} />)}
    <Said text={said} />
    {settings.live && <p className={MUTED}>{SETTINGS.keepsWorking}</p>}
    {problem}
    <Said text={checked} />
    <div className={ROW}><button type="button" disabled={busy} onClick={() => void run('PATCH')} className={PILL_GO}>{busy && <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{SETTINGS.checkNow}</button>{another}{remove}</div>
  </>;
  if (view.state === 'team') return <>
    <p className={LONG}><b className="font-semibold">{SETTINGS.bothFound}</b> {SETTINGS.teamNext}{settings.live ? ` ${SETTINGS.untilThen}` : ''}</p>
    <div className={ROW}>{another}{remove}</div>
  </>;
  return <>
    <p className={LONG}>{settings.live ? <>{SETTINGS.canUse} <b className="font-semibold">{view.name}</b>. {SETTINGS.worksToo}</> : SETTINGS.offlineDomain(view.name)}</p>
    <div className={ROW}><button type="button" onClick={askRemove} className={PILL_QUIET}>{SETTINGS.removeDomain}</button></div>
  </>;
}

function Saved({ close, see }: { close: () => void; see: () => void }) {
  return <Done title={SETTINGS.savedTitle} more={SETTINGS.savedMore}><button type="button" onClick={see} className={PILL_GO}>{SETTINGS.seeIt}</button><button type="button" onClick={close} className={PILL_QUIET}>{SETTINGS.close}</button></Done>;
}

export function BookingPanel({ settings, reload, close, see }: Panel & { see: () => void }) {
  const now = settings.booking.link || '';
  const [value, setValue] = useState(now), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const [problem, setProblem] = useState<{ text: string; network: boolean } | null>(null);
  const save = async (event: FormEvent) => {
    event.preventDefault(); setProblem(null);
    const link = value.trim();
    if (!/^https:\/\/\S+$/i.test(link)) { setProblem({ text: SETTINGS.https, network: false }); return; }
    setBusy(true);
    const { ok, data } = await send(SETTINGS_URL, 'PATCH', { booking: link });
    if (ok) { await reload(); setDone(true); }
    else setProblem({ text: data?.error || SETTINGS.notSaved, network: !data });
    setBusy(false);
  };
  if (done) return <Saved close={close} see={see} />;
  const field = problem && !problem.network ? problem.text : undefined;
  return <form onSubmit={save} noValidate className="grid gap-3">
    <Field label={SETTINGS.booking} type="url" value={value} onChange={next => { setValue(next); setProblem(null); }} error={field} hint={field ? undefined : SETTINGS.bookingHint} />
    {problem?.network && <p role="alert" className="text-[14px] font-medium text-[#b42318]">{problem.text}</p>}
    <Buttons main={problem?.network ? SETTINGS.retry : SETTINGS.saveDraft} disabled={busy || !value.trim() || value.trim() === now} onCancel={close} />
  </form>;
}

export function SearchPanel({ settings, reload, close, see }: Panel & { see: () => void }) {
  const [pageId, setPageId] = useState(settings.search[0]?.pageId || ''), [edits, setEdits] = useState<Record<string, { title: string; description: string }>>({});
  const [busy, setBusy] = useState(false), [done, setDone] = useState(false), [problem, setProblem] = useState<{ text: string; network: boolean } | null>(null);
  const page = settings.search.find(item => item.pageId === pageId) || settings.search[0];
  if (done) return <Saved close={close} see={see} />;
  if (!page) return null;
  const now = edits[page.pageId] || { title: page.title, description: page.description };
  const edit = (next: Partial<typeof now>) => { setProblem(null); setEdits(all => ({ ...all, [page.pageId]: { ...now, ...next } })); };
  /** Said only near the limit. */
  const left = (text: string, max: number) => (max - text.length <= 20 ? SETTINGS.left(Math.max(0, max - text.length)) : undefined);
  const save = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setProblem(null);
    const { ok, data } = await send(SETTINGS_URL, 'PATCH', { search: { pageId: page.pageId, ...now } });
    if (ok) { await reload(); setDone(true); }
    else setProblem({ text: data?.error || SETTINGS.notSaved, network: !data });
    setBusy(false);
  };
  return <form onSubmit={save} className="grid gap-3">
    <div role="group" aria-label={SETTINGS.page} className="flex flex-wrap gap-2">
      {settings.search.map(item => <button key={item.pageId} type="button" aria-pressed={item.pageId === page.pageId} onClick={() => { setProblem(null); setPageId(item.pageId); }} className={`${PILL} font-medium ${item.pageId === page.pageId ? 'border-[#1c6d41] bg-[#e6f1ea] text-[#1c6d41]' : 'border-[#c9d3cb] bg-white text-[#14362a]'}`}>{item.name}</button>)}
    </div>
    <Field label={SETTINGS.pageTitle} value={now.title} maxLength={SEARCH_TITLE_MAX} onChange={title => edit({ title })} hint={left(now.title, SEARCH_TITLE_MAX)} />
    <Field label={SETTINGS.description} value={now.description} maxLength={SEARCH_DESCRIPTION_MAX} lines={3} onChange={description => edit({ description })} hint={left(now.description, SEARCH_DESCRIPTION_MAX)} />
    <div className={`rounded-[14px] border border-[#e7e1d6] px-3.5 py-3 ${LONG}`}><span className={MUTED}>{SETTINGS.looks}</span><b className="block text-[18px] font-medium text-[#1c6d41]">{now.title || page.name}</b><p>{now.description}</p></div>
    <p className={MUTED}>{SETTINGS.otherWords}</p>
    {problem && <p role="alert" className="text-[14px] font-medium text-[#b42318]">{problem.text}</p>}
    <Buttons main={problem?.network ? SETTINGS.retry : SETTINGS.saveDraft} disabled={busy || (now.title === page.title && now.description === page.description)} onCancel={close} />
  </form>;
}

export const noVisits = ({ views, booking, phone, contact }: SettingsView['visits']) => !views && !booking && !phone && !contact;

export function VisitsPanel({ settings }: { settings: SettingsView }) {
  const { said, copy } = useCopy();
  if (noVisits(settings.visits)) return <>
    <p>{SETTINGS.noVisitsMore}</p>
    {settings.live && <div className={ROW}><button type="button" onClick={() => void copy(settings.address.link)} className={PILL_GO}>{SETTINGS.copyLink}</button></div>}
    <Said text={said} />
  </>;
  return <>
    <Tiles items={(['views', 'booking', 'phone', 'contact'] as const).map(key => ({ number: settings.visits[key], label: SETTINGS.numbers[key] }))} />
    <p className={MUTED}>{SETTINGS.visitsNote}</p>
  </>;
}

export function HealthPanel({ settings, onHealth, goToSite, ask }: {
  settings: SettingsView; onHealth: (health: SettingsView['health']) => void; goToSite: () => void; ask: (words: string) => void;
}) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const { running, failed, scores } = settings.health;
  const check = async () => {
    setBusy(true); setError('');
    const { ok, data } = await send('/api/website-health', 'POST');
    if (ok && data?.health) onHealth(data.health); else setError(data?.error || SETTINGS.checkFailed);
    setBusy(false);
  };
  if (!settings.live) return <>
    <p>{SETTINGS.needsLive}</p>
    <div className={ROW}><button type="button" onClick={goToSite} className={PILL_GO}>{SETTINGS.goToSite}</button></div>
  </>;
  if (running) return <>
    <p role="status" className="flex items-center gap-2.5 font-semibold"><Loader2 aria-hidden className="h-5 w-5 shrink-0 animate-spin text-[#23864f] motion-reduce:animate-none" />{SETTINGS.checkingTitle}</p>
    <p>{SETTINGS.checkingMore}</p>
  </>;
  const again = (label: string, strong: boolean) => <button type="button" disabled={busy} onClick={() => void check()} className={strong ? PILL_GO : PILL_QUIET}>{label}</button>;
  return <>
    {failed && !error && <p role="alert" className="text-[14px] font-medium text-[#b42318]">{SETTINGS.checkFailed}{scores ? ` ${SETTINGS.olderScores}` : ''}</p>}
    {scores && <>
      <Tiles items={(['speed', 'search', 'accessibility', 'technical'] as const).map(key => ({ number: scores[key], label: SETTINGS.scores[key] }))} />
      <p className={MUTED}>{SETTINGS.scoresNote}</p>
    </>}
    {error && <p role="alert" className="text-[14px] font-medium text-[#b42318]">{error}</p>}
    <div className={ROW}>
      {failed || error ? again(SETTINGS.retry, true) : scores ? <>
        <button type="button" onClick={() => ask(SETTINGS.speedWords(scores.speed))} className={PILL_GO}>{SETTINGS.askSpeed}</button>
        {again(SETTINGS.checkAgain, false)}
      </> : again(SETTINGS.checkWebsite, true)}
    </div>
  </>;
}

export const chatLine = (chat: { enabled: boolean; live: boolean }) => (chat.enabled ? (chat.live ? 'On. Visitors can see it.' : 'On in your draft. Not live yet.') : chat.live ? 'Off in your draft. Visitors still see it.' : 'Off. Visitors do not see it.');

export function WebsiteChatPanel({ settings, reload, close, see }: Panel & { see: () => void }) {
  const chat = settings.websiteChat;
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (!chat) return null;

  const toggle = async (next: boolean) => {
    if (busy) return;
    setBusy(true); setError('');
    const { ok, data } = await send(SETTINGS_URL, 'PATCH', { websiteChat: next });
    if (ok) await reload();
    else setError(data?.error || SETTINGS.notSaved);
    setBusy(false);
  };

  return <>
    <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
      <span>
        <span className="block font-medium text-[#14362a]">Chat on my website</span>
        <span className={`block ${MUTED}`}>{chatLine(chat)}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-checked={chat.enabled}
        checked={chat.enabled}
        disabled={busy}
        onChange={event => void toggle(event.target.checked)}
        className="h-[30px] w-[52px] shrink-0 cursor-pointer appearance-none rounded-full border border-[#736c61] bg-white transition-colors checked:border-[#23864f] checked:bg-[#23864f] disabled:opacity-50"
      />
    </label>
    <p className={`rounded-[14px] bg-[#fbefec] px-3.5 py-3 text-[14px] text-[#2b2824]`}>
      This chat is not for emergencies. If you are in danger, call 911. You can call or text 988 for the Suicide and Crisis Lifeline. Please leave out health details.
    </p>
    {chat.enabled !== chat.live && (
      <p className={MUTED}>Press &quot;Put it live&quot; in your website builder to {chat.enabled ? 'show' : 'remove'} the chat.</p>
    )}
    {error && <p role="alert" className="text-[14px] font-medium text-[#b42318]">{error}</p>}
    <div className={ROW}>
      {chat.enabled !== chat.live && <button type="button" onClick={see} className={PILL_GO}>{SETTINGS.seeIt}</button>}
      <a href="/inbox" className={PILL_QUIET}>Inbox channels</a>
      <button type="button" onClick={close} className={LINK}>{SETTINGS.close}</button>
    </div>
  </>;
}
