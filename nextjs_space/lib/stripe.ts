/**
 * Stripe billing helpers — server only.
 *
 * - `stripeConfigured()` lets every surface fall back gracefully while the
 *   keys are not set yet (Settings keeps the "request upgrade" path).
 * - Products/Prices are created idempotently by lookup_key, or taken from
 *   STRIPE_PRICE_STARTER / STRIPE_PRICE_PRO when those are set.
 * - `syncSubscriptionToUser()` is the ONLY place that maps a Stripe
 *   subscription onto `User.plan`, so webhooks and the success page agree.
 */
import Stripe from 'stripe';
import { prisma } from '@/lib/db';
import { PRICING_PLANS, type PlanId } from '@/lib/pricing';
import { isPaidPlan, type PaidPlan } from '@/lib/stripe-plans';
import type { CatalogPlan, EntitlementTier } from '@/lib/billing-catalog';

export { isPaidPlan, type PaidPlan };
export const PAID_PLANS: PaidPlan[] = ['starter', 'pro'];

export function stripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

let client: Stripe | null = null;
let clientKey: string | null = null;
export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY is not set');
  // Rebuild the client when the resolved key changes (admin updated it at runtime).
  if (!client || clientKey !== key) {
    client = new Stripe(key, { typescript: true });
    clientKey = key;
  }
  return client;
}

const LOOKUP_KEYS: Record<PaidPlan, string> = {
  starter: 'np_hub_starter_monthly',
  pro: 'np_hub_pro_monthly',
};
const ENV_PRICE: Record<PaidPlan, string | undefined> = {
  starter: process.env.STRIPE_PRICE_STARTER,
  pro: process.env.STRIPE_PRICE_PRO,
};

const priceCache = new Map<PaidPlan, string>();

/** Resolve (or create once) the recurring monthly Price for a plan. */
export async function getPriceId(plan: PaidPlan): Promise<string> {
  const fromEnv = ENV_PRICE[plan];
  if (fromEnv) return fromEnv;
  const cached = priceCache.get(plan);
  if (cached) return cached;

  const stripe = getStripe();
  const lookupKey = LOOKUP_KEYS[plan];
  const existing = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  if (existing.data[0]) {
    priceCache.set(plan, existing.data[0].id);
    return existing.data[0].id;
  }

  const def = PRICING_PLANS.find((p) => p.id === plan);
  if (!def) throw new Error(`Unknown plan ${plan}`);
  const price = await stripe.prices.create(
    {
      currency: 'usd',
      unit_amount: Math.round(def.publicPrice * 100),
      recurring: { interval: 'month' },
      lookup_key: lookupKey,
      transfer_lookup_key: true,
      product_data: {
        name: `NP Marketing Hub — ${def.name}`,
        metadata: { plan },
      },
      metadata: { plan },
    },
    { idempotencyKey: `price-create-${lookupKey}` },
  );
  priceCache.set(plan, price.id);
  return price.id;
}

/**
 * Resolve (or create once) the recurring Price for an admin-managed catalog plan.
 * Keyed by id + interval + amount, so an admin price change creates a NEW Price
 * (existing subscribers keep theirs) with no Stripe dashboard setup needed.
 */
export async function getPriceIdForPlan(plan: CatalogPlan): Promise<string> {
  if (plan.isFree || plan.priceCents <= 0) throw new Error('Free plan has no Stripe price');
  const stripe = getStripe();
  const lookupKey = `np_${plan.id}_${plan.interval}_${plan.priceCents}`.slice(0, 190);
  const existing = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  if (existing.data[0]) return existing.data[0].id;
  const price = await stripe.prices.create(
    {
      currency: 'usd',
      unit_amount: plan.priceCents,
      recurring: { interval: plan.interval },
      lookup_key: lookupKey,
      transfer_lookup_key: true,
      product_data: {
        name: `NP Sprout \u2014 ${plan.name}`,
        metadata: { catalogPlanId: plan.id, entitlementTier: plan.entitlementTier },
      },
      metadata: { catalogPlanId: plan.id, entitlementTier: plan.entitlementTier, priceCents: String(plan.priceCents) },
    },
    { idempotencyKey: `price-${lookupKey}` },
  );
  return price.id;
}

/** Map a legacy paid plan id onto an entitlement tier. */
export function tierFromLegacyPlan(plan: PlanId | null | undefined): EntitlementTier | null {
  if (plan === 'pro' || plan === 'starter') return 'pro';
  if (plan === 'free') return 'free';
  return null;
}

/** Entitlement tier a subscription grants (metadata first, then price, then legacy). */
export function tierFromSubscription(sub: Stripe.Subscription): EntitlementTier | null {
  const m = sub.metadata?.entitlementTier;
  if (m === 'free' || m === 'pro') return m;
  const price = sub.items.data[0]?.price;
  const pm = price?.metadata?.entitlementTier;
  if (pm === 'free' || pm === 'pro') return pm;
  return tierFromLegacyPlan(planFromPrice(price));
}

/** Which app plan a Stripe price represents (env id, lookup key, or metadata). */
export function planFromPrice(price: Stripe.Price | null | undefined): PaidPlan | null {
  if (!price) return null;
  for (const plan of PAID_PLANS) {
    if (ENV_PRICE[plan] === price.id) return plan;
    if (priceCache.get(plan) === price.id) return plan;
    if (price.lookup_key === LOOKUP_KEYS[plan]) return plan;
  }
  const meta = price.metadata?.plan;
  return isPaidPlan(meta) ? meta : null;
}

/** Find or create the Stripe customer for a user and remember its id. */
export async function getOrCreateCustomerId(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, stripeCustomerId: true },
  });
  if (!user) throw new Error('User not found');
  if (user.stripeCustomerId) return user.stripeCustomerId;

  const stripe = getStripe();
  const customer = await stripe.customers.create(
    { email: user.email, name: user.name ?? undefined, metadata: { userId: user.id } },
    { idempotencyKey: `customer-${user.id}` },
  );
  await prisma.user.update({ where: { id: user.id }, data: { stripeCustomerId: customer.id } });
  return customer.id;
}

const ACTIVE_STATUSES = new Set(['active', 'trialing']);
/** past_due keeps access until Stripe gives up (unpaid/canceled). */
const GRACE_STATUSES = new Set(['past_due']);

/**
 * Mirror a subscription onto the user record and derive `plan` from it.
 * Idempotent — safe to call from several webhook events and the success page.
 */
export async function syncSubscriptionToUser(sub: Stripe.Subscription): Promise<void> {
  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  const metaUserId = sub.metadata?.userId;

  const user =
    (metaUserId ? await prisma.user.findUnique({ where: { id: metaUserId }, select: { id: true, plan: true, stripeSubscriptionId: true } }) : null) ??
    (await prisma.user.findFirst({ where: { stripeCustomerId: customerId }, select: { id: true, plan: true, stripeSubscriptionId: true } }));
  if (!user) {
    console.warn('[stripe] subscription for unknown customer', customerId);
    return;
  }
  // Ignore events for an older subscription once the user has moved to a new one.
  if (user.stripeSubscriptionId && user.stripeSubscriptionId !== sub.id && !['canceled', 'incomplete_expired'].includes(sub.status)) {
    const current = await getStripe().subscriptions.retrieve(user.stripeSubscriptionId).catch(() => null);
    if (current && ACTIVE_STATUSES.has(current.status) && current.created > sub.created) return;
  }

  const item = sub.items.data[0];
  const subPlan = planFromPrice(item?.price);
  const tier = tierFromSubscription(sub);
  // Display label = the admin catalog plan the member bought (falls back to legacy id).
  const catalogPlanId = sub.metadata?.catalogPlanId || item?.price?.metadata?.catalogPlanId || subPlan || null;
  const periodEnd = item?.current_period_end ? new Date(item.current_period_end * 1000) : null;

  // `User.plan` always stores the entitlement tier ('free' | 'pro' | legacy 'starter')
  // that every quota/feature gate reads; the purchased plan name lives in subscriptionPlan.
  let plan: PlanId;
  if (ACTIVE_STATUSES.has(sub.status) || GRACE_STATUSES.has(sub.status)) plan = (tier as PlanId) ?? (user.plan as PlanId);
  else plan = 'free';

  // Campaign applied at signup travels on the subscription metadata; clear it once
  // the subscription is no longer live so a lapsed member shows no active promo.
  const live = plan !== 'free';
  const campaignId = live ? sub.metadata?.campaignId || null : null;
  const campaignName = live ? sub.metadata?.campaignName || null : null;
  const campaignDiscount = live ? sub.metadata?.campaignDiscount || null : null;

  await prisma.user.update({
    where: { id: user.id },
    data: {
      stripeCustomerId: customerId,
      stripeSubscriptionId: sub.id,
      subscriptionStatus: sub.status,
      subscriptionPlan: catalogPlanId,
      subscriptionPeriodEnd: periodEnd,
      subscriptionCancelAtPeriodEnd: !!sub.cancel_at_period_end,
      campaignId,
      campaignName,
      campaignDiscount,
      plan,
    },
  });
  console.log('[stripe] synced subscription', { userId: user.id, status: sub.status, plan });
}

/** Request origin for success/cancel URLs (never hard-coded). */
export function requestOrigin(req: Request): string {
  const origin = req.headers.get('origin');
  if (origin) return origin;
  const proto = req.headers.get('x-forwarded-proto') ?? 'https';
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (host) return `${proto}://${host}`;
  return process.env.NEXTAUTH_URL ?? 'http://localhost:3000';
}
