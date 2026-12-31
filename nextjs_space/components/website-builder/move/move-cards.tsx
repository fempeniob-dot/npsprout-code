'use client';
// The cards of a move, word for word from the approved design.
import { useState, type Ref } from 'react';
import { PILL_GO, PILL_QUIET } from '@/components/ai-team/change-card';
import { MOVE } from '@/lib/ai-team/builder-words';
import type { MovedCopy } from '@/lib/website-workspace/contract';
import { Card } from '../builder-cards';
import { START_NEW } from './start-new-words';

const ROW = 'flex flex-wrap items-center gap-2', LIST = 'list-disc space-y-1.5 pl-5 [overflow-wrap:anywhere]';
const help = () => window.dispatchEvent(new CustomEvent('np:open-support'));

export function OfferCard({ live, changes, onMove, onStartNew, startNewRef }: { live: boolean; changes: string[]; onMove: () => void; onStartNew?: () => void; startNewRef?: Ref<HTMLButtonElement> }) {
  return <Card title={MOVE.offerTitle} role="region">
    <p>{MOVE.offer}{live ? ` ${MOVE.offerLive}` : ''}</p>
    {!!changes.length && <><p className="font-bold">{MOVE.changes}</p><ul className={LIST}>{changes.map(line => <li key={line}>{line}</li>)}</ul></>}
    <div className={ROW}>
      <button type="button" onClick={onMove} className={PILL_GO}>{MOVE.move}</button>
      {onStartNew && <button ref={startNewRef} type="button" onClick={onStartNew} className={PILL_QUIET}>{START_NEW.button}</button>}
    </div>
  </Card>;
}

/** Once the copy is on its way to the server it can no longer be stopped, so the button goes. */
export function MovingCard({ live, onStop }: { live: boolean; onStop?: () => void }) {
  return <Card title={MOVE.moving} role="status" busy>
    {live && <p>{MOVE.liveStays}</p>}
    {onStop && <div className={ROW}><button type="button" onClick={onStop} className={PILL_QUIET}>{MOVE.stop}</button></div>}
  </Card>;
}

/** `error` is the server's own sentence, when it gave one. */
export function NotMovedCard({ live, error, onRetry }: { live: boolean; error?: string; onRetry: () => void }) {
  return <Card title={MOVE.failedTitle} role="alert" error>
    <p>{error || MOVE.failed}{live && !error?.includes(MOVE.liveSame) ? ` ${MOVE.liveSame}` : ''}</p>
    <div className={ROW}><button type="button" onClick={onRetry} className={PILL_GO}>{MOVE.retry}</button><button type="button" onClick={help} className={PILL_QUIET}>{MOVE.help}</button></div>
  </Card>;
}

export function CannotMoveCard({ live, onStartNew, startNewRef }: { live: boolean; onStartNew?: () => void; startNewRef?: Ref<HTMLButtonElement> }) {
  return <Card title={MOVE.cannotTitle} role="status">
    <p>{MOVE.cannot}{live ? ` ${MOVE.liveSame}` : ''}</p>
    <div className={ROW}>
      <button type="button" onClick={help} className={PILL_GO}>{MOVE.askHelp}</button>
      {onStartNew && <button ref={startNewRef} type="button" onClick={onStartNew} className={PILL_QUIET}>{START_NEW.button}</button>}
    </div>
  </Card>;
}

/** `onLeave` answers with what went wrong, or nothing when the list is closed. */
export function MovedCard({ checks, onFix, onLeave }: { checks: MovedCopy['checks']; onFix: () => void; onLeave: () => Promise<string> }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const leave = async () => { setBusy(true); setError(''); const problem = await onLeave(); setError(problem); setBusy(false); };
  if (!checks.length) return <Card title={MOVE.ready} role="status" />;
  return <Card title={MOVE.check(checks.length)} role="status">
    <ul className={LIST}>{checks.map((item, index) => <li key={index}><b className="font-medium">{item.page}:</b> {item.text}</li>)}</ul>
    {error && <p role="alert" className="text-[#8a4a2e]">{error}</p>}
    <div className={ROW}><button type="button" onClick={onFix} className={PILL_GO}>{MOVE.fix}</button><button type="button" disabled={busy} onClick={() => void leave()} className={PILL_QUIET}>{MOVE.leave}</button></div>
  </Card>;
}
