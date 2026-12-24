import { redirect } from 'next/navigation';
import { GatedPage } from '@/components/gated-page';
import { ContentStudioClient } from '@/components/advanced/content-studio-client';

export const dynamic = 'force-dynamic';

// PARKED (Oct 2026): this preview is sample data only and is hidden from the sidebar
// and ⌘K. Direct links go Home until the owner brings it back — to restore,
// delete the redirect below and return the gated page again.
const PARKED = true;

export default function ContentStudioPage() {
  if (PARKED) redirect('/dashboard');
  return (
    <GatedPage feature="settings">
      <ContentStudioClient />
    </GatedPage>
  );
}
