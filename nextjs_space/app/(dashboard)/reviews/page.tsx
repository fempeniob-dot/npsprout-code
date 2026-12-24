import { ReviewBoosterClient } from '@/components/review-booster-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function ReviewsPage() {
  return <GatedPage feature="reviews"><ReviewBoosterClient /></GatedPage>;
}
