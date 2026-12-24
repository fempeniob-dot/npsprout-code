import { LeadAttributionClient } from '@/components/lead-attribution-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function LeadAttributionPage() {
  return <GatedPage feature="lead-attribution"><LeadAttributionClient /></GatedPage>;
}
