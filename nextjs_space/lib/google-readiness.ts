// ============================================================================
// Google Readiness — content + logic for the "Get Found on Google" journey.
//
// This is the single source of truth for:
//   1. The short questionnaire that runs when a member opens a Google-dependent
//      tool (Reviews, Google Business posts, Website) for the first time.
//   2. The recommendation logic (which setup path fits their situation).
//   3. The plain-English education content (variations, step-by-step, video
//      verification, HIPAA/FTC guardrails, common confusions).
//
// EASY TO EDIT: change copy here and it updates everywhere the journey renders.
// All copy is written for a non-marketer solo/small PMHNP practice and is
// HIPAA-safe (no promises of results) and FTC-safe (no review gating).
// ============================================================================

import { REVIEW_BUTTON, REVIEW_CHAT_HREF, REVIEW_TASKS } from '@/lib/task-links';

export type HasProfile = 'yes' | 'no' | 'unsure';
export type OfficeType = 'home' | 'commercial' | 'telehealth';
export type Verified = 'yes' | 'no' | 'unsure';
export type PrimaryGoal = 'reviews' | 'maps' | 'website' | 'unsure';
export type RecommendedPath = 'create-sab' | 'sab' | 'storefront' | 'fix-visibility';

export interface ReadinessAnswers {
  hasProfile?: HasProfile;
  officeType?: OfficeType;
  addressConcern?: boolean;
  verified?: Verified;
  primaryGoal?: PrimaryGoal;
}

// ---------------------------------------------------------------------------
// Recommendation engine — turns answers into ONE clear path + reason.
// ---------------------------------------------------------------------------
export interface Recommendation {
  path: RecommendedPath;
  title: string;
  summary: string;
  // The ordered blocks (by id) from EDUCATION that matter most for this path.
  focus: string[];
}

export function recommendPath(a: ReadinessAnswers): Recommendation {
  const home = a.officeType === 'home' || a.officeType === 'telehealth';

  // No profile yet → they need to create one, as a Service-Area Business if home/telehealth.
  if (a.hasProfile === 'no' || a.hasProfile === 'unsure') {
    if (home) {
      return {
        path: 'create-sab',
        title: 'Create a Service-Area Business profile',
        summary:
          'You can absolutely be on Google without a public storefront. We’ll set you up as a “Service-Area Business” so you appear in local searches while keeping your home address private.',
        focus: ['variations', 'setup-steps', 'verification', 'guardrails', 'crosssell'],
      };
    }
    return {
      path: 'storefront',
      title: 'Create your Google Business Profile',
      summary:
        'Since patients visit your office, a standard profile that shows your address will help nearby patients find and choose you.',
      focus: ['variations', 'setup-steps', 'verification', 'guardrails', 'crosssell'],
    };
  }

  // Has a profile but home-based and worried about address → make sure it’s a hidden-address SAB.
  if (a.hasProfile === 'yes' && home && (a.addressConcern || a.verified !== 'yes')) {
    return {
      path: 'sab',
      title: 'Switch to a hidden-address Service-Area setup',
      summary:
        'Great — you already have a profile. Let’s make sure it’s set as a Service-Area Business with your home address hidden, and that it’s fully verified so you show up.',
      focus: ['hide-address', 'verification', 'optimize', 'guardrails'],
    };
  }

  // Has a verified profile → focus on getting found + reviews (prominence).
  return {
    path: 'fix-visibility',
    title: 'Get found more and collect reviews the right way',
    summary:
      'Your profile exists — now the wins come from completeness and a steady, compliant flow of reviews and posts. Let’s tune it up.',
    focus: ['optimize', 'guardrails', 'crosssell'],
  };
}

// ---------------------------------------------------------------------------
// The questionnaire (kept to 4 quick taps — mobile-first).
// ---------------------------------------------------------------------------
export interface QuestionOption {
  value: string;
  label: string;
  hint?: string;
}
export interface Question {
  id: keyof ReadinessAnswers;
  prompt: string;
  helper?: string;
  options: QuestionOption[];
}

export const QUESTIONS: Question[] = [
  {
    id: 'hasProfile',
    prompt: 'Have you set up your Google Business Profile yet?',
    helper: 'This is the free listing that makes you show up on Google Search and Maps.',
    options: [
      { value: 'yes', label: 'Yes, I have one' },
      { value: 'no', label: 'No, not yet' },
      { value: 'unsure', label: 'I’m not sure' },
    ],
  },
  {
    id: 'officeType',
    prompt: 'Where do you see patients?',
    helper: 'This decides which kind of Google profile fits you.',
    options: [
      { value: 'home', label: 'From a home office', hint: 'Most common for solo practices' },
      { value: 'commercial', label: 'A commercial/clinic office' },
      { value: 'telehealth', label: 'Telehealth only' },
    ],
  },
  {
    id: 'addressConcern',
    prompt: 'Do you want to keep your home address private?',
    helper: 'Good news: you can be on Google Maps without ever showing your home address.',
    options: [
      { value: 'true', label: 'Yes, keep it private' },
      { value: 'false', label: 'It’s a public office address' },
    ],
  },
  {
    id: 'primaryGoal',
    prompt: 'What do you most want help with first?',
    options: [
      { value: 'maps', label: 'Showing up on Google / Maps' },
      { value: 'reviews', label: 'Getting more reviews' },
      { value: 'website', label: 'A website that helps me get found' },
      { value: 'unsure', label: 'Not sure — guide me' },
    ],
  },
];

// ---------------------------------------------------------------------------
// Common confusions we can clear up fast (the "myth-busters").
// ---------------------------------------------------------------------------
export interface Myth {
  myth: string;
  truth: string;
}

export const COMMON_CONFUSIONS: Myth[] = [
  {
    myth: '“I work from home, so I can’t be on Google Maps.”',
    truth:
      'You can. You set up as a “Service-Area Business” and hide your address — you still appear in local searches, but your home address never shows publicly.',
  },
  {
    myth: '“I have to list my home address for everyone to see.”',
    truth:
      'No. Google needs a real address only to verify you exist. You then toggle off “Show business address to customers,” so it stays private.',
  },
  {
    myth: '“I can use a PO box or a virtual office address.”',
    truth:
      'Don’t — PO boxes and virtual offices get profiles suspended. Use your real address for verification, then hide it.',
  },
  {
    myth: '“I should only ask happy patients for reviews.”',
    truth:
      'That’s “review gating” and the FTC now bans it. Invite feedback the same way from everyone.',
  },
  {
    myth: '“Verification is impossible without a storefront.”',
    truth:
      'Home-based practices now verify with a short video (30–90 sec) showing your work materials and surroundings. We give you a checklist so it passes the first time.',
  },
  {
    myth: '“Google messaging is fine for patient questions.”',
    truth:
      'It’s a privacy risk — it isn’t built for health information. Turn it off, or add an auto-reply asking people not to share health details.',
  },
];

// ---------------------------------------------------------------------------
// Education content blocks (referenced by Recommendation.focus).
// ---------------------------------------------------------------------------
export interface EducationStep {
  title: string;
  body: string;
}
export interface EducationBlock {
  id: string;
  title: string;
  intro?: string;
  steps?: EducationStep[];
  bullets?: string[];
}

export const EDUCATION: Record<string, EducationBlock> = {
  variations: {
    id: 'variations',
    title: 'The two kinds of Google profile (in plain English)',
    intro:
      'Google has two setups. Picking the right one is the single most important decision — and for most home-based PMHNPs the answer is the Service-Area Business.',
    steps: [
      {
        title: 'Storefront profile',
        body: 'For businesses patients physically visit. It shows your address on the map. Use this only if you have a commercial/clinic office you’re comfortable listing publicly.',
      },
      {
        title: 'Service-Area Business (SAB) — best for home offices',
        body: 'For providers who serve an area without a public storefront. When Google asks “Do customers come to your location?” you answer No. You still give Google a real address to verify you, then hide it. You appear in local searches; your home address stays private.',
      },
    ],
  },
  'setup-steps': {
    id: 'setup-steps',
    title: 'Step-by-step setup (compliant)',
    intro: 'Follow these in order. It takes about 20–30 minutes, and you only do it once.',
    steps: [
      { title: '1. Create or claim your profile', body: 'Go to Google Business Profile and start a new profile with your exact practice name.' },
      { title: '2. Choose Service-Area Business', body: 'When asked if customers visit you, answer No (for a home office). Enter your real street address for verification only.' },
      { title: '3. Hide your address', body: 'In the profile, turn OFF “Show business address to customers,” then add the cities, counties, or ZIP codes you serve (up to 20).' },
      { title: '4. Pick the most specific category', body: 'Category is the #1 ranking signal. Choose “Psychiatric Nurse Practitioner” or “Mental Health Service” — not a generic “Doctor.”' },
      { title: '5. Fill the Services menu', body: 'Add each service (medication management, anxiety, depression, telehealth). Almost everyone skips this — it quietly boosts how often you show up.' },
      { title: '6. Complete every field', body: 'Write your 750-character description, add hours, phone, and set attributes (telehealth, accepting new patients, LGBTQ+ friendly).' },
      { title: '7. Add real photos', body: 'Upload authentic photos of you and your space. Google’s system favors original photos over stock images.' },
      { title: '8. Verify (see the video checklist)', body: 'Home-based profiles usually verify by video. Use our checklist so it passes on the first try.' },
    ],
  },
  'hide-address': {
    id: 'hide-address',
    title: 'How to hide your home address',
    intro: 'If your address is showing, this is the fix.',
    steps: [
      { title: 'Edit your profile’s location', body: 'Open your Google Business Profile → Edit profile → Location.' },
      { title: 'Turn off the public address', body: 'Switch off “Show business address to customers.” Your real address stays on file for verification but disappears from public view.' },
      { title: 'Set your service areas', body: 'Add the cities/ZIPs you serve. This is what patients see instead of your address.' },
    ],
  },
  verification: {
    id: 'verification',
    title: 'Video verification checklist (for home offices)',
    intro:
      'No storefront? Google usually asks for a short continuous video (about 30–90 seconds). Talking-only footage fails — you need to SHOW things. Record one smooth clip that includes:',
    bullets: [
      'Your surroundings and a nearby street sign or building number',
      'Proof of your business: branded materials, your license, a utility bill, or an invoice',
      'A specialized item that shows what you do (documentation, equipment, signage)',
      'That you have real access (walking in, unlocking, opening files)',
    ],
  },
  optimize: {
    id: 'optimize',
    title: 'The compliant “tricks” that actually move the needle',
    intro: 'None of these are gimmicks — they’re the levers the expensive tools quietly optimize.',
    bullets: [
      'Use the most specific primary category (biggest ranking signal).',
      'Fill the Services menu completely — most practices leave it empty.',
      'Post a weekly Update (our Content Calendar can generate these for you).',
      'Keep your Name, Address, and Phone identical everywhere online.',
      'Set attributes: telehealth, accepting new patients, LGBTQ+ friendly.',
      'Seed a few Q&As so patients see answers before they ask.',
      'Turn OFF Google messaging (privacy risk) or add a “don’t share health info” auto-reply.',
    ],
  },
  guardrails: {
    id: 'guardrails',
    title: 'The rules that protect you (HIPAA + FTC)',
    intro: 'This is where a healthcare-aware approach matters. These guardrails are built into our tools.',
    bullets: [
      'Invite reviews the SAME way from everyone — never only from happy patients. Selective asking (“review gating”) is banned by the FTC.',
      'Generally don’t solicit reviews from current patients (confidentiality + power dynamics).',
      'Never confirm someone is your patient — even in a reply. Use generic, templated responses.',
      'Never offer a reward for a positive review specifically.',
      'Respond to negative reviews professionally; don’t try to suppress them.',
    ],
  },
  crosssell: {
    id: 'crosssell',
    title: 'How the rest of your toolkit helps',
    intro: 'Getting found on Google works best alongside two things you already have here.',
    steps: [
      {
        title: 'A location-focused website',
        body: 'A website that names the areas you serve boosts your Google ranking (“prominence”). Webster can make one with you in My Website.',
      },
      {
        title: 'A steady, compliant review flow',
        body: 'A verified profile needs fresh reviews and posts. Ask every patient for a review the same way, and Sprout can walk you through it.',
      },
    ],
  },
};

export function blocksForPath(rec: Recommendation): EducationBlock[] {
  return rec.focus.map((id) => EDUCATION[id]).filter(Boolean);
}

// ============================================================================
// GUIDED SETUP TRACKER — turns each recommended path into an ordered,
// checkable, one-step-at-a-time process (Phase 1 + Phase 2).
//
// Each step is a single win-framed action with a plain-English instruction,
// an optional deep link (into Google or an internal tool), and an optional
// "assist" that does the work for the member (description drafting, a video
// verification script, or pre-filled service areas).
// ============================================================================

export type StepAssist = 'service-areas' | 'description' | 'video-script';

export interface SetupStep {
  id: string;
  title: string;        // the win, in plain language
  what: string;         // the single concrete instruction
  detail?: string[];    // optional short bullets (kept tight)
  estMin?: number;      // rough time estimate
  cta?: {
    label: string;
    href: string;
    external?: boolean; // true = opens Google in a new tab
    handoff?: boolean;  // true = internal tool hand-off
  };
  assist?: StepAssist;  // done-for-you helper rendered inline
}

// Master library of steps, keyed by id. Paths pick an ordered subset.
export const SETUP_STEPS: Record<string, SetupStep> = {
  'choose-type': {
    id: 'choose-type',
    title: 'Pick the right kind of profile',
    what: 'Start a new Google Business Profile and choose the setup that fits how you see patients.',
    detail: [
      'Home office or telehealth → choose Service-Area Business, and answer "No" when Google asks if patients come to you.',
      'Commercial/clinic office → a standard profile that shows your address is fine.',
    ],
    estMin: 3,
    cta: { label: 'Open Google Business Profile', href: 'https://business.google.com/create', external: true },
  },
  'create-claim': {
    id: 'create-claim',
    title: 'Create or claim your profile',
    what: 'Enter your exact practice name and business category to start the profile.',
    detail: [
      'Use your real practice name — the same one you use everywhere else.',
      'If a profile already exists for your name, claim it instead of making a duplicate.',
    ],
    estMin: 4,
    cta: { label: 'Open Google Business Profile', href: 'https://business.google.com/create', external: true },
  },
  'hide-address': {
    id: 'hide-address',
    title: 'Hide your home address & set your service areas',
    what: 'Turn off "Show business address to customers," then list the areas you serve instead.',
    detail: [
      'Your real address stays on file for verification only — it disappears from public view.',
      'Add the cities, counties, or ZIPs you serve (up to 20). We pre-filled yours below.',
    ],
    estMin: 5,
    assist: 'service-areas',
    cta: { label: 'Open address settings', href: 'https://business.google.com/edit', external: true },
  },
  'category-services': {
    id: 'category-services',
    title: 'Choose your category & fill the Services menu',
    what: 'Set the most specific primary category, then add each service you offer.',
    detail: [
      'Category is the #1 ranking signal — pick "Psychiatric Nurse Practitioner" or "Mental Health Service", not a generic "Doctor."',
      'Add services like medication management, anxiety, depression, telehealth. Almost everyone skips this — it quietly boosts how often you show up.',
    ],
    estMin: 6,
  },
  'description': {
    id: 'description',
    title: 'Write your business description',
    what: 'Add a 750-character description that tells patients who you help and how.',
    detail: ['We\'ll draft one from your profile — review it, tweak anything, and paste it into Google.'],
    estMin: 4,
    assist: 'description',
  },
  'photos': {
    id: 'photos',
    title: 'Add a few real photos',
    what: 'Upload authentic photos of you and your space — Google favors originals over stock images.',
    detail: ['A friendly headshot and a tidy shot of your office or workspace is plenty to start.'],
    estMin: 3,
  },
  'verify': {
    id: 'verify',
    title: 'Pass video verification',
    what: 'Record one short, continuous video so Google can confirm your practice is real.',
    detail: [
      'Home-based profiles usually verify by a 30–90 second video — talking-only clips fail, so you need to SHOW things.',
      'Use the script and shot list below so it passes on the first try.',
    ],
    estMin: 8,
    assist: 'video-script',
  },
  'weekly-post': {
    id: 'weekly-post',
    title: 'Post your first weekly update',
    what: 'A fresh weekly post tells Google your profile is active — which helps you rank.',
    detail: ['Your Content Calendar can generate these for you in a couple of taps.'],
    estMin: 3,
    cta: { label: 'Open Content Calendar', href: '/content-calendar', handoff: true },
  },
  'reviews': {
    id: 'reviews',
    title: REVIEW_TASKS.review_request.title,
    what: REVIEW_TASKS.review_request.why,
    detail: [REVIEW_TASKS.review_request.text],
    estMin: 4,
    cta: { label: REVIEW_BUTTON, href: REVIEW_CHAT_HREF, handoff: true },
  },
};

// Which steps (in order) make up each recommended path.
const PATH_STEP_IDS: Record<RecommendedPath, string[]> = {
  'create-sab': ['choose-type', 'create-claim', 'hide-address', 'category-services', 'description', 'photos', 'verify', 'weekly-post', 'reviews'],
  'storefront': ['choose-type', 'create-claim', 'category-services', 'description', 'photos', 'verify', 'weekly-post', 'reviews'],
  'sab': ['hide-address', 'verify', 'category-services', 'description', 'weekly-post', 'reviews'],
  'fix-visibility': ['category-services', 'description', 'photos', 'weekly-post', 'reviews'],
};

export function stepsForPath(path: RecommendedPath): SetupStep[] {
  return (PATH_STEP_IDS[path] || []).map((id) => SETUP_STEPS[id]).filter(Boolean);
}
