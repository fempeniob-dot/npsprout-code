export const dynamic = 'force-dynamic';

/**
 * GET /api/billing → the signed-in member's billing state for Settings.
 * GET /api/billing?session_id=cs_… → also confirms a just-completed Checkout
 * Session (belt-and-braces alongside the webhook) and returns the fresh plan.
 */
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getStripe, stripeConfigured, syncSubscriptionToUser } from '@/lib/stripe';
import { ensureStripeConfig } from '@/lib/stripe-config';

export async function GET(req: Request) {
  await ensureStripeConfig();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });

  const configured = stripeConfigured();
  const sessionId = new URL(req.url).searchParams.get('session_id');

  if (configured && sessionId) {
    try {
      const cs = await getStripe().checkout.sessions.retrieve(sessionId, { expand: ['subscription'] });
      const belongsToMe = cs.client_reference_id === userId || cs.metadata?.userId === userId;
      if (belongsToMe && cs.subscription && typeof cs.subscription !== 'string') {
        await syncSubscriptionToUser(cs.subscription);
      }
    } catch (err) {
      console.error('[stripe] confirm session failed', err instanceof Error ? err.message : err);
    }
  }

  const me = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      plan: true,
      stripeCustomerId: true,
      stripeSubscriptionId: true,
      subscriptionStatus: true,
      subscriptionPlan: true,
      subscriptionPeriodEnd: true,
      subscriptionCancelAtPeriodEnd: true,
    },
  });
  if (!me) return NextResponse.json({ error: 'Account not found' }, { status: 404 });

  return NextResponse.json({
    configured,
    plan: me.plan,
    hasBillingAccount: !!me.stripeCustomerId,
    subscription: me.stripeSubscriptionId
      ? {
          status: me.subscriptionStatus,
          plan: me.subscriptionPlan,
          periodEnd: me.subscriptionPeriodEnd,
          cancelAtPeriodEnd: me.subscriptionCancelAtPeriodEnd,
        }
      : null,
  });
}
