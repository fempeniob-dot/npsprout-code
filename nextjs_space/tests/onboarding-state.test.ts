import assert from 'node:assert/strict';
import { computeOnboardingState, type OnboardingFacts } from '../lib/onboarding/compute';
import { practiceInformationChecks } from '../lib/journey';

// Full valid practice profile (all 5 required fields).
const FULL_PROFILE = {
  practiceName: 'Riverbend Psychiatry',
  specialties: ['Anxiety'],
  states: ['NY'],
  licenseStates: ['NY'],
  zipCode: '10001',
  bio: 'We help adults manage anxiety and depression with compassionate care.',
};

function facts(partial: Partial<OnboardingFacts> & { profile?: any }): OnboardingFacts {
  const { profile, ...rest } = partial;
  return {
    infoChecks: practiceInformationChecks(profile ?? null),
    websitePublishedLive: false,
    listingRequestedLive: false,
    referralAddedLive: false,
    websiteUnlocked: false,
    listingUnlocked: false,
    referralUnlocked: false,
    ...rest,
  };
}

// 1. Fresh empty profile → 0/4, step 1 is current.
{
  const s = computeOnboardingState(facts({ profile: null }));
  assert.equal(s.completedCount, 0, 'empty profile → 0 complete');
  assert.equal(s.percent, 0);
  assert.equal(s.steps[0].status, 'current', 'step 1 current on a fresh account');
  assert.equal(s.currentStep?.stage, 1);
  assert.equal(s.isOnboardingComplete, false);
  assert.equal(s.steps[1].status, 'locked', 'website step locked until info done');
}

// 2. 4 of 5 fields (missing bio) → step 1 incomplete, exact missing field listed.
{
  const s = computeOnboardingState(facts({ profile: { ...FULL_PROFILE, bio: '' } }));
  assert.equal(s.steps[0].status, 'current');
  assert.equal(s.steps[0].live, false);
  assert.deepEqual(s.steps[0].missing, ['About your practice (bio)'], 'names exactly the missing field');
  assert.equal(s.completedCount, 0);
}

// 3. All 5 fields → step 1 complete; step 2 becomes current.
{
  const s = computeOnboardingState(facts({ profile: FULL_PROFILE }));
  assert.equal(s.steps[0].status, 'complete');
  assert.equal(s.steps[0].missing.length, 0);
  assert.equal(s.completedCount, 1);
  assert.equal(s.percent, 25);
  assert.equal(s.steps[1].status, 'current', 'website step is now the current step');
  assert.equal(s.currentStep?.stage, 2);
}

// 4. Saved-but-unpublished website keeps step 2 incomplete; publishing completes it.
{
  const draft = computeOnboardingState(facts({ profile: FULL_PROFILE, websitePublishedLive: false, websiteUnlocked: false }));
  assert.equal(draft.steps[1].status, 'current', 'a saved draft does not complete step 2');

  const published = computeOnboardingState(
    facts({ profile: FULL_PROFILE, websitePublishedLive: true, websiteUnlocked: true }),
  );
  assert.equal(published.steps[1].status, 'complete');
  assert.equal(published.completedCount, 2);
  assert.equal(published.percent, 50);
  assert.equal(published.steps[2].status, 'current', 'directory listing becomes current');
}

// 5. Unpublish after publishing → step 2 "needs attention", but Directory
//    Listings STAYS unlocked (sticky). This is the live-checkmark/sticky-access split.
{
  const s = computeOnboardingState(
    facts({
      profile: FULL_PROFILE,
      websitePublishedLive: false, // taken offline
      websiteUnlocked: true,       // but earned earlier (sticky)
      listingRequestedLive: false,
      listingUnlocked: false,
    }),
  );
  assert.equal(s.steps[1].status, 'attention', 'unpublished site → needs attention');
  assert.equal(s.steps[1].live, false);
  assert.equal(s.steps[1].unlocked, true);
  // The website step is what needs fixing, so it is also the current step again.
  assert.equal(s.currentStep?.stage, 2);
  // Directory Listings stays accessible (not locked) because its unlock is sticky.
  assert.equal(s.steps[2].status, 'available', 'Directory Listings stays accessible');
  assert.notEqual(s.steps[2].status, 'locked');
  // Live count drops with the unpublish (today's truth); sticky unlock count holds.
  assert.equal(s.completedCount, 1, 'live count reflects the unpublish');
  assert.equal(s.unlockedCount, 2, 'sticky unlock count is preserved');
}

// 6. All four live-complete → 100%, complete, no current step.
{
  const s = computeOnboardingState(
    facts({
      profile: FULL_PROFILE,
      websitePublishedLive: true, websiteUnlocked: true,
      listingRequestedLive: true, listingUnlocked: true,
      referralAddedLive: true, referralUnlocked: true,
    }),
  );
  assert.equal(s.completedCount, 4);
  assert.equal(s.percent, 100);
  assert.equal(s.isOnboardingComplete, true);
  assert.equal(s.currentStep, null);
  assert.equal(s.nextBestAction.href, '/dashboard', 'post-onboarding action when all done');
  for (const step of s.steps) assert.equal(step.status, 'complete');
}

// 7. percent formula is round(completed / 4 * 100) and journey carries the live view.
{
  const s = computeOnboardingState(
    facts({ profile: FULL_PROFILE, websitePublishedLive: true, websiteUnlocked: true, listingRequestedLive: true, listingUnlocked: true }),
  );
  assert.equal(s.completedCount, 3);
  assert.equal(s.percent, 75);
  assert.equal(s.journey.liveCompletedCount, 3);
  assert.equal(s.journey.livePercent, 75);
  assert.equal(s.journey.liveSteps?.length, 4);
  assert.equal(s.journey.stage, 4, 'sticky stage advances with unlocks');
}

console.log('onboarding-state.test.ts: all assertions passed');
