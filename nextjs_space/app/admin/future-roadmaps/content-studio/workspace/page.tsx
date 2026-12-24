import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { ContentStudioLive } from '@/components/advanced/content-studio-live';
export const dynamic = 'force-dynamic';
export default async function StudioWorkspacePage() {
  const session = await auth();
  if (!session?.user?.email) redirect('/');
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { role: true } });
  if (user?.role !== 'admin') redirect('/dashboard');
  return <ContentStudioLive/>;
}
