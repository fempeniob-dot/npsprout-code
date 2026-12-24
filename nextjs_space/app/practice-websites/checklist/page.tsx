import { Metadata } from 'next';
import { ChecklistClient } from './checklist-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'The Converting Psychiatric Website Checklist | NP Sprout',
  description:
    'The 8 things every psychiatric practice website needs to turn visitors into booked patients. A free, print-friendly checklist for PMHNPs.',
  openGraph: {
    title: 'The Converting Psychiatric Website Checklist',
    description: 'The 8 essentials that turn website visitors into booked psychiatric patients.',
  },
};

export default function ChecklistPage() {
  return <ChecklistClient />;
}
