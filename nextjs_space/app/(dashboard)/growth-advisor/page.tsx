import { GrowthAdvisorClient } from '@/components/growth-advisor-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function GrowthAdvisorPage() {
  return <GatedPage feature="growth-advisor"><GrowthAdvisorClient /></GatedPage>;
}
