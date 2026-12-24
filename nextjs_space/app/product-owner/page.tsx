import { Metadata } from 'next';
import { ProductOwnerBriefing } from '@/components/product-owner-briefing';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Product Owner Briefing · Confidential',
  description: 'Internal, unlisted briefing for the incoming product owner.',
  robots: { index: false, follow: false },
};

export default function ProductOwnerPage() {
  return <ProductOwnerBriefing />;
}
