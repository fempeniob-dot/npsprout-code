'use client';

import { useEffect, useMemo, useState } from 'react';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { COACH_TOURS } from '@/components/coach-tour';
import { loadGuideSnapshot, GUIDE_PROGRESS_EVENT, type GuideSnapshot } from '@/lib/guide-autoplay';
import { computeMastery, MASTERY_STAGES, type MasteryResult } from '@/lib/mastery';

const GUIDE_STEPS: Record<string, number> = {};
for (const def of MASTERY_STAGES) {
  for (const id of def.guides) GUIDE_STEPS[id] = COACH_TOURS[id]?.steps.length ?? 0;
}

/**
 * Mastery progress for the setup ladder: guide steps done + milestones reached.
 * Returns null while the ladder is not active for this member (Pro, admins,
 * Academy accounts) or before the first data arrives.
 */
export function useMastery(): MasteryResult | null {
  const { journey } = useFeatureAccess();
  const [snap, setSnap] = useState<GuideSnapshot | null>(null);

  useEffect(() => {
    if (!journey) return;
    let cancelled = false;
    const load = () => {
      void loadGuideSnapshot().then((s) => {
        if (!cancelled) setSnap(s ? { autoGuides: s.autoGuides, progress: { ...s.progress } } : { autoGuides: false, progress: {} });
      });
    };
    load();
    window.addEventListener(GUIDE_PROGRESS_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(GUIDE_PROGRESS_EVENT, load);
    };
  }, [journey]);

  return useMemo(() => {
    if (!journey) return null;
    return computeMastery({ guideSteps: GUIDE_STEPS, progress: snap?.progress ?? {}, journey });
  }, [journey, snap]);
}
