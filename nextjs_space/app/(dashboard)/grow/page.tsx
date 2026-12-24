import { GrowJourney } from '@/components/grow-journey';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';

export const dynamic = 'force-dynamic';

export default function GrowPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6">
      <div className="mb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Grow My Practice</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Your personalized path. Do one step at a time — learn it, then put it live.
          </p>
        </div>
        <GuideMeButton tourId="grow-journey-tour" className="self-start shrink-0" />
        <CoachTour tourId="grow-journey-tour" />
      </div>
      <GrowJourney />
    </div>
  );
}
