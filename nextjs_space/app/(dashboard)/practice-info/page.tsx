import { Suspense } from 'react';
import { GatedPage } from '@/components/gated-page';
import { PracticeInfoView } from '@/components/practice-interview/practice-info-view';

export const dynamic = 'force-dynamic';

// The one Practice Information editor. Home and Settings link here.
// Shows the Practice Interview Agent until the five basics are complete; the
// form (PracticeAssetsHub mode="editor") stays the editable master view.
export default function PracticeInfoPage() {
  return (
    <GatedPage feature="dashboard">
      <Suspense fallback={null}>
        <PracticeInfoView />
      </Suspense>
    </GatedPage>
  );
}
