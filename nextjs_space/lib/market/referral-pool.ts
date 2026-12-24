/**
 * Referral Pool — turns live market data for a member's ZIP area into a plain,
 * honest read of how many therapists (potential referral sources) exist relative
 * to psychiatric prescribers (the competition for those referrals), plus the
 * local mental-health demand signal.
 *
 * All numbers come from real sources:
 *   - Therapist / prescriber supply: NPPES (CMS NPI Registry), postal-code search
 *   - Mental-distress prevalence: CDC PLACES (ZCTA level)
 *   - Area population: U.S. Census ACS 5-year
 *
 * Scope: the member's ZIP area only (NPPES postal_code search). This is NOT a
 * full multi-county catchment — UI copy must say "around your ZIP".
 */
import { getMarketData, getTherapistData } from '@/lib/market-data';

export type PoolBand = 'strong' | 'healthy' | 'competitive' | 'limited-data';
export type DemandStyle = 'email' | 'note' | 'web';

export interface ReferralPool {
  zip: string;
  // Supply
  therapists: number;
  therapistsCapped: boolean;
  prescribers: number;
  prescribersCapped: boolean;
  therapistsPerPrescriber: number | null; // null when prescribers < MIN_PRESCRIBERS
  // Demand
  mentalDistressPct: number | null;
  distressedAdultsEst: number | null;
  population: number | null;
  // Verdict
  band: PoolBand;
  bandLabel: string;
  // Narrative
  demandSentence: (style: DemandStyle) => string | null;
  // Provenance
  sources: string[];
  dataVintage: string;
}

const MIN_PRESCRIBERS = 3; // below this the ratio is statistically meaningless

// Data vintages — update when the underlying source years change.
const NPPES_VINTAGE = 'NPPES / CMS NPI Registry (live)';
const CDC_VINTAGE = 'CDC PLACES 2024 release';
const CENSUS_VINTAGE = 'U.S. Census ACS 2022 5-year';

function bandFor(ratio: number | null): { band: PoolBand; label: string } {
  if (ratio === null) return { band: 'limited-data', label: 'Limited local data' };
  if (ratio >= 10) return { band: 'strong', label: 'Strong referral pool' };
  if (ratio >= 5) return { band: 'healthy', label: 'Healthy referral pool' };
  return { band: 'competitive', label: 'Competitive market' };
}

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

export async function computeReferralPool(zip: string): Promise<ReferralPool> {
  const cleanZip = (zip || '').trim();

  const [market, therapistData] = await Promise.all([
    getMarketData(cleanZip),
    getTherapistData(cleanZip),
  ]);

  const therapists = therapistData.totalTherapists;
  const therapistsCapped = therapistData.capped;

  // Prescribers = psychiatrists + psychiatric NPs (the people competing for
  // the same therapist referrals the member wants).
  const prescribers = market.nppes.totalMHProviders;
  const prescribersCapped =
    market.nppes.psychiatristCount >= 200 || market.nppes.psychNPCount >= 200;

  const therapistsPerPrescriber =
    prescribers >= MIN_PRESCRIBERS && prescribers > 0
      ? Math.round((therapists / prescribers) * 10) / 10
      : null;

  const mentalDistressPct = market.cdcPlaces.frequentMentalDistressPct;
  const population = market.census.totalPopulation;
  const distressedAdultsEst =
    mentalDistressPct !== null && population !== null
      ? Math.round((population * mentalDistressPct) / 100)
      : null;

  const { band, label } = bandFor(therapistsPerPrescriber);

  const sources: string[] = [NPPES_VINTAGE];
  if (mentalDistressPct !== null) sources.push(CDC_VINTAGE);
  if (population !== null) sources.push(CENSUS_VINTAGE);

  const demandSentence = (style: DemandStyle): string | null => {
    // Prefer the directly-sourced prevalence figure; never fabricate.
    if (mentalDistressPct !== null) {
      const pct = Math.round(mentalDistressPct * 10) / 10;
      switch (style) {
        case 'email':
          return `In our area, roughly ${pct}% of adults report frequent mental distress (CDC PLACES), and demand for psychiatric care keeps outpacing the number of prescribers.`;
        case 'note':
          return `~${pct}% of local adults report frequent mental distress — the need is real and ongoing.`;
        case 'web':
          return `About ${pct}% of adults in this area report frequent mental distress, yet psychiatric prescribers remain in short supply.`;
      }
    }
    // Fallback to the supply ratio if demand data is missing.
    if (therapistsPerPrescriber !== null) {
      const r = therapistsPerPrescriber;
      switch (style) {
        case 'email':
          return `Locally there are about ${r} therapists for every psychiatric prescriber, so patients needing medication management often wait.`;
        case 'note':
          return `Around ${r} therapists per psychiatric prescriber locally — referrals for medication management are in demand.`;
        case 'web':
          return `With roughly ${r} therapists for every psychiatric prescriber locally, access to medication management is limited.`;
      }
    }
    return null;
  };

  return {
    zip: cleanZip,
    therapists,
    therapistsCapped,
    prescribers,
    prescribersCapped,
    therapistsPerPrescriber,
    mentalDistressPct,
    distressedAdultsEst,
    population,
    band,
    bandLabel: label,
    demandSentence,
    sources,
    dataVintage: sources.join(' · '),
  };
}

// Plain-object shape safe to serialize across the API boundary (no functions).
export interface ReferralPoolDTO extends Omit<ReferralPool, 'demandSentence'> {
  demandSentences: Record<DemandStyle, string | null>;
}

export function toDTO(pool: ReferralPool): ReferralPoolDTO {
  const { demandSentence, ...rest } = pool;
  return {
    ...rest,
    demandSentences: {
      email: demandSentence('email'),
      note: demandSentence('note'),
      web: demandSentence('web'),
    },
  };
}

export { fmt as formatPoolNumber };

/**
 * Local-market merge values for the outreach renderer
 * ({{local_demand_stat}}, {{county_name}}). Never throws — returns empty
 * strings when the ZIP is missing or the data can't be read, so a send is
 * never blocked by this helper.
 */
export async function getLocalMarketMerge(
  zip: string | null | undefined,
  style: DemandStyle = 'email',
): Promise<{ local_demand_stat: string; county_name: string }> {
  const clean = (zip || '').trim();
  if (!clean) return { local_demand_stat: '', county_name: '' };
  try {
    const pool = await computeReferralPool(clean);
    return {
      local_demand_stat: pool.demandSentence(style) || '',
      // county_name is populated in a later catchment phase; empty for now.
      county_name: '',
    };
  } catch {
    return { local_demand_stat: '', county_name: '' };
  }
}
