import type { Metadata } from 'next';
import { AcademyPageClient } from './academy-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';

  return {
    title: 'NP Marketing Academy — Free Marketing Courses for PMHNPs',
    description:
      '7 free courses built specifically for psychiatric nurse practitioners in private practice. Learn referral building, review generation, Psychology Today optimization, community networking, branding, website strategy, and analytics — all in 15 minutes a day.',
    keywords: [
      'PMHNP marketing course',
      'free nursing CE marketing',
      'psychiatric nurse practitioner private practice growth',
      'PMHNP referral building',
      'Psychology Today profile optimization',
      'mental health practice marketing training',
      'PMHNP practice builder course',
      'nurse practitioner marketing education',
    ],
    openGraph: {
      type: 'website',
      locale: 'en_US',
      siteName: 'NP Sprout',
      title: 'NP Marketing Academy — 7 Free Courses to Grow Your PMHNP Practice',
      description:
        'Learn referral building, review generation, Psychology Today optimization, branding, and analytics. Free courses designed for psychiatric NPs in private practice.',
      images: [
        {
          url: `${baseUrl}/api/og/academy`,
          width: 1200,
          height: 630,
          alt: 'NP Marketing Academy — Free Marketing Courses for PMHNPs',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'NP Marketing Academy — Free Courses for PMHNPs',
      description:
        '7 free courses to grow your private practice. Referral building, reviews, Psychology Today, branding, analytics & more.',
      images: [`${baseUrl}/api/og/academy`],
    },
  };
}

export default function AcademyPage() {
  return <AcademyPageClient />;
}
