export const dynamic = 'force-dynamic';

/**
 * GET /api/billing/plans — public catalog of active plans for the pricing page,
 * checkout and success screens. No auth. Always returns a usable shape.
 *
 * Also surfaces open, codeless signup campaigns (with per-plan discounted prices)
 * and, when called with ?plan=&promoCode=, previews whether a promo code applies.
 */
import { NextResponse } from 'next/server';
import { getCatalog } from '@/lib/billing-catalog-store';
import {
  publicPlans,
  openPublicCampaigns,
  planById,
  campaignLabel,
  discountedPriceCents,
  eligibleForPlan,
} from '@/lib/billing-catalog';
import { campaignFor, CampaignValidationError } from '@/lib/billing-campaigns';
import { stripeConfigured } from '@/lib/stripe';
import { ensureStripeConfig } from '@/lib/stripe-config';

export async function GET(req: Request) {
  try {
    await ensureStripeConfig();
    const cat = await getCatalog();
    const plans = publicPlans(cat);
    const paid = plans.filter((p) => !p.isFree && p.priceCents > 0);

    // Open, codeless campaigns, each with the discounted price per eligible paid plan.
    const campaigns = openPublicCampaigns(cat).map((c) => ({
      id: c.id,
      name: c.name,
      label: campaignLabel(c),
      percentOff: c.percentOff,
      amountOffCents: c.amountOffCents,
      durationMonths: c.durationMonths,
      signupEndsOn: c.endsOn,
      requiresCode: false,
      prices: paid
        .filter((p) => eligibleForPlan(c, p.id))
        .map((p) => ({ planId: p.id, regularCents: p.priceCents, discountedCents: discountedPriceCents(p.priceCents, c) })),
    }));

    const url = new URL(req.url);
    const planId = url.searchParams.get('plan');
    const promoCode = url.searchParams.get('promoCode');
    let promo:
      | { valid: true; campaignId: string; label: string; planId: string; regularCents: number; discountedCents: number }
      | { valid: false; error: string }
      | undefined;
    if (planId && promoCode) {
      const plan = planById(cat, planId);
      if (!plan || !plan.active || plan.isFree || plan.priceCents <= 0) {
        promo = { valid: false, error: 'That plan is not available.' };
      } else {
        try {
          const c = await campaignFor(cat, plan.id, plan.priceCents, promoCode);
          promo = c
            ? {
                valid: true,
                campaignId: c.id,
                label: campaignLabel(c),
                planId: plan.id,
                regularCents: plan.priceCents,
                discountedCents: discountedPriceCents(plan.priceCents, c),
              }
            : { valid: false, error: 'That promo code is not valid or has expired' };
        } catch (err) {
          if (err instanceof CampaignValidationError) promo = { valid: false, error: err.message };
          else throw err;
        }
      }
    }

    return NextResponse.json({ plans, campaigns, promo, billingConfigured: stripeConfigured() });
  } catch (e) {
    console.error('[billing/plans] GET failed', e);
    return NextResponse.json({ plans: [], campaigns: [], billingConfigured: false });
  }
}
