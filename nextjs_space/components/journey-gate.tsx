'use client';

import { useFeatureAccess } from '@/hooks/use-feature-access';
import { JourneyLocked } from '@/components/journey-locked';

// Setup-path check only: leaves plan/Academy gating exactly as it was.
export function JourneyGate({ feature, children }: { feature: string; children: React.ReactNode }) {
  const { loading, journey, isJourneyLocked } = useFeatureAccess();
  if (!loading && journey && isJourneyLocked(feature)) {
    return <JourneyLocked feature={feature} journey={journey} />;
  }
  return <>{children}</>;
}
