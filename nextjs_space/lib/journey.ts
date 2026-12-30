// Shared setup ladder: Home information → published website → listing request
// → first real referral contact. Existing saved work counts in this order.
// Pro members, admins and Academy accounts retain their exemptions.
export type JourneyStage = 1 | 2 | 3 | 4 | 5;

// The same minimum is used by the server and Home; optional intake fields do
// not block setup (e.g. self-pay practices need not provide insurance panels).
type PracticeBasics = {
  practiceName?: string | null;
  specialties?: string[];
  states?: string[];
  licenseStates?: string[];
  zipCode?: string | null;
  bio?: string | null;
};

// One checklist for the form, save response and access gate. Optional intake
// fields must never make an incomplete setup look complete.
export function practiceInformationChecks(profile: PracticeBasics | null | undefined) {
  return [
    { key: 'practiceName', label: 'Practice name', done: !!profile?.practiceName?.trim() },
    { key: 'specialties', label: 'At least one specialty', done: !!profile?.specialties?.some(s => s.trim()) },
    { key: 'licenseStates', label: 'Licensed states', done: !!(profile?.licenseStates?.some(s => s.trim()) || profile?.states?.some(s => s.trim())) },
    { key: 'zipCode', label: 'A five-digit US ZIP code', done: /^\d{5}$/.test(profile?.zipCode?.trim() ?? '') },
    { key: 'bio', label: 'About your practice (bio)', done: !!profile?.bio?.trim() },
  ];
}

export function practiceInformationComplete(profile: PracticeBasics | null | undefined): boolean {
  return practiceInformationChecks(profile).every(check => check.done);
}

// Optional live-truth view attached only under the onboarding_v2 flag. When
// present, display surfaces (checkmarks, "x of 4", %) read LIVE truth from here
// while gating keeps using the sticky `stage`. Undefined = pre-v2 behaviour.
export interface JourneyLiveStep {
  stage: JourneyStage;
  title: string;
  feature: string;
  status: 'complete' | 'attention' | 'current' | 'available' | 'locked';
  live: boolean;
  unlocked: boolean;
  missing: string[];
  cta: string;
  href: string;
}

export interface JourneyInfo {
  active: boolean;
  stage: JourneyStage;
  informationComplete: boolean;
  websiteBuilt: boolean;      // true once the practice website is published
  networkStarted: boolean;    // true once the first referral contact exists
  listingRequested: boolean;  // true once the first directory listing was requested (or is live)
  lockedFeatures: string[];
  // onboarding_v2 only (undefined otherwise):
  liveSteps?: JourneyLiveStep[];
  liveCompletedCount?: number; // live-complete steps (drives "x of 4")
  livePercent?: number;        // round(liveCompletedCount / 4 * 100)
}

// Which tool(s) each stage unlocks once it is completed.
export const JOURNEY_STAGE_FEATURES: Record<JourneyStage, string[]> = {
  1: ['website-builder'],
  2: ['listings'],
  3: ['referrals'],
  4: ['google-visibility', 'reviews'],
  5: [],
};

// Every tool that can be locked by the ladder.
export const JOURNEY_LOCKED_FEATURES = ['website-builder', 'listings', 'referrals', 'google-visibility', 'reviews'];

// The route each lockable feature lives at. Used to decide whether a returnTo
// target is still locked (so we never send a member back to a locked page).
export const JOURNEY_FEATURE_ROUTES: Record<string, string> = {
  'practice-info': '/practice-info',
  'website-builder': '/my-website',
  listings: '/listings',
  referrals: '/referrals',
  'google-visibility': '/get-found-on-google',
  reviews: '/reviews',
};

// One-line "what this tool does" blurb for the locked-page pattern.
export const JOURNEY_FEATURE_BLURB: Record<string, string> = {
  'website-builder': 'Make your practice website and put it live.',
  listings: 'Get listed in the directories patients search.',
  referrals: 'Find and nurture local referral partners.',
  'google-visibility': 'Help patients find you on Google.',
  reviews: 'Collect and showcase patient reviews.',
};

// Tools still locked at a given stage (cumulative).
export function journeyLockedFor(stage: JourneyStage): string[] {
  const locked: string[] = [];
  for (let s = stage; s < JOURNEY_DONE_STAGE; s++) locked.push(...JOURNEY_STAGE_FEATURES[s as JourneyStage]);
  return locked;
}

// The stage a feature unlocks at the END of (i.e. it is locked while stage <= this).
export function journeyStageFor(feature: string): JourneyStage | null {
  for (const s of [1, 2, 3, 4] as JourneyStage[]) {
    if (JOURNEY_STAGE_FEATURES[s].includes(feature)) return s;
  }
  return null;
}

export function buildJourney(
  informationComplete: boolean,
  websitePublished = false,
  listingRequested = false,
  networkStarted = false,
): JourneyInfo {
  let stage: JourneyStage = 1;
  if (informationComplete) stage = 2;
  if (informationComplete && websitePublished) stage = 3;
  if (informationComplete && websitePublished && listingRequested) stage = 4;
  if (informationComplete && websitePublished && listingRequested && networkStarted) stage = 5;
  return {
    active: true,
    stage,
    informationComplete,
    websiteBuilt: informationComplete && websitePublished,
    listingRequested: informationComplete && websitePublished && listingRequested,
    networkStarted: informationComplete && websitePublished && listingRequested && networkStarted,
    lockedFeatures: journeyLockedFor(stage),
  };
}

// Stage at which the whole ladder is complete.
export const JOURNEY_DONE_STAGE: JourneyStage = 5;

// Admin "New Free User" actor preview: the ladder is simulated in this browser
// only (no database change). It starts at stage 1 when the preview is entered and
// moves up when the admin performs the matching action (publish → contact →
// listing request), so the unlock + celebration can be walked end to end.
export type JourneyEvent = 'profile' | 'published' | 'contact' | 'listing';
const JOURNEY_EVENT_STAGE: Record<JourneyEvent, JourneyStage> = { profile: 1, published: 2, listing: 3, contact: 4 };
const PREVIEW_ACTOR_KEY = 'actor_preview';
const PREVIEW_STAGE_KEY = 'actor_preview_journey_stage_v2';
// One object per stage so consumers keyed on the journey object stay stable.
const PREVIEW_JOURNEYS: Record<JourneyStage, JourneyInfo> = {
  1: buildJourney(false),
  2: buildJourney(true),
  3: buildJourney(true, true),
  4: buildJourney(true, true, true),
  5: buildJourney(true, true, true, true),
};

// Builds the live-truth view for a simulated preview stage. Preview has no
// regression, so live === sticky; steps below the stage are complete, the stage
// is current, and later steps are locked. Lets admins exercise the onboarding_v2
// UI (live checkmarks, "x of 4", locked labels) without flipping the server flag.
function previewLiveSteps(stage: JourneyStage): JourneyLiveStep[] {
  const live = [stage >= 2, stage >= 3, stage >= 4, stage >= 5];
  const currentIndex = live.findIndex((v) => !v);
  return JOURNEY_STEPS.map((s, i) => {
    const isLive = live[i];
    const accessible = i === 0 || live.slice(0, i).every(Boolean);
    let status: JourneyLiveStep['status'];
    if (isLive) status = 'complete';
    else if (!accessible) status = 'locked';
    else if (i === currentIndex) status = 'current';
    else status = 'available';
    return {
      stage: s.stage, title: s.title, feature: s.feature, status,
      live: isLive, unlocked: isLive, missing: [], cta: s.cta, href: s.href,
    };
  });
}

export function previewJourneyFor(stage: JourneyStage): JourneyInfo {
  const j = PREVIEW_JOURNEYS[stage];
  if (!j.liveSteps) {
    j.liveSteps = previewLiveSteps(stage);
    j.liveCompletedCount = j.liveSteps.filter((s) => s.live).length;
    j.livePercent = Math.round((j.liveCompletedCount / JOURNEY_TOTAL_STEPS) * 100);
  }
  return j;
}

export function isNewUserPreviewActive(): boolean {
  try {
    return typeof window !== 'undefined' && localStorage.getItem(PREVIEW_ACTOR_KEY) === 'free_new_user';
  } catch {
    return false;
  }
}

export function readPreviewJourneyStage(): JourneyStage {
  try {
    const n = Number(localStorage.getItem(PREVIEW_STAGE_KEY));
    return Number.isInteger(n) && n >= 1 && n <= JOURNEY_DONE_STAGE ? (n as JourneyStage) : 1;
  } catch {
    return 1;
  }
}

// Moves the simulated stage up when the event completes the current step.
export function advancePreviewJourney(event: JourneyEvent): boolean {
  const stage = readPreviewJourneyStage();
  if (stage !== JOURNEY_EVENT_STAGE[event]) return false;
  try {
    localStorage.setItem(PREVIEW_STAGE_KEY, String(stage + 1));
    return true;
  } catch {
    return false;
  }
}

// Back to a brand-new member: stage 1, and the celebration forgets what it showed.
export function resetPreviewJourney(clear = false) {
  try {
    if (clear) localStorage.removeItem(PREVIEW_STAGE_KEY);
    else localStorage.setItem(PREVIEW_STAGE_KEY, '1');
    localStorage.removeItem('journey_stage_seen_v2');
    localStorage.removeItem('journey_mastery_seen');
  } catch {
    /* ignore */
  }
}

export const JOURNEY_FEATURE_LABELS: Record<string, string> = {
  'practice-info': 'Practice Information',
  'website-builder': 'My Website',
  referrals: 'My Referral Network',
  listings: 'Directory Listings',
  'google-visibility': 'Get Found on Google',
  reviews: 'Reviews',
};

export interface JourneyStep {
  stage: JourneyStage;
  title: string;        // what the member has to do
  detail: string;
  href: string;         // the tool where the step is done
  feature: string;      // feature key of that tool
  cta: string;          // button label pointing at that tool
  unlocks: string[];    // feature keys unlocked when the step completes
}

// Four action steps; stage 5 means setup is complete.
export const JOURNEY_STEPS: JourneyStep[] = [
  {
    stage: 1, title: 'Complete your practice information', detail: 'Save your practice name, specialties, licensed states, ZIP code and bio in Practice Information',
    href: '/practice-info', feature: 'practice-info', cta: 'Complete practice information', unlocks: ['website-builder'],
  },
  {
    stage: 2, title: 'Build and publish your website', detail: 'Create the link your directories and referral partners will use',
    href: '/my-website', feature: 'website-builder', cta: 'Publish my website', unlocks: ['listings'],
  },
  {
    stage: 3, title: 'Request your first directory listing', detail: 'Pick a directory and ask us to list you',
    href: '/listings', feature: 'listings', cta: 'Request a listing', unlocks: ['referrals'],
  },
  {
    stage: 4, title: 'Build your referral network', detail: 'Add your first real referral contact — one colleague or clinic is enough',
    href: '/referrals', feature: 'referrals', cta: 'Add a referral contact', unlocks: ['google-visibility', 'reviews'],
  },
];

export const JOURNEY_TOTAL_STEPS = JOURNEY_STEPS.length;

// The action step the member is currently on (null once everything is unlocked).
export function journeyCurrentStep(stage: JourneyStage): JourneyStep | null {
  return JOURNEY_STEPS.find((s) => s.stage === stage) ?? null;
}

// The step that has to be completed before a locked feature opens.
export function journeyStepForFeature(feature: string): JourneyStep | null {
  return JOURNEY_STEPS.find((s) => s.unlocks.includes(feature)) ?? null;
}

// Where to send the member right now for a locked feature: the step that gates
// it, unless that step's tool is itself still locked — then the current step.
export function journeyNextActionFor(feature: string, stage: JourneyStage): JourneyStep {
  const gate = journeyStepForFeature(feature);
  const current = journeyCurrentStep(stage);
  if (gate && current && gate.stage > current.stage) return current;
  return gate ?? current ?? JOURNEY_STEPS[0];
}

// Plain-English unlock condition for a locked tool — the exact condition, not a
// generic message, so the sidebar bubble and the locked panel say the same thing.
export function journeyUnlockHint(feature: string, _stage: JourneyStage): string {
  switch (feature) {
    case 'website-builder':
      return 'Save your practice name, specialties, licensed states, ZIP code and bio in Practice Information to unlock My Website.';
    case 'listings':
      return 'Publish your practice website in My Website to unlock Directory Listings. A saved draft does not complete this step.';
    case 'referrals':
      return 'Request your first directory listing in Directory Listings to unlock My Referral Network.';
    case 'google-visibility':
    case 'reviews':
      return 'Complete the setup path by adding your first real referral contact in My Referral Network. Get Found on Google and Reviews then unlock together.';
    default:
      return 'Locked until you finish the earlier step on your setup path.';
  }
}

// Done-for-you build call with our Client Success Manager.
export const CONCIERGE_BOOKING_URL = 'https://calendar.app.google/2C6CmSNMgJxqVCWVA';

// User-provided statistic. Do not alter or add other numbers.
export const CONCIERGE_STAT_TEXT = 'New users who build it with us got 1 new referral a week within the first 3 months.';
