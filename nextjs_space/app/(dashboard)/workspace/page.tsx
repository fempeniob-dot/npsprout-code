import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { GatedPage } from '@/components/gated-page';
import WorkspaceClient from '@/components/ai-team/workspace-client';

export const dynamic = 'force-dynamic';

export default async function WorkspacePage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/');
  const firstName = ((session.user.name as string | undefined) || '').trim().split(/\s+/)[0] || '';
  return (
    <GatedPage feature="dashboard">
      <WorkspaceClient userId={session.user.id} firstName={firstName} knowledgePreview={true} />
    </GatedPage>
  );
}
