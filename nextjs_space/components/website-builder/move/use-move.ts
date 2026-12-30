'use client';
// The move from the older website: copy it here in the browser, then send the copy. Nothing is sent
// when the member stops it, leaves the page, or a page fails.
import { useEffect, useRef, useState } from 'react';
import type { ActionAnswer, OlderSite } from '@/lib/website-workspace/contract';
import { copyWebsite } from './copy-website';

export type MoveStep = { name: 'idle' | 'copying' | 'sending' } | { name: 'failed'; error?: string };

/** `reload` reads the website again, whatever happened. */
export function useMove(reload: () => Promise<void>) {
  const [step, setStep] = useState<MoveStep>({ name: 'idle' });
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const start = async (site: OlderSite) => {
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setStep({ name: 'copying' });
    let copy;
    try { copy = await copyWebsite(site, { signal: controller.signal }); }
    catch (cause) {
      if (controller.signal.aborted) return;
      console.error('[website-move]', cause instanceof Error ? cause.message : cause);
      setStep({ name: 'failed' });
      return;
    }
    if (controller.signal.aborted) return;
    setStep({ name: 'sending' });
    let next: MoveStep = { name: 'idle' };
    try {
      const response = await fetch('/api/website-workspace', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'move', stamp: site.move.stamp, document: copy }) });
      const answer = await response.json() as ActionAnswer;
      // `exists`: a draft is there already, so reading again shows it.
      if (!answer.ok && answer.code !== 'exists') next = { name: 'failed', error: answer.error };
    } catch { next = { name: 'failed' }; }
    await reload();
    setStep(next);
  };
  const stop = () => { running.current?.abort(); setStep({ name: 'idle' }); };
  return { step, start, stop };
}
