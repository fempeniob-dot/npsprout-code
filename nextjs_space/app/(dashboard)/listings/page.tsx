import { GatedPage } from '@/components/gated-page';
import { DirectoryClient } from '@/components/listings/directory-client';

export const dynamic = 'force-dynamic';

export default function ListingsPage() {
  return (
    <GatedPage feature="listings">
      <DirectoryClient />
    </GatedPage>
  );
}
