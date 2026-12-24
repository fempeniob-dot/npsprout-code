import { Metadata } from 'next';
import { GlassPageShell } from '@/components/marketing-glass/glass-page-shell';
import { GlassHowItWorks } from '@/components/marketing-glass/glass-how-it-works';

export const metadata: Metadata = {
  title: 'How It Works | NP Sprout',
  description:
    'Referral relationships, a practice website that converts, and attribution tracking so you know what actually fills your schedule.',
};

export default function HowItWorksPage() {
  return (
    <GlassPageShell>
      <GlassHowItWorks />
    </GlassPageShell>
  );
}
