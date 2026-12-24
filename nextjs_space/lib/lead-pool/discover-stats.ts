import { prisma } from '@/lib/db';

/**
 * Discover coverage baseline. Every member Discover search already writes a
 * `referral_discovery_search` UserEvent; its metadata now carries the coverage
 * numbers below, so admins can see how many returned providers come back with
 * an email / phone / address and track that as later phases land.
 */

export const DISCOVER_EVENT = 'referral_discovery_search';

/** Per-search coverage fields stored in the event metadata. */
export interface DiscoverCoverageMeta {
  returned: number;
  providersWithEmail: number;
  providersWithPhone: number;
  providersWithAddress: number;
  emailsFound: number;
  sitesScanned: number;
  apifyMatched: number;
  writtenBack: number;
  preEnriched: number;
  serperSearches: number;
  phonesAdded: number;
  addressesAdded: number;
  hiddenLowConfidence: number;
  servedFromCache: boolean;
  /** Shown providers with a phone at confidence ≥ 75 (KPI "phone find rate"); newer events only. */
  providersWithPhone75?: number;
}

export interface DiscoverBaseline {
  searches: number;
  providersReturned: number;
  avgPerSearch: number;
  withEmailPct: number | null;
  withPhonePct: number | null;
  withAddressPct: number | null;
  emailsFound: number;
  preEnriched: number;
  serperSearches: number;
  phonesAdded: number;
  addressesAdded: number;
  hiddenLowConfidence: number;
  servedFromCachePct: number | null;
  /** Only searches that recorded providersWithPhone75 (null until one has). */
  withPhone75Pct: number | null;
  /** Oldest search counted (null when none). */
  since: string | null;
}

const MAX_ROWS = 3000;
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : null);

export function coverageMeta(stats: Partial<DiscoverCoverageMeta>, returned: number): DiscoverCoverageMeta {
  return {
    returned,
    providersWithEmail: num(stats.providersWithEmail),
    providersWithPhone: num(stats.providersWithPhone),
    providersWithAddress: num(stats.providersWithAddress),
    emailsFound: num(stats.emailsFound),
    sitesScanned: num(stats.sitesScanned),
    apifyMatched: num(stats.apifyMatched),
    writtenBack: num(stats.writtenBack),
    preEnriched: num(stats.preEnriched),
    serperSearches: num(stats.serperSearches),
    phonesAdded: num(stats.phonesAdded),
    addressesAdded: num(stats.addressesAdded),
    hiddenLowConfidence: num(stats.hiddenLowConfidence),
    servedFromCache: Boolean(stats.servedFromCache),
    ...(typeof stats.providersWithPhone75 === 'number' ? { providersWithPhone75: stats.providersWithPhone75 } : {}),
  };
}

/** Providers whose main phone or a labelled line is at confidence ≥ 75. */
export function countPhone75(providers: { phoneConfidence?: number; phoneFacts?: { confidence: number }[] }[]): number {
  return providers.filter((p) => (p.phoneConfidence ?? 0) >= 75 || (p.phoneFacts ?? []).some((f) => f.confidence >= 75)).length;
}

/** Aggregate coverage over searches since `since` (only events that carry coverage fields). */
export async function getDiscoverBaseline(since: Date): Promise<DiscoverBaseline> {
  const rows = await prisma.userEvent.findMany({
    where: { eventType: 'core_action', eventName: DISCOVER_EVENT, createdAt: { gte: since } },
    select: { metadata: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: MAX_ROWS,
  });

  const t = { searches: 0, returned: 0, email: 0, phone: 0, address: 0, emailsFound: 0, preEnriched: 0, serper: 0, phonesAdded: 0, addressesAdded: 0, hidden: 0, cache: 0, phone75: 0, phone75Returned: 0 };
  let oldest: Date | null = null;
  for (const row of rows) {
    if (!row.metadata) continue;
    let m: Record<string, unknown>;
    try { m = JSON.parse(row.metadata); } catch { continue; }
    if (typeof m?.providersWithEmail !== 'number') continue; // pre-baseline event
    t.searches += 1;
    t.returned += num(m.returned);
    t.email += num(m.providersWithEmail);
    t.phone += num(m.providersWithPhone);
    t.address += num(m.providersWithAddress);
    t.emailsFound += num(m.emailsFound);
    t.preEnriched += num(m.preEnriched);
    t.serper += num(m.serperSearches);
    t.phonesAdded += num(m.phonesAdded);
    t.addressesAdded += num(m.addressesAdded);
    t.hidden += num(m.hiddenLowConfidence);
    if (m.servedFromCache === true) t.cache += 1;
    if (typeof m.providersWithPhone75 === 'number') {
      t.phone75 += m.providersWithPhone75;
      t.phone75Returned += num(m.returned);
    }
    oldest = row.createdAt;
  }

  return {
    searches: t.searches,
    providersReturned: t.returned,
    avgPerSearch: t.searches ? Math.round((t.returned / t.searches) * 10) / 10 : 0,
    withEmailPct: pct(t.email, t.returned),
    withPhonePct: pct(t.phone, t.returned),
    withAddressPct: pct(t.address, t.returned),
    emailsFound: t.emailsFound,
    preEnriched: t.preEnriched,
    serperSearches: t.serper,
    phonesAdded: t.phonesAdded,
    addressesAdded: t.addressesAdded,
    hiddenLowConfidence: t.hidden,
    servedFromCachePct: pct(t.cache, t.searches),
    withPhone75Pct: pct(t.phone75, t.phone75Returned),
    since: oldest ? oldest.toISOString() : null,
  };
}
