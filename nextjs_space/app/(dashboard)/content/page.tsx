import { Suspense } from 'react';
import { ContentHubClient } from '@/components/content-hub-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function ContentPage() {
  return (
    <GatedPage feature="social-content">
      <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading...</div>}>
        <ContentHubClient />
      </Suspense>
    </GatedPage>
  );
}
