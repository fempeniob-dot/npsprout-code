export const dynamic = 'force-dynamic';

import { CustomDomainsClient } from '@/components/admin/custom-domains-client';
import { DomainSettingsStatus } from '@/components/domains/settings-status';

export default function CustomDomainsPage() {
  return (
    <div className="space-y-6">
      <DomainSettingsStatus />
      <CustomDomainsClient />
    </div>
  );
}
