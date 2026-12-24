import { ContentNetworkListClient } from '@/components/admin/content-network-list-client';

// Admin-only (protected by app/admin/layout.tsx).
export const dynamic = 'force-dynamic';

export default function ContentNetworkListPage() {
  return <ContentNetworkListClient />;
}
