import { BrandVoiceAdmin } from '@/components/admin/brand-voice/brand-voice-admin';

// Protected by the existing server-side admin layout. Admin-only roadmap module.
export const dynamic = 'force-dynamic';

export default async function BrandVoicePage({ searchParams }: { searchParams: Promise<{ agent?: string; conversation?: string }> }) {
  const { agent, conversation } = await searchParams;
  return <BrandVoiceAdmin initialAgentId={agent} initialConversationId={conversation} />;
}
