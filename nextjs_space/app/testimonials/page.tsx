import { Metadata } from 'next';
import { GlassPageShell } from '@/components/marketing-glass/glass-page-shell';
import { GlassTestimonials } from '@/components/marketing-glass/glass-testimonials';

export const metadata: Metadata = {
  title: 'Testimonials | NP Sprout',
  description: 'Psychiatric nurse practitioners on what changed when they stopped guessing and started running a referral-based practice.',
};

export default function TestimonialsPage() {
  return (
    <GlassPageShell>
      <GlassTestimonials />
    </GlassPageShell>
  );
}
