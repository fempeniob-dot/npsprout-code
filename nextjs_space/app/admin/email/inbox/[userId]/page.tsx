export const dynamic = 'force-dynamic';

import EmailInboxViewer from '@/components/admin/email-inbox-viewer';

export default async function AdminEmailInboxPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return <EmailInboxViewer userId={userId} />;
}
