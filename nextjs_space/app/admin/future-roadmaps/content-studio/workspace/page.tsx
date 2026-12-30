import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { ContentStudio } from '@/components/studio/content-studio';
import { ContentStudioLive } from '@/components/advanced/content-studio-live';
export const dynamic = 'force-dynamic';
export default async function StudioWorkspacePage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const session = await auth();
  if (!session?.user?.email) redirect('/');
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { role: true } });
  if (user?.role !== 'admin') redirect('/dashboard');
  // The layout with tabs stays one tap away while the new one is being tried.
  return (await searchParams).view === 'older' ? <ContentStudioLive/> : <ContentStudio/>;
}
