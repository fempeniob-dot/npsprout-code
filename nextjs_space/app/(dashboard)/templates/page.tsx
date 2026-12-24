import { TemplatesClient } from '@/components/templates-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function TemplatesPage() {
  return <GatedPage feature="templates"><TemplatesClient /></GatedPage>;
}
