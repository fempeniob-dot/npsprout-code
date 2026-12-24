export const dynamic = 'force-dynamic';

import { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { ReleaseNotes } from '@/components/release-notes';
import { DashboardShell } from '@/components/dashboard-shell';

export const metadata: Metadata = {
  title: 'Release Notes | NP Sprout',
  robots: { index: false, follow: false },
};

export default async function ReleaseNotesPage() {
  const session = await getServerSession(authOptions).catch(() => null);
  const isAdmin = session?.user?.role === 'admin';
  // Academy onboarding is a full-screen experience with no shell.
  const academyPending = (session?.user as any)?.onboardingStage === 'academy_pending';

  const body = (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      {isAdmin && <div className="flex justify-end">
        <Link
          href="/roadmap?tab=features"
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to the Roadmap
        </Link>
      </div>}
      <ReleaseNotes />
    </div>
  );

  // Logged-in members read Release Notes inside the standard app shell (sidebar + top bar).
  // Signed-out visitors (and the full-screen academy onboarding) keep the standalone page.
  if (session?.user && !academyPending) {
    return <DashboardShell>{body}</DashboardShell>;
  }
  return <div className="min-h-screen bg-background">{body}</div>;
}
