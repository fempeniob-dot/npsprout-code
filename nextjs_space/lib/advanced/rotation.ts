// Smart Rotation logic. Rules (plan v2):
// - The primary address / NAP never rotates. Only Psychology Today listing
//   areas and directory service-area fields rotate. Google profile is excluded.
// - First cycle is a baseline. Area 1 = anchor (best proven), Area 2 = test.
// - One change per cycle. Demand decides what to try; results decide what to keep.
// - Each cycle gets its own tracked booking link, swapped in the same team edit.
// - The cycle clock starts when the team marks the change live.
// - Only ZIPs inside the clinician's licensed states are allowed.

import type { VisitMode } from './mock-data';

export interface ScoreBreakdown {
  demandScore: number;
  competitionScore: number;
  reachabilityScore: number;
  payScore: number;
  sizeScore: number;
}

export interface ZipCandidate {
  zip: string;
  neighborhood: string;
  city: string;
  state: string;
  demand: number; // 0-100 "Estimated demand"
  reason: string;
  distanceMi: number;
  // enrichment fields (optional for backward compat)
  breakdown?: ScoreBreakdown;
  estimatedInquiriesMonth?: number;
  confidence?: 'high' | 'moderate' | 'low';
  confidenceNote?: string;
  trend?: 'rising' | 'flat' | 'declining';
  trendNote?: string;
  overlapPenalty?: boolean;
  feedbackBoost?: number;
  personalityFit?: number;
}

export type ZipStatus = 'anchor' | 'testing' | 'up_next' | 'candidate' | 'retired' | 'tried_similar' | 'not_licensed';

export const ZIP_STATUS_META: Record<ZipStatus, { label: string; tone: 'purple' | 'blue' | 'green' | 'gray' | 'amber' | 'red' }> = {
  anchor: { label: 'Anchor · Area 1', tone: 'purple' },
  testing: { label: 'Testing · Area 2', tone: 'blue' },
  up_next: { label: 'Up next', tone: 'green' },
  candidate: { label: 'Candidate', tone: 'gray' },
  retired: { label: 'Retired', tone: 'red' },
  tried_similar: { label: 'Tried · similar', tone: 'amber' },
  not_licensed: { label: 'Not licensed there', tone: 'gray' },
};

export const SAMPLE_CANDIDATES: ZipCandidate[] = [
  { zip: '92108', neighborhood: 'Mission Valley', city: 'San Diego', state: 'CA', demand: 86, reason: 'High distress, few in-network NPs', distanceMi: 3.1 },
  { zip: '92103', neighborhood: 'Hillcrest', city: 'San Diego', state: 'CA', demand: 78, reason: 'Your office ZIP. Steady searches, proven inquiries', distanceMi: 0 },
  { zip: '92115', neighborhood: 'College Area', city: 'San Diego', state: 'CA', demand: 74, reason: 'Students and young adults, long waitlists', distanceMi: 6.4 },
  { zip: '92104', neighborhood: 'North Park', city: 'San Diego', state: 'CA', demand: 72, reason: 'Many searches for adult ADHD evaluation', distanceMi: 1.9 },
  { zip: '91910', neighborhood: 'Chula Vista', city: 'Chula Vista', state: 'CA', demand: 70, reason: 'Spanish-speaking demand, few listed NPs', distanceMi: 11.2 },
  { zip: '92101', neighborhood: 'Downtown', city: 'San Diego', state: 'CA', demand: 69, reason: 'Tried in August: 3 clicks, 1 inquiry', distanceMi: 2.4 },
  { zip: '92116', neighborhood: 'Normal Heights', city: 'San Diego', state: 'CA', demand: 65, reason: 'Growing searches, 2 NPs listed', distanceMi: 2.2 },
  { zip: '92025', neighborhood: 'Escondido', city: 'Escondido', state: 'CA', demand: 71, reason: 'Few NPs within 20 miles, strong telehealth searches', distanceMi: 29.5 },
  { zip: '92037', neighborhood: 'La Jolla', city: 'San Diego', state: 'CA', demand: 61, reason: 'High searches but crowded with listings', distanceMi: 12.8 },
  { zip: '89109', neighborhood: 'The Strip', city: 'Las Vegas', state: 'NV', demand: 88, reason: 'Very high demand', distanceMi: 331 },
  { zip: '85004', neighborhood: 'Downtown', city: 'Phoenix', state: 'AZ', demand: 80, reason: 'High demand, telehealth friendly', distanceMi: 355 },
];

export interface RotationDirectory {
  slug: string;
  name: string;
  supportsAreas: boolean;
  selected: boolean;
  required?: boolean;
}

export const ROTATION_DIRECTORIES: RotationDirectory[] = [
  { slug: 'psychology-today', name: 'Psychology Today', supportsAreas: true, selected: true, required: true },
  { slug: 'therapyden', name: 'TherapyDen', supportsAreas: true, selected: true },
  { slug: 'alma', name: 'Alma', supportsAreas: true, selected: false },
  { slug: 'goodtherapy', name: 'GoodTherapy', supportsAreas: true, selected: false },
  { slug: 'healthgrades', name: 'Healthgrades', supportsAreas: false, selected: false },
  { slug: 'zocdoc', name: 'Zocdoc', supportsAreas: false, selected: false },
];

export const MAX_EXTRA_DIRECTORIES = 3;

export interface RotationSettings {
  visitMode: VisitMode;
  directories: RotationDirectory[];
  cadenceDays: 30 | 60 | 90;
  mode: 'suggest' | 'auto';
  /** Phase 3: let the AI choose the next test area from the engine's top-5 shortlist. */
  aiTieBreak?: boolean;
}

export interface Metrics {
  views: number;
  clicks: number;
  inquiries: number;
  days: number;
}

export type Outcome = 'promote' | 'next' | 'retire' | 'extend' | 'baseline';
export type Confidence = 'low' | 'medium' | 'high';

export interface Decision {
  outcome: Outcome;
  confidence: Confidence;
  headline: string;
  reason: string;
  newAnchor: string;
  newTest: string | null;
  retiredZip?: string;
  anchor: Metrics;
  test?: Metrics;
}

export interface CycleRecord {
  number: number;
  kind: 'baseline' | 'test';
  anchorZip: string;
  testZip?: string;
  liveAt: string;
  endedAt: string;
  anchor: Metrics;
  test?: Metrics;
  outcome: Outcome;
  confidence: Confidence;
  trackedLink: string;
}

export const MIN_CLICKS = 12; // per slot, before we trust a comparison

export function isLicensed(c: ZipCandidate, licenseStates: string[]) {
  return licenseStates.includes(c.state);
}

export function perThirty(m: Metrics) {
  const f = 30 / Math.max(1, m.days);
  return { views: m.views * f, clicks: m.clicks * f, inquiries: m.inquiries * f };
}

export function confidenceFor(anchor: Metrics, test: Metrics): Confidence {
  const total = anchor.inquiries + test.inquiries;
  const enoughClicks = anchor.clicks >= MIN_CLICKS && test.clicks >= MIN_CLICKS;
  if (!enoughClicks) return 'low';
  if (total >= 10) return 'high';
  if (total >= 5) return 'medium';
  return 'low';
}

// End-of-cycle decision. Test clearly beat anchor → promote. Similar → try
// the next candidate. Worse → retire. Too little data → extend 30 days (once).
export function decideCycle(
  anchorZip: string,
  testZip: string,
  anchor: Metrics,
  test: Metrics,
  nextCandidate: string | null,
  alreadyExtended: boolean,
): Decision {
  const enough = anchor.clicks >= MIN_CLICKS && test.clicks >= MIN_CLICKS;
  const confidence = confidenceFor(anchor, test);
  if (!enough && !alreadyExtended) {
    return {
      outcome: 'extend',
      confidence: 'low',
      headline: 'Not enough data yet. Keep both ZIPs 30 more days.',
      reason: `We need at least ${MIN_CLICKS} clicks on each area to compare fairly. ${testZip} has ${test.clicks}, ${anchorZip} has ${anchor.clicks}. Nothing changes on your listings.`,
      newAnchor: anchorZip,
      newTest: testZip,
      anchor,
      test,
    };
  }
  const a = perThirty(anchor);
  const t = perThirty(test);
  const ratio = (t.inquiries + 0.5) / (a.inquiries + 0.5);
  const clickRatio = (t.clicks + 1) / (a.clicks + 1);

  if (ratio >= 1.3 && test.inquiries >= 2) {
    return {
      outcome: 'promote',
      confidence,
      headline: `${testZip} beat your anchor. Make it Area 1.`,
      reason: `${testZip} brought ${test.inquiries} inquiries vs ${anchor.inquiries} for ${anchorZip}. ${testZip} becomes your anchor, ${anchorZip} moves back to the candidate list, and ${nextCandidate ?? 'the next candidate'} gets the test slot.`,
      newAnchor: testZip,
      newTest: nextCandidate,
      anchor,
      test,
    };
  }
  if (ratio <= 0.7 || (test.inquiries === 0 && clickRatio < 0.6)) {
    return {
      outcome: 'retire',
      confidence,
      headline: `${testZip} underperformed. Retire it and test ${nextCandidate ?? 'the next ZIP'}.`,
      reason: `${testZip} brought ${test.inquiries} inquir${test.inquiries === 1 ? 'y' : 'ies'} vs ${anchor.inquiries} for ${anchorZip}. We retire it so it is not tried again soon. ${anchorZip} stays your anchor.`,
      newAnchor: anchorZip,
      newTest: nextCandidate,
      retiredZip: testZip,
      anchor,
      test,
    };
  }
  return {
    outcome: 'next',
    confidence,
    headline: `${testZip} performed about the same. Try ${nextCandidate ?? 'the next ZIP'}.`,
    reason: `${testZip} and ${anchorZip} were close (${test.inquiries} vs ${anchor.inquiries} inquiries). ${anchorZip} stays your anchor because it is proven. ${testZip} goes back on the list as "tried, similar".`,
    newAnchor: anchorZip,
    newTest: nextCandidate,
    anchor,
    test,
  };
}

// Highest estimated demand that is licensed, not current, not retired.
// Ordered shortlist of what could run next (engine order: fresh before tried-similar, then demand).
// The AI tie-breaker (Phase 3) may reorder ONLY within this list; it can never add a ZIP to it.
export function shortlistNextCandidates(
  candidates: ZipCandidate[],
  statuses: Record<string, ZipStatus>,
  licenseStates: string[],
  exclude: string[],
  n = 5,
): ZipCandidate[] {
  return candidates
    .filter((c) => isLicensed(c, licenseStates))
    .filter((c) => !exclude.includes(c.zip))
    .filter((c) => {
      const s = statuses[c.zip];
      return s === 'candidate' || s === 'up_next' || s === 'tried_similar';
    })
    // tried-similar ZIPs rank after fresh ones
    .sort((x, y) => {
      const px = statuses[x.zip] === 'tried_similar' ? 1 : 0;
      const py = statuses[y.zip] === 'tried_similar' ? 1 : 0;
      return px - py || y.demand - x.demand;
    })
    .slice(0, n);
}

export function pickNextCandidate(
  candidates: ZipCandidate[],
  statuses: Record<string, ZipStatus>,
  licenseStates: string[],
  exclude: string[],
): string | null {
  return shortlistNextCandidates(candidates, statuses, licenseStates, exclude, 1)[0]?.zip ?? null;
}

// Apply an approved decision to ZIP statuses.
export function applyDecision(
  statuses: Record<string, ZipStatus>,
  d: Decision,
  oldAnchor: string,
  oldTest: string,
  candidates: ZipCandidate[],
  licenseStates: string[],
): Record<string, ZipStatus> {
  const next = { ...statuses };
  if (d.outcome === 'extend') return next;
  // Clear current roles, then assign the new ones.
  for (const z of Object.keys(next)) {
    if (next[z] === 'anchor' || next[z] === 'testing' || next[z] === 'up_next') next[z] = 'candidate';
  }
  if (d.outcome === 'retire') next[oldTest] = 'retired';
  if (d.outcome === 'next') next[oldTest] = 'tried_similar';
  // promote: the old anchor simply returns to the candidate list (already cleared above)
  void oldAnchor;
  next[d.newAnchor] = 'anchor';
  if (d.newTest) next[d.newTest] = 'testing';
  const upNext = pickNextCandidate(candidates, next, licenseStates, [d.newAnchor, d.newTest ?? '']);
  if (upNext) next[upNext] = 'up_next';
  return next;
}

export function initialStatuses(candidates: ZipCandidate[], licenseStates: string[]): Record<string, ZipStatus> {
  const s: Record<string, ZipStatus> = {};
  for (const c of candidates) s[c.zip] = isLicensed(c, licenseStates) ? 'candidate' : 'not_licensed';
  // Today's Psychology Today areas (measured as-is in the baseline cycle).
  s['92103'] = 'anchor';
  s['92104'] = 'testing';
  s['92108'] = 'up_next';
  s['92101'] = 'retired';
  return s;
}

// In-person only practices: only suggest ZIPs a patient could reasonably drive from.
export const IN_PERSON_RADIUS_MI = 15;

export function tooFar(c: ZipCandidate, visitMode: VisitMode) {
  return visitMode === 'office' && c.distanceMi > IN_PERSON_RADIUS_MI;
}

// Candidates the rotation may pick from, given visit mode.
export function eligiblePool(candidates: ZipCandidate[], visitMode: VisitMode) {
  return candidates.filter((c) => !tooFar(c, visitMode));
}

// Baseline cycle: listings stay exactly as they are, only tracked links are
// added. Whichever current area did better becomes the anchor; the other slot
// starts testing the highest-demand ZIP.
export function decideBaseline(
  area1: string,
  area2: string,
  m1: Metrics,
  m2: Metrics,
  nextCandidate: string | null,
): Decision {
  const a = perThirty(m1);
  const b = perThirty(m2);
  const area2Better = b.inquiries > a.inquiries * 1.3 && m2.inquiries >= 2;
  const anchor = area2Better ? area2 : area1;
  const other = area2Better ? area1 : area2;
  return {
    outcome: 'baseline',
    confidence: confidenceFor(m1, m2),
    headline: `Baseline done. ${anchor} is your anchor. Start testing ${nextCandidate ?? 'the next ZIP'}.`,
    reason: `Your current areas brought ${m1.inquiries} (${area1}) and ${m2.inquiries} (${area2}) inquiries. ${anchor} did better, so it holds Area 1. ${other} goes back on the list and Area 2 starts testing ${nextCandidate ?? 'the top-demand ZIP'}.`,
    newAnchor: anchor,
    newTest: nextCandidate,
    anchor: area2Better ? m2 : m1,
    test: area2Better ? m1 : m2,
  };
}

export function trackedLink(practiceSlug: string, cycle: number, zip: string) {
  return `npmh.link/${practiceSlug}-c${cycle}-${zip}`;
}

// Demo-only: metrics for each end-of-cycle scenario so every branch can be seen.
export type Scenario = 'test_wins' | 'similar' | 'worse' | 'thin';

export const SCENARIOS: { id: Scenario; label: string }[] = [
  { id: 'test_wins', label: 'Test ZIP wins' },
  { id: 'similar', label: 'About the same' },
  { id: 'worse', label: 'Test ZIP does worse' },
  { id: 'thin', label: 'Too little data' },
];

export function scenarioMetrics(s: Scenario, days: number): { anchor: Metrics; test: Metrics } {
  switch (s) {
    case 'test_wins':
      return { anchor: { views: 410, clicks: 31, inquiries: 3, days }, test: { views: 520, clicks: 44, inquiries: 7, days } };
    case 'similar':
      return { anchor: { views: 402, clicks: 29, inquiries: 4, days }, test: { views: 388, clicks: 27, inquiries: 4, days } };
    case 'worse':
      return { anchor: { views: 415, clicks: 33, inquiries: 5, days }, test: { views: 240, clicks: 14, inquiries: 1, days } };
    case 'thin':
    default:
      return { anchor: { views: 120, clicks: 9, inquiries: 1, days }, test: { views: 96, clicks: 6, inquiries: 0, days } };
  }
}

export const OUTCOME_LABEL: Record<Outcome, string> = {
  promote: 'Promoted test ZIP',
  next: 'Similar · tried next',
  retire: 'Retired test ZIP',
  extend: 'Extended 30 days',
  baseline: 'Baseline measured',
};
