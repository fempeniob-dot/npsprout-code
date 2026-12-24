/**
 * Things OUR company must complete before the assisted lane can run at full
 * speed. Shown in Admin → Listings Ops → Setup checklist with robust
 * instructions. Completion state lives in AdminConfig key `listings_setup_checklist`.
 */
export interface SetupItem {
  id: string;
  title: string;
  owner: string;
  blocks: string;          // what cannot happen until this is done
  estimate: string;
  steps: string[];
  links?: { label: string; href: string }[];
  autoKey?: 'serper';      // auto-detected from environment
}

export const SETUP_CHECKLIST: SetupItem[] = [
  {
    id: 'serper',
    title: 'Google search API key (Serper) for visibility audits',
    owner: 'Admin',
    blocks: 'Free visibility audits on the public page and inside the app.',
    estimate: '10 min',
    autoKey: 'serper',
    steps: [
      'Create an account at serper.dev (2,500 free searches, then about $1 per 1,000).',
      'Copy the API key from the dashboard and add it as SERPER_API_KEY in the app environment, then redeploy.',
      'Each audit uses about 5–6 searches. Watch the credit balance on serper.dev monthly; set a billing alert.',
      'Policy note: we only read ordinary Google results (the same as a patient searching). We never log into or scrape any directory.',
    ],
    links: [{ label: 'serper.dev dashboard', href: 'https://serper.dev/dashboard' }],
  },
  {
    id: 'gbp_org',
    title: 'Google Business Profile organization (agency) account',
    owner: 'Ops lead',
    blocks: 'Managing NP Google listings as a manager instead of borrowing NP logins.',
    estimate: '1–2 hrs + Google review (days)',
    steps: [
      'Sign in with a company Google Workspace account on the company domain (not a personal Gmail).',
      'Go to business.google.com/agencysignup and register the company as an organization. Use the legal company name and the company website.',
      'Inside the organization, create a business group named “NPC Listings — Assisted”. All NP locations we manage live in this group.',
      'Add each rep who will do listings work as a member of the organization with the “Manager” role — never “Owner” on NP locations.',
      'For each NP: have them (or us, with their consent) create the location under THEIR Google account, then send our organization a manager invitation. The NP remains primary owner.',
      'Optional: request GBP API access (Business Profile APIs) via the Google Cloud console for future automation; approval takes 1–2 weeks.',
    ],
    links: [
      { label: 'Agency sign-up', href: 'https://business.google.com/agencysignup' },
      { label: 'Manage business groups', href: 'https://support.google.com/business/answer/6086355' },
    ],
  },
  {
    id: 'gbp_video_kit',
    title: 'Telehealth video-verification kit (SOP)',
    owner: 'Ops lead',
    blocks: 'Consistent Google verification for home-based telehealth NPs — the main reason this lane exists.',
    estimate: '2 hrs to write, then reuse',
    steps: [
      'Write a one-page NP-facing guide: create the profile as a service-area business, hide the address, choose primary category “Psychiatric nurse practitioner”.',
      'List exactly what the NP shows on camera in under 3 minutes: (1) the exterior/entrance or mailbox with house/unit number, (2) business proof — license, EIN letter, business card or letterhead with the practice name, (3) their workspace with equipment used for care (laptop, telehealth setup).',
      'Tell the NP to record on a phone, in daylight, in one continuous take, and to keep the profile name identical to the name on their documents.',
      'Record for every attempt: verification method offered, days to decision, outcome. If success rate is under 50% after 10 attempts, revisit the kit.',
      'Fallback: when Google offers phone/email/postcard instead, take it. Never use a virtual office address.',
    ],
    links: [{ label: 'Google verification help', href: 'https://support.google.com/business/answer/7107242' }],
  },
  {
    id: 'apple_partner',
    title: 'Apple Business Connect — third-party partner registration',
    owner: 'Ops lead',
    blocks: 'Creating and updating Apple Maps listings on NP behalf without their Apple ID.',
    estimate: '1 hr + Apple review',
    steps: [
      'Sign in to businessconnect.apple.com with a company Apple ID (managed, not personal).',
      'Register the company as a business, then request Business Connect partner (agency) access so NP locations can be delegated to us.',
      'Until partner access is approved, add Apple listings with the NP on a call: they create the place under their Apple ID and add us as a user.',
      'Apple requires a verifiable business phone or documents per location; keep the NP’s practice phone (never ours) on the listing.',
    ],
    links: [{ label: 'Apple Business Connect', href: 'https://businessconnect.apple.com' }],
  },
  {
    id: 'bing_agency',
    title: 'Bing Places agency / partner access',
    owner: 'Ops lead',
    blocks: 'Managing several NP Bing listings from one company account.',
    estimate: '15 min + Microsoft reply',
    steps: [
      'Create a Bing Places account with the company Microsoft account.',
      'Email placesfeedback@microsoft.com from the company domain requesting agency/partner access. Include company name, website, and that you manage healthcare provider listings on their behalf.',
      'Until approved, claim listings one at a time from the company account with NP consent, or import from the NP’s Google Business Profile once it is verified (Bing offers a one-click GBP import).',
    ],
    links: [{ label: 'Bing Places', href: 'https://www.bingplaces.com' }],
  },
  {
    id: 'tos_review',
    title: 'Terms-of-service review for every assisted directory',
    owner: 'Ops lead + counsel',
    blocks: 'Confidence that a rep completing a claim on the NP’s behalf is allowed.',
    estimate: '2 hrs',
    steps: [
      'For Google, Apple, Bing, Healthgrades, WebMD/Vitals, Psychology Today and Zocdoc: read the account terms and note whether third-party/agency management is explicitly allowed, allowed via delegation only, or prohibited.',
      'Where only delegation is allowed (Google, Apple, Bing), we always operate as an added manager — never by logging in as the NP.',
      'Where a directory has no delegation model (Healthgrades, WebMD, Psychology Today), the account must be created with the NP’s own email and phone; we complete forms on a screen-share or with a temporary password the NP rotates afterwards. Psychology Today additionally shows a “Managed by” banner when vendor contact info is used — avoid it.',
      'Record the verdict per directory in the Registry tab notes; pause any directory whose terms prohibit assistance.',
    ],
  },
  {
    id: 'ownership_clause',
    title: 'Ownership & offboarding clause in the Pro terms',
    owner: 'Founder / counsel',
    blocks: 'The “yours to keep” promise on the marketing page being contractually true.',
    estimate: '1 hr',
    steps: [
      'Add to the Pro plan terms: every listing is created in the NP’s name; the company acts only as a manager; on cancellation the company removes its manager access within 5 business days and hands over any credentials it holds.',
      'Write the offboarding SOP: remove company managers from Google/Apple/Bing, share any stored logins once through a secure channel, confirm to the NP by email, log the date in Listings Ops.',
    ],
  },
  {
    id: 'rep_training',
    title: 'Rep onboarding: how to work the queue',
    owner: 'Ops lead',
    blocks: 'Consistent turnaround and status hygiene on assisted requests.',
    estimate: '1 hr',
    steps: [
      'New request → set status “In progress” and assign yourself the same day. The NP sees this immediately.',
      'Open the NP’s copy pack and fields from the request row; paste exactly — do not rewrite the NP’s copy.',
      'Use the NP’s practice phone, website and the tracked booking link shown on the row. Never use company contact details on an NP listing.',
      'If you need something from the NP (a video, a code, a decision) set status “Needs NP action” and write a plain-language note — it appears on their task screen.',
      'When the listing is public, paste the live profile URL and set status “Live”. The NP’s coverage score updates instantly.',
      'Target turnaround: quick directories 2 business days; Google verification depends on Google — update the note weekly.',
    ],
  },
];
