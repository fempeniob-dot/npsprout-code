export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getFeatureAccess } from '@/lib/feature-access';
import { computeDashboardSummary } from '@/lib/home/dashboard-summary';
import { computeResultsSummary } from '@/lib/home/results-summary';
import { computeFirstReferralProgress } from '@/lib/home/first-referral-progress';
import { computeNextBestAction } from '@/lib/home/next-best-action';
import { computeActivation } from '@/lib/activation';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import type { HomePayload } from '@/lib/home/types';

/**
 * GET /api/home — one aggregate payload for the member Home + shell.
 *
 * Replaces four to six parallel requests (dashboard-summary, results-summary,
 * first-referral-progress, next-best-action and N× feature-access) with a
 * single authenticated call. Each section is computed independently with
 * Promise.allSettled, so one failing query degrades that card to `null`
 * instead of turning the whole page into a 500. Results are cached per user
 * for 60 s in memory (`?fresh=1` bypasses the cache) to keep bursts of
 * navigation from re-running ~40 queries against the shared database.
 */

const CACHE_TTL_MS = 60_000;
const CACHE_MAX_USERS = 500;

const cache = new Map<string, { at: number; payload: HomePayload }>();

function pruneCache() {
  if (cache.size <= CACHE_MAX_USERS) return;
  const cutoff = Date.now() - CACHE_TTL_MS;
  for (const [key, entry] of cache) {
    if (entry.at < cutoff) cache.delete(key);
  }
  if (cache.size > CACHE_MAX_USERS) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, cache.size - CACHE_MAX_USERS);
    for (const [key] of oldest) cache.delete(key);
  }
}

async function buildPayload(userId: string, empty = false): Promise<HomePayload> {
  const names = ['summary', 'results', 'referralProgress', 'nextBestAction', 'featureAccess', 'activation'] as const;
  const e = { empty };
  const settled = await Promise.allSettled([
    computeDashboardSummary(userId, e),
    computeResultsSummary(userId, e),
    computeFirstReferralProgress(userId, e),
    computeNextBestAction(userId, e),
    getFeatureAccess(userId),
    computeActivation(userId, e),
  ]);

  const degraded: string[] = [];
  const pick = <T,>(i: number): T | null => {
    const r = settled[i];
    if (r.status === 'fulfilled') return (r.value ?? null) as T | null;
    degraded.push(names[i]);
    console.error(`[api/home] section "${names[i]}" failed:`, r.reason);
    return null;
  };

  return {
    summary: pick(0),
    results: pick(1),
    referralProgress: pick(2),
    nextBestAction: pick(3),
    featureAccess: pick(4),
    activation: pick(5),
    degraded,
    generatedAt: new Date().toISOString(),
    cached: false,
  };
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = session.user.id;
    const preview = freeUserPreviewActive(session);
    const fresh = req.nextUrl.searchParams.get('fresh') === '1';

    // Never serve or store the admin "New Free User" preview through the real
    // per-user cache — it must not pollute (or be polluted by) real data.
    if (preview) {
      return NextResponse.json(await buildPayload(userId, true));
    }

    const hit = cache.get(userId);
    if (!fresh && hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return NextResponse.json({ ...hit.payload, cached: true });
    }

    const payload = await buildPayload(userId);
    // Only cache payloads where every section succeeded, so a transient DB
    // hiccup is retried on the next request instead of being served for 60 s.
    if (payload.degraded.length === 0) {
      cache.set(userId, { at: Date.now(), payload });
      pruneCache();
    }
    return NextResponse.json(payload);
  } catch (error) {
    console.error('[api/home] error:', error);
    return NextResponse.json({ error: 'Failed to load home' }, { status: 500 });
  }
}
