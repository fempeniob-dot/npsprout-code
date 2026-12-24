export const dynamic = 'force-dynamic';

/** POST /api/billing/portal → { url } to the Stripe customer billing portal. */
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getStripe, requestOrigin, stripeConfigured } from '@/lib/stripe';
import { ensureStripeConfig } from '@/lib/stripe-config';

export async function POST(req: Request) {
  await ensureStripeConfig();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  if (!stripeConfigured()) return NextResponse.json({ error: 'Online billing is not set up yet', notConfigured: true }, { status: 503 });

  const me = await prisma.user.findUnique({ where: { id: userId }, select: { stripeCustomerId: true } });
  if (!me?.stripeCustomerId) return NextResponse.json({ error: 'No billing account yet' }, { status: 404 });

  try {
    const portal = await getStripe().billingPortal.sessions.create({
      customer: me.stripeCustomerId,
      return_url: `${requestOrigin(req)}/settings?tab=subscription`,
    });
    return NextResponse.json({ url: portal.url });
  } catch (err) {
    console.error('[stripe] portal failed', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Could not open billing. Please try again.' }, { status: 500 });
  }
}
