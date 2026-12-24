import type { getFeatureAccess } from '@/lib/feature-access';
import type { computeDashboardSummary } from '@/lib/home/dashboard-summary';
import type { computeResultsSummary } from '@/lib/home/results-summary';
import type { computeFirstReferralProgress } from '@/lib/home/first-referral-progress';
import type { computeNextBestAction } from '@/lib/home/next-best-action';
import type { ActivationSummary } from '@/lib/activation';

// Shape of the /api/home aggregate, shared by the route and the client hook.
type Section<T> = T | null;

export interface HomePayload {
  summary: Section<Awaited<ReturnType<typeof computeDashboardSummary>>>;
  results: Section<Awaited<ReturnType<typeof computeResultsSummary>>>;
  referralProgress: Section<Awaited<ReturnType<typeof computeFirstReferralProgress>>>;
  nextBestAction: Section<Awaited<ReturnType<typeof computeNextBestAction>>>;
  featureAccess: Section<Awaited<ReturnType<typeof getFeatureAccess>>>;
  /** Five-step activation checklist; activatedAt set once every step is done. */
  activation: Section<ActivationSummary>;
  /** Names of sections that failed to compute on this request (for quiet client fallbacks). */
  degraded: string[];
  generatedAt: string;
  cached: boolean;
}

