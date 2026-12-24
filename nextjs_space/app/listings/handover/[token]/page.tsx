export const dynamic = 'force-dynamic';

import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { lookupHandoverToken } from '@/lib/listings/handover';
import { HandoverReveal } from '@/components/listings/handover-reveal';

// Secure, single-use credential page for an account NP Sprout handed over to the
// member. Requires the member to be signed in; the token is only consumed when
// they click "Reveal" (never on a prefetch/GET render).
export default async function HandoverPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    redirect(`/?callbackUrl=${encodeURIComponent(`/listings/handover/${token}`)}`);
  }

  const look = await lookupHandoverToken(token);
  const ownedByOther = look.ok && look.token.userId !== session!.user!.id;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-12">
      <HandoverReveal
        token={token}
        valid={look.ok && !ownedByOther}
        reason={!look.ok ? look.reason : ownedByOther ? 'wrong_user' : undefined}
        platformName={look.ok ? look.platformName : undefined}
      />
    </main>
  );
}
