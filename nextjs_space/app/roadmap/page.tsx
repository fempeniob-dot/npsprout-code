export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import RoadmapClient from '@/components/roadmap-client';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Admin-only: the roadmap shows internal plans. Members are sent to Release Notes instead. */
export default async function RoadmapPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/');
  if (session.user.role !== 'admin') redirect('/release-notes');
  return (
    <div className="min-h-screen bg-background">
      <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading roadmap…</div>}>
        <RoadmapClient />
      </Suspense>
    </div>
  );
}
