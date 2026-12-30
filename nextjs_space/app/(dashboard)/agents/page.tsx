import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { GatedPage } from '@/components/gated-page';
import AgentsPanel from '@/components/ai-team/agents-panel';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agents' };

/** The Agents way of working. /dashboard is the Standard way. */
export default async function AgentsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/');
  const firstName = ((session.user.name as string | undefined) || '').trim().split(/\s+/)[0] || '';
  return <GatedPage feature="dashboard"><AgentsPanel userId={session.user.id} firstName={firstName} /></GatedPage>;
}
