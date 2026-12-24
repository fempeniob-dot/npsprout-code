import { FollowUpSequencesClient } from '@/components/follow-up-sequences-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function FollowUpSequencesPage() {
  return <GatedPage feature="follow-up-sequences"><FollowUpSequencesClient showGuide /></GatedPage>;
}
