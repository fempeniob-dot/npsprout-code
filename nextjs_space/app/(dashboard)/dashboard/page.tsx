import { DailyMovesClient } from '@/components/daily-moves-client';
import { PracticeAssetsHub } from '@/components/practice-assets-hub';
import { PracticePulseHero } from '@/components/practice-pulse-hero';
import { OnboardingSummaries } from '@/components/onboarding-summaries';
import { GatedPage } from '@/components/gated-page';
import { CoachTour } from '@/components/coach-tour';
import { HomeGuideRow } from '@/components/home-guide-row';
import { PractitionerLeaderboard } from '@/components/practitioner-leaderboard';
import HomeTeamCard from '@/components/ai-team/home-team-card';

export const dynamic = 'force-dynamic';

export default function DashboardPage() {
  return (
    <GatedPage feature="dashboard">
      <div className="space-y-6">
        <HomeGuideRow />
        <HomeTeamCard />
        <PracticePulseHero />
        <div id="brand-kit" className="scroll-mt-24">
          <PracticeAssetsHub />
        </div>
        <OnboardingSummaries />
        <div id="daily-moves" className="scroll-mt-24" data-coach="home-daily-moves">
          <DailyMovesClient />
        </div>
        {/* Optional, low-priority: last on Home and collapsed until the member opens it */}
        <PractitionerLeaderboard />
      </div>
      <CoachTour tourId="home-first-look" />
    </GatedPage>
  );
}
