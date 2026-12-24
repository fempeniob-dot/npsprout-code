import { AnalyticsClient } from '@/components/analytics-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function AnalyticsPage() {
  return <GatedPage feature="analytics"><AnalyticsClient /></GatedPage>;
}
