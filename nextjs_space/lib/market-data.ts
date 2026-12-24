/**
 * Market Data Service — fetches + caches demographic and health data for ZCTAs
 * Sources: Census ACS, CDC PLACES, HRSA HPSA, NPPES
 */
import { prisma } from '@/lib/db';

const CACHE_TTL_DAYS = 30; // Refresh data monthly

interface CensusData {
  totalPopulation: number | null;
  medianIncome: number | null;
  privateInsurancePct: number | null;
  workingAgePct: number | null; // ages 25-54 as % of total
}

interface CDCPlacesData {
  frequentMentalDistressPct: number | null;
  depressionPct: number | null;
}

interface HPSAData {
  hpsaScore: number | null; // 0-25 scale
  hpsaDesignation: string | null;
}

interface NPPESData {
  psychiatristCount: number;
  psychNPCount: number;
  totalMHProviders: number;
}

interface TherapistData {
  // Counts are floors: the NPPES API caps each query at 200 results per ZIP,
  // so a value of 200 means "200 or more".
  socialWorkers: number;
  psychologists: number;
  counselors: number;
  marriageFamilyTherapists: number;
  totalTherapists: number;
  capped: boolean; // true if any sub-query hit the 200 cap
}

export interface MarketData {
  zipCode: string;
  census: CensusData;
  cdcPlaces: CDCPlacesData;
  hpsa: HPSAData;
  nppes: NPPESData;
  fetchedAt: string;
}

// ── Census ACS API ──────────────────────────────────────────
async function fetchCensusACS(zip: string): Promise<CensusData> {
  try {
    // B01001_001E = total pop, B19013_001E = median income
    // B27010_003E = employer insurance 19-64, B27010_010E = direct purchase 19-64
    // B01001_011E-015E = males 25-54, B01001_035E-039E = females 25-54
    const vars = [
      'B01001_001E', // total population
      'B19013_001E', // median household income
      'B27010_003E', // employer-based insurance 19-34
      'B27010_006E', // employer-based insurance 35-64
      'B27010_010E', // direct-purchase insurance 19-34
      'B27010_013E', // direct-purchase insurance 35-64
      'B27010_001E', // total civilian noninstitutionalized 19-64 (universe)
      // Working-age: males 25-29 thru 50-54 + females 25-29 thru 50-54
      'B01001_011E', 'B01001_012E', 'B01001_013E', 'B01001_014E', 'B01001_015E',
      'B01001_035E', 'B01001_036E', 'B01001_037E', 'B01001_038E', 'B01001_039E',
    ].join(',');

    const url = `https://api.census.gov/data/2022/acs/acs5?get=${vars}&for=zip%20code%20tabulation%20area:${zip}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return { totalPopulation: null, medianIncome: null, privateInsurancePct: null, workingAgePct: null };
    
    const data = await res.json();
    if (!data || data.length < 2) return { totalPopulation: null, medianIncome: null, privateInsurancePct: null, workingAgePct: null };

    const row = data[1];
    const totalPop = parseInt(row[0]) || null;
    const medianIncome = parseInt(row[1]) || null;
    
    // Private insurance = employer + direct purchase for working-age
    const empIns1934 = parseInt(row[2]) || 0;
    const empIns3564 = parseInt(row[3]) || 0;
    const dirIns1934 = parseInt(row[4]) || 0;
    const dirIns3564 = parseInt(row[5]) || 0;
    const totalUniverse = parseInt(row[6]) || 0;
    const privateInsured = empIns1934 + empIns3564 + dirIns1934 + dirIns3564;
    const privateInsurancePct = totalUniverse > 0 ? Math.round((privateInsured / totalUniverse) * 1000) / 10 : null;
    
    // Working-age adults 25-54
    const workingAge = [7,8,9,10,11,12,13,14,15,16].reduce((sum, i) => sum + (parseInt(row[i]) || 0), 0);
    const workingAgePct = totalPop && totalPop > 0 ? Math.round((workingAge / totalPop) * 1000) / 10 : null;

    return { totalPopulation: totalPop, medianIncome, privateInsurancePct, workingAgePct };
  } catch (e) {
    console.error('Census ACS fetch error:', e);
    return { totalPopulation: null, medianIncome: null, privateInsurancePct: null, workingAgePct: null };
  }
}

// ── CDC PLACES API (Socrata) ───────────────────────────────
async function fetchCDCPlaces(zip: string): Promise<CDCPlacesData> {
  try {
    // CDC PLACES *ZCTA* dataset (qnzd-25i4). locationname is the ZCTA/ZIP here;
    // the older cwsq-ngmh resource is census-tract level, so ZIP filtering on it
    // always returned nothing.
    // MHLTH = frequent mental distress, DEPRESSION = depression.
    const baseUrl = 'https://data.cdc.gov/resource/qnzd-25i4.json';
    const query = `locationname=${zip}&$select=measureid,data_value&$where=measureid='MHLTH' OR measureid='DEPRESSION'&$limit=10`;
    const url = `${baseUrl}?${query}`;
    
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return { frequentMentalDistressPct: null, depressionPct: null };
    
    const data = await res.json();
    let mentalDistress: number | null = null;
    let depression: number | null = null;
    
    for (const row of data) {
      const val = parseFloat(row?.data_value);
      if (isNaN(val)) continue;
      if (row?.measureid === 'MHLTH') mentalDistress = val;
      if (row?.measureid === 'DEPRESSION') depression = val;
    }
    
    return { frequentMentalDistressPct: mentalDistress, depressionPct: depression };
  } catch (e) {
    console.error('CDC PLACES fetch error:', e);
    return { frequentMentalDistressPct: null, depressionPct: null };
  }
}

// ── HRSA HPSA API ──────────────────────────────────────────
async function fetchHRSA(zip: string): Promise<HPSAData> {
  try {
    // HRSA HPSA by postal code (mental health designation)
    const url = `https://data.hrsa.gov/api/hpsas?postalCode=${zip}&disciplineId=3`; // 3 = Mental Health
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return { hpsaScore: null, hpsaDesignation: null };
    
    const data = await res.json();
    if (!data || !Array.isArray(data) || data.length === 0) {
      return { hpsaScore: null, hpsaDesignation: null };
    }
    
    // Take the highest score if multiple designations
    let maxScore = 0;
    let designation = '';
    for (const entry of data) {
      const score = parseInt(entry?.hpsaScore ?? entry?.HPSAScore ?? '0') || 0;
      if (score > maxScore) {
        maxScore = score;
        designation = entry?.hpsaName ?? entry?.HPSAName ?? entry?.designationType ?? '';
      }
    }
    
    return { hpsaScore: maxScore > 0 ? maxScore : null, hpsaDesignation: designation || null };
  } catch (e) {
    console.error('HRSA HPSA fetch error:', e);
    return { hpsaScore: null, hpsaDesignation: null };
  }
}

// ── NPPES Provider Lookup ──────────────────────────────────
async function fetchNPPES(zip: string): Promise<NPPESData> {
  try {
    // Taxonomy codes: 2084P0800X = Psychiatry, 363LP0808X = Psychiatric NP
    const psychiatristUrl = `https://npiregistry.cms.hhs.gov/api/?version=2.1&postal_code=${zip}&taxonomy_description=Psychiatry&enumeration_type=NPI-1&limit=200`;
    const psychNPUrl = `https://npiregistry.cms.hhs.gov/api/?version=2.1&postal_code=${zip}&taxonomy_description=Psychiatric&enumeration_type=NPI-1&limit=200`;
    
    const [psyRes, npRes] = await Promise.all([
      fetch(psychiatristUrl, { signal: AbortSignal.timeout(15000) }),
      fetch(psychNPUrl, { signal: AbortSignal.timeout(15000) }),
    ]);
    
    const psyData = psyRes.ok ? await psyRes.json() : { result_count: 0 };
    const npData = npRes.ok ? await npRes.json() : { result_count: 0 };
    
    const psychiatristCount = psyData?.result_count ?? 0;
    const psychNPCount = npData?.result_count ?? 0;
    
    return {
      psychiatristCount,
      psychNPCount,
      totalMHProviders: psychiatristCount + psychNPCount,
    };
  } catch (e) {
    console.error('NPPES fetch error:', e);
    return { psychiatristCount: 0, psychNPCount: 0, totalMHProviders: 0 };
  }
}

// ── NPPES Therapist Lookup (referral-pool supply) ──────────
async function fetchTherapists(zip: string): Promise<TherapistData> {
  const base = `https://npiregistry.cms.hhs.gov/api/?version=2.1&postal_code=${zip}&enumeration_type=NPI-1&limit=200`;
  // Four partial taxonomy_description matches that together cover the
  // outpatient therapist pool a PMHNP receives medication-management referrals from.
  const queries: Array<[keyof Omit<TherapistData, 'totalTherapists' | 'capped'>, string]> = [
    ['socialWorkers', 'Social Worker'],
    ['psychologists', 'Psychologist'],
    ['counselors', 'Counselor'],
    ['marriageFamilyTherapists', 'Marriage & Family Therapist'],
  ];

  const empty: TherapistData = {
    socialWorkers: 0, psychologists: 0, counselors: 0,
    marriageFamilyTherapists: 0, totalTherapists: 0, capped: false,
  };

  try {
    const results = await Promise.all(
      queries.map(async ([, desc]) => {
        const url = `${base}&taxonomy_description=${encodeURIComponent(desc)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
        if (!res.ok) return 0;
        const json = await res.json();
        return (json?.result_count as number) ?? 0;
      })
    );

    const out = { ...empty };
    let capped = false;
    queries.forEach(([key], i) => {
      const count = results[i] ?? 0;
      (out as any)[key] = count;
      if (count >= 200) capped = true;
    });
    out.totalTherapists = results.reduce((s, n) => s + (n ?? 0), 0);
    out.capped = capped;
    return out;
  } catch (e) {
    console.error('NPPES therapist fetch error:', e);
    return empty;
  }
}

// ── Caching Layer ──────────────────────────────────────────
async function getCachedOrFetch<T>(
  zip: string,
  source: string,
  fetcher: (zip: string) => Promise<T>
): Promise<T> {
  try {
    const cached = await prisma.marketDataCache.findUnique({
      where: { zipCode_dataSource: { zipCode: zip, dataSource: source } },
    });
    
    if (cached && new Date(cached.expiresAt) > new Date()) {
      return cached.data as T;
    }
    
    const freshData = await fetcher(zip);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + CACHE_TTL_DAYS);
    
    await prisma.marketDataCache.upsert({
      where: { zipCode_dataSource: { zipCode: zip, dataSource: source } },
      update: { data: freshData as any, fetchedAt: new Date(), expiresAt },
      create: { zipCode: zip, dataSource: source, data: freshData as any, fetchedAt: new Date(), expiresAt },
    });
    
    return freshData;
  } catch (e) {
    console.error(`Cache layer error for ${source}:`, e);
    return await fetcher(zip);
  }
}

// ── Public API ─────────────────────────────────────────────
export async function getMarketData(zip: string): Promise<MarketData> {
  const [census, cdcPlaces, hpsa, nppes] = await Promise.all([
    getCachedOrFetch(zip, 'census_acs', fetchCensusACS),
    getCachedOrFetch(zip, 'cdc_places_zcta', fetchCDCPlaces),
    getCachedOrFetch(zip, 'hrsa_hpsa', fetchHRSA),
    getCachedOrFetch(zip, 'nppes', fetchNPPES),
  ]);
  
  return {
    zipCode: zip,
    census,
    cdcPlaces,
    hpsa,
    nppes,
    fetchedAt: new Date().toISOString(),
  };
}

// Get data for multiple zips in parallel
export async function getMarketDataBatch(zips: string[]): Promise<MarketData[]> {
  return Promise.all(zips.map(z => getMarketData(z.trim())));
}

export type { TherapistData };

// Therapist supply (cached separately under 'nppes_therapists' — does not
// touch the existing 'nppes' prescriber cache).
export async function getTherapistData(zip: string): Promise<TherapistData> {
  return getCachedOrFetch(zip, 'nppes_therapists', fetchTherapists);
}
