'use client';
// The one card under the preview: a question, the work in progress, or what happened.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { List, Loader2, PenLine } from 'lucide-react';
import { LINK, PILL_GO, PILL_QUIET, useTurn } from '@/components/ai-team/change-card';
import { BUILDER, FIRST, MOVE, PHOTO, VERSIONS } from '@/lib/ai-team/builder-words';
import type { PublicChange } from '@/lib/ai-team/direct-changes';
import type { ReadySite } from '@/lib/ai-team/workspace-site';
import { changeName, changeWords } from '@/lib/visual-builder/change-words';
import type { Part } from '@/lib/visual-builder/parts';
import type { RequiredPart } from '@/lib/website-workspace/contract';
import { MissingCard } from './first-cards';

const BOX = 'flex max-h-[46vh] flex-col gap-2 overflow-y-auto rounded-2xl border bg-white p-3 lg:gap-2.5 lg:rounded-[20px] lg:p-4 text-[15px] shadow-[0_12px_32px_-16px_rgba(31,28,22,.25)]';
/** Explanations a phone has no room for. The design keeps them on a computer only. */
const EXTRA = 'max-lg:hidden', MUTED = 'text-[14px] text-[#6b655c]', ROW = 'flex flex-wrap items-center gap-2', LONG = '[overflow-wrap:anywhere]';

/** The first time in this builder: the five parts are needed, and the address is new. */
export const isFirstTime = (site: ReadySite) => !site.live && site.first !== false && !site.moved;

/** `ask` cards take the focus, because the member has to answer them. The others are read out where they are. */
export function Card({ title, label = title, role, ask = false, error = false, busy = false, picture, intro, children }: { title: string; /** The name of a dialog when it is not its heading. */ label?: string; role: 'dialog' | 'status' | 'alert' | 'region'; ask?: boolean; error?: boolean; busy?: boolean; /** A picture the card asks about, with the heading and `intro` beside it. */ picture?: string; intro?: ReactNode; children?: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (ask) heading.current?.focus(); }, [ask]);
  return <div role={role} aria-label={role === 'dialog' || role === 'region' ? label : undefined} data-builder-card className={`${BOX} ${error ? 'border-[#f2d9d3] !bg-[#fbefec]' : 'border-[#e7e1d6]'}`}>
    <div className={`flex gap-2.5 ${picture ? 'items-start' : 'items-center'}`}>
      {picture && <img src={picture} alt={PHOTO.thumb} className="h-[84px] w-[84px] shrink-0 rounded-xl object-cover lg:w-[112px]" />}
      {busy && <Loader2 aria-hidden className="h-5 w-5 shrink-0 animate-spin text-[#23864f] motion-reduce:animate-none" />}
      <div className="min-w-0 space-y-1.5 [overflow-wrap:anywhere]"><h3 ref={heading} tabIndex={ask ? -1 : undefined} className={`font-display text-[19px] font-medium leading-tight tracking-[-0.02em] focus:outline-none ${error ? 'text-[#b42318]' : 'text-[#14362a]'}`}>{title}</h3>{intro}</div>
    </div>
    {children}
  </div>;
}

export function DrawHint({ onList, onCancel }: { onList: () => void; onCancel: () => void }) {
  return <div role="status" className="flex flex-wrap items-center gap-2.5 rounded-[14px] bg-[#14362a] px-3.5 py-2.5 text-[15px] text-white">
    <span className="min-w-[190px] flex-1">{BUILDER.draw}</span>
    <button type="button" onClick={onList} className={PILL_QUIET}><List aria-hidden className="h-5 w-5" />{BUILDER.pick}</button>
    <button type="button" onClick={onCancel} className={PILL_QUIET}>{BUILDER.cancel}</button>
  </div>;
}

export function FoundCard({ part, onYes, onNo, onVersions }: { part: Part; onYes: () => void; onNo: () => void; onVersions?: () => void }) {
  return <Card title={BUILDER.found(part.label)} role="dialog" ask>
    {part.words && <p className={`${MUTED} ${LONG} ${EXTRA}`}>{BUILDER.says(part.words)}</p>}
    <div className={ROW}><button type="button" onClick={onYes} className={PILL_GO}>{BUILDER.yes}</button>{onVersions && <button type="button" onClick={onVersions} className={PILL_QUIET}>{VERSIONS.show}</button>}<button type="button" onClick={onNo} className={PILL_QUIET}>{BUILDER.no}</button></div>
  </Card>;
}

export function WrongCard({ options, onChoose, onAgain, onAll }: { options: Part[]; onChoose: (ref: string) => void; onAgain: () => void; onAll: () => void }) {
  return <Card title={BUILDER.wrong} role="dialog" ask>
    <p className={`${MUTED} ${EXTRA}`}>{BUILDER.nothing}</p>
    {!!options.length && <div className={ROW}>{options.map(part => <button key={part.ref} type="button" onClick={() => onChoose(part.ref)} className={PILL_QUIET}>{part.label}</button>)}</div>}
    <div className={ROW}><button type="button" onClick={onAgain} className={`${LINK} gap-2`}><PenLine aria-hidden className="h-5 w-5" />{BUILDER.again}</button><button type="button" onClick={onAll} className={`${LINK} gap-2`}><List aria-hidden className="h-5 w-5" />{BUILDER.all}</button></div>
  </Card>;
}

/** Does everything the pen does, with a keyboard or a screen reader. */
export function PartList({ parts, onChoose, onCancel }: { parts: Part[]; onChoose: (ref: string) => void; onCancel: () => void }) {
  return <Card title={BUILDER.wrong} role="dialog" ask>
    <ul className="min-h-0 overflow-y-auto">{parts.filter(part => part.section || part.leaf).map(part => <li key={part.ref}>
      <button type="button" onClick={() => onChoose(part.ref)} className={`flex min-h-[44px] w-full items-center rounded-xl px-3 py-1.5 text-left hover:bg-[#f2f6f2] focus:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[#7db794] ${LONG} ${part.section ? 'font-semibold text-[#14362a]' : 'pl-7 text-[#2b2824]'}`}>{part.label}</button>
    </li>)}</ul>
    <div className={ROW}><button type="button" onClick={onCancel} className={PILL_QUIET}>{BUILDER.cancel}</button></div>
  </Card>;
}

export function WorkingNote({ part, live, stopping, onStop }: { part?: string; live: boolean; stopping: boolean; onStop: () => void }) {
  return <Card title={BUILDER.working(part)} role="status" busy>
    <p className={`${MUTED} ${EXTRA}`}>{BUILDER.workingMore}{live ? ` ${BUILDER.liveStays}` : ''}</p>
    <div className={ROW}><button type="button" disabled={stopping} onClick={onStop} className={PILL_QUIET}>{BUILDER.stop}</button></div>
  </Card>;
}

/** `onRetry` answers null when the app could not be reached. Then nothing started, and the card stays. */
export function FailedCard({ check, noAnswer, onRetry, onReword }: { check: boolean; noAnswer?: boolean; onRetry: () => Promise<boolean | null>; onReword: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const retry = async () => { setBusy(true); setError(''); if ((await onRetry()) === null) setError(BUILDER.notSent); setBusy(false); };
  return <Card title={BUILDER.failed} role="alert" error>
    <p>{check ? BUILDER.failedCheck : noAnswer ? BUILDER.failedAi : BUILDER.failedOther}<span className={EXTRA}> {BUILDER.kept}</span></p>
    {error && <p role="alert" className="text-[#8a4a2e]">{error}</p>}
    <div className={ROW}><button type="button" disabled={busy} onClick={() => void retry()} className={PILL_GO}>{BUILDER.retry}</button><button type="button" onClick={onReword} className={PILL_QUIET}>{BUILDER.reword}</button></div>
  </Card>;
}

export function DoneCard({ messageId, change, onChange, onVersions }: { messageId: string; change: PublicChange; onChange: (next: PublicChange) => void; onVersions: () => void }) {
  const { busy, error, turn, label } = useTurn(messageId, change, onChange);
  const parts = change.parts || [], only = parts.length === 1 ? parts[0] : null, done = change.status === 'done';
  return <Card title={done ? BUILDER.done : BUILDER.undone} role="status">
    {done && (only && only.kind === 'changed' && (only.before || only.after) ? <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5"><dt className="text-[#6b655c]">{BUILDER.before}</dt><dd className={LONG}>{only.before || '–'}</dd><dt className="text-[#6b655c]">{BUILDER.after}</dt><dd className={LONG}>{only.after || '–'}</dd></dl>
      {only.notes.map(note => <p key={note} className={LONG}>{note}.</p>)}
    </> : <ul className="space-y-1">{parts.map((part, index) => <li key={index} className={LONG}><b className="font-semibold">{changeName(part)}.</b> {changeWords(part).join(' ')}</li>)}</ul>)}
    {/* `parts` comes from comparing the whole draft before and after, so one entry really is the only difference. */}
    {done && only && <p className={`${MUTED} ${EXTRA}`}>{BUILDER.onlyThis}</p>}
    {error && <p role="alert" className="text-[#8a4a2e]">{error}</p>}
    <div className={ROW}>{change.canUndo && <button type="button" disabled={busy} onClick={() => void turn()} className={PILL_QUIET}>{busy && <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{label}</button>}<button type="button" onClick={onVersions} className={LINK}>{BUILDER.versions}</button></div>
  </Card>;
}

/** `onPublished` says whether this was the first time. `onAdd` begins the request for one missing part. */
export function PublishCard({ site, onClose, onPublished, onAdd }: { site: ReadySite; onClose: () => void; onPublished: (first: boolean) => void; onAdd: (part: RequiredPart) => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [refused, setRefused] = useState<RequiredPart[] | null>(null);
  // A moved copy replaces the older website, and keeps its own card. One taken offline was live before.
  const replaces = !!site.moved?.olderLive, again = !site.live && !replaces && site.first === false;
  const first = isFirstTime(site), needed = refused || (first ? site.missing : []);
  // The yes is for the list on screen. If the draft moves on while the card is open, it asks again with the new list.
  const publish = async () => {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/website-workspace', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'publish', websiteId: site.websiteId, revision: site.revision, confirm: true }) });
      // A refusal counts whatever status it comes with.
      const answer = await response.json().catch(() => null);
      if (response.ok && answer?.ok !== false) { onPublished(first); return; }
      if (answer?.code === 'missing' && answer.missing?.length) setRefused(answer.missing);
      setError(answer?.error || BUILDER.notPublished);
    } catch { setError(BUILDER.notPublished); }
    setBusy(false);
  };
  if (needed.length) return <MissingCard missing={needed} error={error} onAdd={onAdd} onClose={onClose} />;
  return <Card title={first ? FIRST.goTitle : replaces ? MOVE.confirmTitle : site.live ? BUILDER.publish(site.changes.length) : BUILDER.publishFirst} label={first ? FIRST.dialog : undefined} role="dialog" ask>
    {site.live && <ul className="space-y-1.5">{site.changes.map((change, index) => <li key={index} className={LONG}><b className="font-semibold">{changeName(change)}.</b> {changeWords(change).join(' ')}</li>)}</ul>}
    {(!!site.look.length || !!site.unfinished) && <div className="rounded-[14px] bg-[#f6eae2] px-3.5 py-2.5 text-[#7a4129]"><p className="font-semibold">{BUILDER.look}</p><ul>{site.look.map(reason => <li key={reason}>{reason}</li>)}{!!site.unfinished && <li>{BUILDER.unfinished(site.unfinished)}</li>}</ul></div>}
    {first ? <p className={LONG}>{FIRST.goMore(site.address.shown)}</p> : replaces ? <><p>{MOVE.confirm}</p><p>{MOVE.noWayBack}</p></> : <p className={MUTED}>{site.live ? BUILDER.publishMore : again ? BUILDER.publishAgainMore : BUILDER.publishFirstMore}</p>}
    {error && <p role="alert" className="text-[#8a4a2e]">{error}</p>}
    <div className={ROW}><button type="button" disabled={busy} onClick={() => void publish()} className={PILL_GO}>{busy && <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{BUILDER.publishYes}</button><button type="button" disabled={busy} onClick={onClose} className={PILL_QUIET}>{BUILDER.publishNo}</button></div>
  </Card>;
}

type Version = { id: string; name: string; type: string; createdAt: string };
export function VersionsCard({ site, onClose, onRestored }: { site: ReadySite; onClose: () => void; onRestored: () => void }) {
  const [list, setList] = useState<Version[] | null>(null), [next, setNext] = useState<string | null>(null), [live, setLive] = useState<string | null>(null);
  const [sure, setSure] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const url = `/api/visual-builder/${site.websiteId}`;
  const load = async (cursor?: string) => {
    try {
      const response = await fetch(`${url}/versions${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`, { cache: 'no-store' });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setList(old => [...(cursor ? old || [] : []), ...data.versions]); setNext(data.nextCursor); setLive(data.publishedVersionId || null);
    } catch { setError(BUILDER.notLoaded); }
  };
  useEffect(() => { void load(); }, [site.websiteId]);
  const restore = async (versionId: string) => {
    setBusy(true); setError('');
    try {
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'restore', confirm: true, versionId, revision: site.revision }) });
      if (response.ok) { onRestored(); return; }
    } catch { /* said below */ }
    setError(BUILDER.notRestored); setBusy(false);
  };
  return <Card title={BUILDER.versions} role="dialog" ask>
    <p className={MUTED}>{BUILDER.versionsMore}</p>
    {error && <p role="alert" className="text-[#8a4a2e]">{error}</p>}
    {!list && !error && <Loader2 aria-label="Loading" className="h-5 w-5 animate-spin text-[#23864f] motion-reduce:animate-none" />}
    {list && !list.length && <p>{BUILDER.noVersions}</p>}
    {!!list?.length && <ul className="min-h-0 divide-y divide-[#efeae1] overflow-y-auto">{list.map(version => <li key={version.id} className="flex flex-wrap items-center gap-x-3 py-1.5">
      <div className={`min-w-[160px] flex-1 ${LONG}`}><p className="font-medium text-[#14362a]">{version.name.replace(/ · \d{4}-\d\d-\d\d .*UTC$/, '')}{version.id === live && <span className="ml-2 rounded-full bg-[#e6f1ea] px-2.5 py-0.5 text-[13px] text-[#1c6d41]">{BUILDER.liveNow}</span>}</p><time dateTime={version.createdAt} className={MUTED}>{new Date(version.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</time></div>
      {sure === version.id ? <div className={ROW}><span>{BUILDER.restoreSure}</span><button type="button" disabled={busy} onClick={() => void restore(version.id)} className={PILL_GO}>{BUILDER.restoreYes}</button><button type="button" disabled={busy} onClick={() => setSure('')} className={PILL_QUIET}>{BUILDER.cancel}</button></div>
        : <button type="button" disabled={busy} aria-label={`${BUILDER.restore}: ${version.name}`} onClick={() => setSure(version.id)} className={LINK}>{BUILDER.restore}</button>}
    </li>)}</ul>}
    <div className={ROW}>{next && <button type="button" onClick={() => void load(next)} className={LINK}>{BUILDER.more}</button>}<button type="button" onClick={onClose} className={PILL_QUIET}>{BUILDER.close}</button></div>
  </Card>;
}
