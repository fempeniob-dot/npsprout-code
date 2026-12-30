'use client';
// The cards for a picture: what it is for, where it goes, how it went, and its description.
import { useState } from 'react';
import { Loader2, PenLine } from 'lucide-react';
import { LINK, PILL_GO, PILL_QUIET, useTurn } from '@/components/ai-team/change-card';
import { teamChanged } from '@/components/ai-team/team-api';
import { BUILDER, PHOTO } from '@/lib/ai-team/builder-words';
import type { PublicChange } from '@/lib/ai-team/direct-changes';
import { DESCRIPTION_MAX, type DescribeAnswer, type TaskPlace } from '@/lib/website-workspace/contract';
import { Card } from './builder-cards';

const ROW = 'flex flex-wrap items-center gap-2', LONG = '[overflow-wrap:anywhere]';

const Cancel = ({ onClick }: { onClick: () => void }) => <button type="button" onClick={onClick} className={`${LINK} px-2`}>{PHOTO.cancel}</button>;
const Circle = ({ words, onClick }: { words: string; onClick: () => void }) => <button type="button" onClick={onClick} className={PILL_QUIET}><PenLine aria-hidden className="h-5 w-5" />{words}</button>;

export function UseCard({ url, onWebsite, onExample, onCancel }: { url: string; onWebsite: () => void; onExample: () => void; onCancel: () => void }) {
  return <Card title={PHOTO.useTitle} label={PHOTO.useDialog} role="dialog" ask picture={url} intro={<p>{PHOTO.useMore}</p>}>
    <div className={ROW}><button type="button" onClick={onWebsite} className={PILL_QUIET}>{PHOTO.onWebsite}</button><button type="button" onClick={onExample} className={PILL_QUIET}>{PHOTO.asExample}</button><Cancel onClick={onCancel} /></div>
  </Card>;
}

export function WhereCard({ url, places, onPlace, onCircle, onCancel }: { url: string; places: { id: string; label: string }[]; onPlace: (at: TaskPlace, label: string) => void; onCircle: () => void; onCancel: () => void }) {
  return <Card title={PHOTO.where} label={PHOTO.whereDialog} role="dialog" ask picture={url}>
    <div className={ROW}>{places.map(place => <button key={place.id} type="button" onClick={() => onPlace({ place: place.id }, place.label)} className={PILL_QUIET}>{place.label}</button>)}<Circle words={PHOTO.circlePlace} onClick={onCircle} /><Cancel onClick={onCancel} /></div>
  </Card>;
}

export function ExampleCard({ url, top, onTop, onWhole, onCircle, onCancel }: { url: string; top?: { id: string; label: string }; onTop: (at: TaskPlace, label: string) => void; onWhole: () => void; onCircle: () => void; onCancel: () => void }) {
  return <Card title={PHOTO.exampleTitle} label={PHOTO.exampleDialog} role="dialog" ask picture={url} intro={<p>{PHOTO.exampleMore}</p>}>
    <div className={ROW}>{top && <button type="button" onClick={() => onTop({ place: top.id }, top.label)} className={PILL_QUIET}>{top.label}</button>}<button type="button" onClick={onWhole} className={PILL_QUIET}>{PHOTO.whole}</button><Circle words={PHOTO.circlePart} onClick={onCircle} /><Cancel onClick={onCancel} /></div>
  </Card>;
}

/** No "Stop" until his job is there to be stopped. */
export function AddingCard({ place, live, stopping, onStop }: { place?: string; live: boolean; stopping: boolean; onStop?: () => void }) {
  return <Card title={PHOTO.adding(place)} role="status" busy>
    {live && <p>{BUILDER.liveStays}</p>}
    {onStop && <div className={ROW}><button type="button" disabled={stopping} onClick={onStop} className={PILL_QUIET}>{PHOTO.stop}</button></div>}
  </Card>;
}

export function RefusedCard({ code, onAnother, onCancel }: { code: 'type' | 'big'; onAnother: () => void; onCancel: () => void }) {
  return <Card title={code === 'big' ? PHOTO.big : PHOTO.type} role="alert" error>
    <p>{code === 'big' ? PHOTO.bigMore : PHOTO.typeMore}</p>
    <div className={ROW}><button type="button" onClick={onAnother} className={PILL_GO}>{PHOTO.another}</button><button type="button" onClick={onCancel} className={PILL_QUIET}>{PHOTO.cancel}</button></div>
  </Card>;
}

/** `onRetry` answers null when the app could not be reached. Then nothing started, and the card stays. */
export function NotAddedCard({ title, words, onRetry, onCancel }: { title: string; words: string; onRetry: () => Promise<unknown> | void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const retry = async () => { setBusy(true); setError(''); if ((await onRetry()) === null) setError(BUILDER.notSent); setBusy(false); };
  return <Card title={title} role="alert" error>
    <p className={LONG}>{words}</p>
    {error && <p role="alert" className="text-[#8a4a2e]">{error}</p>}
    <div className={ROW}><button type="button" disabled={busy} onClick={() => void retry()} className={PILL_GO}>{PHOTO.retry}</button><button type="button" onClick={onCancel} className={PILL_QUIET}>{PHOTO.cancel}</button></div>
  </Card>;
}

export function PhotoDoneCard({ messageId, change, onChange }: { messageId: string; change: PublicChange; onChange: (next: PublicChange) => void }) {
  const { busy, error, turn, label } = useTurn(messageId, change, onChange);
  // What was just saved, until the job list says it too.
  const [saved, setSaved] = useState<string | null>(null);
  const description = saved ?? change.photo?.description ?? '', done = change.status === 'done';
  // When Webster cannot tell what the picture shows, he asks, and the box is open.
  const [text, setText] = useState<string | null>(change.photo?.description ? null : ''), [saving, setSaving] = useState(false), [refused, setRefused] = useState('');
  const save = async () => {
    setSaving(true); setRefused('');
    try {
      const response = await fetch('/api/website-workspace/photo', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messageId, changeId: change.id, description: text!.trim() }) });
      const answer: DescribeAnswer = await response.json();
      if (answer.ok) { setSaved(answer.description); onChange({ ...change, photo: { description: answer.description } }); setText(null); teamChanged({ agentId: 'webster' }); }
      else setRefused(answer.error || PHOTO.notSaved);
    } catch { setRefused(PHOTO.notSaved); }
    setSaving(false);
  };
  return <Card title={done ? PHOTO.done : BUILDER.undone} role="status">
    {done && text === null && !!description && <p className={LONG}>{PHOTO.description} <b className="font-semibold">{description}</b></p>}
    {done && text !== null && <div className="space-y-1.5">
      <p>{PHOTO.description}</p>
      <textarea aria-label={PHOTO.description} value={text} maxLength={DESCRIPTION_MAX} rows={2} onChange={event => setText(event.target.value)} className="w-full resize-none rounded-xl border border-[#6b655c] bg-white px-3 py-2 text-base focus:border-[#14362a] focus:outline-none focus:ring-[3px] focus:ring-[#7db794]" />
      {refused && <p role="alert" className="text-[#8a4a2e]">{refused}</p>}
      <div className={ROW}><button type="button" disabled={saving || !text.trim()} onClick={() => void save()} className={PILL_GO}>{saving && <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{PHOTO.save}</button><button type="button" disabled={saving} onClick={() => { setText(null); setRefused(''); }} className={PILL_QUIET}>{PHOTO.cancel}</button></div>
    </div>}
    {error && <p role="alert" className="text-[#8a4a2e]">{error}</p>}
    <div className={ROW}>
      {change.canUndo && <button type="button" disabled={busy} onClick={() => void turn()} className={PILL_QUIET}>{busy && <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{label}</button>}
      {done && text === null && <button type="button" onClick={() => setText(description)} className={PILL_QUIET}>{PHOTO.change}</button>}
    </div>
  </Card>;
}
