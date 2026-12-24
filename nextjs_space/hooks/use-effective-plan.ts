'use client';

/**
 * useEffectivePlan() — single source of truth for "which plan is in effect right now".
 *
 * Phase 4 of the onboarding/state-consistency rework. The problem it solves:
 * admin preview personas override the plan on the signed NextAuth token
 * (actor-preview.tsx -> session.update), so session-based readers (the sidebar
 * plan chip) already reflect the persona. But surfaces that FETCH the plan from
 * the DB (the Subscription tab's `profile.plan`, listings `state.plan`,
 * entitlements, etc.) return the REAL plan and ignore the persona — so the same
 * screen can say "Free" in the sidebar and "Pro" on the Subscription tab.
 *
 * This hook centralizes the rule:
 *   - previewing a persona (actor !== 'self')  -> the persona's plan
 *   - otherwise ('self' = every real user)     -> the real plan, unchanged
 *
 * CRITICAL SAFETY: for the 'self' actor the returned plan is byte-for-byte what
 * the call site used before (realPlanOverride ?? session.user.plan ?? 'free'),
 * so real users — including every non-admin, who can never leave 'self' — see
 * identical behavior. Only admin preview personas change.
 */

import { useSession } from 'next-auth/react';
import { useActor, getActorDef, type ActorId } from '@/components/actor-preview';

export type PlanId = 'free' | 'starter' | 'pro';

export interface EffectivePlan {
  /** The plan that should drive UI right now. */
  plan: PlanId;
  /** True when the value comes from a preview persona rather than the real account. */
  isPersona: boolean;
  /** Convenience flags for common gates. */
  isPro: boolean;
  isFree: boolean;
  /** Where the value came from, for debugging/telemetry. */
  source: 'persona' | 'real';
}

const VALID: readonly PlanId[] = ['free', 'starter', 'pro'];

function normalizePlan(value: unknown): PlanId | null {
  return typeof value === 'string' && (VALID as readonly string[]).includes(value) ? (value as PlanId) : null;
}

/**
 * Pure resolver — no React. Exposed for unit tests and any non-component caller.
 * @param actor       the active preview actor id
 * @param realPlan    the real account plan (from session or a fetched profile)
 */
export function resolveEffectivePlan(actor: ActorId, realPlan: unknown): EffectivePlan {
  if (actor !== 'self') {
    const personaPlan = normalizePlan(getActorDef(actor).plan) ?? 'free';
    return {
      plan: personaPlan,
      isPersona: true,
      isPro: personaPlan === 'pro',
      isFree: personaPlan === 'free',
      source: 'persona',
    };
  }
  const plan = normalizePlan(realPlan) ?? 'free';
  return {
    plan,
    isPersona: false,
    isPro: plan === 'pro',
    isFree: plan === 'free',
    source: 'real',
  };
}

/**
 * React hook. Pass the most authoritative real plan you have for the 'self' case
 * (e.g. a fetched `profile.plan`, which can be the legacy 'starter'); when
 * omitted it falls back to the plan on the session token. Persona previews
 * ignore the argument and always return the persona's plan.
 */
export function useEffectivePlan(realPlanOverride?: PlanId | string | null): EffectivePlan {
  const { actor } = useActor();
  const { data: session } = useSession() || {};
  const sessionPlan = (session?.user as { plan?: string } | undefined)?.plan;
  const realPlan = realPlanOverride ?? sessionPlan ?? 'free';
  return resolveEffectivePlan(actor, realPlan);
}
