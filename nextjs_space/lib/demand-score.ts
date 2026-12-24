/**
 * Demand Score Engine — calculates composite demand + opportunity scores
 * 
 * Demand Score = weighted composite of:
 *   1. Frequent Mental Distress rate (CDC PLACES)              x 25
 *   2. Depression Prevalence (CDC PLACES)                       x 20
 *   3. Private/Employer Insurance Coverage % (Census ACS)       x 20
 *   4. Median Household Income (Census ACS)                     x 10
 *   5. Working-Age Adults 25-54 % (Census ACS)                  x 10
 *   6. HPSA Shortage Score (HRSA, 0-25 scaled)                  x 15
 */
import type { MarketData } from './market-data';

export interface DemandSignal {
  label: string;
  value: string;
  rating: 'high' | 'above_avg' | 'average' | 'below_avg' | 'low' | 'unknown';
  icon: string;
  description: string;
  weight: number;
  rawValue: number | null;
}

export interface DemandScore {
  total: number; // 0-100
  signals: DemandSignal[];
  whySentence: string;
}

export interface OpportunityScore {
  total: number; // 0-100
  demandScore: number;
  competitionFactor: number;
  insuranceFit: number;
  incomeFit: number;
  shortageBonus: number;
}

// National averages / benchmarks for rating
const BENCHMARKS = {
  mentalDistress: { low: 12, avg: 15.6, high: 19 },
  depression: { low: 18, avg: 21.4, high: 25 },
  privateInsurance: { low: 55, avg: 65, high: 75 },
  medianIncome: { low: 45000, avg: 65000, high: 85000 },
  workingAge: { low: 30, avg: 36, high: 42 },
  hpsa: { low: 5, avg: 12, high: 18 },
};

function rate(val: number | null, bench: { low: number; avg: number; high: number }, higherIsBetter = true): 'high' | 'above_avg' | 'average' | 'below_avg' | 'low' | 'unknown' {
  if (val === null || val === undefined) return 'unknown';
  if (higherIsBetter) {
    if (val >= bench.high) return 'high';
    if (val >= bench.avg) return 'above_avg';
    if (val >= bench.low) return 'average';
    if (val >= bench.low * 0.75) return 'below_avg';
    return 'low';
  } else {
    if (val <= bench.low) return 'high';
    if (val <= bench.avg) return 'above_avg';
    if (val <= bench.high) return 'average';
    return 'below_avg';
  }
}

function normalizeScore(val: number | null, min: number, max: number): number {
  if (val === null || val === undefined) return 50; // neutral default
  return Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
}

export function calculateDemandScore(data: MarketData): DemandScore {
  const { census, cdcPlaces, hpsa: hpsaData } = data;

  // 1. Mental Distress (higher = more demand)
  const mentalDistressScore = normalizeScore(cdcPlaces.frequentMentalDistressPct, 8, 25);
  const mentalDistressRating = rate(cdcPlaces.frequentMentalDistressPct, BENCHMARKS.mentalDistress);

  // 2. Depression (higher = more med mgmt demand)
  const depressionScore = normalizeScore(cdcPlaces.depressionPct, 12, 32);
  const depressionRating = rate(cdcPlaces.depressionPct, BENCHMARKS.depression);

  // 3. Private Insurance (higher = better payer mix)
  const insuranceScore = normalizeScore(census.privateInsurancePct, 35, 85);
  const insuranceRating = rate(census.privateInsurancePct, BENCHMARKS.privateInsurance);

  // 4. Median Income (higher = self-pay + commercial ins)
  const incomeScore = normalizeScore(census.medianIncome, 25000, 120000);
  const incomeRating = rate(census.medianIncome, BENCHMARKS.medianIncome);

  // 5. Working-Age Adults (higher = target demo)
  const workingAgeScore = normalizeScore(census.workingAgePct, 20, 50);
  const workingAgeRating = rate(census.workingAgePct, BENCHMARKS.workingAge);

  // 6. HPSA Score (higher = more shortage = more opportunity)
  const hpsaScore = normalizeScore(hpsaData.hpsaScore, 0, 25);
  const hpsaRating = rate(hpsaData.hpsaScore, BENCHMARKS.hpsa);

  // Weighted total
  const total = Math.round(
    mentalDistressScore * 0.25 +
    depressionScore * 0.20 +
    insuranceScore * 0.20 +
    incomeScore * 0.10 +
    workingAgeScore * 0.10 +
    hpsaScore * 0.15
  );

  const signals: DemandSignal[] = [
    {
      label: 'Mental Distress',
      value: cdcPlaces.frequentMentalDistressPct !== null ? `${cdcPlaces.frequentMentalDistressPct}%` : 'N/A',
      rating: mentalDistressRating,
      icon: 'brain',
      description: 'Adults reporting 14+ poor mental health days',
      weight: 25,
      rawValue: cdcPlaces.frequentMentalDistressPct,
    },
    {
      label: 'Depression Prevalence',
      value: cdcPlaces.depressionPct !== null ? `${cdcPlaces.depressionPct}%` : 'N/A',
      rating: depressionRating,
      icon: 'pill',
      description: 'Medication management demand signal',
      weight: 20,
      rawValue: cdcPlaces.depressionPct,
    },
    {
      label: 'Private Insurance',
      value: census.privateInsurancePct !== null ? `${census.privateInsurancePct}%` : 'N/A',
      rating: insuranceRating,
      icon: 'shield',
      description: 'Working-age adults with employer/private coverage',
      weight: 20,
      rawValue: census.privateInsurancePct,
    },
    {
      label: 'Median Income',
      value: census.medianIncome !== null ? `$${Math.round(census.medianIncome / 1000)}K` : 'N/A',
      rating: incomeRating,
      icon: 'dollar',
      description: 'Self-pay ability + commercial insurance likelihood',
      weight: 10,
      rawValue: census.medianIncome,
    },
    {
      label: 'Adults 25-54',
      value: census.workingAgePct !== null ? `${census.workingAgePct}%` : 'N/A',
      rating: workingAgeRating,
      icon: 'users',
      description: 'Peak psychiatric utilization demographic',
      weight: 10,
      rawValue: census.workingAgePct,
    },
    {
      label: 'HPSA Score',
      value: hpsaData.hpsaScore !== null ? `${hpsaData.hpsaScore}/25` : 'N/A',
      rating: hpsaRating,
      icon: 'clipboard',
      description: 'Federal mental health shortage designation',
      weight: 15,
      rawValue: hpsaData.hpsaScore,
    },
  ];

  // Generate "why" sentence
  const strongSignals = signals.filter(s => s.rating === 'high' || s.rating === 'above_avg');
  const weakSignals = signals.filter(s => s.rating === 'low' || s.rating === 'below_avg');
  
  let whySentence = '';
  if (strongSignals.length > 0) {
    const highlights = strongSignals.slice(0, 3).map(s => s.label.toLowerCase()).join(', ');
    whySentence = `Strong signals: ${highlights}. `;
    if (strongSignals.some(s => s.label === 'Depression Prevalence')) {
      whySentence += 'High depression prevalence suggests strong demand for medication management. ';
    }
    if (strongSignals.some(s => s.label === 'Private Insurance')) {
      whySentence += 'Strong private insurance coverage means a good payer mix for your panels. ';
    }
    if (strongSignals.some(s => s.label === 'HPSA Score')) {
      whySentence += 'This is a federally designated shortage area, meaning fewer providers to compete with. ';
    }
  }
  if (weakSignals.length > 0 && strongSignals.length === 0) {
    whySentence = 'Limited demand signals for this area. Consider areas with higher private insurance coverage and mental health need. ';
  }
  if (strongSignals.length === 0 && weakSignals.length === 0) {
    whySentence = 'Average market indicators. Check competition levels to assess opportunity. ';
  }

  return { total, signals, whySentence: whySentence.trim() };
}

export function calculateOpportunityScore(
  demandScore: number,
  filteredCompetition: number | null,
  insuranceFitPct: number | null,
  medianIncome: number | null,
  hpsaScore: number | null
): OpportunityScore {
  const demandComponent = demandScore; // 0-100 already
  
  // Competition: fewer = better. null means no data → neutral
  let competitionFactor = 50;
  if (filteredCompetition !== null) {
    if (filteredCompetition <= 3) competitionFactor = 100;
    else if (filteredCompetition <= 8) competitionFactor = 80;
    else if (filteredCompetition <= 15) competitionFactor = 60;
    else if (filteredCompetition <= 25) competitionFactor = 40;
    else competitionFactor = 20;
  }
  
  // Insurance fit (private ins %)
  const insuranceFit = insuranceFitPct !== null
    ? normalizeScore(insuranceFitPct, 35, 85)
    : 50;
  
  // Income fit
  const incomeFit = medianIncome !== null
    ? normalizeScore(medianIncome, 25000, 120000)
    : 50;
  
  // Shortage bonus
  const shortageBonus = hpsaScore !== null
    ? normalizeScore(hpsaScore, 0, 25)
    : 0;
  
  const total = Math.round(
    demandComponent * 0.35 +
    competitionFactor * 0.25 +
    insuranceFit * 0.20 +
    incomeFit * 0.10 +
    shortageBonus * 0.10
  );

  return {
    total: Math.max(0, Math.min(100, total)),
    demandScore: demandComponent,
    competitionFactor,
    insuranceFit,
    incomeFit,
    shortageBonus,
  };
}

// Rating label helpers
export function ratingLabel(r: string): string {
  switch (r) {
    case 'high': return 'High';
    case 'above_avg': return 'Above Average';
    case 'average': return 'Average';
    case 'below_avg': return 'Below Average';
    case 'low': return 'Low';
    default: return 'No Data';
  }
}

export function ratingColor(r: string): string {
  switch (r) {
    case 'high': return 'text-emerald-600 dark:text-emerald-400';
    case 'above_avg': return 'text-green-600 dark:text-green-400';
    case 'average': return 'text-yellow-600 dark:text-yellow-400';
    case 'below_avg': return 'text-orange-600 dark:text-orange-400';
    case 'low': return 'text-red-600 dark:text-red-400';
    default: return 'text-muted-foreground';
  }
}

export function ratingBg(r: string): string {
  switch (r) {
    case 'high': return 'bg-emerald-50 dark:bg-emerald-950/20';
    case 'above_avg': return 'bg-green-50 dark:bg-green-950/20';
    case 'average': return 'bg-yellow-50 dark:bg-yellow-950/20';
    case 'below_avg': return 'bg-orange-50 dark:bg-orange-950/20';
    case 'low': return 'bg-red-50 dark:bg-red-950/20';
    default: return 'bg-muted/50';
  }
}
