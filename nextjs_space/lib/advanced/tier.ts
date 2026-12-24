// Advanced tier ('Stay full') — plan ranking + what a downgrade keeps.
// Pure logic, safe on client and server. Plumbing (DB plan value, replacing the
// hard-coded `=== 'pro'` checks) comes later; the previews use this today.

export type PlanId = 'free' | 'starter' | 'pro' | 'advanced';

export const PLAN_RANK: Record<PlanId, number> = {
  free: 0,
  starter: 1,
  pro: 2,
  advanced: 3,
};

export function planRank(plan?: string | null): number {
  return PLAN_RANK[(plan ?? 'free') as PlanId] ?? 0;
}

export function hasPlan(plan: string | null | undefined, min: PlanId): boolean {
  return planRank(plan) >= PLAN_RANK[min];
}

export const PLAN_PROMISES: Record<PlanId, string> = {
  free: 'Get set up',
  starter: 'Get found',
  pro: 'Get filled',
  advanced: 'Stay full',
};

export const ADVANCED_FEATURES = [
  {
    key: 'launch',
    title: 'Go Live',
    line: 'One button publishes your practice everywhere patients search, then rechecks it every week.',
  },
  {
    key: 'content',
    title: 'Content Studio',
    line: 'A weekly batch of posts and articles written for you. Nothing goes public until you approve it.',
  },
  {
    key: 'rotation',
    title: 'Smart Rotation',
    line: 'Your listing areas move toward the ZIP codes where patients are searching and few NPs are listed.',
  },
] as const;

// What happens to each feature if an Advanced practice moves back to Pro or lower.
export const DOWNGRADE_KEEPS = [
  'Blog articles you published stay live on your website.',
  'Approved posts stay in your library so you can copy them any time.',
  'Smart Rotation freezes on the ZIP codes you have now. Nothing is removed.',
  'Go Live becomes a read-only report. Weekly rechecks stop.',
];
