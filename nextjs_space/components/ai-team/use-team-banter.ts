'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DAILY_MOVE_BANTER_EVENT, pickBanter, type BanterLine, type BanterTrigger } from '@/lib/ai-team/banter';

const EDITING = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [data-sensitive], [role="dialog"], [role="alertdialog"]';
export function useTeamBanter(userId: string, blocked: boolean) {
  const [preference, setPreference] = useState({ userId: '', quiet: true });
  const [interrupted, setInterrupted] = useState(false);
  const [line, setLine] = useState<(BanterLine & { key: number; scene: string }) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sequence = useRef(0);
  const previous = useRef<Partial<Record<BanterTrigger, string>>>({});
  const lastSceneAt = useRef(-Infinity);
  const seen = useRef(new Set<string>());
  const quiet = preference.userId !== userId || preference.quiet;
  const blockedRef = useRef(true);
  blockedRef.current = blocked || quiet || interrupted;
  const dismiss = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    setLine(null);
  }, []);
  useEffect(() => {
    dismiss(); previous.current = {}; sequence.current = 0; lastSceneAt.current = -Infinity;
    seen.current = new Set();
    let savedQuiet = false;
    try {
      savedQuiet = localStorage.getItem(`np:quiet-team:${userId}`) === 'true';
      for (const key of ['welcome', 'daily-move']) if (localStorage.getItem(`np:team-banter:${userId}:${key}`) === 'seen') seen.current.add(key);
    } catch { /* Decoration remains usable when local storage is unavailable. */ }
    setPreference({ userId, quiet: savedQuiet });
    return () => { if (timer.current !== null) clearTimeout(timer.current); };
  }, [userId, dismiss]);
  useEffect(() => { if (blocked || quiet || interrupted) dismiss(); }, [blocked, quiet, interrupted, dismiss]);
  useEffect(() => {
    function update() {
      const active = document.activeElement;
      const unsafe = document.hidden || !!active?.closest(EDITING) || !!document.querySelector('[role="dialog"], [role="alertdialog"]');
      setInterrupted(unsafe);
      if (unsafe) dismiss();
    }
    function key(event: KeyboardEvent) { if (event.key === 'Escape') dismiss(); else if (!(event.target as Element | null)?.closest('[data-agent-rail]')) dismiss(); }
    function input() { dismiss(); update(); }
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', update);
    document.addEventListener('visibilitychange', update);
    document.addEventListener('keydown', key);
    document.addEventListener('input', input);
    update();
    return () => {
      document.removeEventListener('focusin', update); document.removeEventListener('focusout', update);
      document.removeEventListener('visibilitychange', update); document.removeEventListener('keydown', key);
      document.removeEventListener('input', input);
    };
  }, [dismiss]);
  const play = useCallback((trigger: BanterTrigger) => {
    if (blockedRef.current || document.hidden || document.activeElement?.closest(EDITING) || document.querySelector('[role="dialog"], [role="alertdialog"]')) return false;
    if (seen.current.has(trigger)) return false;
    const now = performance.now();
    if (now - lastSceneAt.current < 15000) return false;
    dismiss();
    lastSceneAt.current = now;
    const scene = pickBanter(trigger, sequence.current++, previous.current[trigger]);
    previous.current[trigger] = scene.id;
    if (trigger === 'welcome' || trigger === 'daily-move') {
      seen.current.add(trigger);
      try { localStorage.setItem(`np:team-banter:${userId}:${trigger}`, 'seen'); } catch { /* optional */ }
    }
    let index = 0;
    const show = () => {
      if (blockedRef.current || document.hidden || document.activeElement?.closest(EDITING) || document.querySelector('[role="dialog"], [role="alertdialog"]')) { dismiss(); return; }
      const next = scene.lines[index++];
      if (!next) { dismiss(); return; }
      setLine({ ...next, scene: scene.id, key: ++sequence.current });
      timer.current = setTimeout(show, 2800);
    };
    show();
    return true;
  }, [dismiss, userId]);
  useEffect(() => {
    const celebrate = () => { play('daily-move'); };
    window.addEventListener(DAILY_MOVE_BANTER_EVENT, celebrate);
    return () => window.removeEventListener(DAILY_MOVE_BANTER_EVENT, celebrate);
  }, [play]);
  const toggleQuiet = () => {
    const next = !quiet;
    dismiss(); setPreference({ userId, quiet: next });
    try { localStorage.setItem(`np:quiet-team:${userId}`, String(next)); } catch { /* optional */ }
  };
  return { quiet, toggleQuiet, play, dismiss, line: blocked || quiet || interrupted ? null : line, muted: blocked || quiet || interrupted };
}
