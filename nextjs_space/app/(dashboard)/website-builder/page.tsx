import { headers } from 'next/headers';
import { WebsiteBuilderClient } from '@/components/website-builder-client';
import { GatedPage } from '@/components/gated-page';
import { sproutBuilderStageEnabled } from '@/lib/sprout-builder-stage';
import { getDomainAccess } from '@/lib/domains/access';

export const dynamic = 'force-dynamic';

export default async function WebsiteBuilderPage() {
  const [sectionBuilderEnabled, domainAccess] = await Promise.all([
    Promise.resolve(sproutBuilderStageEnabled(await headers())),
    getDomainAccess(),
  ]);
  return (
    <GatedPage feature="website-builder">
      <WebsiteBuilderClient
        sectionBuilderEnabled={sectionBuilderEnabled}
        domainStartSite={domainAccess.state === 'allowed' ? domainAccess.site : undefined}
      />
    </GatedPage>
  );
}
