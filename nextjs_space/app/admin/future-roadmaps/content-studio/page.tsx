import { ContentStudioRoadmapClient } from '@/components/admin/content-studio-roadmap-client';

// Protected by the existing server-side admin layout; no member feature is enabled here.
export const dynamic = 'force-dynamic';

export default function ContentStudioRoadmapPage() {
  return <ContentStudioRoadmapClient />;
}
