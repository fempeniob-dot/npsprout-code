// NPSprout — rank math helpers (pure logic).

/**
 * Positive delta = improvement (lower rank number is better).
 * Not-ranked is treated as rank 21 (just beyond the tracked top-20).
 */
export function rankDelta(previous: number | null, current: number | null): number {
  const NOT_RANKED = 21;
  const prev = previous == null ? NOT_RANKED : previous;
  const curr = current == null ? NOT_RANKED : current;
  return prev - curr;
}

/** Percentage of grid pins where our rank is in the top 3. */
export function shareOfTop3(ranks: Array<number | null>): number {
  if (!ranks.length) return 0;
  const top3 = ranks.filter((r) => r != null && (r as number) <= 3).length;
  return Math.round((top3 / ranks.length) * 100);
}

/** Average rank position across pins (ignores no-data pins). */
export function averageRank(ranks: Array<number | null>): number | null {
  const vals = ranks.filter((r): r is number => r != null);
  if (!vals.length) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
}

export type PinColor = 'green' | 'yellow' | 'orange' | 'red' | 'grey';

/** Pin colour per spec: 1–3 green, 4–10 yellow, 11–20 orange, >20 red, no data grey. */
export function pinColor(rank: number | null): PinColor {
  if (rank == null) return 'grey';
  if (rank <= 3) return 'green';
  if (rank <= 10) return 'yellow';
  if (rank <= 20) return 'orange';
  return 'red';
}
