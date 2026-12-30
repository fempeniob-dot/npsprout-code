import { FeatureLocked } from '@/components/feature-locked';
import { COMING_SOON_TOOLS } from '@/lib/feature-access';

export const dynamic = 'force-dynamic';

// Reviews is coming soon for everyone, so there is no gate to pass: every member sees this screen.
export default function ReviewsPage() {
  return <FeatureLocked info={{ ...COMING_SOON_TOOLS.reviews, unlockMethod: 'coming-soon', courseTitle: 'Getting Reviews Without Being Awkward' }} />;
}
