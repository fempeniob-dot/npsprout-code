import { WebsitePremiumStudio } from '@/components/website-premium-studio';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function WebsitePremiumStudioPage() {
  return (
    <GatedPage feature="website-builder">
      <WebsitePremiumStudio />
    </GatedPage>
  );
}
