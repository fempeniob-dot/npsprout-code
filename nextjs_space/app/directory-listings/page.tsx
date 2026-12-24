import { Metadata } from 'next';
import { DirectoryListingsLanding } from '@/components/directory-listings-landing';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Directory Listings for Psychiatric Nurse Practitioners | NP Sprout',
  description:
    'Get listed everywhere patients search — Psychology Today, Google, Healthgrades, Zocdoc and more — with copy written from your profile, tracked booking links, and every account in your name. Start with a free Google visibility audit.',
  openGraph: {
    title: 'Listed everywhere patients search. Yours to keep.',
    description:
      'A free visibility audit shows which directories already show you. Then pre-written copy, tracked links, and optional done-for-you Google verification for telehealth practices.',
  },
};

export default function DirectoryListingsPage() {
  return <DirectoryListingsLanding />;
}
