import { Metadata } from 'next';
import { ResourcesClient } from './resources-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Free Resources for PMHNPs | NP Sprout',
  description: 'Download free marketing templates, checklists, and frameworks designed specifically for psychiatric nurse practitioners in private practice.',
  openGraph: {
    title: 'Free Marketing Resources for PMHNPs',
    description: 'Scripts, templates, checklists, and frameworks to grow your psychiatric practice.',
  },
};

export default function ResourcesPage() {
  return <ResourcesClient />;
}
