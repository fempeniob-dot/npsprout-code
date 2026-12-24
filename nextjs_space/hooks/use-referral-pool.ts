'use client';

/**
 * useReferralPool — one shared read of the member's local referral pool.
 *
 * The pool endpoint hits NPPES / CDC PLACES / Census (behind a 30-day cache on
 * the server). To stop the Pipeline strip, the Discover card and the dashboard
 * tile from triple-fetching, the result is cached in module memory for the life
 * of the browser session; every consumer gets the SAME object, so the number is
 * identical everywhere. `reload()` forces a fresh fetch.
 */
import { useCallback, useEffect, useState } from 'react';

export type PoolBand = 'strong' | 'healthy' | 'competitive' | 'limited-data';
export type DemandStyle = 'email' | 'note' | 'web';

export interface PoolDTO {
  zip: string;
  therapists: number;
  therapistsCapped: boolean;
  prescribers: number;
  prescribersCapped: boolean;
  therapistsPerPrescriber: number | null;
  mentalDistressPct: number | null;
  distressedAdultsEst: number | null;
  population: number | null;
  band: PoolBand;
  bandLabel: string;
  demandSentences: Record<DemandStyle, string | null>;
  sources: string[];
  dataVintage: string;
}

export interface PoolResponse {
  ok?: boolean;
  zip?: string;
  city?: string | null;
  state?: string | null;
  pool?: PoolDTO;
  error?: string;
  message?: string;
}

let _cache: PoolResponse | null = null;
let _inflight: Promise<PoolResponse> | null = null;

async function fetchPool(): Promise<PoolResponse> {
  const res = await fetch('/api/market-intelligence/referral-pool');
  return (await res.json()) as PoolResponse;
}

export function useReferralPool() {
  const [data, setData] = useState<PoolResponse | null>(_cache);
  const [loading, setLoading] = useState(!_cache);

  const load = useCallback(async (force = false) => {
    if (_cache && !force) {
      setData(_cache);
      setLoading(false);
      return _cache;
    }
    if (force) {
      _cache = null;
      _inflight = null;
    }
    setLoading(true);
    try {
      if (!_inflight) _inflight = fetchPool();
      const json = await _inflight;
      _cache = json;
      setData(json);
      return json;
    } catch {
      const err: PoolResponse = { error: 'server_error', message: 'Could not read your referral pool right now.' };
      setData(err);
      return err;
    } finally {
      _inflight = null;
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return { data, loading, reload: () => load(true) };
}

/** Human area label from a pool response. */
export function poolAreaLabel(d: PoolResponse | null): string {
  if (!d) return 'your area';
  if (d.city && d.state) return `${d.city}, ${d.state}`;
  if (d.pool?.zip) return `the ${d.pool.zip} area`;
  if (d.zip) return `the ${d.zip} area`;
  return 'your area';
}
