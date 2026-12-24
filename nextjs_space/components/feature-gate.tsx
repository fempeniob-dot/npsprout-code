'use client';

import { useFeatureAccess } from '@/hooks/use-feature-access';
import { FeatureLocked } from '@/components/feature-locked';
import { JourneyLocked } from '@/components/journey-locked';
import { ToolSandbox, SANDBOXABLE_FEATURES } from '@/components/tool-sandbox';
import { Loader2 } from 'lucide-react';

interface FeatureGateProps {
  feature: string;
  children: React.ReactNode;
}

export function FeatureGate({ feature, children }: FeatureGateProps) {
  const { loading, isUnlocked, getLockedInfo, journey, isJourneyLocked } = useFeatureAccess();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Website-first setup path for new members comes before plan gating.
  if (journey && isJourneyLocked(feature)) {
    return <JourneyLocked feature={feature} journey={journey} />;
  }

  if (!isUnlocked(feature)) {
    const info = getLockedInfo(feature);
    if (info) {
      // Show interactive sandbox preview for supported tools instead of static lock screen.
      // Coming-soon (parked) tools always use the lock screen's coming-soon variant.
      if (info.unlockMethod !== 'coming-soon' && SANDBOXABLE_FEATURES.includes(feature)) {
        return <ToolSandbox info={info} />;
      }
      return <FeatureLocked info={info} />;
    }
  }

  return <>{children}</>;
}
