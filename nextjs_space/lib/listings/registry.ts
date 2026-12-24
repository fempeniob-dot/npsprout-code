/**
 * Publisher registry — the single source of truth for every directory the
 * Listings Engine knows about. Adding a directory is adding a row here;
 * pausing one is an admin toggle (AdminConfig key `listings_paused`).
 *
 * lane:
 *   self      — the NP does it in a few minutes with pre-filled copy buttons
 *   assisted  — hard/high-friction; our team does it from the same task screen (Pro)
 *   both      — self-serve on Starter, "have us do it" on Pro
 * minPlan: the lowest plan that can OPEN the task screen for this publisher.
 */

export type Plan = 'free' | 'starter' | 'pro';
export type Lane = 'self' | 'assisted' | 'both';
export type Tier = 'A' | 'B' | 'C';

/**
 * How the member ends up owning the directory account:
 *   email          — we register with the member's designated @npcollaborator.io address and can
 *                    hand the login + password straight over (most directories).
 *   agency_transfer — the platform is claimed through an agency/partner relationship (Google
 *                    Business Profile, Apple, Bing). There is no password to hand over; ownership
 *                    moves by inviting the member as the owner inside the platform itself.
 *   self_serve     — the member created or must create the account in their own name; we assist only.
 */
export type AccountModel = 'email' | 'agency_transfer' | 'self_serve';

export interface PublisherField {
  /** Key inside the copy pack (see copy-pack.ts) or a profile field. */
  source: string;
  label: string;
  limit?: number;
  hint?: string;
}

export interface Publisher {
  slug: string;
  name: string;
  short?: string;
  tier: Tier;
  wave: 1 | 2;
  lane: Lane;
  minPlan: Plan;
  /** Where the NP (or our rep) goes to create / claim the listing. */
  claimUrl: string;
  claimLabel: string;
  /** Domains we look for in Google results during an audit. */
  domains: string[];
  cost: string;
  estMinutes: number;
  /** 1–10 relative patient-traffic weight for the visibility score. */
  trafficWeight: number;
  telehealthOk: boolean;
  /** Why this one matters, in the NP's language. */
  why: string;
  /** Step-by-step SOP shown on the task screen. */
  steps: string[];
  /** Fields, in the order they appear on the publisher's form. */
  fields: PublisherField[];
  /** Whether the publisher accepts a website / booking link (for tracked links). */
  acceptsLink: boolean;
  tosNote?: string;
  /** Shown when this publisher is hard for telehealth practices. */
  caution?: string;
  /** How ownership reaches the member. Defaults to 'email' (we register with their designated address). */
  accountModel?: AccountModel;
}

export const PLAN_RANK: Record<Plan, number> = { free: 0, starter: 1, pro: 2 };

export const PUBLISHERS: Publisher[] = [
  {
    slug: 'google',
    name: 'Google Business Profile',
    short: 'Google',
    tier: 'A', wave: 1, lane: 'assisted', minPlan: 'pro',
    claimUrl: 'https://business.google.com/create',
    accountModel: 'agency_transfer',
    claimLabel: 'Open Google Business Profile',
    domains: ['google.com/maps', 'g.co', 'business.site'],
    cost: 'Free', estMinutes: 45, trafficWeight: 10, telehealthOk: true,
    why: 'The single largest source of "psychiatric nurse practitioner near me" searches. A verified profile puts you on the map pack above every directory.',
    caution: 'Verification for telehealth practices with no public address is genuinely hard (video verification of a home office, hidden address, service-area setup). This is why we handle it for Pro members.',
    steps: [
      'Sign in with the practice Google account (not a personal one).',
      'Create the business as a service-area business with the address hidden.',
      'Choose primary category "Psychiatric nurse practitioner" (fallback: "Mental health service").',
      'Paste the description, hours, phone and the tracked booking link below.',
      'Complete video verification: show the exterior/entrance, signage or business documents, and your workspace. Keep the recording under 3 minutes.',
      'Once verified, add the headshot, a logo, and enable messaging.',
    ],
    fields: [
      { source: 'profile.practiceName', label: 'Business name' },
      { source: 'pack.description750', label: 'Business description', limit: 750 },
      { source: 'profile.phone', label: 'Phone' },
      { source: 'link', label: 'Website / appointment link' },
      { source: 'pack.serviceList', label: 'Services (add one per line)' },
    ],
    acceptsLink: true,
  },
  {
    slug: 'psychologytoday',
    name: 'Psychology Today',
    tier: 'C', wave: 1, lane: 'both', minPlan: 'starter',
    claimUrl: 'https://www.psychologytoday.com/us/therapists/join',
    claimLabel: 'Open Psychology Today',
    domains: ['psychologytoday.com'],
    cost: '$29.95/mo, paid to Psychology Today (optional)', estMinutes: 25, trafficWeight: 9, telehealthOk: true,
    why: 'Still the largest therapist and prescriber directory. Worth listing on for most PMHNPs, but keep it in your own name and your own contact info so the profile is yours.',
    steps: [
      'Create the account with your own email — never a vendor address — so the profile stays yours.',
      'Choose "Psychiatric Nurse Practitioner" and verify your license.',
      'Paste the three narrative boxes below (each sized to the exact limit).',
      'Set specialties and issues from the list below; set insurance from your panels.',
      'Set your two listing areas (ZIPs) — the Psychology Today tool in this hub rotates these for you.',
      'Upload the headshot; add the 30-second video if you have one.',
    ],
    fields: [
      { source: 'pack.tagline', label: 'Headline / tagline', limit: 60 },
      { source: 'pack.whatIHelp640', label: 'What can I help with?', limit: 640 },
      { source: 'pack.approach360', label: "What's my approach?", limit: 360 },
      { source: 'pack.aboutMe360', label: 'About me', limit: 360 },
      { source: 'pack.specialtyTags', label: 'Specialties & issues' },
      { source: 'profile.insurancePanels', label: 'Insurance accepted' },
      { source: 'link', label: 'Website' },
    ],
    acceptsLink: true,
    tosNote: 'Profile must be in the provider\'s name. Own contact info avoids the "Managed by" banner.',
  },
  {
    slug: 'healthgrades',
    name: 'Healthgrades',
    tier: 'B', wave: 1, lane: 'both', minPlan: 'starter',
    claimUrl: 'https://www.healthgrades.com/provider-claim',
    claimLabel: 'Claim my Healthgrades profile',
    domains: ['healthgrades.com', 'sharecare.com', 'healthline.com/findcare'],
    cost: 'Free', estMinutes: 20, trafficWeight: 8, telehealthOk: true,
    why: 'Your profile already exists here from your NPI record. Claiming it fixes wrong data and syndicates to Sharecare and Healthline FindCare automatically.',
    steps: [
      'Search for yourself by name + state; your NPI-generated profile should appear.',
      'Click "Claim this profile" and verify with your state license number.',
      'Correct the practice name, phone, and telehealth availability.',
      'Paste the "About" text and select conditions treated from the list below.',
      'Add the tracked appointment link and your headshot.',
    ],
    fields: [
      { source: 'pack.about500', label: 'About', limit: 500 },
      { source: 'pack.conditionTags', label: 'Conditions treated' },
      { source: 'profile.insurancePanels', label: 'Insurance accepted' },
      { source: 'profile.phone', label: 'Appointment phone' },
      { source: 'link', label: 'Appointment link' },
    ],
    acceptsLink: true,
  },
  {
    slug: 'webmd',
    name: 'WebMD Care & Vitals',
    short: 'WebMD / Vitals',
    tier: 'B', wave: 1, lane: 'both', minPlan: 'starter',
    claimUrl: 'https://doctor.webmd.com/claim-profile',
    claimLabel: 'Claim on WebMD Care',
    domains: ['doctor.webmd.com', 'webmd.com', 'vitals.com'],
    cost: 'Free', estMinutes: 20, trafficWeight: 6, telehealthOk: true,
    why: 'One claim covers both WebMD Care and Vitals. High-intent patients checking credentials and reviews.',
    caution: 'The claim backend can be slow or glitchy. If it fails twice, mark "needs help" and we will take it from here.',
    steps: [
      'Search by your name and NPI; select the matching profile.',
      'Claim and verify (email + NPI).',
      'Update practice details, telehealth flag, and insurance.',
      'Paste the bio and add the tracked link.',
    ],
    fields: [
      { source: 'pack.about500', label: 'Biography', limit: 500 },
      { source: 'pack.conditionTags', label: 'Conditions & procedures' },
      { source: 'profile.insurancePanels', label: 'Insurance' },
      { source: 'link', label: 'Website' },
    ],
    acceptsLink: true,
  },
  {
    slug: 'apple',
    name: 'Apple Business Connect',
    short: 'Apple Maps',
    tier: 'A', wave: 1, lane: 'assisted', minPlan: 'pro',
    claimUrl: 'https://businessconnect.apple.com/',
    accountModel: 'agency_transfer',
    claimLabel: 'Open Apple Business Connect',
    domains: ['maps.apple.com'],
    cost: 'Free', estMinutes: 20, trafficWeight: 5, telehealthOk: true,
    why: 'Every iPhone Maps and Siri search. Takes ten minutes once the Google profile exists.',
    steps: [
      'Sign in with an Apple ID tied to the practice email.',
      'Add the business; mirror the Google name, category, phone and hours exactly.',
      'Verify (phone or document).',
      'Add the description, headshot/logo and the tracked link.',
    ],
    fields: [
      { source: 'profile.practiceName', label: 'Business name' },
      { source: 'pack.description750', label: 'Description', limit: 500 },
      { source: 'profile.phone', label: 'Phone' },
      { source: 'link', label: 'Website' },
    ],
    acceptsLink: true,
  },
  {
    slug: 'bing',
    name: 'Bing Places',
    tier: 'A', wave: 1, lane: 'assisted', minPlan: 'pro',
    claimUrl: 'https://www.bingplaces.com/',
    accountModel: 'agency_transfer',
    claimLabel: 'Open Bing Places',
    domains: ['bing.com/maps'],
    cost: 'Free', estMinutes: 10, trafficWeight: 3, telehealthOk: true,
    why: 'Powers Bing, Yahoo, DuckDuckGo maps and every Windows desktop search. Can import straight from Google once that is verified.',
    steps: [
      'Choose "Import from Google Business Profile" once Google is verified.',
      'Confirm details and verify (phone or email).',
    ],
    fields: [
      { source: 'profile.practiceName', label: 'Business name' },
      { source: 'pack.description750', label: 'Description', limit: 750 },
      { source: 'link', label: 'Website' },
    ],
    acceptsLink: true,
  },
  {
    slug: 'facebook',
    name: 'Facebook Page',
    tier: 'A', wave: 1, lane: 'self', minPlan: 'starter',
    claimUrl: 'https://www.facebook.com/pages/create',
    claimLabel: 'Create a Facebook Page',
    domains: ['facebook.com'],
    cost: 'Free', estMinutes: 15, trafficWeight: 4, telehealthOk: true,
    why: 'Patients look you up here before they call. A basic page with hours, a photo and your booking link is enough — no posting required.',
    steps: [
      'Create a Page (not a personal profile) named after the practice.',
      'Category: "Mental health service" or "Psychiatrist" (closest available).',
      'Paste the short description and add the booking link as the action button.',
      'Upload the headshot as the profile photo.',
    ],
    fields: [
      { source: 'profile.practiceName', label: 'Page name' },
      { source: 'pack.short150', label: 'Short description', limit: 255 },
      { source: 'pack.description750', label: 'About', limit: 750 },
      { source: 'link', label: 'Website / Book Now button' },
    ],
    acceptsLink: true,
  },
  {
    slug: 'therapyden',
    name: 'TherapyDen',
    tier: 'C', wave: 1, lane: 'self', minPlan: 'free',
    claimUrl: 'https://www.therapyden.com/join',
    claimLabel: 'Join TherapyDen',
    domains: ['therapyden.com'],
    cost: 'Free tier available', estMinutes: 12, trafficWeight: 4, telehealthOk: true,
    why: 'Free, inclusive directory with a telehealth filter and a growing PMHNP section. One of the easiest wins on the list.',
    steps: [
      'Sign up as a provider with your own email.',
      'Select "Psychiatric Nurse Practitioner"; verify license.',
      'Paste the bio and tagline; pick specialties and insurance.',
      'Add the tracked link and headshot; publish.',
    ],
    fields: [
      { source: 'pack.tagline', label: 'Tagline', limit: 80 },
      { source: 'pack.about500', label: 'About', limit: 500 },
      { source: 'pack.specialtyTags', label: 'Specialties' },
      { source: 'profile.insurancePanels', label: 'Insurance' },
      { source: 'link', label: 'Website' },
    ],
    acceptsLink: true,
  },
  {
    slug: 'mhmatch',
    name: 'Mental Health Match',
    tier: 'C', wave: 1, lane: 'self', minPlan: 'free',
    claimUrl: 'https://mentalhealthmatch.com/join',
    claimLabel: 'Join Mental Health Match',
    domains: ['mentalhealthmatch.com'],
    cost: 'Free basic listing', estMinutes: 12, trafficWeight: 3, telehealthOk: true,
    why: 'Matches patients to providers by need rather than by name. Free basic listing; quick to set up.',
    steps: [
      'Create a provider account with your own email.',
      'Complete the matching questionnaire using the specialty list below.',
      'Paste the bio; add insurance and the tracked link.',
    ],
    fields: [
      { source: 'pack.about500', label: 'About', limit: 500 },
      { source: 'pack.specialtyTags', label: 'Specialties' },
      { source: 'profile.insurancePanels', label: 'Insurance' },
      { source: 'link', label: 'Website' },
    ],
    acceptsLink: true,
  },
  {
    slug: 'therapistcom',
    name: 'Therapist.com',
    tier: 'C', wave: 1, lane: 'self', minPlan: 'starter',
    claimUrl: 'https://therapist.com/join/',
    claimLabel: 'Open Therapist.com',
    domains: ['therapist.com'],
    cost: 'Free tier available', estMinutes: 12, trafficWeight: 3, telehealthOk: true,
    why: 'Newer directory with strong SEO for city + condition searches. Low effort.',
    steps: [
      'Create a provider account with your own email.',
      'Choose your credential and verify.',
      'Paste bio, specialties, insurance and the tracked link.',
    ],
    fields: [
      { source: 'pack.tagline', label: 'Headline', limit: 80 },
      { source: 'pack.about500', label: 'About', limit: 500 },
      { source: 'pack.specialtyTags', label: 'Specialties' },
      { source: 'link', label: 'Website' },
    ],
    acceptsLink: true,
  },
  {
    slug: 'zocdoc',
    name: 'Zocdoc',
    tier: 'B', wave: 2, lane: 'assisted', minPlan: 'pro',
    claimUrl: 'https://www.zocdoc.com/join',
    claimLabel: 'Open Zocdoc for providers',
    domains: ['zocdoc.com'],
    cost: 'Paid per new-patient booking (you pay Zocdoc)', estMinutes: 30, trafficWeight: 6, telehealthOk: true,
    why: 'Real bookings, not just visibility — but you pay per new patient. Worth it once your calendar has gaps to fill; we set it up on request.',
    steps: [
      'Confirm you want pay-per-booking before we start.',
      'We complete the provider application with your credentials and calendar preferences.',
      'You approve the profile before it goes live.',
    ],
    fields: [
      { source: 'pack.about500', label: 'Professional statement', limit: 500 },
      { source: 'pack.conditionTags', label: 'Conditions' },
      { source: 'profile.insurancePanels', label: 'Insurance' },
    ],
    acceptsLink: false,
  },
  {
    slug: 'goodtherapy',
    name: 'GoodTherapy',
    tier: 'C', wave: 2, lane: 'self', minPlan: 'starter',
    claimUrl: 'https://www.goodtherapy.org/join.html',
    claimLabel: 'Open GoodTherapy',
    domains: ['goodtherapy.org'],
    cost: 'Paid membership (you pay GoodTherapy)', estMinutes: 20, trafficWeight: 3, telehealthOk: true,
    why: 'Established directory with an ethics-forward audience. Optional; add once the free ones are live.',
    steps: ['Create a membership account with your own email.', 'Paste bio, specialties, insurance and link.'],
    fields: [
      { source: 'pack.about500', label: 'About', limit: 500 },
      { source: 'pack.specialtyTags', label: 'Specialties' },
      { source: 'link', label: 'Website' },
    ],
    acceptsLink: true,
  },
];

export const PUBLISHER_BY_SLUG: Record<string, Publisher> = Object.fromEntries(PUBLISHERS.map((p) => [p.slug, p]));

/** How the member ends up owning this directory account. Defaults to the email/designated-address model. */
export function accountModelFor(slug: string): AccountModel {
  return PUBLISHER_BY_SLUG[slug]?.accountModel ?? 'email';
}

export function getPublisher(slug: string): Publisher | undefined {
  return PUBLISHER_BY_SLUG[slug];
}

/** Can this plan open the task screen for this publisher (self-serve)? */
export function canSelfServe(plan: Plan, pub: Publisher): boolean {
  // Software guides and copy are available to every plan; managed assistance stays separate.
  return true;
}

/** Can this plan request that our team does it? */
export function canRequestAssist(plan: Plan, pub: Publisher): boolean {
  if (pub.lane === 'self') return false;
  return plan === 'pro';
}

export function normalizePlan(plan?: string | null): Plan {
  return plan === 'pro' || plan === 'starter' ? plan : 'free';
}

export const PLAN_LABELS: Record<Plan, string> = { free: 'Free', starter: 'Starter', pro: 'Pro' };

/** What each plan gets — used on the marketing page, the tool page and Settings. */
export const LISTINGS_PLAN_SUMMARY: Record<Plan, { headline: string; items: string[] }> = {
  free: {
    headline: 'See where you stand, get your first two listings',
    items: [
      'Google visibility audit — which directories already show you, which don\'t',
      'One five-minute form; we write your profile copy from it',
      'Two free directories set up for you (TherapyDen, Mental Health Match)',
      'Your full directory checklist with why each one matters',
    ],
  },
  starter: {
    headline: 'Listed on every self-serve directory — we do the typing',
    items: [
      'Everything in Free',
      'Psychology Today, Healthgrades, WebMD/Vitals, Facebook, Therapist.com and GoodTherapy written and set up for you from your one form',
      'Tracked booking links so you see which directory sends patients',
      'Unlimited updates — change your form, we update every listing',
    ],
  },
  pro: {
    headline: 'Everything, including Google — verified for telehealth',
    items: [
      'Everything in Starter',
      'Google Business Profile created and verified for you — including telehealth video verification',
      'Apple Maps, Bing and Zocdoc set up for you',
      'Priority queue and a named specialist for anything a directory pushes back on',
      'Every account created in your name — yours to keep if you ever leave',
    ],
  },
};
