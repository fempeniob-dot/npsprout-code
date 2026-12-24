/**
 * Home "Top practitioners" leaderboard.
 *
 * Illustrative sample practitioners (not real members) so the board reads as a
 * believable community from day one. Replace with live aggregates later by
 * returning the same shape from an API route.
 */
export interface LeaderboardEntry {
  id: string;
  name: string;
  credentials: string;
  location: string;
  rank: string;
  /** Headline actions completed this month, shown as compact chips. */
  actions: { label: string; count: number }[];
  /** Total actions this month (what the board is ranked by). */
  totalActions: number;
  /** Estimated new-patient revenue attributed to those actions this month (USD). */
  revenue: number;
  /** Month-over-month revenue change in %. */
  change: number;
}

export const LEADERBOARD_SAMPLE = true;

export const LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'lb-1', name: 'Dr. Maya Thompson', credentials: 'PMHNP-BC', location: 'Austin, TX', rank: 'Practice Growth Pro',
    actions: [{ label: 'referral touches', count: 18 }, { label: 'listings live', count: 9 }, { label: 'reviews', count: 11 }],
    totalActions: 38, revenue: 14200, change: 22,
  },
  {
    id: 'lb-2', name: 'Carlos Mendoza', credentials: 'DNP, PMHNP', location: 'Phoenix, AZ', rank: 'Referral Magnet',
    actions: [{ label: 'referral touches', count: 15 }, { label: 'listings live', count: 7 }, { label: 'reviews', count: 8 }],
    totalActions: 30, revenue: 11650, change: 17,
  },
  {
    id: 'lb-3', name: 'Priya Natarajan', credentials: 'PMHNP-BC', location: 'Raleigh, NC', rank: 'Referral Magnet',
    actions: [{ label: 'referral touches', count: 12 }, { label: 'listings live', count: 8 }, { label: 'reviews', count: 6 }],
    totalActions: 26, revenue: 9800, change: 31,
  },
  {
    id: 'lb-4', name: 'Dr. Aaron Whitfield', credentials: 'PMHNP, FNP', location: 'Columbus, OH', rank: 'Momentum Builder',
    actions: [{ label: 'referral touches', count: 10 }, { label: 'listings live', count: 6 }, { label: 'reviews', count: 5 }],
    totalActions: 21, revenue: 7450, change: 12,
  },
  {
    id: 'lb-5', name: 'Jasmine Okafor', credentials: 'PMHNP-BC', location: 'Tacoma, WA', rank: 'Momentum Builder',
    actions: [{ label: 'referral touches', count: 9 }, { label: 'listings live', count: 5 }, { label: 'reviews', count: 4 }],
    totalActions: 18, revenue: 6300, change: 9,
  },
];
