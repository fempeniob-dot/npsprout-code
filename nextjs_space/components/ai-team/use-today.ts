'use client';
import { useCallback, useEffect, useState } from 'react';
import type { Today } from '@/lib/ai-team/today';
import { answerQuestion, settleAction, TEAM_CHANGED } from './team-api';

/** The Standard home's feed, and the one way anything on it is settled. */
export function useToday() {
  const [data, setData] = useState<Today | null>(null), [error, setError] = useState('');
  const [busy, setBusy] = useState<Record<string, true>>({}), [notes, setNotes] = useState<{ id: string; ok: boolean; text: string }[]>([]);
  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/ai-team/today', { cache: 'no-store' });
      if (!response.ok) throw new Error();
      setData(await response.json()); setError('');
    } catch { setError("I couldn't load what your team did. Try again in a moment."); }
  }, []);
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 20000), changed = () => void load();
    window.addEventListener(TEAM_CHANGED, changed);
    return () => { window.clearInterval(timer); window.removeEventListener(TEAM_CHANGED, changed); };
  }, [load]);

  const settle = useCallback(async (item: Today['needs'][number], yes: boolean) => {
    setBusy(old => ({ ...old, [item.messageId]: true }));
    let note: { ok: boolean; text: string } | null;
    if (item.action) {
      const result = await settleAction(item.messageId, yes ? 'APPROVE' : 'CANCEL');
      note = result.status === 'cancelled' ? null : { ok: result.ok, text: result.summary };
    } else {
      const result = await answerQuestion(item.messageId, yes);
      note = yes || !result.ok ? { ok: result.ok, text: result.text || 'On it.' } : null;
    }
    if (note) { const next = { id: item.messageId, ...note }; setNotes(old => [...old.filter(x => x.id !== item.messageId), next].slice(-4)); }
    await load();
    setBusy(({ [item.messageId]: _, ...rest }) => rest);
  }, [load]);
  return { data, error, busy, notes, load, settle };
}
