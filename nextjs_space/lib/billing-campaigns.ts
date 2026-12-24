/**
 * Server-only campaign selection + Stripe coupon helpers.
 *
 * Campaigns are app-managed, time-boxed discounts on the service plans (percent or
 * fixed amount off for the first N months). There is no founding tier and no usage
 * metering — a campaign only changes the recurring price of a plan at signup.
 */
import { createHash } from 'crypto';
import { prisma } from '@/lib/db';
import { getStripe } from '@/lib/stripe';
import {
  type BillingCatalog,
  type Campaign,
  campaignLabel,
  campaignOpen,
  discountedPriceCents,
  eligibleForPlan,
} from '@/lib/billing-catalog';

/** Thrown when a promo code was entered but no usable campaign matches it. */
export class CampaignValidationError extends Error {
  code = 'VALIDATION_ERROR' as const;
  constructor(message = 'That promo code is not valid or has expired') {
    super(message);
    this.name = 'CampaignValidationError';
  }
}

/** How many members have redeemed a single campaign. */
export async function redemptionCount(campaignId: string): Promise<number> {
  return prisma.user.count({ where: { campaignId } });
}

/** Redemption counts for many campaigns at once (id -> count). */
export async function redemptionCounts(ids: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (!unique.length) return out;
  const rows = await prisma.user.groupBy({
    by: ['campaignId'],
    where: { campaignId: { in: unique } },
    _count: { _all: true },
  });
  for (const r of rows) {
    if (r.campaignId) out[r.campaignId] = r._count._all;
  }
  for (const id of unique) if (!(id in out)) out[id] = 0;
  return out;
}

/**
 * Pick the campaign to apply at checkout for a plan/price.
 * usable = open, applies to the plan, under max redemptions, and (no code OR code matches).
 * If a code was entered and no usable campaign has it, throws CampaignValidationError.
 * If several are usable, returns the one giving the lowest price.
 */
export async function campaignFor(
  cat: BillingCatalog,
  planId: string,
  priceCents: number,
  promoCode?: string | null,
): Promise<Campaign | null> {
  const code = (promoCode ?? '').trim().toUpperCase();
  const now = new Date();
  const candidates = (cat.campaigns ?? []).filter(
    (c) => campaignOpen(c, now) && eligibleForPlan(c, planId) && (code ? c.code === code : !c.code),
  );
  if (!candidates.length) {
    if (code) throw new CampaignValidationError();
    return null;
  }

  // Enforce max redemptions (only query the handful of candidates).
  const capped = candidates.filter((c) => c.maxRedemptions != null);
  let counts: Record<string, number> = {};
  if (capped.length) counts = await redemptionCounts(capped.map((c) => c.id));
  const usable = candidates.filter((c) => c.maxRedemptions == null || (counts[c.id] ?? 0) < c.maxRedemptions);
  if (!usable.length) {
    if (code) throw new CampaignValidationError();
    return null;
  }

  // Lowest resulting price wins; ties keep the first.
  return usable.reduce((best, c) =>
    discountedPriceCents(priceCents, c) < discountedPriceCents(priceCents, best) ? c : best,
  );
}

/**
 * Deterministic coupon id from the discount terms, so editing a campaign's terms
 * creates a fresh coupon and never mutates one already applied to live subscriptions.
 */
export function couponIdFor(c: Campaign): string {
  const fingerprint = createHash('sha256')
    .update(`${c.percentOff}|${c.amountOffCents}|${c.durationMonths}`)
    .digest('hex')
    .slice(0, 8);
  return `npc-${c.id}-${fingerprint}`;
}

/** Get-or-create the Stripe coupon for a campaign; returns the coupon id. */
export async function getOrCreateCoupon(c: Campaign): Promise<string> {
  const stripe = getStripe();
  const id = couponIdFor(c);
  try {
    await stripe.coupons.retrieve(id);
    return id;
  } catch (e: any) {
    if (e?.statusCode && e.statusCode !== 404) throw e;
  }
  const params: Record<string, unknown> = {
    id,
    duration: 'repeating',
    duration_in_months: c.durationMonths,
    name: campaignLabel(c),
    metadata: { campaignId: c.id },
  };
  if (c.percentOff != null) {
    params.percent_off = c.percentOff;
  } else {
    params.amount_off = c.amountOffCents;
    params.currency = 'usd';
  }
  const created = await stripe.coupons.create(params as any);
  return created.id;
}
