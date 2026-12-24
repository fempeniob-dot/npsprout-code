import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { DashboardShell } from '@/components/dashboard-shell';
export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect('/');
  }

  // Academy onboarding is a full-screen experience — no sidebar
  const hdrs = await headers();
  const pathname = hdrs.get('x-invoke-path') || hdrs.get('x-matched-path') || '';
  if (pathname.includes('academy-onboarding') || (session.user as any)?.onboardingStage === 'academy_pending') {
    return <>{children}</>;
  }

  return <DashboardShell>{children}</DashboardShell>;
}
