import { Metadata } from 'next';
import { headers } from 'next/headers';
import { ToolsDirectoryClient } from './tools-directory-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers();
  const host = headersList.get('x-forwarded-host') || headersList.get('host') || 'localhost:3000';
  const protocol = headersList.get('x-forwarded-proto') || 'https';
  const baseUrl = `${protocol}://${host}`;

  return {
    title: 'Marketing Tools | NP Sprout',
    description: 'Explore the 8 companion marketing tools built exclusively for PMHNPs in private practice. Each tool pairs with a Growth Academy course — learn the strategy, then use the tool to execute it.',
    openGraph: {
      title: 'Marketing Tools | NP Sprout',
      description: '8 marketing tools built for psychiatric nurse practitioners. Learn the strategy, then use the tool.',
      url: `${baseUrl}/tools`,
      type: 'website',
    },
  };
}

export default function ToolsPage() {
  return <ToolsDirectoryClient />;
}
