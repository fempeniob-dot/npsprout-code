// Smart Rotation — live mode (server side).
// Real metrics for the two slots come from tracked listing links tagged with the
// slot's ZIP (/l/{slug}/{publisher}?a=ZIP → ListingClick.area) and from inquiries
// the member attributes to an area (RotationInquiry). Directories do not report
// per-area views, so `views` stays 0 and the engine compares clicks + inquiries.
import { prisma } from '@/lib/db';
import { MIN_CLICKS, type Metrics } from '@/lib/advanced/rotation';

export interface LiveCycleInput {
  userId: string;
  cycle: number;
  anchorZip: string;
  testZip: string;
  liveAt: string | null;
  cycleLen: number;
  now?: Date;
}

export interface SlotTrend {
  zip: string;
  clicks: number;
  inquiries: number;
  clicksLast7: number;
  clicksPrior7: number;
  inquiriesLast7: number;
  daysSinceLastClick: number | null;
  projectedClicks: number; // at the end of the cycle, at the current pace
  reachesMinClicks: boolean;
}

export interface TrendFacts {
  dayInCycle: number;
  cycleLen: number;
  daysLeft: number;
  minClicks: number;
  anchor: SlotTrend;
  test: SlotTrend;
  inquiryRatio: number | null; // test / anchor inquiries per 30 days (null when anchor has 0)
  clickRatio: number | null;
  leaning: 'promote' | 'retire' | 'similar' | 'thin';
  weeks: { week: number; anchorClicks: number; testClicks: number; anchorInquiries: number; testInquiries: number }[];
}

const DAY = 86_400_000;

function emptyMetrics(days: number): Metrics {
  return { views: 0, clicks: 0, inquiries: 0, days };
}

/** Real anchor/test metrics for the current cycle, measured from `liveAt` until now. */
export async function liveMetrics(input: LiveCycleInput): Promise<{ anchor: Metrics; test: Metrics; dayInCycle: number }> {
  const now = input.now ?? new Date();
  if (!input.liveAt) return { anchor: emptyMetrics(0), test: emptyMetrics(0), dayInCycle: 0 };
  const since = new Date(input.liveAt);
  const dayInCycle = Math.max(0, Math.min(input.cycleLen, Math.floor((now.getTime() - since.getTime()) / DAY)));
  const days = Math.max(1, dayInCycle);
  const zips = [input.anchorZip, input.testZip];
  const [clicks, inquiries] = await Promise.all([
    prisma.listingClick.groupBy({ by: ['area'], where: { userId: input.userId, area: { in: zips }, createdAt: { gte: since } }, _count: { _all: true } }),
    prisma.rotationInquiry.groupBy({ by: ['zip'], where: { userId: input.userId, cycle: input.cycle, zip: { in: zips }, createdAt: { gte: since } }, _count: { _all: true } }),
  ]);
  const c = (zip: string) => clicks.find((r) => r.area === zip)?._count._all ?? 0;
  const q = (zip: string) => inquiries.find((r) => r.zip === zip)?._count._all ?? 0;
  return {
    anchor: { views: 0, clicks: c(input.anchorZip), inquiries: q(input.anchorZip), days },
    test: { views: 0, clicks: c(input.testZip), inquiries: q(input.testZip), days },
    dayInCycle,
  };
}

/** Deterministic trend facts (weekly series, pace, projection). The AI only phrases these. */
export async function trendFacts(input: LiveCycleInput): Promise<TrendFacts | null> {
  const now = input.now ?? new Date();
  if (!input.liveAt) return null;
  const since = new Date(input.liveAt);
  const elapsedMs = Math.max(0, now.getTime() - since.getTime());
  const dayInCycle = Math.min(input.cycleLen, Math.floor(elapsedMs / DAY));
  const zips = [input.anchorZip, input.testZip];
  const [clicks, inquiries] = await Promise.all([
    prisma.listingClick.findMany({ where: { userId: input.userId, area: { in: zips }, createdAt: { gte: since } }, select: { area: true, createdAt: true }, orderBy: { createdAt: 'asc' }, take: 5000 }),
    prisma.rotationInquiry.findMany({ where: { userId: input.userId, cycle: input.cycle, zip: { in: zips }, createdAt: { gte: since } }, select: { zip: true, createdAt: true }, orderBy: { createdAt: 'asc' }, take: 2000 }),
  ]);

  const weekCount = Math.max(1, Math.ceil(Math.max(1, dayInCycle) / 7));
  const weeks = Array.from({ length: weekCount }, (_, i) => ({ week: i + 1, anchorClicks: 0, testClicks: 0, anchorInquiries: 0, testInquiries: 0 }));
  const weekOf = (d: Date) => Math.min(weekCount - 1, Math.floor((d.getTime() - since.getTime()) / (7 * DAY)));
  for (const r of clicks) {
    const w = weeks[weekOf(r.createdAt)];
    if (r.area === input.anchorZip) w.anchorClicks += 1; else if (r.area === input.testZip) w.testClicks += 1;
  }
  for (const r of inquiries) {
    const w = weeks[weekOf(r.createdAt)];
    if (r.zip === input.anchorZip) w.anchorInquiries += 1; else if (r.zip === input.testZip) w.testInquiries += 1;
  }

  const slot = (zip: string): SlotTrend => {
    const mine = clicks.filter((r) => r.area === zip);
    const q = inquiries.filter((r) => r.zip === zip);
    const last7 = mine.filter((r) => now.getTime() - r.createdAt.getTime() <= 7 * DAY).length;
    const prior7 = mine.filter((r) => { const age = now.getTime() - r.createdAt.getTime(); return age > 7 * DAY && age <= 14 * DAY; }).length;
    const last = mine.length ? mine[mine.length - 1].createdAt : null;
    const perDay = mine.length / Math.max(1, dayInCycle);
    const projected = Math.round(mine.length + perDay * Math.max(0, input.cycleLen - dayInCycle));
    return {
      zip,
      clicks: mine.length,
      inquiries: q.length,
      clicksLast7: last7,
      clicksPrior7: prior7,
      inquiriesLast7: q.filter((r) => now.getTime() - r.createdAt.getTime() <= 7 * DAY).length,
      daysSinceLastClick: last ? Math.floor((now.getTime() - last.getTime()) / DAY) : null,
      projectedClicks: projected,
      reachesMinClicks: projected >= MIN_CLICKS,
    };
  };
  const anchor = slot(input.anchorZip);
  const test = slot(input.testZip);
  const inquiryRatio = anchor.inquiries > 0 ? test.inquiries / anchor.inquiries : null;
  const clickRatio = anchor.clicks > 0 ? test.clicks / anchor.clicks : null;
  let leaning: TrendFacts['leaning'] = 'thin';
  if (anchor.reachesMinClicks && test.reachesMinClicks) {
    if (inquiryRatio !== null && inquiryRatio >= 1.3 && test.inquiries >= 2) leaning = 'promote';
    else if ((inquiryRatio !== null && inquiryRatio <= 0.7) || (test.inquiries === 0 && (clickRatio ?? 0) < 0.6 && anchor.clicks >= MIN_CLICKS)) leaning = 'retire';
    else leaning = 'similar';
  }
  return { dayInCycle, cycleLen: input.cycleLen, daysLeft: Math.max(0, input.cycleLen - dayInCycle), minClicks: MIN_CLICKS, anchor, test, inquiryRatio, clickRatio, leaning, weeks };
}

/** Lightweight shape check for a persisted rotation state (the client owns the full type). */
export function looksLikeRotState(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  return s.v === 1 && typeof s.cycle === 'number' && typeof s.anchorZip === 'string' && typeof s.testZip === 'string' && typeof s.phase === 'string';
}
