import { CommunityGroupsClient } from '@/components/community-groups-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function CommunityGroupsPage() {
  return <GatedPage feature="community-groups"><CommunityGroupsClient /></GatedPage>;
}
