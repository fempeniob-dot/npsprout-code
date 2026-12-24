import { PracticeAssetsHub } from '@/components/practice-assets-hub';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

// The one Brand Kit editor. Home links here and shows only the missing inputs.
export default function PracticeBrandKitPage() {
  return (
    <GatedPage feature="dashboard">
      <PracticeAssetsHub mode="brand-kit" />
    </GatedPage>
  );
}
