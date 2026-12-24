import type { Metadata } from 'next';
import { VisibilityCheckClient } from './visibility-check-client';

export const metadata: Metadata = {
  title: 'Free Visibility Check for PMHNPs | NP Sprout',
  description:
    'An instant, verify-only check of your NPI record, practice website, and referral radius. No email required. We only report what we can actually confirm.',
};

export default function VisibilityCheckPage() {
  return <VisibilityCheckClient />;
}
