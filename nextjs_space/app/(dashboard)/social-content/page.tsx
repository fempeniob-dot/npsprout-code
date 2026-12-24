import { SocialContentClient } from '@/components/social-content-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function SocialContentPage() {
  return <GatedPage feature="social-content"><SocialContentClient /></GatedPage>;
}
