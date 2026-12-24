import { Metadata } from 'next';
import { GlassPageShell } from '@/components/marketing-glass/glass-page-shell';
import { GlassPricingPlans } from '@/components/pricing/glass-pricing-plans';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Plans & Pricing | NP Sprout',
  description:
    'Compare Free and Pro: shared member tools, one welcome mail credit, ten branded email sends per month and one lead enrichment per day on Free. Pro remains $199/month.',
  openGraph: {
    title: 'Plans & Pricing — NP Sprout',
    description:
      'Start free. Experience the tools. Upgrade for more capacity. Compare included credits, reset periods, website tools and outreach allowances.',
  },
};

export default function PricingPage() {
  return (
    <GlassPageShell>
      <main className="py-14 sm:py-20">
        <GlassPricingPlans />
      </main>
    </GlassPageShell>
  );
}
