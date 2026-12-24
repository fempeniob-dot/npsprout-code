export const dynamic = 'force-dynamic';

import EmailSettingsClient from '@/components/admin/email-settings-client';

export default async function AdminEmailSettingsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  const initialView = view === 'outreach' ? 'outreach' : 'inbound';
  return <EmailSettingsClient initialView={initialView} />;
}
