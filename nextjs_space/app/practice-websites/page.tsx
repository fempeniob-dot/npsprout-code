import { Metadata } from 'next';
import { PracticeWebsitesLanding } from '@/components/practice-websites-landing';
import { GlassPageShell } from '@/components/marketing-glass/glass-page-shell';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Patient-Ready Psychiatric Practice Websites | NP Sprout',
  description:
    'Launch a conversion-focused website for your psychiatric practice in about 5 minutes. Purpose-built templates, credibility-first layouts, and copy written for PMHNPs — no designer or developer needed.',
  openGraph: {
    title: 'Patient-Ready Psychiatric Practice Websites',
    description:
      'A beautiful, credible website that turns visitors into booked patients — built specifically for psychiatric nurse practitioners.',
  },
};

export default function PracticeWebsitesPage() {
  return (
    <GlassPageShell>
      <PracticeWebsitesLanding />
    </GlassPageShell>
  );
}
