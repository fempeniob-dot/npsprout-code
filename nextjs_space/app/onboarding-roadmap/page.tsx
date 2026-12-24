export const dynamic = 'force-dynamic';

import { OnboardingRoadmapClient } from '@/components/onboarding-roadmap-client';

export const metadata = {
  title: 'Onboarding Roadmap',
  description: 'The step-by-step path for onboarding a beta tester to a working marketing engine.',
};

export default function OnboardingRoadmapPage() {
  return (
    <div className="min-h-screen bg-neutral-50">
      <OnboardingRoadmapClient />
    </div>
  );
}
