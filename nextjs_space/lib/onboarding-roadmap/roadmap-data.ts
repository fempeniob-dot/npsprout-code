// Onboarding Roadmap — the step-by-step path we take a beta tester (a PMHNP)
// through, from signup to a marketing engine that produces referrals.
//
// Grounded in the in-app journey + roadmap:
//   - Guided First Run delivers a first win in ~5 minutes.
//   - "The first week is the entire ballgame" — D1–D3 engagement drives D30 retention.
//   - Journey sequence: published website → first referral contact → first listing → Google + Reviews.
//   - Members who build it with us get ~1 new referral a week within the first 3 months.

export type ItemStatus = 'todo' | 'in_progress' | 'done' | 'blocked' | 'na';

export const STATUS_ORDER: ItemStatus[] = ['todo', 'in_progress', 'blocked', 'done', 'na'];

export const STATUS_LABEL: Record<ItemStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  blocked: 'Blocked',
  done: 'Done',
  na: 'N/A',
};

export const STATUS_DOT: Record<ItemStatus, string> = {
  todo: 'bg-neutral-300',
  in_progress: 'bg-amber-500',
  blocked: 'bg-red-500',
  done: 'bg-emerald-500',
  na: 'bg-neutral-400',
};

export interface RoadmapItem {
  id: string;
  title: string;
  detail: string;
  /** Rough time to complete this one item. */
  time?: string;
  /** Where in the app this happens (for the tester to find it). */
  where?: string;
}

export interface RoadmapPhase {
  slug: string;
  name: string;
  icon: string; // lucide icon name
  /** When this phase typically happens in the onboarding timeline. */
  window: string;
  /** Total rough effort for the phase. */
  effort: string;
  goal: string;
  items: RoadmapItem[];
}

// ---------------------------------------------------------------------------
// Headline onboarding timeline (shown at the top of the dashboard)
// ---------------------------------------------------------------------------
export const ONBOARDING_TIMELINE = {
  updated: 'Dec 22, 2026',
  milestones: [
    {
      key: 'first-win',
      label: 'First win',
      time: '~5 minutes',
      detail: 'Guided First Run reads the tester’s goal and hands them one high-impact deliverable (a draft bio, a Google post, real nearby referral partners, or their first Daily Moves).',
    },
    {
      key: 'core-setup',
      label: 'Core setup live',
      time: 'Week 1',
      detail: 'Website published, Google Business Profile claimed, and first referral contact added. The first week is the whole ballgame — D1–D3 activity drives month-1 retention.',
    },
    {
      key: 'channels',
      label: 'All 5 growth channels active',
      time: 'Weeks 2–4',
      detail: 'Website, Google, Psychology Today / directories, Referral network, and Reviews all switched on, plus profiles optimized and a content cadence started.',
    },
    {
      key: 'success',
      label: 'Measurable success',
      time: 'Within 3 months',
      detail: 'Members who build it with us average ~1 new referral a week within their first 3 months. That is the target outcome of onboarding.',
    },
  ],
};

// ---------------------------------------------------------------------------
// The phases
// ---------------------------------------------------------------------------
export const PHASES: RoadmapPhase[] = [
  {
    slug: 'setup',
    name: '0 · Account & Practice Setup',
    icon: 'UserCheck',
    window: 'Day 0',
    effort: '~15–30 min',
    goal: 'Capture the practice once so everything downstream (website, listings, outreach) writes from one source of truth.',
    items: [
      { id: 'setup-signup', title: 'Create account & sign in', detail: 'Email/password or Google sign-in. Confirm the tester can log in and out.', time: '2 min', where: 'Signup / login' },
      { id: 'setup-wizard', title: 'Complete the onboarding wizard', detail: 'Practice name, specialties, ZIP, and the #1 goal (referrals / visibility / patients / brand). This personalizes the whole experience.', time: '3–5 min', where: 'Onboarding wizard' },
      { id: 'setup-firstwin', title: 'Review the First Win deliverable', detail: 'The last onboarding step produces a goal-specific win — make sure the tester actually sees and uses it (copy, edit, or regenerate).', time: '2 min', where: 'Guided First Run' },
      { id: 'setup-practice-info', title: 'Fill Practice Information hub', detail: 'NPI, phone, website, booking link, states, city, specialties, insurance panels, fees, years, bio, tagline, office hours.', time: '10 min', where: 'Home → Practice Information' },
      { id: 'setup-brandkit', title: 'Set up the Brand Kit', detail: 'Upload or AI-generate a logo, pick brand colors, confirm contact details. Used by the website and branded outreach email.', time: '5 min', where: 'Home → Practice Brand Kit' },
      { id: 'setup-booking', title: 'Add the booking / scheduling link', detail: 'Paste the practice’s booking URL so the website and listings can route patients to book.', time: '2 min', where: 'Practice Information' },
    ],
  },
  {
    slug: 'website',
    name: '1 · Website Creation & Launch',
    icon: 'Globe',
    window: 'Week 1',
    effort: '~30–60 min',
    goal: 'Get a professional practice website the tester owns, published and ready to be found.',
    items: [
      { id: 'web-path', title: 'Choose build path: done-for-you or DIY', detail: 'Onboarding asks whether our team builds the site or the tester does it. Confirm the choice and book the build call if done-for-you.', time: '2 min', where: 'Website Builder' },
      { id: 'web-template', title: 'Pick a template', detail: 'All six free + premium templates available. Pick one that fits the practice.', time: '3 min', where: 'Website Builder → Templates' },
      { id: 'web-draft', title: 'Generate the AI-first draft', detail: 'Draft is written from the tester’s answers in their voice — never a blank “Your Name” template.', time: '2 min', where: 'Website Builder' },
      { id: 'web-edit', title: 'Review & edit copy', detail: 'Check the real name, focus areas, and service area. Plain language, benefit-first headlines, no outcome guarantees.', time: '10–20 min', where: 'Website Builder → Edit' },
      { id: 'web-services', title: 'Add service pages (Starter+)', detail: 'Create pages for each service offered. Free plan gets a one-page site; Starter unlocks full multi-page.', time: '10 min', where: 'Website Builder' },
      { id: 'web-booking-embed', title: 'Add booking button / calendar', detail: 'Free sites get a booking button; paid plans can embed a calendar.', time: '3 min', where: 'Website Builder' },
      { id: 'web-checklist', title: 'Complete the launch-readiness checklist', detail: '8-item checklist (5 essentials) that scrolls to each section. Publish unlocks once essentials are done.', time: '5 min', where: 'Website Builder → Launch Review' },
      { id: 'web-publish', title: 'Publish the website', detail: 'One Publish button once essentials pass. This is the first journey milestone.', time: '1 min', where: 'Website Builder → Launch Review' },
      { id: 'web-domain', title: 'Connect a custom domain (optional)', detail: 'Self-serve custom-domain verification. Canonical URL switches to the custom domain when connected.', time: '10 min', where: 'Website settings' },
    ],
  },
  {
    slug: 'google',
    name: '2 · Google Business Profile (Get Found on Google)',
    icon: 'MapPin',
    window: 'Week 1–2',
    effort: '~30–45 min',
    goal: 'Claim and optimize the Google Business Profile so the practice shows in Maps and “near me” search.',
    items: [
      { id: 'gbp-quiz', title: 'Answer the 4-question Google setup', detail: 'Turns answers into a personalized, checkable setup plan with a progress bar and resume-where-you-left-off.', time: '3 min', where: 'Get Found on Google' },
      { id: 'gbp-claim', title: 'Claim or create the Google Business Profile', detail: 'Deep links drop the tester straight into the right Google Business Profile screens.', time: '10 min', where: 'Get Found on Google' },
      { id: 'gbp-description', title: 'Add the AI-drafted business description', detail: 'Done-for-you assist drafts the business description for the tester to paste in.', time: '2 min', where: 'Get Found on Google' },
      { id: 'gbp-verify', title: 'Complete video verification', detail: '45–60 second video-verification script with a shot list is generated for them. (Live Google verification is self-reported today.)', time: '10 min', where: 'Get Found on Google' },
      { id: 'gbp-areas', title: 'Set service areas', detail: 'Service areas are pre-filled from the profile — confirm and save.', time: '3 min', where: 'Get Found on Google' },
      { id: 'gbp-nap', title: 'Confirm NAP consistency', detail: 'Name, address, phone must match the NPI record and the website. Drift monitor flags mismatches.', time: '5 min', where: 'Practice Information / Listings' },
      { id: 'gbp-post', title: 'Publish a first Google post', detail: 'Hand off to the Content Calendar to keep the profile active.', time: '3 min', where: 'Content Calendar' },
    ],
  },
  {
    slug: 'listings-seo',
    name: '3 · Directory Listings & SEO',
    icon: 'Search',
    window: 'Week 2',
    effort: '~20–40 min',
    goal: 'Get listed accurately everywhere patients search, and lay the SEO/AEO/GEO foundation.',
    items: [
      { id: 'seo-audit', title: 'Run the free Google visibility audit', detail: 'Audit from the profile (3/day) checks NPI record, address consistency, website, and referral sources in the ZIP.', time: '2 min', where: 'Listings / Visibility Check' },
      { id: 'seo-intake', title: 'Complete the one-form directory intake', detail: 'Five-minute form. We write the copy pack and enroll every directory in the plan into the team queue.', time: '5 min', where: 'Directory Listings' },
      { id: 'seo-copypack', title: 'Review & approve the copy pack', detail: 'Copy generated from one master profile, sized per directory — edit and approve.', time: '10 min', where: 'Directory Listings' },
      { id: 'seo-enroll', title: 'Enroll plan directories', detail: 'Free: TherapyDen + Mental Health Match. Starter: + Psychology Today, Healthgrades, WebMD/Vitals, Facebook, Therapist.com, GoodTherapy. Pro: + Google, Apple, Bing, Zocdoc.', time: '2 min', where: 'Directory Listings' },
      { id: 'seo-marklive', title: 'Verify listings go live', detail: '“Verified live · date” vs “Marked live by our team.” Weekly check flags listings that disappear.', time: 'ongoing', where: 'Directory Listings tracker' },
      { id: 'seo-onpage', title: 'On-page SEO + schema/FAQ markup', detail: 'Keyword-driven content and automatic schema/FAQ markup. (Content Studio SEO/AEO/GEO engine is planned.)', time: 'ongoing', where: 'Content Studio (planned)' },
    ],
  },
  {
    slug: 'profiles',
    name: '4 · Profile Optimization (Psychology Today + LinkedIn)',
    icon: 'Star',
    window: 'Week 2–3',
    effort: '~30–45 min',
    goal: 'Make every professional profile consistent, keyword-rich, and conversion-focused.',
    items: [
      { id: 'prof-bios', title: 'Generate bios for all platforms', detail: 'AI Bio Generator writes LinkedIn, Psychology Today, Website, and Google Business bios with tone + focus customization.', time: '10 min', where: 'Write My Bio' },
      { id: 'prof-pt-bio', title: 'Optimize the Psychology Today profile', detail: '4-step bio wizard (640/360/360 char limits) + AI headline generator with 10 templates.', time: '15 min', where: 'Psychology Today' },
      { id: 'prof-pt-zip', title: 'Set Psychology Today ZIP rotation', detail: 'V2 3-slot model (1 auto + 2 choosable) with demand scores from CDC PLACES, Census ACS, HRSA HPSA, NPPES.', time: '5 min', where: 'Psychology Today → ZIP Rotation' },
      { id: 'prof-linkedin', title: 'Optimize the LinkedIn profile', detail: 'Paste the generated LinkedIn bio into headline + About. Align services, specialties, and keywords with the website.', time: '15 min', where: 'LinkedIn (external) + Write My Bio' },
      { id: 'prof-consistency', title: 'Confirm cross-profile consistency', detail: 'Same name, photo, specialties, and contact details across Google, PT, LinkedIn, and the website.', time: '5 min', where: 'All profiles' },
    ],
  },
  {
    slug: 'content',
    name: '5 · Content Creation',
    icon: 'FileText',
    window: 'Week 3–4, then ongoing',
    effort: '~20 min setup, then weekly',
    goal: 'Establish a repeatable content cadence that feeds Google, social, and SEO.',
    items: [
      { id: 'content-calendar', title: 'Set up the AI Content Calendar', detail: 'Week/month views, platform color-coding, AI-suggested topics by seasonality and practice focus.', time: '5 min', where: 'Content Calendar' },
      { id: 'content-fillweek', title: 'Run “AI Fill Week”', detail: 'Generates posts for LinkedIn, Facebook, Instagram, and Google Business in one click.', time: '5 min', where: 'Content Calendar' },
      { id: 'content-first-posts', title: 'Publish the first posts', detail: 'Copy-to-clipboard + status management (Draft → Scheduled → Posted). Get the first real posts out.', time: '10 min', where: 'Content Calendar' },
      { id: 'content-cadence', title: 'Lock a weekly cadence', detail: 'Decide a sustainable posting rhythm and let the calendar + reminders keep it going.', time: 'ongoing', where: 'Content Calendar' },
    ],
  },
  {
    slug: 'referrals',
    name: '6 · Referral Network',
    icon: 'Users',
    window: 'Week 2–4, then ongoing',
    effort: '~30 min setup, then weekly',
    goal: 'Build and work a referral pipeline — the highest-value growth channel.',
    items: [
      { id: 'ref-discover', title: 'Discover real referral partners', detail: 'Live NPI Registry + Google scan shows real referral-fit providers near the ZIP with a fit score.', time: '5 min', where: 'Referrals → Discover' },
      { id: 'ref-add3', title: 'Add the first 3 contacts', detail: 'Research shows testers who add 3 contacts in week 1 see referrals within ~60 days.', time: '5 min', where: 'Referrals → Contacts' },
      { id: 'ref-intro', title: 'Send the first intro outreach', detail: 'AI-drafted intro email under the tester’s name with a click-tracked link that marks the contact warm.', time: '10 min', where: 'Referrals → Send' },
      { id: 'ref-card', title: 'Send a handwritten introduction card', detail: 'Real-pen referral mail with a 5-step approve-before-send flow and address check.', time: '10 min', where: 'Card Studio' },
      { id: 'ref-pipeline', title: 'Work the pipeline', detail: 'Move contacts through To Contact → Contacted → Warm → Referring with stage-aware templates.', time: 'ongoing', where: 'Referrals → Pipeline' },
      { id: 'ref-sequences', title: 'Enroll automated follow-up sequences', detail: '4-step sequence: Intro (Day 1), Follow-Up (Day 7), Check-In (Day 14), Value-Add (Day 30).', time: '3 min', where: 'Referrals → Follow-Ups' },
    ],
  },
  {
    slug: 'reviews',
    name: '7 · Reviews & Reputation',
    icon: 'MessageSquare',
    window: 'Week 3+',
    effort: '~15 min setup, then ongoing',
    goal: 'Turn happy patients into Google reviews and catch issues privately first.',
    items: [
      { id: 'rev-setup', title: 'Set up Review Booster', detail: 'Choose the flow: get more Google reviews, reply to a review, or collect private feedback first.', time: '5 min', where: 'Reviews' },
      { id: 'rev-request', title: 'Send review requests', detail: 'Review QR / SMS card to make leaving a Google review one tap for patients.', time: '5 min', where: 'Reviews' },
      { id: 'rev-reply', title: 'Reply to reviews', detail: 'Respond to received reviews to build trust and keep the profile active.', time: 'ongoing', where: 'Reviews' },
      { id: 'rev-private', title: 'Route private feedback', detail: 'Collect private feedback before it becomes a public review — fix issues first.', time: 'ongoing', where: 'Reviews' },
    ],
  },
  {
    slug: 'momentum',
    name: '8 · Momentum & Success',
    icon: 'Flame',
    window: 'Ongoing · Month 1–3',
    effort: 'A few minutes most days',
    goal: 'Keep the loop turning weekly until onboarding becomes a habit that produces referrals.',
    items: [
      { id: 'mom-dailymoves', title: 'Build the Daily Moves habit', detail: 'Core daily habit — one high-impact action at a time, with streaks and variable rewards.', time: 'daily', where: 'Home → Daily Moves' },
      { id: 'mom-channels', title: 'Hit 5 of 5 growth channels active', detail: 'Growth Channels Checklist tracks Website, Google, PT/Listings, Referrals, Reviews — drive it to 5/5.', time: 'milestone', where: 'Home → Growth Channels' },
      { id: 'mom-pulse', title: 'Read the Weekly Practice Pulse', detail: 'Automated Monday digest: streak, moves, points, pipeline, academy progress.', time: 'weekly', where: 'Email + Home' },
      { id: 'mom-attribution', title: 'Log leads & attribution', detail: 'Record which channels drive real patient inquiries so we can double down on what works.', time: 'ongoing', where: 'My Results / Lead Attribution' },
      { id: 'mom-target', title: 'Hit ~1 new referral / week', detail: 'The onboarding success target: members who build it with us average ~1 new referral a week within 3 months.', time: 'by month 3', where: 'My Results' },
    ],
  },
];

export const ALL_ITEMS: RoadmapItem[] = PHASES.flatMap((p) => p.items);
