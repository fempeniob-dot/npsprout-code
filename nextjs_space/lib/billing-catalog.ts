/**
 * Admin-managed billing catalog (client-safe types + pure helpers).
 *
 * Plans are created and edited by admins at runtime (stored in AdminConfig via
 * `lib/billing-catalog-store.ts`) — no code change and no Stripe dashboard setup.
 * Every plan maps to one of the app's two entitlement tiers ('free' | 'pro') so
 * the existing quota/feature gates (PLAN_LIMITS, website-plan) keep working while
 * the name, price, description and feature bullets are fully admin-editable.
 *
 * No founding tier, no usage minutes, no top-ups, no overage — this service bills
 * a flat recurring subscription per plan.
 */
import { PRICING_PLANS } from '@/lib/pricing';

export type EntitlementTier = 'free' | 'pro';
export type BillingInterval = 'month' | 'year';

export interface CatalogPlan {
  /** Stable slug, used in checkout + metadata. Lowercase a-z0-9 and dashes. */
  id: string;
  name: string;
  tagline: string;
  description: string;
  /** Price charged at checkout, in integer cents. 0 marks the free plan. */
  priceCents: number;
  /** Optional lower rate shown to verified members; checkout still uses priceCents. */
  memberPriceCents?: number | null;
  interval: BillingInterval;
  /** Which capability tier this plan unlocks. */
  entitlementTier: EntitlementTier;
  /** Feature bullet list shown on the plan card. */
  features: string[];
  cta: string;
  note: string;
  badge?: string | null;
  featured?: boolean;
  /** The free plan has no checkout. */
  isFree?: boolean;
  active: boolean;
  /** Sort order on the pricing page (ascending). */
  order: number;
}

/**
 * App-managed signup campaign (time-boxed discount on one or more paid plans).
 * A flat per-plan discount — percent OR fixed amount off for the first N months.
 * No founding seats, no usage/minutes: just a promotion on the service plan price.
 */
export interface Campaign {
  id: string; // [a-z0-9-]{3,40}, auto-slugged from name
  name: string;
  active: boolean;
  startsOn: string; // YYYY-MM-DD inclusive, in timeZone
  endsOn: string; // YYYY-MM-DD inclusive (>= startsOn)
  timeZone: string; // IANA, default America/New_York
  percentOff: number | null; // 1..100          } exactly one of these two
  amountOffCents: number | null; //              }
  durationMonths: number; // 1..36 discounted monthly invoices
  /** Eligible catalog plan ids; empty = every active paid plan. */
  plans: string[];
  code: string | null; // optional promo code, [A-Za-z0-9-]{3,30}, stored UPPERCASE
  maxRedemptions: number | null;
}

export interface BillingCatalog {
  plans: CatalogPlan[];
  campaigns?: Campaign[];
  updatedAt?: string;
}

export const BILLING_CATALOG_KEY = 'billing.catalog';

const MAX_PLANS = 12;
export const MAX_CAMPAIGNS = 20;
export const MAX_PRICE_CENTS = 100_000_00; // $100,000 upper guard
export const ID_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
export const CAMPAIGN_CODE_RE = /^[A-Za-z0-9-]{3,30}$/;
export const DEFAULT_CAMPAIGN_TZ = 'America/New_York';

/** Default catalog, derived from the static pricing copy, used until an admin saves one. */
export function defaultCatalog(): BillingCatalog {
  return {
    plans: PRICING_PLANS.map((p, i) => ({
      id: p.id,
      name: p.name,
      tagline: p.tagline,
      description: p.blurb,
      priceCents: Math.round(p.publicPrice * 100),
      memberPriceCents: p.memberPrice !== p.publicPrice ? Math.round(p.memberPrice * 100) : null,
      interval: 'month' as BillingInterval,
      entitlementTier: p.id === 'free' ? ('free' as const) : ('pro' as const),
      features: [...p.items],
      cta: p.cta,
      note: p.note,
      badge: p.badge ?? null,
      featured: !!p.featured,
      isFree: p.publicPrice === 0,
      active: true,
      order: i,
    })),
    campaigns: [],
  };
}

/** Turn a name into a safe campaign/plan id slug. */
export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}
function cents(v: unknown): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/** Coerce one raw object into a safe CatalogPlan (never throws). */
export function sanitizePlan(raw: unknown, index = 0): CatalogPlan {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const priceCents = Math.min(cents(o.priceCents), MAX_PRICE_CENTS);
  const isFree = priceCents === 0 || o.isFree === true;
  const tier: EntitlementTier = o.entitlementTier === 'pro' ? 'pro' : o.entitlementTier === 'free' ? 'free' : isFree ? 'free' : 'pro';
  const memberRaw = o.memberPriceCents;
  const memberPriceCents = memberRaw == null || memberRaw === '' ? null : Math.min(cents(memberRaw), MAX_PRICE_CENTS);
  const features = Array.isArray(o.features) ? o.features.map((f) => str(f)).filter((f) => f.trim().length > 0) : [];
  return {
    id: str(o.id).trim().toLowerCase() || `plan-${index + 1}`,
    name: str(o.name).trim() || 'Untitled plan',
    tagline: str(o.tagline).trim(),
    description: str(o.description).trim(),
    priceCents,
    memberPriceCents,
    interval: o.interval === 'year' ? 'year' : 'month',
    entitlementTier: tier,
    features,
    cta: str(o.cta).trim() || (isFree ? 'Start free' : 'Choose plan'),
    note: str(o.note).trim(),
    badge: o.badge ? str(o.badge).trim() : null,
    featured: !!o.featured,
    isFree,
    active: o.active !== false,
    order: Number.isFinite(Number(o.order)) ? Number(o.order) : index,
  };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Coerce one raw object into a safe Campaign (never throws). */
export function sanitizeCampaign(raw: unknown, index = 0): Campaign {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const name = str(o.name).trim().slice(0, 80) || `Campaign ${index + 1}`;
  const rawId = str(o.id).trim().toLowerCase();
  const id = ID_RE.test(rawId) ? rawId : slugify(name) || `campaign-${index + 1}`;
  // Exactly one discount kind: percent wins if both present.
  let percentOff: number | null = null;
  let amountOffCents: number | null = null;
  const pct = Math.round(Number(o.percentOff));
  const amt = Math.round(Number(o.amountOffCents));
  if (Number.isFinite(pct) && pct > 0) {
    percentOff = Math.min(Math.max(pct, 1), 100);
  } else if (Number.isFinite(amt) && amt > 0) {
    amountOffCents = Math.min(amt, MAX_PRICE_CENTS);
  }
  const durRaw = Math.round(Number(o.durationMonths));
  const durationMonths = Number.isFinite(durRaw) ? Math.min(Math.max(durRaw, 1), 36) : 1;
  const startsOn = DATE_RE.test(str(o.startsOn)) ? str(o.startsOn) : '';
  const endsOn = DATE_RE.test(str(o.endsOn)) ? str(o.endsOn) : '';
  const plans = Array.isArray(o.plans)
    ? Array.from(new Set(o.plans.map((p) => str(p).trim().toLowerCase()).filter(Boolean)))
    : [];
  const rawCode = str(o.code).trim().toUpperCase();
  const code = rawCode ? rawCode : null;
  const maxRaw = o.maxRedemptions;
  const maxRedemptions =
    maxRaw == null || maxRaw === '' ? null : Math.max(1, Math.round(Number(maxRaw))) || null;
  return {
    id,
    name,
    active: o.active !== false,
    startsOn,
    endsOn,
    timeZone: str(o.timeZone).trim() || DEFAULT_CAMPAIGN_TZ,
    percentOff,
    amountOffCents,
    durationMonths,
    plans,
    code,
    maxRedemptions,
  };
}

/** Coerce a raw stored/incoming catalog into a safe BillingCatalog (never throws). */
export function sanitizeCatalog(raw: unknown): BillingCatalog {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const list = Array.isArray(o.plans) ? o.plans : [];
  let plans = list.slice(0, MAX_PLANS).map((p, i) => sanitizePlan(p, i));
  // De-duplicate ids (keep first).
  const seen = new Set<string>();
  plans = plans.map((p) => {
    let id = p.id;
    let n = 2;
    while (seen.has(id)) id = `${p.id}-${n++}`;
    seen.add(id);
    return { ...p, id };
  });
  plans.sort((a, b) => a.order - b.order);
  const rawCampaigns = Array.isArray(o.campaigns) ? o.campaigns : [];
  let campaigns = rawCampaigns.slice(0, MAX_CAMPAIGNS).map((c, i) => sanitizeCampaign(c, i));
  const seenC = new Set<string>();
  campaigns = campaigns.map((c) => {
    let id = c.id;
    let n = 2;
    while (seenC.has(id)) id = `${c.id}-${n++}`;
    seenC.add(id);
    return { ...c, id };
  });
  return { plans, campaigns, updatedAt: typeof o.updatedAt === 'string' ? o.updatedAt : undefined };
}

/** Validation errors for an admin save (empty array = valid). */
export function validateCatalog(cat: BillingCatalog): string[] {
  const errs: string[] = [];
  if (!cat.plans.length) errs.push('Add at least one plan.');
  if (cat.plans.length > MAX_PLANS) errs.push(`No more than ${MAX_PLANS} plans.`);
  const ids = new Set<string>();
  for (const p of cat.plans) {
    const where = p.name || p.id || 'a plan';
    if (!ID_RE.test(p.id)) errs.push(`"${where}": id must be 3–40 lowercase letters, numbers or dashes.`);
    if (ids.has(p.id)) errs.push(`Duplicate plan id "${p.id}".`);
    ids.add(p.id);
    if (!p.name.trim()) errs.push(`"${where}": name is required.`);
    if (!p.isFree && p.priceCents <= 0) errs.push(`"${where}": a paid plan needs a price above $0 (or mark it as the free plan).`);
    if (p.priceCents > MAX_PRICE_CENTS) errs.push(`"${where}": price is too high.`);
    if (p.memberPriceCents != null && p.memberPriceCents > p.priceCents) errs.push(`"${where}": member price cannot exceed the regular price.`);
  }
  const activePaid = cat.plans.filter((p) => p.active && !p.isFree);
  if (!activePaid.length) errs.push('Keep at least one active paid plan so members can upgrade.');

  const campaigns = cat.campaigns ?? [];
  if (campaigns.length > MAX_CAMPAIGNS) errs.push(`No more than ${MAX_CAMPAIGNS} campaigns.`);
  const planIds = new Set(cat.plans.map((p) => p.id));
  const campIds = new Set<string>();
  const codes = new Set<string>();
  for (const c of campaigns) {
    const where = c.name || c.id || 'a campaign';
    if (!ID_RE.test(c.id)) errs.push(`"${where}": campaign id must be 3–40 lowercase letters, numbers or dashes.`);
    if (campIds.has(c.id)) errs.push(`Duplicate campaign id "${c.id}".`);
    campIds.add(c.id);
    if (!c.name.trim()) errs.push(`"${where}": name is required.`);
    const hasPct = c.percentOff != null;
    const hasAmt = c.amountOffCents != null;
    if (hasPct === hasAmt) errs.push(`"${where}": set exactly one of percent off or amount off.`);
    if (hasPct && (c.percentOff! < 1 || c.percentOff! > 100)) errs.push(`"${where}": percent off must be 1–100.`);
    if (hasAmt && (c.amountOffCents! < 1 || c.amountOffCents! > MAX_PRICE_CENTS)) errs.push(`"${where}": amount off is out of range.`);
    if (c.durationMonths < 1 || c.durationMonths > 36) errs.push(`"${where}": duration must be 1–36 months.`);
    if (!c.startsOn || !c.endsOn) errs.push(`"${where}": set a start and end date.`);
    else if (c.endsOn < c.startsOn) errs.push(`"${where}": end date must be on or after the start date.`);
    if (c.code != null) {
      if (!CAMPAIGN_CODE_RE.test(c.code)) errs.push(`"${where}": promo code must be 3–30 letters, numbers or dashes.`);
      if (codes.has(c.code)) errs.push(`Two campaigns share the promo code "${c.code}".`);
      codes.add(c.code);
    }
    for (const pid of c.plans) {
      if (!planIds.has(pid)) errs.push(`"${where}": references unknown plan id "${pid}".`);
    }
  }
  return errs;
}

/** Today's date (YYYY-MM-DD) in the given IANA time zone. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  try {
    // en-CA formats as YYYY-MM-DD.
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: DEFAULT_CAMPAIGN_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  }
}

/** A campaign is open when active and today (in its tz) is within [startsOn, endsOn]. */
export function campaignOpen(c: Campaign, now: Date = new Date()): boolean {
  if (!c.active || !c.startsOn || !c.endsOn) return false;
  const today = todayInTimeZone(c.timeZone || DEFAULT_CAMPAIGN_TZ, now);
  return c.startsOn <= today && today <= c.endsOn;
}

/** Campaign applies to a plan when it lists no plans (all paid) or includes it. */
export function eligibleForPlan(c: Campaign, planId: string): boolean {
  return c.plans.length === 0 || c.plans.includes(planId);
}

/** Discounted price (integer cents, clamped >= 0) for a regular price under a campaign. */
export function discountedPriceCents(regularCents: number, c: Campaign): number {
  if (c.percentOff != null) {
    return Math.max(0, Math.round(regularCents * (1 - c.percentOff / 100)));
  }
  if (c.amountOffCents != null) {
    return Math.max(0, regularCents - c.amountOffCents);
  }
  return regularCents;
}

/** "50% off for the first 3 months" / "$20 off for the first month". */
export function campaignLabel(c: Campaign): string {
  const amount = c.percentOff != null ? `${c.percentOff}% off` : `${formatCents(c.amountOffCents ?? 0)} off`;
  const months = c.durationMonths <= 1 ? 'the first month' : `the first ${c.durationMonths} months`;
  return `${amount} for ${months}`;
}

/** Open, codeless campaigns for public display. */
export function openPublicCampaigns(cat: BillingCatalog, now: Date = new Date()): Campaign[] {
  return (cat.campaigns ?? []).filter((c) => !c.code && campaignOpen(c, now));
}

export function campaignById(cat: BillingCatalog, id: string | null | undefined): Campaign | undefined {
  if (!id) return undefined;
  return (cat.campaigns ?? []).find((c) => c.id === id);
}

/** Active plans for public display, in order (free first if present). */
export function publicPlans(cat: BillingCatalog): CatalogPlan[] {
  return cat.plans.filter((p) => p.active).sort((a, b) => a.order - b.order);
}

export function planById(cat: BillingCatalog, id: string | null | undefined): CatalogPlan | undefined {
  if (!id) return undefined;
  return cat.plans.find((p) => p.id === id);
}

/** "$199" / "$0" — dollars, no cents when whole. */
export function formatCents(c: number): string {
  const dollars = c / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export function intervalShort(i: BillingInterval): string {
  return i === 'year' ? '/yr' : '/mo';
}
