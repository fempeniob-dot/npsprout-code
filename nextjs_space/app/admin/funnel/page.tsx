export const dynamic = 'force-dynamic';

import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { computeOnboardingFunnelData } from '@/lib/admin/funnel-data';
import { OnboardingFunnelClient } from './funnel-client';

// PARKED from the admin nav (Sept 2026): the same data now lives on /admin/people?tab=activation.
export default async function OnboardingFunnelPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== 'admin') redirect('/dashboard');
  const data = await computeOnboardingFunnelData();
  return <OnboardingFunnelClient data={data} />;
}
