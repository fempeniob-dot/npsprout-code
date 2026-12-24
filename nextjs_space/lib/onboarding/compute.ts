// ===========================================================================
// Pure onboarding-state logic (no database import) so it can be unit-tested.
// See lib/onboarding/state.ts for the DB-backed getOnboardingState().
//
// Two ideas are kept separate on purpose:
//   • LIVE checkmark  — is the step true right now? A step that was done and then
//     undone (e.g. a site taken offline to edit) shows "needs attention".
//   • STICKY access   — once a step has ever been completed the tool it unlocks
//     stays unlocked. Unlocks are never revoked (grandfathering).
//
// percent / "x of 4" use the LIVE count (today's truth).
// Gating (which tools are open) uses the STICKY count (nobody loses a tool).
// ===========================================================================
import {
  JOURNEY_STEPS,
  JOURNEY_TOTAL_STEPS,
  JourneyInfo,
  buildJourney,
  journeyUnlockHint,
} from '@/lib/journey';

export type OnboardingStepStatus =
  | 'complete'    // live-true now
  | 'attention'   // earned before (sticky unlocked) but not live-true now
  | 'current'     // the step to work on next
  | 'available'   // accessible but not the current focus
  | 'locked';     // an earlier step hasn't been unlocked yet

export interface OnboardingStep {
  id: string;
  stage: 1 | 2 | 3 | 4;
  title: string;
  feature: string;
  status: OnboardingStepStatus;
  live: boolean;      // live truth right now
  unlocked: boolean;  // sticky access earned (never revoked)
  missing: string[];  // step 1: the required fields still missing
  unlockReason?: string;
  primaryAction: { label: string; href: string };
}

export interface OnboardingState {
  steps: OnboardingStep[];
  completedCount: number; // LIVE-complete steps (drives "x of 4")
  totalCount: number;     // always 4
  percent: number;        // round(completedCount / totalCount * 100)
  unlockedCount: number;  // STICKY-unlocked steps (drives gating)
  currentStep: OnboardingStep | null; // first step that isn't live-complete
  nextBestAction: { label: string; href: string };
  isOnboardingComplete: boolean; // all 4 live-complete
  journey: JourneyInfo;   // sticky-aware JourneyInfo (drop-in for today's journey)
}

// The raw yes/no facts the state is computed from. Separated out so the pure
// logic can be unit-tested without a database.
export interface OnboardingFacts {
  infoChecks: { key: string; label: string; done: boolean }[];
  // live truth
  websitePublishedLive: boolean;
  listingRequestedLive: boolean;
  referralAddedLive: boolean;
  // sticky unlocks (ever achieved)
  websiteUnlocked: boolean;
  listingUnlocked: boolean;
  referralUnlocked: boolean;
}

const STEP_META = JOURNEY_STEPS.map((s) => ({
  stage: s.stage as 1 | 2 | 3 | 4,
  id: String(s.stage),
  title: s.title,
  feature: s.feature,
  action: { label: s.cta, href: s.href },
}));

// Maps a step's own feature to the feature it unlocks, so journeyUnlockHint
// returns the right "what unlocks this" sentence.
function featureKeyForGate(stepFeature: string): string {
  switch (stepFeature) {
    case 'website-builder':
      return 'listings';
    case 'listings':
      return 'referrals';
    case 'referrals':
      return 'google-visibility';
    default:
      return 'website-builder';
  }
}

function postOnboardingAction(): { label: string; href: string } {
  return { label: 'View your growth dashboard', href: '/dashboard' };
}

// Pure, side-effect-free. Given the facts, produce the whole state object.
export function computeOnboardingState(facts: OnboardingFacts): OnboardingState {
  const infoComplete = facts.infoChecks.every((c) => c.done);
  const infoMissing = facts.infoChecks.filter((c) => !c.done).map((c) => c.label);

  const live = [infoComplete, facts.websitePublishedLive, facts.listingRequestedLive, facts.referralAddedLive];
  // Step 1 (practice info) is always accessible and is not an "unlock"; its
  // sticky value simply mirrors its live value.
  const unlocked = [infoComplete, facts.websiteUnlocked, facts.listingUnlocked, facts.referralUnlocked];

  const completedCount = live.filter(Boolean).length;
  const unlockedCount = unlocked.filter(Boolean).length;
  const currentIndex = live.findIndex((v) => !v); // first not-live-complete

  const steps: OnboardingStep[] = STEP_META.map((meta, i) => {
    const isLive = live[i];
    const isUnlocked = unlocked[i];
    // A step is accessible when every earlier step is sticky-unlocked.
    const accessible = i === 0 || unlocked.slice(0, i).every(Boolean);

    let status: OnboardingStepStatus;
    if (isLive) status = 'complete';
    else if (isUnlocked) status = 'attention'; // earned then regressed (e.g. unpublished)
    else if (!accessible) status = 'locked';
    else if (i === currentIndex) status = 'current';
    else status = 'available';

    return {
      id: meta.id,
      stage: meta.stage,
      title: meta.title,
      feature: meta.feature,
      status,
      live: isLive,
      unlocked: isUnlocked,
      missing: i === 0 ? infoMissing : [],
      unlockReason: status === 'locked' ? journeyUnlockHint(featureKeyForGate(meta.feature), 1) : undefined,
      primaryAction: meta.action,
    };
  });

  const currentStep = currentIndex === -1 ? null : steps[currentIndex];
  const isOnboardingComplete = completedCount === JOURNEY_TOTAL_STEPS;

  // Sticky-aware JourneyInfo so gating/locks stay in sync with the selector.
  const journey = buildJourney(
    infoComplete,
    facts.websiteUnlocked,
    facts.listingUnlocked,
    facts.referralUnlocked,
  );
  // Attach the live-truth view for display surfaces (checkmarks, "needs
  // attention", "x of 4") while gating keeps using the sticky stage.
  journey.liveSteps = steps.map((s, i) => ({
    stage: s.stage,
    title: s.title,
    feature: s.feature,
    status: s.status,
    live: s.live,
    unlocked: s.unlocked,
    missing: s.missing,
    cta: STEP_META[i].action.label,
    href: STEP_META[i].action.href,
  }));
  journey.liveCompletedCount = completedCount;
  journey.livePercent = Math.round((completedCount / JOURNEY_TOTAL_STEPS) * 100);

  const nextBestAction = currentStep ? currentStep.primaryAction : postOnboardingAction();

  return {
    steps,
    completedCount,
    totalCount: JOURNEY_TOTAL_STEPS,
    percent: Math.round((completedCount / JOURNEY_TOTAL_STEPS) * 100),
    unlockedCount,
    currentStep,
    nextBestAction,
    isOnboardingComplete,
    journey,
  };
}
