'use client';
// Steps for deleting an older website and starting a new one. Holds the older website once the box opens
// so the 6-second workspace poll cannot drop the box or skip "Your old website is deleted".
import { useEffect, useRef, useState } from 'react';
import type { OlderSite, WorkspaceSite } from '@/lib/website-workspace/contract';
import { send } from '../settings/parts';
import { START_NEW } from './start-new-words';

export const CHECK_EVERY_MS = 5_000;
export const WAIT_LIMIT_MS = 75_000;

export type StartNewStep =
  | { name: 'idle' }
  | { name: 'ask' }
  | { name: 'copying' }
  | { name: 'failed'; error: string }
  | { name: 'unknown'; error: string }
  | { name: 'gone' };

type Fresh =
  | { kind: 'older'; site: OlderSite }
  | { kind: 'ready' }
  | { kind: 'none' }
  | { kind: 'error'; error: string }
  | { kind: 'unreachable' };

async function readFresh(): Promise<Fresh> {
  try {
    const response = await fetch('/api/website-workspace', { cache: 'no-store' });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const error = typeof data?.error === 'string' && data.error.trim() ? data.error : START_NEW.notDeleted;
      return { kind: 'error', error };
    }
    if (data?.state === 'older') return { kind: 'older', site: data };
    if (data?.state === 'none') return { kind: 'none' };
    if (data?.state === 'ready') return { kind: 'ready' };
    return { kind: 'unreachable' };
  } catch {
    return { kind: 'unreachable' };
  }
}

export function useStartNew(reload: () => Promise<WorkspaceSite | null>) {
  const [held, setHeld] = useState<OlderSite | null>(null);
  const [step, setStep] = useState<StartNewStep>({ name: 'idle' });
  const [starting, setStarting] = useState(false);
  const [focusStart, setFocusStart] = useState(false);
  const busyRef = useRef(false);
  const startingRef = useRef(false);
  const aliveRef = useRef(true);
  const timerRef = useRef<number | null>(null);
  const backRef = useRef<HTMLButtonElement | null>(null);
  const skipBackRef = useRef(false);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const release = (next: StartNewStep = { name: 'idle' }) => {
    busyRef.current = false;
    setHeld(null);
    setStep(next);
  };

  const open = (site: OlderSite) => {
    if (busyRef.current || step.name !== 'idle') return;
    skipBackRef.current = false;
    setFocusStart(false);
    setHeld(site);
    setStep({ name: 'ask' });
  };

  const close = () => {
    if (busyRef.current) return;
    const wasUnknown = step.name === 'unknown';
    release();
    if (wasUnknown) void reload();
  };

  const askSupport = () => {
    if (busyRef.current) return;
    skipBackRef.current = true;
    release();
    window.dispatchEvent(new CustomEvent('np:open-support'));
  };

  const finishToReady = () => {
    release();
    void reload();
  };

  const confirm = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setStep({ name: 'copying' });

    const pre = await readFresh();
    if (!aliveRef.current) return;
    if (pre.kind === 'none') { busyRef.current = false; setStep({ name: 'gone' }); return; }
    if (pre.kind === 'ready') { finishToReady(); return; }
    if (pre.kind === 'error') { busyRef.current = false; setStep({ name: 'failed', error: pre.error }); return; }
    if (pre.kind === 'unreachable') { busyRef.current = false; setStep({ name: 'failed', error: START_NEW.notDeleted }); return; }
    setHeld(prev => ({ ...pre.site, startNew: pre.site.startNew ?? prev?.startNew }));

    const sentAt = Date.now();
    const { ok, data } = await send('/api/website-settings/delete', 'POST', { confirm: 'DELETE' });
    if (!aliveRef.current) return;
    if (ok) { busyRef.current = false; setStep({ name: 'gone' }); return; }

    const message = typeof data?.error === 'string' && data.error.trim() ? data.error : '';
    const isUnknown = !data || !message || message === START_NEW.deleteUnknown;
    if (!isUnknown) {
      const after = await readFresh();
      if (!aliveRef.current) return;
      if (after.kind === 'none') { busyRef.current = false; setStep({ name: 'gone' }); return; }
      if (after.kind === 'ready') { finishToReady(); return; }
      busyRef.current = false;
      setStep({ name: 'failed', error: message });
      return;
    }

    const deadline = sentAt + WAIT_LIMIT_MS;
    while (aliveRef.current) {
      const wait = Math.min(CHECK_EVERY_MS, Math.max(0, deadline - Date.now()));
      if (wait > 0) {
        await new Promise<void>(resolve => {
          timerRef.current = window.setTimeout(() => { timerRef.current = null; resolve(); }, wait);
        });
      }
      if (!aliveRef.current) return;
      const check = await readFresh();
      if (!aliveRef.current) return;
      if (check.kind === 'none') { busyRef.current = false; setStep({ name: 'gone' }); return; }
      if (check.kind === 'ready') { finishToReady(); return; }
      if (Date.now() >= deadline) {
        busyRef.current = false;
        setStep(check.kind === 'older'
          ? { name: 'failed', error: START_NEW.notDeleted }
          : { name: 'unknown', error: START_NEW.deleteUnknown });
        return;
      }
    }
  };

  const start = async () => {
    if (startingRef.current) return;
    startingRef.current = true;
    setStarting(true);
    const next = await reload();
    startingRef.current = false;
    if (!aliveRef.current) return;
    setStarting(false);
    if (next?.state === 'none') setFocusStart(true);
    release();
  };

  return { held, step, starting, focusStart, backRef, skipBackRef, open, close, askSupport, confirm, start };
}
