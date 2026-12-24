import { prisma } from '@/lib/db';
import { ACTIVATION_EVENT_TYPE, ACTIVATION_FUNNEL } from '@/lib/analytics/events';

export interface FunnelStep {
  name: string;
  label: string;
  users: number;
  pctOfUsers: number;
  medianDaysFromSignup: number | null;
}

function median(nums: number[]): number | null {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round(((s[mid - 1] + s[mid]) / 2) * 10) / 10;
}

/**
 * Activation funnel: for each catalogued event, how many distinct users have
 * reached it at least once and the median days from signup to first reach.
 * One query for all first-occurrences, then grouped in memory (small tables).
 */
export async function computeActivationFunnel(): Promise<{ totalUsers: number; steps: FunnelStep[] }> {
  const [totalUsers, firsts] = await Promise.all([
    prisma.user.count(),
    prisma.userEvent.groupBy({
      by: ['userId', 'eventName'],
      where: { eventType: ACTIVATION_EVENT_TYPE, userId: { not: null } },
      _min: { createdAt: true },
    }),
  ]);
  const userIds = Array.from(new Set(firsts.map((f) => f.userId).filter((x): x is string => !!x)));
  const users = userIds.length
    ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, createdAt: true } })
    : [];
  const signup = new Map(users.map((u) => [u.id, u.createdAt.getTime()]));

  const steps: FunnelStep[] = ACTIVATION_FUNNEL.map(({ name, label }) => {
    const rows = firsts.filter((f) => f.eventName === name && f.userId);
    const days = rows
      .map((r) => {
        const s = signup.get(r.userId as string);
        const t = r._min.createdAt?.getTime();
        return s && t ? Math.max(0, Math.round(((t - s) / 86400000) * 10) / 10) : null;
      })
      .filter((d): d is number => d !== null);
    return {
      name,
      label,
      users: rows.length,
      pctOfUsers: totalUsers ? Math.round((rows.length / totalUsers) * 100) : 0,
      medianDaysFromSignup: median(days),
    };
  });
  return { totalUsers, steps };
}
