'use client';
// Dialog, finished card and empty preview for "Delete it and start a new one".
import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import { Loader2 } from 'lucide-react';
import { PILL_GO } from '@/components/ai-team/change-card';
import { AlertDialogCancel } from '@/components/ui/alert-dialog';
import { Card } from '../builder-cards';
import { Box, DeleteForm, OTHER, SAFE, Words } from '../settings/confirm-boxes';
import { ROW } from '../settings/parts';
import { START_NEW } from './start-new-words';
import type { StartNewStep } from './use-start-new';

const openSupport = () => window.dispatchEvent(new CustomEvent('np:open-support'));

function SupportLink({ onClick }: { onClick: () => void }) {
  return <button type="button" onClick={onClick} className="inline-flex min-h-[44px] items-center rounded-sm px-0.5 font-medium text-[#1c6d41] underline underline-offset-2 hover:text-[#14362a] focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#7db794]">{START_NEW.askSupport}</button>;
}

export function StartNewBox({
  live, reviews, step, back, skipBack, onConfirm, onClose, onAskSupport,
}: {
  live: boolean;
  reviews: boolean;
  step: Exclude<StartNewStep, { name: 'idle' | 'gone' }>;
  back: RefObject<HTMLButtonElement | null>;
  skipBack?: MutableRefObject<boolean>;
  onConfirm: () => void;
  onClose: () => void;
  onAskSupport: () => void;
}) {
  const [typed, setTyped] = useState('');
  const keepRef = useRef<HTMLButtonElement>(null);
  const statusRef = useRef<HTMLParagraphElement | null>(null);
  const copying = step.name === 'copying';
  const failed = step.name === 'failed';
  const unknown = step.name === 'unknown';
  const title = copying ? START_NEW.copyingTitle : failed ? START_NEW.failedTitle : START_NEW.title;

  useEffect(() => {
    if (copying) statusRef.current?.focus();
    else if (failed || unknown) keepRef.current?.focus();
  }, [step.name]);

  return <Box title={title} back={back} skipBack={skipBack} initialFocus={keepRef} locked={copying} onClose={onClose}>
    <div role="status" aria-live="polite" className={copying ? 'flex items-start gap-3' : 'sr-only'}>
      {copying && <Loader2 aria-hidden className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-[#23864f] motion-reduce:animate-none" />}
      <p ref={statusRef} tabIndex={copying ? -1 : undefined} className="focus:outline-none">
        {copying ? <><span className="sr-only">{START_NEW.copyingTitle}. </span>{START_NEW.copyingBody}</>
          : failed ? `${START_NEW.failedTitle}. ${step.error}`
          : unknown ? step.error
          : ''}
      </p>
    </div>
    {step.name === 'ask' && <>
      <Words>
        {live && <p><b className="font-bold">{START_NEW.offlineBold}</b> {START_NEW.offlineRest}</p>}
        <p>{reviews ? START_NEW.removedWithReviews : START_NEW.removed} {START_NEW.domain}</p>
        <p>{START_NEW.copyKeep} <SupportLink onClick={onAskSupport} /> {START_NEW.copyAskRest}</p>
      </Words>
      <DeleteForm label={START_NEW.typeDelete} keep={START_NEW.keep} confirm={START_NEW.confirm} value={typed} busy={false} keepRef={keepRef} onChange={setTyped} onSubmit={onConfirm} />
    </>}
    {failed && <>
      <Words><p role="alert">{step.error}</p></Words>
      <div className={ROW}>
        <AlertDialogCancel ref={keepRef} type="button" className={SAFE}>{START_NEW.keep}</AlertDialogCancel>
        <button type="button" onClick={onConfirm} className={OTHER}>{START_NEW.retry}</button>
      </div>
    </>}
    {unknown && <>
      <Words><p role="alert">{step.error}</p></Words>
      <div className={ROW}>
        <AlertDialogCancel ref={keepRef} type="button" className={SAFE}>{START_NEW.close}</AlertDialogCancel>
      </div>
    </>}
  </Box>;
}

export function GoneCard({ starting, onStart }: { starting: boolean; onStart: () => void }) {
  return <Card title={START_NEW.goneTitle} role="status" ask>
    <p>{START_NEW.goneKeep} <SupportLink onClick={openSupport} /> {START_NEW.goneAskRest}</p>
    <div className={ROW}>
      <button type="button" disabled={starting} onClick={onStart} className={PILL_GO}>
        {starting && <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />}
        {START_NEW.start}
      </button>
    </div>
  </Card>;
}

export function NoSitePlaceholder() {
  return <div className="grid min-h-0 flex-1 place-content-center gap-1.5 bg-[#f2f6f2] p-6 text-center">
    <h2 className="font-display text-[24px] font-medium tracking-[-0.02em] text-[#14362a]">{START_NEW.noSiteTitle}</h2>
    <p className="text-[#6b655c]">{START_NEW.noSiteBody}</p>
  </div>;
}
