import { Metadata } from 'next';
import { ReferralNetworkLanding } from '@/components/referral-network-landing';
import { GlassPageShell } from '@/components/marketing-glass/glass-page-shell';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Build Your Referral Network | NP Sprout',
  description:
    'Build referral relationships with nearby providers and real-pen handwritten mail. Choose a recipient, write, preview, confirm addresses, and approve each send — built for psychiatric nurse practitioners.',
  openGraph: {
    title: 'Build Your Referral Network — for PMHNPs',
    description:
      'See real-pen handwritten mail, explore sample introduction notes, and follow the five-step process. Your message, your recipients, your approval.',
  },
};

export default function ReferralNetworkPage() {
  return (
    <GlassPageShell>
      <ReferralNetworkLanding />
    </GlassPageShell>
  );
}
