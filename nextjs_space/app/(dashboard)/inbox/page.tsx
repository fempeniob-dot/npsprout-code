import NpInboxClient from '@/components/np-inbox/np-inbox-client';
import { UnifiedInbox } from '@/components/unified-inbox/unified-inbox';

export const dynamic = 'force-dynamic';

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  // The layout with tabs keeps the tools the new one leaves out: assigning texts, tags, saved replies and the inquiry board.
  return (
    <div data-sensitive-page="true">
      {(await searchParams).view === 'older' ? <NpInboxClient /> : <UnifiedInbox />}
    </div>
  );
}
