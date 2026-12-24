import { BioGeneratorClient } from '@/components/bio-generator-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function BioGeneratorPage() {
  return <GatedPage feature="bio-generator"><BioGeneratorClient /></GatedPage>;
}
