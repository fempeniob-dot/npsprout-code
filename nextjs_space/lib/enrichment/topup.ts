/**
 * Nightly lead top-up (plan Phase 5): spend a little of the monthly web-search budget
 * on the pool rows members are most likely to see next, so their contacts reach
 * "good enough" (an email ≥80 and a phone ≥75) before anyone searches for them.
 * - Only areas members searched in the last 30 days (ZIP-3 of their Discover searches).
 * - Skips anything enriched in the last 30 days and anything already good enough.
 * - Every search goes through the same $-capped Serper meter; at the cap it stops.
 * - Writes back to the pool (never discards) and re-records the identity graph.
 * Sends no emails or notifications.
 */
import { prisma } from '@/lib/db';
import type { DiscoveredProvider } from '@/lib/referrals/discover';
import { toProvider, writePartnersToPool } from '@/lib/lead-pool/service';
import { DISCOVER_EVENT } from '@/lib/lead-pool/discover-stats';
import { recordCorefForKeys } from '@/lib/coref/resolve';
import { BLOCKED_EMAIL_STATUS, scoreProviderContacts, VERIFIED_MIN } from './confidence';
import { preEnrichProviders } from './pre-enrich';
import { getEnrichmentSettings, REENRICH_AFTER_DAYS, serperConfigured } from './config';
import { getMonthSpend } from './spend';

export const GOOD_EMAIL_MIN = VERIFIED_MIN; // 80
export const GOOD_PHONE_MIN = 75;
export const TOPUP_DEFAULT_LIMIT = 20;
export const TOPUP_MAX_LIMIT = 40;
const TOPUP_LAST_RUN_KEY = 'lead_topup_last_run';
const AREA_WINDOW_DAYS = 30;
const MAX_AREAS = 12;
const PER_AREA_SCAN = 25;

export interface TopupReport {
  dryRun: boolean;
  activeAreas: number;
  candidates: number;
  belowGoodEnough: number;
  selected: number;
  enriched: number;
  serperSearches: number;
  emailsAdded: number;
  phonesAdded: number;
  addressesAdded: number;
  written: number;
  searchAvailable: boolean;
  spendBeforeUsd: number;
  spendAfterUsd: number;
  capUsd: number;
  sample: { name: string; city: string; state: string; zip: string }[];
}

export interface TopupLastRun {
  at: string;
  trigger: string;
  report: TopupReport;
}

/** ZIP-3 prefixes members searched recently, with how many searches each (demand). */
async function activeAreas(since: Date): Promise<Map<string, number>> {
  const events = await prisma.userEvent.findMany({
    where: { eventType: 'core_action', eventName: DISCOVER_EVENT, createdAt: { gte: since } },
    select: { metadata: true },
    take: 5000,
  });
  const demand = new Map<string, number>();
  for (const ev of events) {
    try {
      const zip = String((JSON.parse(ev.metadata || '{}') as { zipCode?: unknown }).zipCode ?? '').trim();
      if (/^\d{5}/.test(zip)) demand.set(zip.slice(0, 3), (demand.get(zip.slice(0, 3)) ?? 0) + 1);
    } catch { /* unreadable metadata */ }
  }
  return demand;
}

const goodEmail = (p: DiscoveredProvider) =>
  p.emails.some((e) => (e.confidence ?? 0) >= GOOD_EMAIL_MIN && !BLOCKED_EMAIL_STATUS.has(e.status ?? ''));
const goodPhone = (p: DiscoveredProvider) => Boolean(p.phone) && (p.phoneConfidence ?? 0) >= GOOD_PHONE_MIN;

export async function getTopupLastRun(): Promise<TopupLastRun | null> {
  const row = await prisma.adminConfig.findUnique({ where: { key: TOPUP_LAST_RUN_KEY } }).catch(() => null);
  const v = row?.value as unknown as TopupLastRun | undefined;
  return v && typeof v.at === 'string' ? v : null;
}

async function saveTopupLastRun(run: TopupLastRun): Promise<void> {
  const value = JSON.parse(JSON.stringify(run));
  await prisma.adminConfig.upsert({
    where: { key: TOPUP_LAST_RUN_KEY },
    update: { value },
    create: { key: TOPUP_LAST_RUN_KEY, value, category: 'enrichment', label: 'Nightly lead top-up: last run' },
  });
}

export async function runLeadTopup(opts: { dryRun?: boolean; limit?: number; trigger?: string } = {}): Promise<TopupReport> {
  const dryRun = Boolean(opts.dryRun);
  const limit = Math.max(1, Math.min(Math.round(opts.limit ?? TOPUP_DEFAULT_LIMIT), TOPUP_MAX_LIMIT));
  const now = Date.now();
  const [settings, before] = await Promise.all([getEnrichmentSettings(true), getMonthSpend('serper')]);
  const report: TopupReport = {
    dryRun, activeAreas: 0, candidates: 0, belowGoodEnough: 0, selected: 0, enriched: 0, serperSearches: 0,
    emailsAdded: 0, phonesAdded: 0, addressesAdded: 0, written: 0,
    searchAvailable: serperConfigured() && settings.enabled && settings.monthlyCapUsd > 0 && before.costUsd < settings.monthlyCapUsd,
    spendBeforeUsd: before.costUsd, spendAfterUsd: before.costUsd, capUsd: settings.monthlyCapUsd, sample: [],
  };

  const demand = await activeAreas(new Date(now - AREA_WINDOW_DAYS * 86_400_000));
  report.activeAreas = demand.size;
  if (!demand.size) return report;

  const stale = new Date(now - REENRICH_AFTER_DAYS * 86_400_000);
  // Scan each busy area separately (sequential: small DB pool) so every top area gets candidates.
  const areas = [...demand.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_AREAS).map(([z3]) => z3);
  const rows: Awaited<ReturnType<typeof prisma.leadPoolEntry.findMany>> = [];
  for (const z3 of areas) {
    rows.push(...await prisma.leadPoolEntry.findMany({
      where: {
        partnerType: { not: '' },
        canonicalId: null,
        zip: { startsWith: z3 },
        OR: [{ enrichedAt: null }, { enrichedAt: { lt: stale } }],
      },
      orderBy: { updatedAt: 'desc' },
      take: PER_AREA_SCAN,
    }));
  }
  report.candidates = rows.length;
  if (!rows.length) return report;

  // The identity graph grades across merged rows, so it can already say "good enough".
  const facts = await prisma.leadFact.findMany({
    where: { entityId: { in: rows.map((r) => r.id) }, field: { in: ['email', 'phone'] } },
    select: { entityId: true, field: true, confidence: true, verification: true },
  });
  const graphEmail = new Set<string>();
  const graphPhone = new Set<string>();
  for (const f of facts) {
    if (f.field === 'email' && f.confidence >= GOOD_EMAIL_MIN && !BLOCKED_EMAIL_STATUS.has(f.verification)) graphEmail.add(f.entityId);
    if (f.field === 'phone' && f.confidence >= GOOD_PHONE_MIN && f.verification !== 'rejected') graphPhone.add(f.entityId);
  }
  const idByKey = new Map(rows.map((r) => [r.key, r.id]));
  const need = (p: DiscoveredProvider) => {
    scoreProviderContacts(p);
    const id = idByKey.get(p.key) ?? '';
    return !(goodEmail(p) || graphEmail.has(id)) || !(goodPhone(p) || graphPhone.has(id));
  };

  // Highest demand area first, then best fit inside it.
  const providers = rows
    .map((r) => scoreProviderContacts(toProvider(r, r.zip, [])))
    .filter(need)
    .sort((a, b) => (demand.get(b.zip.slice(0, 3)) ?? 0) - (demand.get(a.zip.slice(0, 3)) ?? 0) || b.fitScore - a.fitScore);
  report.belowGoodEnough = providers.length;
  const selected = providers.slice(0, limit);
  report.selected = selected.length;
  report.sample = selected.slice(0, 8).map((p) => ({ name: p.name, city: p.city, state: p.state, zip: p.zip }));
  if (dryRun || !selected.length) return report;

  const stats = await preEnrichProviders(selected, { max: limit, now, need });
  report.enriched = stats.preEnriched;
  report.serperSearches = stats.serperSearches;
  report.emailsAdded = stats.emailsAdded;
  report.phonesAdded = stats.phonesAdded;
  report.addressesAdded = stats.addressesAdded;

  const changed = selected.filter((p) => stats.touchedKeys.has(p.key)).map((p) => scoreProviderContacts(p));
  if (changed.length) {
    report.written = await writePartnersToPool(changed, { touchRefresh: false });
    await recordCorefForKeys(changed.map((p) => p.key)).catch((e) =>
      console.error('[lead-topup] graph update failed', e instanceof Error ? e.message : e));
  }
  report.spendAfterUsd = (await getMonthSpend('serper')).costUsd;
  await saveTopupLastRun({ at: new Date().toISOString(), trigger: opts.trigger ?? 'manual', report }).catch(() => undefined);
  return report;
}

/** Scheduler gate: at most one real run per ~day even if the scheduler calls hourly. */
export async function topupDueIn(minHours = 20): Promise<number> {
  const last = await getTopupLastRun();
  if (!last) return 0;
  const left = minHours * 3_600_000 - (Date.now() - Date.parse(last.at));
  return left > 0 ? Math.ceil(left / 60_000) : 0;
}
