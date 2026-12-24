export const dynamic = 'force-dynamic';

/**
 * POST /api/billing/checkout { plan: <catalog plan id> }
 * Creates a Stripe Checkout Session (mode=subscription) for any active, paid
 * admin-catalog plan and returns { url }. The plan's current price is used, so
 * admin price edits take effect immediately. 503 { notConfigured:true } while
 * Stripe keys are not set, so the UI can fall back to the "request upgrade" path.
 */
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getStripe, getPriceIdForPlan, getOrCreateCustomerId, requestOrigin, stripeConfigured } from '@/lib/stripe';
import { getCatalog } from '@/lib/billing-catalog-store';
import { planById, campaignLabel } from '@/lib/billing-catalog';
import { campaignFor, getOrCreateCoupon, CampaignValidationError } from '@/lib/billing-campaigns';
import { ensureStripeConfig } from '@/lib/stripe-config';

const LIVE = ['active', 'trialing', 'past_due'];

export async function POST(req: Request) {
  await ensureStripeConfig();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  if (!stripeConfigured()) return NextResponse.json({ error: 'Online billing is not set up yet', notConfigured: true }, { status: 503 });

  const body = await req.json().catch(() => ({}));
  const planId = typeof body?.plan === 'string' ? body.plan : '';
  const promoCode = typeof body?.promoCode === 'string' ? body.promoCode : '';
  const catalog = await getCatalog();
  const plan = planById(catalog, planId);
  if (!plan || !plan.active || plan.isFree || plan.priceCents <= 0) {
    return NextResponse.json({ error: 'That plan is not available for checkout.' }, { status: 400 });
  }

  const me = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true, stripeSubscriptionId: true, subscriptionStatus: true, subscriptionPlan: true } });
  if (!me) return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  const hasLiveSub = !!me.stripeSubscriptionId && !!me.subscriptionStatus && LIVE.includes(me.subscriptionStatus);
  if (hasLiveSub && me.subscriptionPlan === plan.id) {
    return NextResponse.json({ error: `You are already on ${plan.name}`, alreadyOn: true }, { status: 409 });
  }
  // Existing subscribers change plans in the billing portal (prorated), not via a second checkout.
  if (hasLiveSub) {
    return NextResponse.json({ error: 'Use Manage billing to change your plan', usePortal: true }, { status: 409 });
  }

  // Resolve an applicable campaign (auto-applied codeless, or matched by promo code).
  let campaign;
  try {
    campaign = await campaignFor(catalog, plan.id, plan.priceCents, promoCode);
  } catch (err) {
    if (err instanceof CampaignValidationError) {
      return NextResponse.json({ error: err.message, code: 'VALIDATION_ERROR' }, { status: 400 });
    }
    throw err;
  }

  try {
    const stripe = getStripe();
    const [customer, price] = await Promise.all([getOrCreateCustomerId(userId), getPriceIdForPlan(plan)]);
    const origin = requestOrigin(req);
    const metadata: Record<string, string> = { userId, catalogPlanId: plan.id, entitlementTier: plan.entitlementTier };
    let coupon: string | null = null;
    if (campaign) {
      coupon = await getOrCreateCoupon(campaign);
      metadata.campaignId = campaign.id;
      metadata.campaignName = campaign.name;
      metadata.campaignDiscount = campaignLabel(campaign);
    }
    const checkout = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer,
      client_reference_id: userId,
      line_items: [{ price, quantity: 1 }],
      // Stripe forbids allow_promotion_codes together with discounts.
      ...(coupon ? { discounts: [{ coupon }] } : { allow_promotion_codes: true }),
      billing_address_collection: 'auto',
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout?plan=${plan.id}&cancelled=1`,
      metadata,
      subscription_data: { metadata },
    });
    if (!checkout.url) throw new Error('Stripe did not return a checkout URL');
    console.log('[stripe] checkout session created', { userId, plan: plan.id, campaign: campaign?.id ?? null, sessionId: checkout.id });
    return NextResponse.json({ url: checkout.url });
  } catch (err) {
    console.error('[stripe] checkout failed', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Could not start checkout. Please try again.' }, { status: 500 });
  }
}
