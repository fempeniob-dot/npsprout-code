'use client';

import { useState, useEffect } from 'react';
import type { FeatureAccessResult } from '@/lib/feature-access';
import { useHomeData } from '@/hooks/use-home-data';
import { useActor } from '@/components/actor-preview';
import {
  advancePreviewJourney, isNewUserPreviewActive, previewJourneyFor, readPreviewJourneyStage,
  type JourneyEvent, type JourneyInfo, type JourneyStage,
} from '@/lib/journey';

// One in-flight request shared by every component that asks for feature access
// on the same page (the sidebar, gates, pillars, search…), plus a short cache so
// route changes do not re-hit the API. Previously each consumer fetched on its own.
const CACHE_TTL_MS = 60_000;
let cached: { at: number; value: FeatureAccessResult } | null = null;
let inflight: Promise<FeatureAccessResult | null> | null = null;

function loadFeatureAccess(): Promise<FeatureAccessResult | null> {
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return Promise.resolve(cached.value);
  if (inflight) return inflight;
  inflight = fetch('/api/feature-access')
    .then((r) => (r.ok ? r.json() : null))
    .then((data: FeatureAccessResult | null) => {
      if (data) cached = { at: Date.now(), value: data };
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

// Fresher setup-path state shared by every consumer (sidebar + page gates), so a
// tool unlocks everywhere the moment the website is built, without waiting for
// the 60s Home cache. undefined = no fresh value yet.
let journeyOverride: JourneyInfo | null | undefined;
const journeyListeners = new Set<() => void>();
let journeyRefreshAt = 0;

// `event` names the ladder action that just happened (publish / contact /
// listing). Real members get a fresh server read; the admin "New Free User"
// preview advances its simulated stage instead (admins are never gated server-side).
export async function refreshJourney(minIntervalMs = 5_000, event?: JourneyEvent): Promise<boolean> {
  if (isNewUserPreviewActive()) {
    if (event && advancePreviewJourney(event)) journeyListeners.forEach((fn) => fn());
    return true;
  }
  if (Date.now() - journeyRefreshAt < minIntervalMs) return false;
  journeyRefreshAt = Date.now();
  try {
    const r = await fetch('/api/feature-access', { cache: 'no-store' });
    if (!r.ok) return false;
    const data = (await r.json()) as FeatureAccessResult;
    cached = { at: Date.now(), value: data };
    journeyOverride = data.journey ?? null;
    journeyListeners.forEach((fn) => fn());
    // /api/home caches featureAccess server-side for 60 s; rebuild it now so a
    // full reload right after a milestone does not show the tools locked again.
    await fetch('/api/home?fresh=1', { cache: 'no-store' }).catch(() => {});
    return true;
  } catch {
    // Background consumers stay quiet; a form can keep its saved entries and
    // offer Continue again rather than navigating into a stale locked gate.
    return false;
  }
}

export function useFeatureAccess() {
  const home = useHomeData();
  const homeAccess = home.available ? home.data?.featureAccess ?? null : null;
  const [access, setAccess] = useState<FeatureAccessResult | null>(homeAccess);
  const [loading, setLoading] = useState(!homeAccess);

  useEffect(() => {
    let cancelled = false;
    // Preferred source: the /api/home aggregate (one request for the whole shell).
    if (homeAccess) {
      cached = { at: Date.now(), value: homeAccess };
      setAccess(homeAccess);
      setLoading(false);
      return;
    }
    // Provider still loading — wait for it rather than firing a second request.
    if (home.available && home.loading) return;
    // No provider, or the aggregate degraded: fall back to the deduped direct fetch.
    loadFeatureAccess().then((data) => {
      if (cancelled) return;
      if (data) setAccess(data);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [homeAccess, home.available, home.loading]);

  const { actor } = useActor();
  const [freshJourney, setFreshJourney] = useState<JourneyInfo | null | undefined>(journeyOverride);
  // Read the stored stage up front so a late-mounting consumer never renders a
  // stale stage 1 (which would rewind the celebration's "last seen" stage).
  // Only used once the preview actor is applied after hydration.
  const [previewStage, setPreviewStage] = useState<JourneyStage>(readPreviewJourneyStage);
  useEffect(() => {
    const sync = () => {
      setFreshJourney(journeyOverride);
      setPreviewStage(readPreviewJourneyStage());
    };
    sync();
    journeyListeners.add(sync);
    return () => { journeyListeners.delete(sync); };
  }, []);

  const isUnlocked = (feature: string) => access?.unlocked?.includes(feature) ?? true;
  const getLockedInfo = (feature: string) => access?.locked?.find((l) => l.feature === feature) ?? null;

  // Website-first setup path. The admin "New Free User" preview walks a
  // simulated ladder client-side (no database change) so admins can test it.
  const journey: JourneyInfo | null =
    actor === 'free_new_user' && access?.mvpMode === 'focused'
      ? previewJourneyFor(previewStage)
      : freshJourney !== undefined
        ? freshJourney
        : access?.journey ?? null;
  const isJourneyLocked = (feature: string) => !!journey?.lockedFeatures.includes(feature);

  return { access, loading, isUnlocked, getLockedInfo, journey, isJourneyLocked };
}
