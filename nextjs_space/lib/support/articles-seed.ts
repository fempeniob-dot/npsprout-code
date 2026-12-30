/**
 * Starter knowledge base for Ava (member helper). Seeded with upsert-by-slug, so
 * admin edits in Admin Hub → Support → Knowledge base are never overwritten
 * (the seed only creates missing articles).
 */
export type SupportCategory =
  | 'getting-started'
  | 'website'
  | 'listings'
  | 'referrals'
  | 'outreach'
  | 'academy'
  | 'billing'
  | 'account'
  | 'troubleshooting';

export const SUPPORT_CATEGORIES: { id: SupportCategory; label: string }[] = [
  { id: 'getting-started', label: 'Getting started' },
  { id: 'website', label: 'Website' },
  { id: 'listings', label: 'Directory listings' },
  { id: 'referrals', label: 'Referrals' },
  { id: 'outreach', label: 'Email outreach' },
  { id: 'academy', label: 'Growth Academy' },
  { id: 'billing', label: 'Plans & billing' },
  { id: 'account', label: 'Account' },
  { id: 'troubleshooting', label: 'Troubleshooting' },
];

export interface SeedArticle {
  slug: string;
  title: string;
  category: SupportCategory;
  body: string;
  keywords: string[];
  relatedPath?: string;
  audience?: 'all' | 'free' | 'starter' | 'pro';
}

export const SUPPORT_ARTICLES_SEED: SeedArticle[] = [
  {
    slug: 'what-is-np-collaborator',
    title: 'What NP Collaborator does',
    category: 'getting-started',
    keywords: ['overview', 'what is', 'how does it work', 'platform', 'pillars'],
    relatedPath: '/dashboard',
    body: `NP Collaborator helps psychiatric nurse practitioners fill a private or telehealth practice without paid ads. It has four parts: a practice website that goes live in minutes, directory listings set up in your name, a referral network with ready-to-send introductions and follow-ups, and the free Growth Academy. Your Home page shows the next best step for your practice at any time.`,
  },
  {
    slug: 'where-to-start',
    title: 'Where to start as a new member',
    category: 'getting-started',
    keywords: ['start', 'first step', 'new', 'onboarding', 'setup', 'begin', 'checklist'],
    relatedPath: '/dashboard',
    body: `Start with your website: open My Website and either build it yourself (about 10 minutes) or choose the done-for-you option. Once the site is live, Directory Listings and Referrals unlock automatically. The Home page keeps a short checklist and shows the next step, so you never have to guess what to do next. A 15-minute daily plan is on the Home page too.`,
  },
  {
    slug: 'app-tour',
    title: 'Replaying the guided tour',
    category: 'getting-started',
    keywords: ['tour', 'guide', 'walkthrough', 'coach', 'replay', 'tutorial'],
    relatedPath: '/dashboard',
    body: `Most pages have a short guided tour the first time you open them. To see one again, look for the "Show me around" or tour button near the page title, or ask the coach on the Home page. The tour never changes your data.`,
  },
  {
    slug: 'build-website',
    title: 'Building your practice website',
    category: 'website',
    keywords: ['website', 'site', 'builder', 'build', 'create site', 'pages', 'template', 'ai editor'],
    relatedPath: '/my-website',
    body: `Open My Website. If you have no website yet, pick a look, answer a few short questions and Webster makes your first draft from your saved practice information. To change something, tell Webster in your own words, or circle the part of the page you mean. You can undo a change or go back under Earlier versions. Changes stay in your draft until you choose Put it live and say yes.`,
  },
  {
    slug: 'custom-domain',
    title: 'Using your own domain for the website',
    category: 'website',
    keywords: ['domain', 'url', 'address', 'custom domain', 'dns', 'www', 'my own website address'],
    relatedPath: '/my-website/settings',
    audience: 'all',
    body: `Every website gets a free address on our domain. On the Starter and Pro plans you can connect a domain you already own: open My Website, choose Website settings in the page menu, enter the domain and add the two records shown at the company where you bought it. We check the records every hour, and our team does the last step. You cannot buy a domain here yet. If nothing has changed after a day, ask a teammate and we will check the records with you.`,
  },
  {
    slug: 'website-not-updating',
    title: 'My website changes are not showing',
    category: 'troubleshooting',
    keywords: ['not updating', 'changes not showing', 'old version', 'cache', 'publish', 'still shows'],
    relatedPath: '/my-website',
    body: `Changes stay in your draft until you choose Put it live in My Website and say yes. After that, refresh the live page (on a phone, close and reopen the tab). If it still shows the old version after a few minutes, open the site in a private window — browsers sometimes keep an old copy. If the problem continues, tell us the page and what you changed and we will look.`,
  },
  {
    slug: 'booking-link',
    title: 'Booking links and tracked bookings',
    category: 'website',
    keywords: ['booking', 'book', 'appointment', 'calendar', 'tracked link', 'scheduling', 'calendly'],
    relatedPath: '/my-website/settings',
    body: `Add your booking page (for example your EHR patient portal or a scheduling tool) under Booking link in Website settings. It is saved in your draft, so put your website live to show it to visitors. On Starter and Pro, each directory listing gets its own tracked booking link, so My Results can show which directory actually sends patients.`,
  },
  {
    slug: 'directory-listings-how',
    title: 'How directory listings work',
    category: 'listings',
    keywords: ['directory', 'listings', 'psychology today', 'healthgrades', 'zocdoc', 'therapyden', 'set up for me', 'profile'],
    relatedPath: '/listings',
    body: `Open Directory Listings. Fill in the profile form once; we write the profile copy for every directory from it. Choose the directories you want, and our team creates the profiles in your name. Free includes two directories (TherapyDen and Mental Health Match). Starter covers eight (adds Psychology Today, Healthgrades, WebMD & Vitals, Facebook, Therapist.com, GoodTherapy). Pro covers twelve (adds Google Business Profile, Apple Maps, Bing and Zocdoc). Each listing shows a status: Requested, In progress, Needs you, Live.`,
  },
  {
    slug: 'listing-needs-you',
    title: 'A listing says "Needs you" — what to do',
    category: 'listings',
    keywords: ['needs you', 'verify', 'verification', 'code', 'action required', 'waiting on me', 'confirm email'],
    relatedPath: '/listings',
    body: `Some directories send a verification code or link that only you can approve, or need a document (licence, NPI, photo). Open the listing in Directory Listings and read the note from your specialist; it says exactly what is needed. When we set up a directory login for you, the Directory login card shows the sign-up email and any codes that arrive, so you rarely need to check another inbox.`,
  },
  {
    slug: 'listing-timeline',
    title: 'How long directory setup takes',
    category: 'listings',
    keywords: ['how long', 'timeline', 'when', 'status', 'in progress', 'eta', 'still waiting'],
    relatedPath: '/listings',
    body: `Most directories are live within 2–5 business days after you submit the profile form. Psychology Today and Zocdoc can take longer because they verify credentials themselves. The listing status updates as the specialist works, and you get a message when it goes live. If a listing has been "In progress" for more than a week with no note, ask a teammate here and we will chase it.`,
  },
  {
    slug: 'directory-fees',
    title: 'Directory fees (Psychology Today, Zocdoc, GoodTherapy)',
    category: 'billing',
    keywords: ['fee', 'psychology today cost', 'zocdoc cost', 'directory fees', 'pay directory', 'subscription'],
    relatedPath: '/listings',
    body: `Some directories charge their own monthly fee (Psychology Today, Zocdoc, GoodTherapy). You pay that directly to the directory with your own card; we never mark it up and it is not part of your NP Collaborator plan. Free directories such as TherapyDen and Mental Health Match have no fee.`,
  },
  {
    slug: 'google-business-profile',
    title: 'Getting found on Google (Google Business Profile)',
    category: 'listings',
    keywords: ['google', 'google business profile', 'gbp', 'maps', 'get found on google', 'telehealth verification', 'video verification'],
    relatedPath: '/get-found-on-google',
    body: `Get Found on Google shows how visible your practice is on Google and what to fix. On the Pro plan we create and verify your Google Business Profile for you, including the video verification Google asks telehealth practices to do. On Free and Starter the page gives you the step-by-step checklist to do it yourself.`,
  },
  {
    slug: 'referral-network-basics',
    title: 'Building your referral network',
    category: 'referrals',
    keywords: ['referral', 'referrals', 'contacts', 'therapists', 'pcp', 'partners', 'network', 'crm', 'find contacts', 'discovery'],
    relatedPath: '/referrals',
    body: `Open Referrals. Use Find contacts to search therapists, primary-care clinicians and discharge planners near your ZIP (sourced from the NPI registry and Google). Add the ones you like to your list, then send a handwritten introduction or an email sequence under your name. The Pipeline tab tracks each relationship from Introduced → Warm → Referring. The daily plan suggests a few contacts to reach each day.`,
  },
  {
    slug: 'contact-limits',
    title: 'Why I cannot add more contacts or searches',
    category: 'referrals',
    keywords: ['limit', 'cannot add', 'contacts limit', 'search limit', 'searches per day', 'quota', 'maxed out', 'upgrade'],
    relatedPath: '/referrals',
    body: `Each plan has a contact and daily-search allowance: Free keeps 15 contacts and 3 searches a day, Starter 75 contacts and 15 searches a day, Pro unlimited. Searches reset every day. AI-drafted intros and follow-ups are monthly: Free 10, Starter 25, Pro unlimited. To go past a limit, archive contacts you no longer need or tap Request upgrade under Settings → Plan — the team confirms the change with you (billing is not self-serve yet).`,
  },
  {
    slug: 'handwritten-cards',
    title: 'Handwritten introduction cards and postcards',
    category: 'referrals',
    keywords: ['card', 'postcard', 'handwritten', 'mail', 'card credits', 'send mail', 'quarterly cards'],
    relatedPath: '/referrals?tab=mail',
    body: `From Referrals → Send Mail you can send a real handwritten introduction card to a contact; we print and mail it for you. New accounts get 10 free postcard credits; Pro includes 25 hand-picked referral sources with cards mailed quarterly. Each card is tracked, so the Pipeline shows when it was mailed and delivered. Mail usually arrives within 5–7 business days in the US.`,
  },
  {
    slug: 'email-outreach-sequences',
    title: 'Email outreach and follow-up sequences',
    category: 'outreach',
    keywords: ['email', 'sequence', 'outreach', 'follow-up', 'drip', 'automatic emails', 'send email', 'enroll'],
    relatedPath: '/referrals?tab=pipeline',
    body: `Email Outreach (Referrals → Send Mail → Email Outreach) sends introduction emails and automatic follow-ups under your name. Enroll a contact in a sequence and the next steps go out on schedule; they stop automatically when the contact replies. Daily email caps: Free 10, Starter 15, Pro 25. Replies land in the Inbox tab and warm up the contact in your Pipeline.`,
  },
  {
    slug: 'outreach-inbox-replies',
    title: 'Where replies to my outreach emails go',
    category: 'outreach',
    keywords: ['reply', 'replies', 'inbox', 'answered', 'response', 'they replied', 'reply address'],
    relatedPath: '/referrals?inbox=1',
    body: `Replies arrive in Referrals → Send Mail → Email Outreach → Inbox. You get a "New reply" toast and a badge, and a copy can be forwarded to your own email (Settings in the Inbox). Replying from the Inbox keeps the whole thread with the contact, and the contact is marked Warm automatically.`,
  },
  {
    slug: 'sandbox-emails',
    title: 'Why my outreach email says Sandbox or Test',
    category: 'outreach',
    keywords: ['sandbox', 'test email', 'not delivered', 'did not send', 'test mode'],
    relatedPath: '/referrals?tab=pipeline',
    body: `While Email Outreach is in sandbox mode, emails are delivered to you instead of the contact so you can see exactly what would go out. Sandbox sends still count toward your daily cap. When sandbox is switched off by the team, sends go to the real contact. If you are unsure which mode is on, ask a teammate here.`,
  },
  {
    slug: 'reviews',
    title: 'Collecting and sharing patient reviews',
    category: 'getting-started',
    keywords: ['reviews', 'review booster', 'google reviews', 'testimonials', 'review link'],
    relatedPath: '/get-found-on-google',
    body: `The Reviews page is coming soon. Until then you ask for reviews on Google itself: copy the review link from your Business Profile on Google and share it with your patients. Ask every patient the same way, not only happy ones, and offer nothing in return. When you reply to a review, never say or suggest that the person is your patient. Sprout can walk you through it in the Agents chat.`,
  },
  {
    slug: 'growth-academy',
    title: 'Growth Academy courses and certificates',
    category: 'academy',
    keywords: ['academy', 'course', 'courses', 'lesson', 'certificate', 'learning', 'program', 'ceu'],
    relatedPath: '/learning',
    body: `Growth Academy is free on every plan. Courses are short lessons on the business side of practice (marketing, referrals, pricing, telehealth). Finish a course to download a certificate; finish a program for a program certificate. Your progress is saved automatically, so you can stop and come back any time.`,
  },
  {
    slug: 'plans-and-pricing',
    title: 'Plans: Free, Starter and Pro',
    category: 'billing',
    keywords: ['plan', 'pricing', 'price', 'cost', 'free', 'starter', 'pro', 'what is included', 'compare', 'member rate'],
    relatedPath: '/settings',
    body: `Free ($0, no card): one-page website, visibility audit, two directories, 15 referral contacts, 3 searches a day, the full Academy. Starter ($99/mo, $49/mo for NP Collaborator members): eight directories set up and kept current, tracked booking links, full website on your own domain, 75 contacts, 15 searches a day, 25 AI drafts a month, 20 AI website photos a month. Pro ($199/mo, $99/mo for members): twelve directories including Google Business Profile, unlimited contacts and searches, 25 hand-picked referral sources with quarterly handwritten cards, automatic follow-up sequences, monthly optimization with a specialist.`,
  },
  {
    slug: 'change-plan',
    title: 'Changing or cancelling your plan',
    category: 'billing',
    keywords: ['upgrade', 'downgrade', 'cancel', 'change plan', 'subscription', 'billing', 'invoice', 'receipt', 'refund', 'card'],
    relatedPath: '/settings',
    body: `Go to Settings → Plan to upgrade, downgrade or cancel. Plan changes apply right away. Downgrading keeps your data; anything above the new plan's limits becomes read-only until you are back within them. For invoices, receipts, refunds or a card that was declined, ask a teammate here — billing questions always go to a person.`,
  },
  {
    slug: 'ai-generation-limits',
    title: 'AI drafts and generation limits',
    category: 'billing',
    keywords: ['ai', 'draft', 'generate', 'generation limit', 'intro draft', 'bio', 'ran out', 'per month'],
    relatedPath: '/settings',
    body: `AI writing (intro emails, bios, website copy, social posts) counts toward a monthly allowance: Free 5, Starter 25, Pro unlimited. Intro drafts also have a daily cap (Free 5, Starter 20). Counters reset at the start of each month or day. You can always edit and reuse a draft you already made without using another generation.`,
  },
  {
    slug: 'update-profile',
    title: 'Updating your name, practice details or photo',
    category: 'account',
    keywords: ['profile', 'name', 'practice name', 'photo', 'picture', 'npi', 'address', 'phone', 'specialties', 'edit details'],
    relatedPath: '/settings',
    body: `Settings → Profile holds your name, credentials, NPI, practice name, address, phone and photo. Changes flow into your website, directory profile copy and email signatures. Listings that are already live are updated by your specialist at the next check; mention it here if you need it sooner.`,
  },
  {
    slug: 'change-email-password',
    title: 'Changing your sign-in email or password',
    category: 'account',
    keywords: ['password', 'reset password', 'forgot password', 'change email', 'login', 'sign in', 'locked out', 'cannot log in'],
    relatedPath: '/settings',
    body: `Change your password under Settings → Account. If you are signed out and cannot remember it, use "Forgot password" on the sign-in page and follow the email. To change the email address you sign in with, ask a teammate here and we will verify it with you first.`,
  },
  {
    slug: 'notifications',
    title: 'Email notifications and digests',
    category: 'account',
    keywords: ['notifications', 'emails from you', 'digest', 'weekly digest', 'unsubscribe', 'too many emails', 'turn off'],
    relatedPath: '/settings',
    body: `Settings → Notifications lets you choose what we email you: weekly digest, listing updates, outreach replies, reminders. Turn any of them off there. Support replies are still emailed when you are not in the app, so you never miss an answer.`,
  },
  {
    slug: 'delete-account',
    title: 'Deleting your account or exporting your data',
    category: 'account',
    keywords: ['delete account', 'close account', 'export', 'download my data', 'remove my data', 'gdpr'],
    relatedPath: '/settings',
    body: `Export your contacts from Referrals → Contacts → Export (CSV). To close your account entirely, ask a teammate here; we confirm it with you by email, cancel any plan, and delete your data within 30 days. Live directory profiles stay yours — we hand you the logins before closing.`,
  },
  {
    slug: 'my-results',
    title: 'Reading My Results and the Growth Score',
    category: 'getting-started',
    keywords: ['results', 'analytics', 'growth score', 'metrics', 'where do patients come from', 'attribution', 'stats'],
    relatedPath: '/analytics',
    body: `My Results shows site visits, booking clicks by source, referral pipeline movement and your Growth Score (a 0–100 measure of how complete your setup is). The weekly digest email summarises the same numbers. Numbers update a few times a day; very new sites can take 24 hours to show the first visits.`,
  },
  {
    slug: 'page-blank-or-error',
    title: 'A page is blank, stuck loading, or shows an error',
    category: 'troubleshooting',
    keywords: ['blank', 'error', 'stuck', 'loading', 'crash', 'something went wrong', 'not working', 'broken', 'bug', '500'],
    relatedPath: '/dashboard',
    body: `First, refresh the page. If it stays blank, sign out and back in, or try a private window — browser extensions sometimes block parts of the app. If the problem continues, tap Talk to a human and tell us the page, what you clicked and the time; we can see the error on our side and fix it.`,
  },
  {
    slug: 'phone-mobile',
    title: 'Using NP Collaborator on a phone',
    category: 'troubleshooting',
    keywords: ['phone', 'mobile', 'ipad', 'tablet', 'app store', 'install app', 'small screen'],
    relatedPath: '/dashboard',
    body: `The app works in any modern phone browser; add it to your home screen from the browser's Share or menu button for an app-like icon. Making your website is easier on a laptop, but reading messages, approving listings and checking results all work well on a phone.`,
  },
  {
    slug: 'talk-to-a-human',
    title: 'Reaching a real person',
    category: 'getting-started',
    keywords: ['human', 'person', 'support', 'help', 'contact', 'talk to someone', 'agent', 'staff', 'call', 'phone number', 'email you'],
    relatedPath: '/dashboard',
    body: `Tap Talk to a human in this chat and a teammate joins the conversation; your last questions are shared with them so you do not have to repeat yourself. During office hours we usually reply within 15 minutes; outside them you get an email reply within one business day. Billing, account changes, bugs and listing problems always go to a person.`,
  },
];
