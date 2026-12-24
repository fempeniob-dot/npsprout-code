'use client';

import { useEffect, useState } from 'react';

/**
 * Current time (ms) captured once on mount and refreshed on an interval.
 * Keeps "N days ago / until" math out of render so the value is stable
 * between first paint and re-renders (React purity rule).
 */
export function useNow(refreshMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!refreshMs) return;
    const id = setInterval(() => setNow(Date.now()), refreshMs);
    return () => clearInterval(id);
  }, [refreshMs]);
  return now;
}
