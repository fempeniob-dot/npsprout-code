import { Metadata } from 'next';
import { headers } from 'next/headers';
import { SiteMapClient } from './sitemap-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers();
  const host = headersList.get('x-forwarded-host') || headersList.get('host') || 'localhost:3000';
  const protocol = headersList.get('x-forwarded-proto') || 'https';
  const baseUrl = `${protocol}://${host}`;

  return {
    title: 'Site Map | NP Sprout',
    description: 'Browse all pages on NP Sprout — courses, tools, resources, and more.',
    openGraph: {
      title: 'Site Map | NP Sprout',
      description: 'Browse all pages on NP Sprout.',
      url: `${baseUrl}/site-map`,
      type: 'website',
    },
  };
}

export default function SiteMapPage() {
  return <SiteMapClient />;
}
