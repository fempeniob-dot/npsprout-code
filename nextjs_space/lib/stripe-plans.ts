/** Plan ids shared by server and client billing code (no Stripe SDK import). */
import type { PlanId } from '@/lib/pricing';

export type PaidPlan = Exclude<PlanId, 'free'>;

export function isPaidPlan(v: unknown): v is PaidPlan {
  return v === 'starter' || v === 'pro';
}
