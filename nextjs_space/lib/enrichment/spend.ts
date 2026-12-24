/**
 * Month-to-date spend meter with a hard cap. Every paid call reserves its cost
 * BEFORE it is made (the meter counts attempts, like the spec's meter), and the
 * reservation is rolled back when it would push the month over the cap.
 */
import { prisma } from '@/lib/db';

export function monthKey(d = new Date()): string {
  return d.toISOString().slice(0, 7);
}

export async function getMonthSpend(provider: string, month = monthKey()): Promise<{ calls: number; costUsd: number }> {
  const row = await prisma.apiSpend.findUnique({ where: { provider_month: { provider, month } }, select: { calls: true, costUsd: true } });
  return { calls: row?.calls ?? 0, costUsd: Math.round((row?.costUsd ?? 0) * 10000) / 10000 };
}

async function increment(provider: string, month: string, cost: number) {
  try {
    return await prisma.apiSpend.upsert({
      where: { provider_month: { provider, month } },
      create: { provider, month, calls: 1, costUsd: cost },
      update: { calls: { increment: 1 }, costUsd: { increment: cost } },
    });
  } catch (e: any) {
    // Two first-of-month calls racing on the unique key: the row exists now.
    if (e?.code !== 'P2002') throw e;
    return prisma.apiSpend.update({ where: { provider_month: { provider, month } }, data: { calls: { increment: 1 }, costUsd: { increment: cost } } });
  }
}

/** Fire-and-forget admin email (once per month per threshold, deduped inside). */
function alertAdmins(provider: string, thresholdPct: number, spentUsd: number, capUsd: number) {
  void import('./credit-alert')
    .then((m) => m.notifySearchCredits({ provider, thresholdPct, spentUsd, capUsd }))
    .catch(() => {});
}

/** Undo a reservation when the vendor did not bill (429 / timeout). Best effort. */
export async function releaseSpend(provider: string, cost: number): Promise<void> {
  try {
    await prisma.apiSpend.update({ where: { provider_month: { provider, month: monthKey() } }, data: { calls: { decrement: 1 }, costUsd: { decrement: cost } } });
  } catch (e) { console.warn('[enrichment] releaseSpend failed', e instanceof Error ? e.message : e); }
}

export async function reserveSpend(provider: string, cost: number, capUsd: number, warnAtPct = 80): Promise<{ ok: boolean; costUsd: number }> {
  const month = monthKey();
  if (capUsd <= 0) return { ok: false, costUsd: (await getMonthSpend(provider, month)).costUsd };
  const row = await increment(provider, month, cost);
  if (row.costUsd > capUsd + 1e-9) {
    await prisma.apiSpend.update({ where: { provider_month: { provider, month } }, data: { calls: { decrement: 1 }, costUsd: { decrement: cost } } });
    console.warn(`[enrichment] ${provider} monthly cap $${capUsd} reached — search skipped`);
    alertAdmins(provider, 100, row.costUsd - cost, capUsd);
    return { ok: false, costUsd: row.costUsd - cost };
  }
  const warnAt = (capUsd * warnAtPct) / 100;
  if (row.costUsd >= warnAt) {
    if (row.costUsd - cost < warnAt) {
      console.warn(`[enrichment] ${provider} spend passed ${warnAtPct}% of the $${capUsd} monthly cap ($${row.costUsd.toFixed(3)})`);
    }
    // Past the line (or the cap was lowered below current spend): the alert dedupes per month.
    alertAdmins(provider, row.costUsd + cost > capUsd + 1e-9 ? 100 : warnAtPct, row.costUsd, capUsd);
  }
  return { ok: true, costUsd: row.costUsd };
}
