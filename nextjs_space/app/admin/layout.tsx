import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin-shell';
import { isInternalEmail } from '@/lib/internal-access';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/');
  // Admin Hub is restricted to the internal allowlist — being role:'admin' is not
  // enough, so newly-promoted admins / beta users never reach it unless added.
  if (session.user.role !== 'admin' || !isInternalEmail(session.user.email)) redirect('/dashboard');
  return <AdminShell>{children}</AdminShell>;
}
