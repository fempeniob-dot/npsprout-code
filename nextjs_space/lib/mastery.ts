// Mastery progress + ranks for the setup ladder (client-safe: no database imports).
//
// Each ladder stage has a handful of mastery steps: the steps of its "Guide me"
// walkthrough plus the milestone that completes the stage. A tool's bar fills
// as those steps are done; the Home card stacks one bar per stage and an
// overall percentage that maps to a named rank.

import type { JourneyInfo, JourneyStage } from '@/lib/journey';

export type MilestoneKey = 'informationComplete' | 'websiteBuilt' | 'networkStarted' | 'listingRequested';

export interface MasteryStageDef {
  stage: JourneyStage;
  /** Feature keys of the tool(s) this stage covers. */
  features: string[];
  /** Page the stage is done on. */
  href: string;
  label: string;
  /** COACH_TOURS ids whose steps count toward this stage. */
  guides: string[];
  milestone: { key: MilestoneKey; label: string } | null;
}

export const MASTERY_STAGES: MasteryStageDef[] = [
  {
    stage: 1, features: ['practice-info'], href: '/practice-info', label: 'Practice Information',
    guides: ['home-practice-info'], milestone: { key: 'informationComplete', label: 'Practice basics saved' },
  },
  {
    stage: 2, features: ['website-builder'], href: '/my-website', label: 'My Website',
    guides: ['website-publish'], milestone: { key: 'websiteBuilt', label: 'Website published' },
  },
  {
    stage: 3, features: ['listings'], href: '/listings', label: 'Directory Listings',
    guides: ['listings-first-request'], milestone: { key: 'listingRequested', label: 'First listing requested' },
  },
  {
    stage: 4, features: ['referrals'], href: '/referrals', label: 'My Referral Network',
    guides: ['referrals-add-contact'], milestone: { key: 'networkStarted', label: 'First referral contact added' },
  },
];

// Single editable rank ladder (overall mastery %, inclusive lower bound).
export const MASTERY_RANKS: { title: string; min: number }[] = [
  { title: 'Newbie Marketer', min: 0 },
  { title: 'Trend Maker', min: 20 },
  { title: 'Momentum Builder', min: 40 },
  { title: 'Referral Magnet', min: 60 },
  { title: 'Practice Growth Pro', min: 80 },
];

export function rankFor(pct: number): string {
  let title = MASTERY_RANKS[0].title;
  for (const r of MASTERY_RANKS) if (pct >= r.min) title = r.title;
  return title;
}

/** The next rank above `pct`, or null at the top. */
export function nextRankFor(pct: number): { title: string; min: number } | null {
  return MASTERY_RANKS.find((r) => r.min > pct) ?? null;
}

export interface GuideProgressRow {
  stepIndex: number;
  status: 'started' | 'completed' | 'stopped';
}

export interface MasteryStageResult extends MasteryStageDef {
  done: number;
  total: number;
  pct: number;
  complete: boolean;
  milestoneDone: boolean;
}

export interface MasteryResult {
  stages: MasteryStageResult[];
  done: number;
  total: number;
  pct: number;
  rank: string;
  nextRank: { title: string; min: number } | null;
}

export function computeMastery(input: {
  guideSteps: Record<string, number>;
  progress: Record<string, GuideProgressRow>;
  journey: Pick<JourneyInfo, MilestoneKey>;
}): MasteryResult {
  const stages: MasteryStageResult[] = MASTERY_STAGES.map((def) => {
    let done = 0;
    let total = 0;
    for (const id of def.guides) {
      const steps = input.guideSteps[id] ?? 0;
      total += steps;
      const row = input.progress[id];
      if (!row) continue;
      if (row.status === 'completed') done += steps;
      else done += Math.max(0, Math.min(steps, row.stepIndex));
    }
    const milestoneDone = def.milestone ? !!input.journey[def.milestone.key] : false;
    if (def.milestone) {
      total += 1;
      if (milestoneDone) done += 1;
    }
    const pct = total ? Math.round((done / total) * 100) : 0;
    return { ...def, done, total, pct, complete: total > 0 && done >= total, milestoneDone };
  });
  const done = stages.reduce((a, s) => a + s.done, 0);
  const total = stages.reduce((a, s) => a + s.total, 0);
  const pct = total ? Math.round((done / total) * 100) : 0;
  return { stages, done, total, pct, rank: rankFor(pct), nextRank: nextRankFor(pct) };
}

export function masteryStageForFeature(result: MasteryResult, feature: string): MasteryStageResult | null {
  return result.stages.find((s) => s.features.includes(feature)) ?? null;
}

/** The ladder feature a guide belongs to (first feature of its stage), or null when the guide is not part of the ladder. */
export function masteryFeatureForGuide(tourId: string): string | null {
  const stage = MASTERY_STAGES.find((s) => s.guides.includes(tourId));
  return stage ? stage.features[0] : null;
}

/** localStorage key remembering the last overall % the member saw (for old → new animation). */
export const MASTERY_SEEN_KEY = 'mastery_pct_seen';
