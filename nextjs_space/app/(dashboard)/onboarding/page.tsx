import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { OnboardingClient } from '@/components/onboarding-client';

export const dynamic = 'force-dynamic';

// The signup form steps are retired for direct/website/referral signups: those
// accounts are created as onboarding-complete and go straight to Home, where the
// "Start building your website" card opens the conversational Sprout Guide.
// Members still mid-onboarding (stage not completed) finish where they left off.
export default async function OnboardingPage() {
  const session = await auth();
  const stage = (session?.user as { onboardingStage?: string } | undefined)?.onboardingStage;
  if (stage === 'completed') redirect('/dashboard');
  return <OnboardingClient />;
}
