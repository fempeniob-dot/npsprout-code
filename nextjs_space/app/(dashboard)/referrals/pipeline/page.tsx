import { Suspense } from 'react';
import { ReferralHubClient } from '@/components/referral-hub-client';
import { JourneyGate } from '@/components/journey-gate';

export const dynamic = 'force-dynamic';

export default function ReferralsPipelinePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading...</div>}>
      <JourneyGate feature="referrals">
        <ReferralHubClient focus="pipeline" />
      </JourneyGate>
    </Suspense>
  );
}
