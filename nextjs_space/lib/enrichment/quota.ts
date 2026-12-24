/**
 * Daily enrichment allowance per plan (lib/plan-limits → enrichmentsPerDay).
 * A contact counts once its run STARTS; manual, bulk and automatic runs share
 * the allowance. Skipped runs do not count. The day resets at 00:00 UTC.
 */
import { prisma } from '@/lib/db';
import { getPlanLimits, isUnlimited } from '@/lib/plan-limits';

export function startOfUtcDay(d = new Date()): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function nextUtcDay(d = new Date()): Date {
  return new Date(startOfUtcDay(d).getTime() + 24 * 60 * 60 * 1000);
}

export interface EnrichmentQuota {
  limit: number | null; // null = unlimited
  used: number;
  remaining: number | null;
  resetsAt: string;
}

export async function getEnrichmentQuota(userId: string, plan?: string | null): Promise<EnrichmentQuota> {
  const limit = getPlanLimits(plan).enrichmentsPerDay;
  const used = await prisma.enrichmentRun.count({ where: { userId, startedAt: { gte: startOfUtcDay() } } });
  const unlimited = isUnlimited(limit);
  return {
    limit: unlimited ? null : limit,
    used,
    remaining: unlimited ? null : Math.max(0, limit - used),
    resetsAt: nextUtcDay().toISOString(),
  };
}
