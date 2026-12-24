'use client';

import { useState, useEffect } from 'react';
import type { OnboardingState } from '@/lib/onboarding/state';

// Shared, deduped fetch of the onboarding selector with a short cache, mirroring
// use-feature-access so several consumers on a page share one request.
const CACHE_TTL_MS = 60_000;
let cached: { at: number; value: { enabled: boolean; state: OnboardingState } } | null = null;
let inflight: Promise<{ enabled: boolean; state: OnboardingState } | null> | null = null;
const listeners = new Set<() => void>();

function load(force = false): Promise<{ enabled: boolean; state: OnboardingState } | null> {
  if (!force && cached && Date.now() - cached.at < CACHE_TTL_MS) return Promise.resolve(cached.value);
  if (inflight) return inflight;
  inflight = fetch('/api/onboarding-state', force ? { cache: 'no-store' } : undefined)
    .then((r) => (r.ok ? r.json() : null))
    .then((data: { enabled: boolean; state: OnboardingState } | null) => {
      if (data) {
        cached = { at: Date.now(), value: data };
        listeners.forEach((fn) => fn());
      }
      return data;
    })
    .catch(() => null)
    .finally(() => { inflight = null; });
  return inflight;
}

// Call after an unlock action (save info, publish, request listing, add contact)
// so every surface refetches the fresh state without a page reload.
export async function refreshOnboardingState(): Promise<void> {
  await load(true);
}

export function useOnboardingState() {
  const [data, setData] = useState<{ enabled: boolean; state: OnboardingState } | null>(cached?.value ?? null);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    let cancelled = false;
    const sync = () => { if (!cancelled) setData(cached?.value ?? null); };
    listeners.add(sync);
    load().then((d) => {
      if (cancelled) return;
      if (d) setData(d);
      setLoading(false);
    });
    return () => { cancelled = true; listeners.delete(sync); };
  }, []);

  return {
    loading,
    enabled: data?.enabled ?? false,
    state: data?.state ?? null,
  };
}
