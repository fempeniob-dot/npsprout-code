import { Metadata } from 'next';
import { TOOL_MARKETING } from '@/lib/tool-marketing-data';
import { ToolPreviewClient } from './tool-preview-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ toolSlug: string }> }): Promise<Metadata> {
  const { toolSlug } = await params;
  const tool = TOOL_MARKETING.find(t => t.slug === toolSlug);
  if (!tool) return { title: 'Tool Not Found | NP Sprout' };

  return {
    title: `${tool.name} — ${tool.tagline} | NP Sprout`,
    description: tool.description,
    openGraph: {
      title: `${tool.name} — ${tool.tagline}`,
      description: tool.description,
      type: 'website',
    },
  };
}

export default async function ToolPreviewPage() {
  return <ToolPreviewClient />;
}
