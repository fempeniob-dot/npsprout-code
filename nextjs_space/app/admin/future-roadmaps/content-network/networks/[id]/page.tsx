import { ContentNetworkEditorClient } from '@/components/admin/content-network-editor-client';

// Admin-only (protected by app/admin/layout.tsx).
export const dynamic = 'force-dynamic';

export default async function ContentNetworkDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ContentNetworkEditorClient networkId={id} />;
}
