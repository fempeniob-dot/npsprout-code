import { Suspense } from 'react';
import { SupportInboxClient } from '@/components/support/support-inbox-client';

export const dynamic = 'force-dynamic';

export default function SupportPage() {
  return (
    <Suspense fallback={null}>
      <SupportInboxClient />
    </Suspense>
  );
}
