/**
 * One place for every per-plan quota (three-pillars-plan §4.2).
 * -1 means unlimited. Keep this the only source of truth — do not scatter
 * constants in routes.
 */
export type PlanId = 'free' | 'starter' | 'pro';

export interface PlanLimits {
  /** Max referral contacts in the CRM. */
  contacts: number;
  /** Discovery searches (NPI / Google) per day. */
  dailySearches: number;
  /** AI-drafted intros and follow-ups (email/card copy) per calendar month. */
  introDraftsPerMonth: number;
  /** AI photo generations in the website builder per calendar month. */
  imageGenerationsPerMonth: number;
  /** Handwritten cards included per quarter (Postcard plan §4B). */
  cardsPerQuarter: number;
  /** Outreach emails per day (single sends + sequence steps share this cap). */
  emailsPerDay: number;
  /** Branded HTML format is shared; monthly and daily recipient allowances still apply. */
  brandedEmail: boolean;
  /** Pro-format recipient sends per UTC calendar month; -1 means no monthly cap. */
  brandedEmailsPerMonth: number;
  /** Leads that may be enrolled in email sequences at the same time. */
  activeSequenceEnrollments: number;
  /** Member-created sequences (system default is always available). */
  customSequences: number;
  /** Contacts that may be enriched (contact details found) per day — manual, bulk and auto share it. */
  enrichmentsPerDay: number;
}

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  free: { contacts: 15, dailySearches: 3, introDraftsPerMonth: 5, imageGenerationsPerMonth: 1, cardsPerQuarter: 0, emailsPerDay: 10, brandedEmail: true, brandedEmailsPerMonth: 10, activeSequenceEnrollments: 1, customSequences: 1, enrichmentsPerDay: 1 },
  starter: { contacts: 75, dailySearches: 15, introDraftsPerMonth: 25, imageGenerationsPerMonth: 20, cardsPerQuarter: 0, emailsPerDay: 15, brandedEmail: true, brandedEmailsPerMonth: 10, activeSequenceEnrollments: 30, customSequences: 3, enrichmentsPerDay: 15 },
  pro: { contacts: -1, dailySearches: -1, introDraftsPerMonth: -1, imageGenerationsPerMonth: -1, cardsPerQuarter: 25, emailsPerDay: 25, brandedEmail: true, brandedEmailsPerMonth: -1, activeSequenceEnrollments: 100, customSequences: -1, enrichmentsPerDay: 30 },
};

export function getPlanLimits(plan?: string | null): PlanLimits {
  return PLAN_LIMITS[(plan as PlanId) || 'free'] ?? PLAN_LIMITS.free;
}

export function isUnlimited(value: number): boolean {
  return value < 0;
}

/** True when `used` is at or above the plan quota (unlimited plans never hit it). */
export function atLimit(plan: string | null | undefined, key: Exclude<keyof PlanLimits, 'brandedEmail'>, used: number): boolean {
  const limit = getPlanLimits(plan)[key];
  return !isUnlimited(limit) && used >= limit;
}
