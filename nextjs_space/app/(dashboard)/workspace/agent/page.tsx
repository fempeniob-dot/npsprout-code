import { auth } from '@/auth';
import { redirect } from 'next/navigation';
export const dynamic = 'force-dynamic';
export default async function AgentWorkArea() {
  const session = await auth();
  if (!session?.user?.id) redirect('/');
  return <main className="p-8 text-foreground"><h1 className="text-xl font-semibold">Agent work area</h1><p>Waiting for the approved task from your chat.</p></main>;
}
