'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AgentId } from '@/lib/ai-team/workspace-layout';

export const MASCOT_CLICK_DELAY = 500;
/** A pointer click is provisional until the double-tap window closes. */
export function useMascotActivation(onSingle: (id: AgentId) => void, onDouble: () => void) {
  const [pendingId, setPendingId] = useState<AgentId | null>(null);
  const pending = useRef<{ id: AgentId; at: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const actions = useRef({ onSingle, onDouble });
  actions.current = { onSingle, onDouble };
  const cancel = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null; pending.current = null; setPendingId(null);
  }, []);
  function press(id: AgentId) {
    // Freeze a pending single while the second press is down (including a hold).
    if (pending.current?.id !== id) { cancel(); return; }
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }
  function double() { cancel(); actions.current.onDouble(); }
  function click(id: AgentId, detail: number) {
    if (detail === 0) { cancel(); actions.current.onSingle(id); return; }
    const previous = pending.current;
    if (detail >= 2 || (previous?.id === id && performance.now() - previous.at <= MASCOT_CLICK_DELAY)) {
      double(); return;
    }
    cancel(); pending.current = { id, at: performance.now() }; setPendingId(id);
    timer.current = setTimeout(() => {
      timer.current = null; pending.current = null; setPendingId(null);
      actions.current.onSingle(id);
    }, MASCOT_CLICK_DELAY);
  }
  useEffect(() => {
    const hidden = () => { if (document.hidden) cancel(); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') cancel(); };
    window.addEventListener('blur', cancel); window.addEventListener('keydown', escape);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
      pending.current = null;
      window.removeEventListener('blur', cancel); window.removeEventListener('keydown', escape);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [cancel]);
  return { pendingId, press, click, double, cancel };
}
