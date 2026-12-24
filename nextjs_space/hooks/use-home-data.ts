'use client';

import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { HomePayload } from '@/lib/home/types';

export type { HomePayload };

interface HomeDataValue {
  /** True when a HomeDataProvider is mounted above the consumer. */
  available: boolean;
  data: HomePayload | null;
  loading: boolean;
  /** Set only when every attempt failed; consumers should degrade quietly. */
  error: string | null;
  /** Re-fetch, bypassing the server cache. */
  refresh: () => Promise<void>;
}

const noop = async () => {};

const HomeDataContext = createContext<HomeDataValue>({
  available: false,
  data: null,
  loading: false,
  error: null,
  refresh: noop,
});

// Quiet retry schedule: the shared database occasionally rejects a burst of
// connections; a short back-off almost always succeeds and never surfaces a
// logged 500 to the member.
const RETRY_DELAYS_MS = [1500, 5000];

async function fetchHome(fresh: boolean, signal: AbortSignal): Promise<HomePayload> {
  const res = await fetch(fresh ? '/api/home?fresh=1' : '/api/home', { cache: 'no-store', signal });
  if (!res.ok) throw new Error(`home ${res.status}`);
  return res.json();
}

export function HomeDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (fresh: boolean, controller: AbortController) => {
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      try {
        const payload = await fetchHome(fresh || attempt > 0, controller.signal);
        if (controller.signal.aborted) return;
        setData(payload);
        setError(null);
        setLoading(false);
        return;
      } catch (err) {
        if (controller.signal.aborted) return;
        if (attempt === RETRY_DELAYS_MS.length) {
          setError(err instanceof Error ? err.message : 'home failed');
          setLoading(false);
          return;
        }
        await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
      }
    }
  }, []);

  const load = useCallback((fresh: boolean): AbortController => {
    const controller = new AbortController();
    setLoading(true);
    void run(fresh, controller);
    return controller;
  }, [run]);

  useEffect(() => {
    // Deferred a tick so the initial fetch never sets state synchronously inside the effect.
    let controller: AbortController | undefined;
    const t = setTimeout(() => {
      controller = load(false);
    }, 0);
    return () => {
      clearTimeout(t);
      controller?.abort();
    };
  }, [load]);

  const refresh = useCallback(async () => {
    load(true);
  }, [load]);

  const value = useMemo<HomeDataValue>(
    () => ({ available: true, data, loading, error, refresh }),
    [data, loading, error, refresh],
  );

  return createElement(HomeDataContext.Provider, { value }, children);
}

/**
 * Read the shared Home payload. When no provider is mounted (`available` is
 * false) consumers keep their own per-route fetch as a fallback.
 */
export function useHomeData(): HomeDataValue {
  return useContext(HomeDataContext);
}
