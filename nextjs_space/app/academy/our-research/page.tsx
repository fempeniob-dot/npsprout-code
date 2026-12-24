import type { Metadata } from 'next';
import { OurResearchClient } from './research-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';

  return {
    title: 'The Science Behind It — Research-Backed Curriculum Design',
    description:
      'Every course in the NP Marketing Academy is built on clinical evidence and learning science. Discover the research, pedagogical methods, and design principles behind our PMHNP curriculum.',
    keywords: [
      'evidence-based marketing education',
      'PMHNP curriculum design',
      'research-backed learning',
      'adult learning theory healthcare',
      'psychiatric nurse practitioner education',
    ],
    openGraph: {
      type: 'website',
      locale: 'en_US',
      siteName: 'NP Sprout',
      title: 'The Science Behind It — Research-Backed Academy Design',
      description:
        'Clinical evidence and learning science behind every course. See the research, methods, and design principles that shape the NP Marketing Academy.',
      images: [
        {
          url: `${baseUrl}/api/og/research`,
          width: 1200,
          height: 630,
          alt: 'The Science Behind NP Marketing Academy',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'The Science Behind NP Marketing Academy',
      description:
        'Clinical evidence and learning science behind every PMHNP marketing course.',
      images: [`${baseUrl}/api/og/research`],
    },
  };
}

export default function OurResearchPage() {
  return <OurResearchClient />;
}
