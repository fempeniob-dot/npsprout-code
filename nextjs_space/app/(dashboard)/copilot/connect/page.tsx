import { Suspense } from 'react';
import { CopilotConnectClient } from '@/components/copilot/connect-client';

export const dynamic = 'force-dynamic';

export default function CopilotConnectPage() {
  return (
    <Suspense fallback={null}>
      <CopilotConnectClient />
    </Suspense>
  );
}
