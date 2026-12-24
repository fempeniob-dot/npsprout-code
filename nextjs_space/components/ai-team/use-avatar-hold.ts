'use client';
import { useEffect, useRef, useState } from 'react';
import { avatarRelease, HOLD_DURATION, type AgentId } from '@/lib/ai-team/workspace-layout';
export function useAvatarHold(onOpen: (id: AgentId) => void) {
  const [holding, setHolding] = useState<AgentId | null>(null);
  const [added, setAdded] = useState<AgentId | null>(null);
  const pending = useRef<{ id: AgentId; at: number; completed: boolean; timer: ReturnType<typeof setTimeout> } | null>(null);
  const feedback = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppress = useRef(false);
  const open = useRef(onOpen); open.current = onOpen;
  function cancel() { if (pending.current) { clearTimeout(pending.current.timer); pending.current = null; suppress.current = true; } setHolding(null); }
  function start(id: AgentId) {
    cancel(); suppress.current = false;
    const timer = setTimeout(() => {
      if (!pending.current) return;
      pending.current.completed = true; suppress.current = true; setHolding(null); setAdded(id); open.current(id);
      if (feedback.current) clearTimeout(feedback.current);
      feedback.current = setTimeout(() => setAdded(null), 500);
    }, HOLD_DURATION);
    pending.current = { id, at: performance.now(), completed: false, timer }; setHolding(id);
  }
  function release(moved = false) {
    const press = pending.current;
    if (!press) return;
    suppress.current = avatarRelease(performance.now() - press.at, moved, press.completed) === 'suppress';
    clearTimeout(press.timer); pending.current = null; setHolding(null);
  }
  useEffect(() => {
    const hidden = () => { if (document.hidden) cancel(); };
    window.addEventListener('blur', cancel); document.addEventListener('visibilitychange', hidden);
    return () => { window.removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', hidden); if (pending.current) clearTimeout(pending.current.timer); if (feedback.current) clearTimeout(feedback.current); };
  }, []);
  return { holding, added, start, cancel, release, suppress };
}
