'use client';
// The member's approved follow-ups, and what can be done with one.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FollowupStatus } from '@/lib/outreach/followups';
import { OPEN } from './words';

const LIST = '/api/outreach/followups';

/**
 * `runs` is null until the first load works. A later load that fails keeps what is on screen and sets `error`.
 * The actions take a run id and answer with null, or with the words to show on that run.
 */
export function useFollowups(contactId?: string) {
  const [loaded, setLoaded] = useState<{ of?: string; runs: FollowupStatus[] } | null>(null);
  const [failed, setFailed] = useState<{ of?: string } | null>(null);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const response = await fetch(contactId ? `${LIST}?contactId=${encodeURIComponent(contactId)}` : LIST, { cache: 'no-store' });
      if (!response.ok) throw new Error();
      const { runs } = await response.json();
      if (!Array.isArray(runs)) throw new Error();
      // An older answer never replaces a newer one.
      if (mine !== latest.current) return;
      setLoaded({ of: contactId, runs }); setFailed(null);
    } catch {
      if (mine === latest.current) setFailed({ of: contactId });
    }
  }, [contactId]);

  useEffect(() => {
    void reload();
    // A reply or an opt-out arrives on its own, so look again now and then while the page is in front.
    const timer = setInterval(() => { if (typeof document === 'undefined' || document.visibilityState === 'visible') void reload(); }, 20000);
    return () => clearInterval(timer);
  }, [reload]);

  const send = useCallback(async (url: string, method: 'PATCH' | 'POST', body: object, failed: string = OPEN.failedAction): Promise<string | null> => {
    let problem: string | null = null;
    try {
      const response = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (!response.ok) problem = (await response.json().catch(() => null))?.error || failed;
    } catch {
      problem = failed;
    }
    // Also after a refusal: it usually means the list on screen is old.
    await reload();
    return problem;
  }, [reload]);

  const change = useCallback((runId: string, action: 'stop' | 'pause' | 'resume') => send(`/api/outreach/sequences/runs/${encodeURIComponent(runId)}`, 'PATCH', { action }, action === 'stop' ? OPEN.failedStop : OPEN.failedChange), [send]);
  const stop = useCallback((runId: string) => change(runId, 'stop'), [change]);
  const pause = useCallback((runId: string) => change(runId, 'pause'), [change]);
  const resume = useCallback((runId: string) => change(runId, 'resume'), [change]);
  const seen = useCallback((runId: string) => send(LIST, 'POST', { runId, action: 'seen' }), [send]);

  // Never show one contact's runs under another.
  const runs = loaded && loaded.of === contactId ? loaded.runs : null;
  const error = failed && failed.of === contactId ? OPEN.failedLoad : null;
  return { runs, error, reload, stop, pause, resume, seen };
}
