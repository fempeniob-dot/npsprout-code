'use client';

import { GuideMeButton } from '@/components/coach-tour';
import { OnboardingProgressDrawer } from '@/components/onboarding-progress-drawer';
import { useSetupHeroActive } from '@/components/activation-checklist';

/**
 * Home top row (progress drawer + page tour). While the setup checklist is the
 * hero, both live inside it instead, so this row stays empty to avoid a
 * second, competing guide.
 */
export function HomeGuideRow() {
  const setupHeroActive = useSetupHeroActive();
  if (setupHeroActive !== false) return null;
  return (
    <div className="flex justify-end items-center gap-2">
      <OnboardingProgressDrawer />
      <GuideMeButton tourId="home-first-look" />
    </div>
  );
}
