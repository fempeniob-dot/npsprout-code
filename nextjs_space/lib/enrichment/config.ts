/**
 * Contact enrichment settings. Admin-editable values live in AdminConfig
 * (category "enrichment"); everything else is a code constant so the meter
 * and the guardrails stay in one place.
 */
import { prisma } from '@/lib/db';

/** Conservative meter per Serper search (Starter pack price, $50 / 50k). Reconcile with invoices. */
export const SERPER_COST_PER_SEARCH = 0.001;
export const MAX_SEARCHES_PER_CONTACT = 2;
export const MAX_CANDIDATE_SITES = 3;
export const MAX_PAGES_PER_SITE = 6;
/** A finished enrichment is not repeated automatically for this many days. */
export const REENRICH_AFTER_DAYS = 30;
export const MAX_BULK_CONTACTS = 100;
export const MAX_RUN_ATTEMPTS = 3;

export const ENRICHMENT_CONFIG_KEYS = {
  enabled: 'enrichment_enabled',
  monthlyCapUsd: 'enrichment_monthly_cap_usd',
  autoNewContacts: 'enrichment_auto_new_contacts',
  warnAtPct: 'enrichment_warn_at_pct',
  endatoCapUsd: 'enrichment_endato_monthly_cap_usd',
} as const;

export interface EnrichmentSettings {
  enabled: boolean;
  monthlyCapUsd: number;
  autoNewContacts: boolean;
  warnAtPct: number;
  /** Admin lead-gen only: Endato contact append. 0 = off. */
  endatoCapUsd: number;
}

export const ENRICHMENT_DEFAULTS: EnrichmentSettings = { enabled: true, monthlyCapUsd: 25, autoNewContacts: true, warnAtPct: 80, endatoCapUsd: 25 };

export const ENRICHMENT_LABELS: Record<keyof EnrichmentSettings, string> = {
  enabled: 'Enable contact enrichment',
  monthlyCapUsd: 'Monthly search spend cap (USD)',
  autoNewContacts: 'Enrich new contacts automatically',
  warnAtPct: 'Warn at % of cap',
  endatoCapUsd: 'Endato monthly cap (USD, admin lead-gen)',
};

let cache: { at: number; value: EnrichmentSettings } | null = null;
const CACHE_MS = 30_000;

function num(v: unknown, fallback: number, min: number, max: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export async function getEnrichmentSettings(fresh = false): Promise<EnrichmentSettings> {
  if (!fresh && cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  const rows = await prisma.adminConfig.findMany({ where: { key: { in: Object.values(ENRICHMENT_CONFIG_KEYS) } }, select: { key: true, value: true } });
  const map = new Map(rows.map((r) => [r.key, r.value as unknown]));
  const pick = (k: keyof EnrichmentSettings) => map.get(ENRICHMENT_CONFIG_KEYS[k]);
  const value: EnrichmentSettings = {
    enabled: typeof pick('enabled') === 'boolean' ? (pick('enabled') as boolean) : ENRICHMENT_DEFAULTS.enabled,
    autoNewContacts: typeof pick('autoNewContacts') === 'boolean' ? (pick('autoNewContacts') as boolean) : ENRICHMENT_DEFAULTS.autoNewContacts,
    monthlyCapUsd: num(pick('monthlyCapUsd'), ENRICHMENT_DEFAULTS.monthlyCapUsd, 0, 10_000),
    warnAtPct: num(pick('warnAtPct'), ENRICHMENT_DEFAULTS.warnAtPct, 1, 100),
    endatoCapUsd: num(pick('endatoCapUsd'), ENRICHMENT_DEFAULTS.endatoCapUsd, 1, 10_000),
  };
  cache = { at: Date.now(), value };
  return value;
}

export async function saveEnrichmentSettings(patch: Partial<EnrichmentSettings>): Promise<EnrichmentSettings> {
  const current = await getEnrichmentSettings(true);
  const next: EnrichmentSettings = {
    enabled: typeof patch.enabled === 'boolean' ? patch.enabled : current.enabled,
    autoNewContacts: typeof patch.autoNewContacts === 'boolean' ? patch.autoNewContacts : current.autoNewContacts,
    monthlyCapUsd: patch.monthlyCapUsd === undefined ? current.monthlyCapUsd : num(patch.monthlyCapUsd, current.monthlyCapUsd, 0, 10_000),
    warnAtPct: patch.warnAtPct === undefined ? current.warnAtPct : num(patch.warnAtPct, current.warnAtPct, 1, 100),
    endatoCapUsd: patch.endatoCapUsd === undefined ? current.endatoCapUsd : num(patch.endatoCapUsd, current.endatoCapUsd, 1, 10_000),
  };
  for (const k of Object.keys(ENRICHMENT_CONFIG_KEYS) as (keyof EnrichmentSettings)[]) {
    await prisma.adminConfig.upsert({
      where: { key: ENRICHMENT_CONFIG_KEYS[k] },
      update: { value: next[k] },
      create: { key: ENRICHMENT_CONFIG_KEYS[k], value: next[k], category: 'enrichment', label: ENRICHMENT_LABELS[k] },
    });
  }
  cache = { at: Date.now(), value: next };
  return next;
}

export function serperConfigured(): boolean {
  return Boolean(process.env.SERPER_API_KEY?.trim());
}
