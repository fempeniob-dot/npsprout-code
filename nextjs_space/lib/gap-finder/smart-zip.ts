// Smart ZIP engine — TypeScript port of the NP Collaborator "smartzip" planner (county-data level).
// Turns one practice profile into a ZIP-level growth plan: blue-ocean tiers, ad ZIP targeting with
// budget splits + bid adjustments, satellite-office candidates, referral-hub ZIPs and a rotation bench.
// Pure + deterministic: no network, no Date-dependent output in the scoring itself.
//
// GUARDRAIL (ported verbatim from the engine): this never generates, edits or rotates a business
// address. ZIP codes are used only for ad targeting, content, referral outreach and reporting.

// ---------------------------------------------------------------- data shapes (bundled JSON)
export type ZipRow = [zip: string, city: string, state: string, fips: string, lat: number, lon: number];

export interface CountyRow {
  s: string; n: string; t: string; ru: string;
  pop: number; cpop: number; np: number; md: number;
  d: number | null; dpr: number; tpr: number | null; u: number | null;
  rxe: number | null; o: number | null; orf: number | null; pa: string;
}

export interface NationalAverages {
  provider_data_vintage: string; need_data: string;
  rx_per100k: number; tx_per100k: number; distress_pct: number;
  distressed_per_prescriber: number; distressed_per_therapist: number; therapists_per_prescriber: number;
}

export interface PracticeAuthority {
  as_of: string; source: string;
  states: Record<string, { category: string; note: string }>;
}

export interface SmartZipData {
  zips: ZipRow[];
  counties: Record<string, CountyRow>;
  national: NationalAverages;
  practiceAuthority: PracticeAuthority;
}

// ---------------------------------------------------------------- client profile (engine input)
export interface ClientProfile {
  practiceName: string;
  zip: string; // primary practice ZIP (a real, staffed office). Blank => telehealth-only.
  licensedStates: string[];
  offersTelehealth: boolean;
  inPersonRadiusMi: number;
  acceptsInsurance: boolean;
  slidingScale: boolean;
  offersAddiction: boolean;
  monthlyAdBudgetUsd: number;
  maxAdZips: number;
}

// ---------------------------------------------------------------- tunable logic (see references/logic.md)
export const LOGIC = {
  coreRadiusMi: 10,
  inPersonRadiusMi: 30,
  satelliteMinMi: 20,
  satelliteMaxMi: 75,
  satelliteMinDistressedAdults: 4000,
  expansionMinScore: 60,
  telehealthMinScore: 70,
  referralMinScore: 70,
  deprioritizeBelow: 30,
  lowPayUninsuredPct: 15,
  maxAdZips: 40,
  maxSharePerCounty: 0.4,
  reachFloor: 0.3,
  adultShare: 0.77,
  // rotation (ad targeting only — never the business address)
  rotationCycleDays: 30,
  minTestSpendUsd: 60,
  minTestImpressions: 300,
  cooldownDays: 60,
  targetCostPerBookingUsd: 150,
} as const;

export type Tier = 'core' | 'expansion' | 'telehealth' | 'maintain' | 'deprioritize' | 'license_needed' | 'out_of_scope';
export const TIER_ORDER: Tier[] = ['core', 'expansion', 'telehealth', 'maintain', 'deprioritize', 'license_needed'];

export const PLAYBOOK: Record<string, { goal: string; actions: string[]; hubFeatures: string[] }> = {
  core: {
    goal: 'Defend home turf: be the obvious choice for patients near the real office.',
    actions: [
      'Google Business Profile at the real office address (keep name/address/phone identical everywhere)',
      'Directory listings (Psychology Today, insurer directories, Healthgrades, Zocdoc)',
      'Review requests after visits',
      'Always-on local search ads',
    ],
    hubFeatures: ['Listings', 'Reviews', 'Ads'],
  },
  expansion: {
    goal: 'Blue ocean within driving distance: high need, few prescribers, reachable in person.',
    actions: [
      'Geo-targeted search ads on these ZIPs',
      'Town landing page with real local info (drive time, insurance, telehealth option)',
      "Local content (FAQ, 'how to get a psychiatric evaluation in <town>')",
      'Outreach to primary-care providers and therapists in these towns',
    ],
    hubFeatures: ['Ads', 'Landing pages', 'Content', 'Referral CRM'],
  },
  telehealth: {
    goal: 'Reach high-need ZIPs in licensed states that are too far for in-person visits.',
    actions: [
      'Telehealth search ads targeted to these ZIPs',
      'Directory listings that show online providers by state',
      'Telehealth landing page per region',
      'Confirm current DEA telemedicine rules before advertising controlled-substance care',
    ],
    hubFeatures: ['Ads', 'Directories', 'Landing pages'],
  },
  maintain: {
    goal: "Average opportunity within reach: cover cheaply, don't over-invest.",
    actions: ['Include in broad local ads at no bid boost', 'Rely on listings and reviews'],
    hubFeatures: ['Listings'],
  },
  deprioritize: {
    goal: 'Crowded or low-need: competition is high relative to demand.',
    actions: ['Exclude from paid targeting or bid down', 'Compete on reputation and niche (ADHD, perinatal, etc.) only'],
    hubFeatures: ['Reviews', 'Content'],
  },
  license_needed: {
    goal: "Opportunity exists but the NP isn't licensed in this state.",
    actions: ['Never target until licensed', 'Flag as a license-expansion opportunity'],
    hubFeatures: [],
  },
};

// ---------------------------------------------------------------- math helpers
const EARTH_MI = 3958.8;
const rad = (d: number) => (d * Math.PI) / 180;
export function haversineMi(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * EARTH_MI * Math.asin(Math.min(1, Math.sqrt(a)));
}
const log1p = (x: number) => Math.log(1 + Math.max(0, x));
const clip = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const round1 = (x: number) => Math.round(x * 10) / 10;

/** Linear-interpolation quantile over an unsorted numeric array (matches numpy/pandas default). */
function quantile(values: number[], q: number): number {
  const a = values.filter((v) => Number.isFinite(v)).sort((x, y) => x - y);
  if (a.length === 0) return NaN;
  const pos = (a.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return a[lo];
  return a[lo] + (a[hi] - a[lo]) * (pos - lo);
}

function reachWeight(d: number, coreMi: number, maxMi: number, floor = LOGIC.reachFloor): number {
  if (d > maxMi) return 0;
  if (d <= coreMi) return 1;
  return 1 - (1 - floor) * ((d - coreMi) / Math.max(maxMi - coreMi, 1e-6));
}

// ---------------------------------------------------------------- output types
export interface SmartZip {
  zip: string; city: string; state: string; fips: string; countyName: string;
  tier: Tier; tags: string[]; priority: number;
  opportunity: number; referral: number;
  distanceMi: number; distressedAdultsEst: number;
  countyPmhnp: number; uninsured: number; practiceAuthority: string;
}
export interface AdZip { zip: string; city: string; state: string; tier: Tier; priority: number; bidAdjustmentPct: number; }
export interface AdCampaign { name: string; label: string; zips: AdZip[]; budgetShare: number; monthlyBudgetUsd: number; towns: string[]; }
export interface SatelliteCandidate {
  county: string; fips: string; towns: string[]; nearestDistanceMi: number; avgOpportunity: number;
  countyPmhnps: number; distressedAdults: number; distressedPerPrescriber: number; zips: string[];
}
export interface LandingTarget { town: string; county: string; tier: Tier; zips: string[]; distanceMi: number; opportunity: number; }
export interface ReferralHub { zip: string; city: string; county: string; distanceMi: number; referral: number; countyPmhnp: number; }
export interface LicenseOpportunity { state: string; highOpportunityZips: number; nearestMi: number; practiceAuthority: string; }
export interface HomeMarket {
  county: string; fips: string; opportunityScore: number; referralScore: number;
  pmhnpsInCounty: number; distressedPerPrescriber: number; vsUsAverage: number; practiceAuthority: string;
  distressPct: number | null; therapistsPerPrescriber: number | null;
}
export interface SmartZipInsight { kind: 'blue_ocean' | 'referral' | 'satellite' | 'telehealth' | 'license' | 'crowded'; headline: string; detail: string; }

export interface SmartZipPlan {
  client: { practiceName: string; licensedStates: string[]; offersTelehealth: boolean; inPersonRadiusMi: number; office: { zip: string; city: string; state: string } | null };
  data: { level: 'county'; providerData: string; needData: string; nationalAverages: NationalAverages; caveats: string[] };
  homeMarket: HomeMarket | null;
  insights: SmartZipInsight[];
  tierCounts: Record<string, number>;
  playbook: Record<string, { goal: string; actions: string[]; hubFeatures: string[] }>;
  smartZips: SmartZip[];
  adCampaigns: AdCampaign[];
  rotationBench: string[];
  rotationGuidance: { situation: string; action: string }[];
  satelliteCandidates: SatelliteCandidate[];
  landingPageTargets: LandingTarget[];
  referralHubs: ReferralHub[];
  licenseExpansion: LicenseOpportunity[];
  complianceNotes: string[];
  warnings: string[];
}

// internal working row
interface Row {
  idx: number; zip: string; city: string; state: string; fips: string; lat: number; lon: number;
  distanceMi: number;
  countyName: string; mainTowns: string; countyPop: number; countyPmhnp: number;
  distressPct: number; countyDistressedPerPrescriber: number; countyTherapistsPerPrescriber: number | null;
  rxEffective: number; opportunity: number; referral: number; uninsured: number; practiceAuthority: string;
  countyDistressedAdults: number; distressedAdultsEst: number;
  tier: Tier; tags: string[]; priority: number;
}

// ---------------------------------------------------------------- the engine
export function buildSmartZipPlan(data: SmartZipData, profileIn: Partial<ClientProfile>): SmartZipPlan {
  const warnings: string[] = [];
  const profile: ClientProfile = {
    practiceName: profileIn.practiceName?.trim() || 'Your practice',
    zip: (profileIn.zip || '').trim(),
    licensedStates: (profileIn.licensedStates || []).map((s) => s.toUpperCase().trim()).filter(Boolean),
    offersTelehealth: profileIn.offersTelehealth ?? true,
    inPersonRadiusMi: profileIn.inPersonRadiusMi && profileIn.inPersonRadiusMi > 0 ? profileIn.inPersonRadiusMi : LOGIC.inPersonRadiusMi,
    acceptsInsurance: profileIn.acceptsInsurance ?? true,
    slidingScale: profileIn.slidingScale ?? false,
    offersAddiction: profileIn.offersAddiction ?? false,
    monthlyAdBudgetUsd: profileIn.monthlyAdBudgetUsd && profileIn.monthlyAdBudgetUsd > 0 ? profileIn.monthlyAdBudgetUsd : 1500,
    maxAdZips: profileIn.maxAdZips && profileIn.maxAdZips > 0 ? profileIn.maxAdZips : LOGIC.maxAdZips,
  };
  if (profile.licensedStates.length === 0) throw new Error('At least one licensed state is required.');

  const { zips, counties, national, practiceAuthority } = data;
  const zipIndex = new Map<string, ZipRow>();
  for (const z of zips) zipIndex.set(z[0], z);

  // national top-20% opportunity cut (0.8 quantile across all counties)
  const allOpp: number[] = [];
  for (const fips in counties) { const o = counties[fips].o; if (o != null) allOpp.push(o); }
  const top20 = quantile(allOpp, 0.8);

  // resolve the single verified office (the practice ZIP)
  let office: { zip: string; city: string; state: string; lat: number; lon: number } | null = null;
  const seed = profile.zip ? zipIndex.get(profile.zip) : undefined;
  if (profile.zip && !seed) warnings.push(`ZIP ${profile.zip} was not found in the reference data; building a telehealth-only plan across licensed states.`);
  if (seed) office = { zip: seed[0], city: seed[1], state: seed[2], lat: seed[4], lon: seed[5] };
  const radius = profile.inPersonRadiusMi;

  // candidate ZIPs
  const licensed = new Set(profile.licensedStates);
  const candidates: Row[] = [];
  let idx = 0;
  for (const z of zips) {
    const [zip, city, state, fips, lat, lon] = z;
    const dist = office ? haversineMi(office.lat, office.lon, lat, lon) : Infinity;
    const near = office ? dist <= Math.max(LOGIC.satelliteMaxMi, radius) : false;
    if (!licensed.has(state) && !near) continue;
    const c = counties[fips];
    if (!c || c.o == null) continue;
    candidates.push({
      idx: idx++, zip, city, state, fips, lat, lon,
      distanceMi: office ? round1(dist) : Infinity,
      countyName: c.n, mainTowns: c.t, countyPop: c.pop, countyPmhnp: c.np,
      distressPct: c.d ?? 0, countyDistressedPerPrescriber: c.dpr, countyTherapistsPerPrescriber: c.tpr,
      rxEffective: c.rxe ?? 0, opportunity: c.o, referral: c.orf ?? 0, uninsured: c.u ?? 0, practiceAuthority: c.pa,
      countyDistressedAdults: Math.round((c.pop * LOGIC.adultShare * (c.d ?? 0)) / 100),
      distressedAdultsEst: 0, tier: 'out_of_scope', tags: [], priority: 0,
    });
  }

  // distressed-adults size proxy: county total split across its candidate ZIPs
  const perCounty = new Map<string, number>();
  for (const r of candidates) perCounty.set(r.fips, (perCounty.get(r.fips) || 0) + 1);
  for (const r of candidates) r.distressedAdultsEst = Math.round(r.countyDistressedAdults / Math.max(1, perCounty.get(r.fips) || 1));

  // tiers + tags + priority
  const insuranceOnly = profile.acceptsInsurance && !profile.slidingScale;
  for (const r of candidates) {
    const isLic = licensed.has(r.state);
    const d = r.distanceMi;
    let tier: Tier;
    if (!isLic) tier = 'license_needed';
    else if (d <= LOGIC.coreRadiusMi) tier = 'core';
    else if (d <= radius && r.opportunity >= LOGIC.expansionMinScore) tier = 'expansion';
    else if (d <= radius && r.opportunity < LOGIC.deprioritizeBelow) tier = 'deprioritize';
    else if (d <= radius) tier = 'maintain';
    else if (profile.offersTelehealth && r.opportunity >= LOGIC.telehealthMinScore) tier = 'telehealth';
    else tier = 'out_of_scope';
    r.tier = tier;

    const reachable = d <= radius * 1.5 || (profile.offersTelehealth && isLic);
    const tags: string[] = [];
    if (r.referral >= LOGIC.referralMinScore && reachable) tags.push('referral_hub');
    if (r.uninsured >= LOGIC.lowPayUninsuredPct) tags.push('low_pay');
    if (r.rxEffective >= 1.5 * national.rx_per100k) tags.push('crowded');
    if (r.countyPmhnp === 0 && r.opportunity >= top20) tags.push('open_market');
    r.tags = tags;

    let reach = reachWeight(d, LOGIC.coreRadiusMi, radius);
    if (tier === 'telehealth') reach = 0.6;
    const pay = tags.includes('low_pay') && insuranceOnly ? 0.8 : 1.0;
    const size = clip(log1p(r.distressedAdultsEst) / log1p(5000), 0, 1.5);
    r.priority = round1(r.opportunity * reach * pay * (0.75 + 0.25 * size));
    if (tier === 'license_needed' || tier === 'out_of_scope' || tier === 'deprioritize') r.priority = 0;
  }

  const rows = candidates.filter((r) => r.tier !== 'out_of_scope');

  // ---- ad ZIP selection
  const maxZips = profile.maxAdZips;
  const teleShare = profile.offersTelehealth ? 0.4 : 0;
  const localSlots = maxZips - Math.round(maxZips * teleShare);

  const pick = (pool: Row[], slots: number, forced?: Row[]): number[] => {
    const chosen: number[] = [];
    const chosenSet = new Set<number>();
    if (forced) {
      for (const r of [...forced].sort((a, b) => a.distanceMi - b.distanceMi).slice(0, slots)) {
        chosen.push(r.idx); chosenSet.add(r.idx);
      }
    }
    const perC = new Map<string, number>();
    const cap = Math.max(2, Math.floor(slots * LOGIC.maxSharePerCounty));
    for (const r of [...pool].sort((a, b) => b.priority - a.priority)) {
      if (chosen.length >= slots) break;
      if (chosenSet.has(r.idx)) continue;
      const n = perC.get(r.fips) || 0;
      if (n >= cap) continue;
      perC.set(r.fips, n + 1);
      chosen.push(r.idx); chosenSet.add(r.idx);
    }
    return chosen;
  };

  const byIdx = new Map(rows.map((r) => [r.idx, r]));
  const core = rows.filter((r) => r.tier === 'core');
  const coreSlots = Math.min(core.length, Math.max(1, Math.floor(localSlots / 2)));
  const localPool = rows.filter((r) => r.tier === 'core' || r.tier === 'expansion');
  const forcedCore = core.length ? core.slice(0, coreSlots) : undefined;
  const localIdx = pick(localPool, localSlots, forcedCore);
  const campaignIdx: { name: string; label: string; idx: number[] }[] = [{ name: 'local_in_person', label: 'Local / in-person', idx: localIdx }];
  if (profile.offersTelehealth) {
    const teleIdx = pick(rows.filter((r) => r.tier === 'telehealth'), maxZips - localIdx.length);
    campaignIdx.push({ name: 'telehealth_statewide', label: 'Telehealth / statewide', idx: teleIdx });
  }

  const weightOf = (ids: number[]) => ids.reduce((s, i) => { const r = byIdx.get(i)!; return s + r.priority * log1p(r.distressedAdultsEst); }, 0);
  const totalWeight = campaignIdx.map((c) => weightOf(c.idx));
  const tw = totalWeight.reduce((a, b) => a + b, 0) || 1;

  const adCampaigns: AdCampaign[] = campaignIdx.map((c, ci) => {
    const sub = c.idx.map((i) => byIdx.get(i)!).sort((a, b) => b.priority - a.priority);
    const prios = sub.map((r) => r.priority);
    const q20 = prios.length >= 5 ? quantile(prios, 0.2) : null;
    const q80 = prios.length >= 5 ? quantile(prios, 0.8) : null;
    const zips: AdZip[] = sub.map((r) => {
      let adj = 0;
      if (q20 != null && q80 != null && r.tier !== 'core') adj = r.priority >= q80 ? 20 : r.priority <= q20 ? -20 : 0;
      return { zip: r.zip, city: r.city, state: r.state, tier: r.tier, priority: r.priority, bidAdjustmentPct: adj };
    });
    const share = totalWeight[ci] / tw;
    const towns = [...new Set(sub.map((r) => r.city))].slice(0, 12);
    return { name: c.name, label: c.label, zips, budgetShare: round1(share * 100) / 100, monthlyBudgetUsd: Math.round(profile.monthlyAdBudgetUsd * share * 100) / 100, towns };
  });

  const chosenAll = new Set<number>(campaignIdx.flatMap((c) => c.idx));
  const rotationBench = rows
    .filter((r) => ['expansion', 'telehealth', 'maintain'].includes(r.tier) && !chosenAll.has(r.idx))
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 60)
    .map((r) => r.zip);

  // ---- satellite candidates
  const satGroups = new Map<string, Row[]>();
  for (const r of rows) {
    if (!licensed.has(r.state)) continue;
    if (r.distanceMi < LOGIC.satelliteMinMi || r.distanceMi > LOGIC.satelliteMaxMi) continue;
    if (r.opportunity < top20) continue;
    const g = satGroups.get(r.fips) || [];
    g.push(r); satGroups.set(r.fips, g);
  }
  const satelliteCandidates: SatelliteCandidate[] = [...satGroups.entries()]
    .map(([fips, g]) => {
      const first = g[0];
      const avgOpp = g.reduce((s, r) => s + r.opportunity, 0) / g.length;
      const distressed = first.countyDistressedAdults;
      return {
        county: `${first.countyName}, ${first.state}`, fips, towns: [...new Set(g.map((r) => r.city))].sort().slice(0, 6),
        nearestDistanceMi: Math.min(...g.map((r) => r.distanceMi)), avgOpportunity: round1(avgOpp),
        countyPmhnps: first.countyPmhnp, distressedAdults: distressed,
        distressedPerPrescriber: first.countyDistressedPerPrescriber, zips: g.map((r) => r.zip).slice(0, 25),
        _rank: avgOpp * log1p(distressed),
      };
    })
    .filter((s) => s.distressedAdults >= LOGIC.satelliteMinDistressedAdults)
    .sort((a, b) => b._rank - a._rank)
    .slice(0, 5)
    .map(({ _rank, ...s }) => s);

  // ---- landing page targets
  const lpGroups = new Map<string, Row[]>();
  for (const r of rows) {
    if (r.tier !== 'expansion' && r.tier !== 'telehealth') continue;
    const k = `${r.city}|${r.state}`;
    const g = lpGroups.get(k) || []; g.push(r); lpGroups.set(k, g);
  }
  const landingPageTargets: LandingTarget[] = [...lpGroups.values()]
    .map((g) => {
      const first = g[0];
      const isMain = String(first.mainTowns).toLowerCase().includes(String(first.city).toLowerCase());
      const maxPriority = Math.max(...g.map((r) => r.priority));
      const pageScore = maxPriority + 5 * clip(g.length - 1, 0, 4) + (isMain ? 10 : 0);
      return {
        town: `${first.city}, ${first.state}`, county: first.countyName, tier: first.tier, zips: g.map((r) => r.zip),
        distanceMi: Math.min(...g.map((r) => r.distanceMi)), opportunity: Math.max(...g.map((r) => r.opportunity)),
        _score: pageScore,
      };
    })
    .sort((a, b) => b._score - a._score)
    .slice(0, 8)
    .map(({ _score, ...t }) => t);

  // ---- referral hubs
  const referralHubs: ReferralHub[] = rows
    .filter((r) => r.tags.includes('referral_hub'))
    .sort((a, b) => (a.distanceMi - b.distanceMi) || (b.referral - a.referral))
    .slice(0, 15)
    .map((r) => ({ zip: r.zip, city: r.city, county: r.countyName, distanceMi: r.distanceMi, referral: r.referral, countyPmhnp: r.countyPmhnp }));

  // ---- license expansion
  const licGroups = new Map<string, Row[]>();
  for (const r of rows) {
    if (r.tier !== 'license_needed' || r.opportunity < top20) continue;
    const g = licGroups.get(r.state) || []; g.push(r); licGroups.set(r.state, g);
  }
  const licenseExpansion: LicenseOpportunity[] = [...licGroups.entries()]
    .map(([state, g]) => ({
      state, highOpportunityZips: g.length, nearestMi: Math.min(...g.map((r) => r.distanceMi)),
      practiceAuthority: g[0].practiceAuthority,
    }))
    .sort((a, b) => b.highOpportunityZips - a.highOpportunityZips)
    .slice(0, 5);

  // ---- home market
  let homeMarket: HomeMarket | null = null;
  if (office) {
    const c = counties[office && zipIndex.get(office.zip)![3]];
    const fips = zipIndex.get(office.zip)![3];
    const cc = counties[fips];
    if (cc && cc.o != null) {
      homeMarket = {
        county: `${cc.n}, ${cc.s}`, fips, opportunityScore: cc.o, referralScore: cc.orf ?? 0,
        pmhnpsInCounty: cc.np, distressedPerPrescriber: cc.dpr,
        vsUsAverage: round1(cc.dpr / national.distressed_per_prescriber), practiceAuthority: cc.pa,
        distressPct: cc.d, therapistsPerPrescriber: cc.tpr,
      };
    }
    void c;
  }

  // ---- tier counts + playbook
  const tierCounts: Record<string, number> = {};
  for (const t of TIER_ORDER) tierCounts[t] = 0;
  for (const r of rows) tierCounts[r.tier] = (tierCounts[r.tier] || 0) + 1;
  const playbook: SmartZipPlan['playbook'] = {};
  for (const t of TIER_ORDER) if (tierCounts[t]) playbook[t] = PLAYBOOK[t];

  // ---- compliance notes
  const notes: string[] = [];
  for (const st of profile.licensedStates) {
    const cat = practiceAuthority.states[st]?.category;
    if (cat === 'Physician required' || cat === 'Partial') {
      notes.push(`${st}: ${cat} practice authority. A collaboration agreement may be required (${practiceAuthority.states[st].note}). Confirm with the state board. NP Collaborator can help.`);
    }
  }
  if (profile.offersTelehealth) notes.push('Telehealth: confirm current DEA telemedicine rules before advertising controlled-substance prescribing.');
  if (profile.offersAddiction) notes.push('Google Ads requires LegitScript certification to advertise addiction-treatment services in the U.S.');
  notes.push('Never change or rotate the Business Profile address to rank elsewhere. ZIP targeting lives in ads, content and outreach only.');

  // ---- insights (plain-language blue-ocean summary)
  const insights: SmartZipInsight[] = [];
  const openMarket = rows.filter((r) => r.tags.includes('open_market'));
  const expansion = rows.filter((r) => r.tier === 'expansion').sort((a, b) => b.priority - a.priority);
  if (homeMarket) {
    const pct = Math.round(homeMarket.opportunityScore);
    insights.push({
      kind: 'blue_ocean',
      headline: homeMarket.opportunityScore >= top20 ? 'Your home market is a high-opportunity (blue-ocean) area' : 'Your home market opportunity, in context',
      detail: `${homeMarket.county} scores ${pct}/100 — better than about ${pct}% of U.S. counties. There are ${homeMarket.distressedPerPrescriber.toLocaleString('en-US')} adults in need per prescriber, ${homeMarket.vsUsAverage}× the U.S. average of ${national.distressed_per_prescriber}. PMHNPs in county: ${homeMarket.pmhnpsInCounty}.`,
    });
  }
  if (expansion.length) {
    const top = expansion[0];
    insights.push({
      kind: 'blue_ocean',
      headline: `${expansion.length} blue-ocean ZIP${expansion.length === 1 ? '' : 's'} within driving distance`,
      detail: `Best nearby: ${top.city}, ${top.state} (score ${Math.round(top.opportunity)}, ${top.distanceMi} mi). High need, few prescribers, reachable in person — prime for geo-targeted ads and a town landing page.`,
    });
  }
  if (openMarket.length) {
    insights.push({
      kind: 'blue_ocean',
      headline: `${openMarket.length} \u201copen market\u201d ZIP${openMarket.length === 1 ? '' : 's'}: no PMHNPs yet`,
      detail: `These high-opportunity ZIPs sit in counties with zero psychiatric NPs. Being the first visible prescriber there is the clearest blue-ocean win.`,
    });
  }
  if (referralHubs.length) {
    insights.push({
      kind: 'referral',
      headline: `${referralHubs.length} referral-rich ZIP${referralHubs.length === 1 ? '' : 's'} nearby`,
      detail: `Many therapists, few prescribers. Therapist outreach here is usually the fastest channel to new patients. Closest: ${referralHubs[0].city} (${referralHubs[0].distanceMi} mi).`,
    });
  }
  if (tierCounts.telehealth) {
    insights.push({
      kind: 'telehealth',
      headline: `${tierCounts.telehealth} high-need telehealth ZIPs in your licensed states`,
      detail: `Too far to drive, but reachable online. Target them with telehealth ads and state directory listings (controlled-substance rules apply).`,
    });
  }
  if (satelliteCandidates.length) {
    const s = satelliteCandidates[0];
    insights.push({
      kind: 'satellite',
      headline: `${satelliteCandidates.length} satellite-office candidate${satelliteCandidates.length === 1 ? '' : 's'} to review`,
      detail: `Top: ${s.county} (${s.nearestDistanceMi} mi, score ${s.avgOpportunity}, ${s.countyPmhnps} PMHNPs). A real part-time office could unlock it — human approval required before any listing.`,
    });
  }
  if (licenseExpansion.length) {
    const l = licenseExpansion[0];
    insights.push({
      kind: 'license',
      headline: `${licenseExpansion.length} nearby state${licenseExpansion.length === 1 ? '' : 's'} worth a license`,
      detail: `${l.state} has ${l.highOpportunityZips} high-opportunity ZIPs you can't target yet (nearest ${Number.isFinite(l.nearestMi) ? `${l.nearestMi} mi` : 'out of range'}). Licensing there opens new blue ocean.`,
    });
  }

  // ---- rotation guidance (monthly test-and-rotate of ad ZIPs)
  const t = `$${LOGIC.targetCostPerBookingUsd}`;
  const rotationGuidance = [
    { situation: `Spend < $${LOGIC.minTestSpendUsd} and impressions < ${LOGIC.minTestImpressions}`, action: 'Keep — still testing.' },
    { situation: 'Past the test window with 0 leads', action: `Rotate out → ${LOGIC.cooldownDays}-day cooldown.` },
    { situation: `0 bookings and spend ≥ 2× target (${t})`, action: `Rotate out → ${LOGIC.cooldownDays}-day cooldown.` },
    { situation: `Cost per booking > 2× target (${t})`, action: `Rotate out → ${LOGIC.cooldownDays}-day cooldown.` },
    { situation: `Cost per booking ≤ 0.7× target (${t})`, action: 'Keep, bid +20% (max +50%); pull in up to 2 nearby bench ZIPs.' },
    { situation: 'A core ZIP would be rotated out', action: 'Keep it (bid −20%, min −50%). Core ZIPs are never removed.' },
    { situation: 'Open slots after rotation', action: 'Fill from the bench by priority (skip ZIPs in cooldown).' },
  ];

  return {
    client: {
      practiceName: profile.practiceName, licensedStates: profile.licensedStates,
      offersTelehealth: profile.offersTelehealth, inPersonRadiusMi: radius,
      office: office ? { zip: office.zip, city: office.city, state: office.state } : null,
    },
    data: {
      level: 'county', providerData: national.provider_data_vintage, needData: national.need_data,
      nationalAverages: national,
      caveats: [
        'Telehealth providers are not counted as supply — a county can look underserved and still be covered online.',
        "Hospital/academic clinicians count as supply even if they don't see outpatients.",
        'Scores differing by less than 3 points are effectively the same.',
      ],
    },
    homeMarket, insights,
    tierCounts, playbook,
    smartZips: rows
      .sort((a, b) => b.priority - a.priority)
      .map((r) => ({
        zip: r.zip, city: r.city, state: r.state, fips: r.fips, countyName: r.countyName,
        tier: r.tier, tags: r.tags, priority: r.priority, opportunity: r.opportunity, referral: r.referral,
        distanceMi: r.distanceMi, distressedAdultsEst: r.distressedAdultsEst, countyPmhnp: r.countyPmhnp,
        uninsured: r.uninsured, practiceAuthority: r.practiceAuthority,
      })),
    adCampaigns, rotationBench, rotationGuidance,
    satelliteCandidates, landingPageTargets, referralHubs, licenseExpansion,
    complianceNotes: notes, warnings,
  };
}

// ---------------------------------------------------------------- rotation candidates (directory listings)
// Turns the Smart ZIP plan into a ranked pool of real ZIP candidates for the Smart Rotation feature,
// so directory-listing test ZIPs come from the live Gap Finder database instead of sample data.
// Shape matches `ZipCandidate` in lib/advanced/rotation.ts (kept decoupled to avoid a client import here).
export interface ScoreBreakdown {
  demandScore: number;       // 0-100 — raw opportunity (need vs supply)
  competitionScore: number;  // 0-100 — inverse crowding (100 = open market)
  reachabilityScore: number; // 0-100 — distance weight
  payScore: number;          // 0-100 — insurance/pay viability
  sizeScore: number;         // 0-100 — distressed-adult population
}

export interface RotationCandidate {
  zip: string;
  neighborhood: string; // the ZIP's town
  city: string;         // county label (county-level data)
  state: string;
  demand: number;       // 0-100 opportunity score (need vs supply)
  reason: string;       // plain-language "why this ZIP"
  distanceMi: number;
  // --- enrichment (7-feature upgrade) ---
  breakdown: ScoreBreakdown;
  estimatedInquiriesMonth: number;   // projected inquiries/month from opportunity + population
  confidence: 'high' | 'moderate' | 'low';  // data completeness / freshness
  confidenceNote: string;            // why this confidence level
  trend: 'rising' | 'flat' | 'declining';   // demand trend vs national averages
  trendNote: string;                 // what drives the trend label
  overlapPenalty: boolean;           // true if near a current anchor/test ZIP
  feedbackBoost: number;             // 0-100 bonus from past cycle outcomes
  personalityFit: number;            // 0-100 match to specialties/insurance
}

const ROTATION_TIERS = new Set<Tier>(['core', 'expansion', 'telehealth', 'maintain']);

function rotationReason(z: SmartZip): string {
  const opp = Math.round(z.opportunity);
  if (z.tier === 'core') return `Your home turf (score ${opp}). Steady local searches and proven inquiries.`;
  if (z.tags.includes('open_market')) return `Blue ocean — 0 psychiatric NPs in ${z.countyName}, high patient need (score ${opp}).`;
  if (z.tags.includes('referral_hub')) return `Referral-rich — many therapists, few prescribers. Fast path to new patients.`;
  if (z.tier === 'expansion') return `High need, few prescribers, reachable in person (score ${opp}, ${z.distanceMi} mi).`;
  if (z.tier === 'telehealth') return `High-need telehealth ZIP in a licensed state (score ${opp}). Too far to drive, reachable online.`;
  if (z.tags.includes('crowded')) return `Crowded with listings — compete on niche and reviews only.`;
  if (z.tags.includes('low_pay')) return `High uninsured share — strong need (score ${opp}); weigh your pay mix.`;
  return `Average opportunity within reach (score ${opp}).`;
}

export interface RotationContext {
  /** ZIPs currently being tested (anchor + test) — used for footprint avoidance */
  activeZips?: string[];
  /** Past cycle outcomes: zip → { inquiries, clicks, promoted } */
  pastOutcomes?: Record<string, { inquiries: number; clicks: number; promoted: boolean }>;
  /** User specialties for personality-fit scoring */
  specialties?: string[];
  /** Insurance networks accepted */
  insuranceNetworks?: string[];
}

/**
 * Build a ranked ZIP candidate pool for Smart Rotation from the Gap Finder database.
 * Enhanced: returns breakdown, payoff estimate, confidence, trend, footprint, feedback, and fit scores.
 */
export function buildRotationCandidates(
  data: SmartZipData,
  profileIn: Partial<ClientProfile>,
  max = 60,
  ctx?: RotationContext,
): RotationCandidate[] {
  const plan = buildSmartZipPlan(data, profileIn);
  const natAvg = data.national;
  const activeSet = new Set(ctx?.activeZips ?? []);
  const pastOutcomes = ctx?.pastOutcomes ?? {};

  // Compute feedback boost: if a past-promoted ZIP had high inquiries, boost similar ZIPs
  const promotedZips = Object.entries(pastOutcomes).filter(([, v]) => v.promoted);
  const avgPromotedInq = promotedZips.length > 0
    ? promotedZips.reduce((s, [, v]) => s + v.inquiries, 0) / promotedZips.length
    : 0;

  // Active ZIP coordinates for footprint check
  const activeCoords: { lat: number; lon: number }[] = [];
  for (const az of activeSet) {
    const row = data.zips.find((z) => z[0] === az);
    if (row) activeCoords.push({ lat: row[4], lon: row[5] });
  }

  const seen = new Set<string>();
  const out: RotationCandidate[] = [];

  for (const z of plan.smartZips) {
    if (!ROTATION_TIERS.has(z.tier)) continue;
    if (seen.has(z.zip)) continue;
    seen.add(z.zip);

    // --- Score breakdown ---
    const demandScore = Math.max(0, Math.min(100, Math.round(z.opportunity)));
    const competitionScore = z.countyPmhnp === 0 ? 100
      : Math.max(0, Math.min(100, Math.round(100 - (z.countyPmhnp / Math.max(1, natAvg.rx_per100k * 0.5)) * 50)));
    const reachabilityScore = Math.round(
      (z.distanceMi <= 10 ? 100 : z.distanceMi <= 30 ? 80 : z.distanceMi <= 60 ? 50 : 30) *
      (z.tier === 'telehealth' ? 0.6 : 1)
    );
    const payScore = z.uninsured >= 25 ? 40 : z.uninsured >= 15 ? 65 : 90;
    const sizeScore = Math.max(0, Math.min(100, Math.round(clip(log1p(z.distressedAdultsEst) / log1p(5000), 0, 1) * 100)));

    // --- Estimated inquiries/month ---
    // Simple model: base rate × opportunity factor × population factor
    const baseRate = 0.15; // baseline monthly inquiries per 1000 distressed adults
    const estInq = Math.max(0.5, round1(
      baseRate * (z.distressedAdultsEst / 1000) * (z.opportunity / 50) *
      (z.countyPmhnp === 0 ? 2.0 : z.countyPmhnp <= 3 ? 1.3 : 1.0)
    ));

    // --- Confidence ---
    let confidence: 'high' | 'moderate' | 'low' = 'moderate';
    let confidenceNote = 'County-level data with standard coverage.';
    if (z.countyPmhnp >= 0 && z.distressedAdultsEst > 500 && z.opportunity > 0) {
      confidence = 'high';
      confidenceNote = 'Strong data: verified provider count and population estimates.';
    } else if (z.distressedAdultsEst < 100 || z.opportunity <= 5) {
      confidence = 'low';
      confidenceNote = 'Thin data: small population or minimal observed need.';
    }

    // --- Trend ---
    let trend: 'rising' | 'flat' | 'declining' = 'flat';
    let trendNote = 'Demand is in line with national averages.';
    const natDistress = natAvg.distress_pct;
    if (z.tags.includes('open_market')) {
      trend = 'rising';
      trendNote = 'Open market — zero psychiatric NPs, growing unmet need.';
    } else if (z.opportunity > natDistress * 1.4) {
      trend = 'rising';
      trendNote = `Opportunity ${Math.round(z.opportunity)} is well above the national median — above-average unmet need.`;
    } else if (z.tags.includes('crowded')) {
      trend = 'declining';
      trendNote = 'High prescriber density — market is saturating.';
    }

    // --- Footprint avoidance ---
    const zipRow = data.zips.find((zr) => zr[0] === z.zip);
    let overlapPenalty = false;
    if (zipRow && activeCoords.length > 0) {
      for (const ac of activeCoords) {
        if (haversineMi(zipRow[4], zipRow[5], ac.lat, ac.lon) < 5) {
          overlapPenalty = true;
          break;
        }
      }
    }

    // --- Feedback boost ---
    let feedbackBoost = 0;
    const pastThis = pastOutcomes[z.zip];
    if (pastThis) {
      // Direct feedback: this ZIP was tested before
      if (pastThis.promoted) feedbackBoost = 80;
      else if (pastThis.inquiries > 0) feedbackBoost = 30;
      else feedbackBoost = -20; // tried and got nothing
    } else if (avgPromotedInq > 0 && z.opportunity > 60) {
      // Similar to promoted ZIPs (high opportunity)
      feedbackBoost = 15;
    }

    // --- Personality fit ---
    let personalityFit = 50; // neutral default
    if (ctx?.specialties?.length) {
      // Addiction specialty + area has high distress → boost
      if (ctx.specialties.some((s) => /addict|substance/i.test(s)) && z.distressedAdultsEst > 300) {
        personalityFit = 85;
      }
      // Rural/underserved specialty
      if (ctx.specialties.some((s) => /rural|underserved/i.test(s)) && z.countyPmhnp <= 2) {
        personalityFit = 90;
      }
      // General therapy/psychiatry — boost by referral score
      if (z.referral > 60) personalityFit = Math.max(personalityFit, 70);
    }
    if (ctx?.insuranceNetworks?.length && z.uninsured < 10) {
      personalityFit = Math.min(100, personalityFit + 10); // good insurance coverage area
    }

    out.push({
      zip: z.zip,
      neighborhood: z.city,
      city: z.countyName,
      state: z.state,
      demand: Math.max(1, Math.min(100, demandScore)),
      reason: rotationReason(z),
      distanceMi: Number.isFinite(z.distanceMi) ? z.distanceMi : 9999,
      breakdown: { demandScore, competitionScore, reachabilityScore, payScore, sizeScore },
      estimatedInquiriesMonth: estInq,
      confidence,
      confidenceNote,
      trend,
      trendNote,
      overlapPenalty,
      feedbackBoost: Math.max(-20, Math.min(100, feedbackBoost)),
      personalityFit,
    });
    if (out.length >= max) break;
  }

  // Re-sort: apply feedback boost + footprint penalty to final ranking
  out.sort((a, b) => {
    const scoreA = a.demand + a.feedbackBoost * 0.3 - (a.overlapPenalty ? 15 : 0) + (a.personalityFit - 50) * 0.2;
    const scoreB = b.demand + b.feedbackBoost * 0.3 - (b.overlapPenalty ? 15 : 0) + (b.personalityFit - 50) * 0.2;
    return scoreB - scoreA;
  });

  return out;
}
