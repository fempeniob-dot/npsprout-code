// ============================================================================
// RELEASE NOTES — the in-depth change log shown on /roadmap → "Release Notes".
//
// STANDING RULE: every shipped change gets an entry here (newest FIRST) *and*
// a matching Feature Tracker item in components/roadmap-client.tsx. Describe
// only what actually shipped. Never add invented metrics, dates, or outcomes —
// if a date is approximate, set `dateApprox: true` and use a month-level label.
//
// UPDATE PROCESS (owner-requested): release notes are updated when the owner
// asks. Each update covers every app checkpoint saved AFTER
// RELEASE_NOTES_COVERED_THROUGH (below), then moves that marker forward and
// saves a new app checkpoint. Leave `date` unset (shows "Date not set") — the
// date of a patch/release is filled in ONLY when the owner asks for it.
//
// Each entry answers three questions per change: what changed, why it
// matters to a PMHNP running a practice, and how to use it.
// ============================================================================

export type ReleaseArea =
  | 'Website'
  | 'Referrals'
  | 'Academy'
  | 'Home & Navigation'
  | 'Onboarding'
  | 'Google'
  | 'Public Pages'
  | 'Listings'
  | 'Platform';

export interface ReleaseChange {
  area: ReleaseArea;
  title: string;
  /** What changed — concrete, plain language. */
  what: string;
  /** Why it matters to a practice owner. */
  why: string;
  /** How to use it / where to find it (optional). */
  how?: string;
}

export interface ReleaseNote {
  version: string;
  /**
   * Human-readable date label, e.g. "September 6, 2026" or "July 2026".
   * Left unset until the owner asks for the date to be filled in — the page
   * then shows "Date not set".
   */
  date?: string;
  /** True when only the month (not the exact day) is known. */
  dateApprox?: boolean;
  title: string;
  /** One-paragraph summary of the release. */
  summary: string;
  areas: ReleaseArea[];
  /** 2–5 short bullets shown before expanding. */
  highlights: string[];
  changes: ReleaseChange[];
  /** Bug fixes shipped in the release. */
  fixes?: string[];
  /** Honest limits or things deliberately not done. */
  knownLimits?: string[];
  /** How the release was verified. */
  verified?: string;
}

/**
 * Release-notes checkpoint marker. The newest entry covers every app
 * checkpoint up to and including `checkpoint`. The next update covers only
 * what was saved after it, then moves this marker forward.
 */
export const RELEASE_NOTES_COVERED_THROUGH = {
  version: '0.37',
  checkpoint: 'Phase 7: docs, release notes, parked pages',
} as const;

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '0.38',
    title: 'A steadier first-run: consistent progress, no dead ends, honest previews and one plan everywhere',
    summary:
      'A consistency release focused on getting started. Your setup progress now reads the same wherever it appears, locked steps always offer a way forward and return you to where you were headed once you finish, the website preview tells you plainly when a detail like a contact method is still missing, and your plan shows the same on the sidebar and the Subscription tab. New guardrails are introduced carefully — for everyday members the app behaves exactly as before. Release Notes now open inside the app with your sidebar and top bar when you are signed in.',
    areas: ['Onboarding', 'Website', 'Home & Navigation', 'Platform'],
    highlights: [
      'Your “x of 4” setup progress is calculated once and shown the same on Home, the checklist and the progress drawer',
      'Locked steps never dead-end: each shows what to do next and sends you back to where you were once the step is done',
      'The website preview now shows a gentle “add a contact email or phone” hint when that detail is still empty — only in your own builder, never on your live site',
      'Your plan (Free or Pro) now reads the same on the sidebar and the Subscription tab',
      'Release Notes open inside the app shell when you are signed in',
    ],
    changes: [
      {
        area: 'Onboarding',
        title: 'One source of truth for setup progress',
        what: 'The number of completed setup steps, the percentage and which step is next are now computed in one place and reused by every screen that shows them — Home, the activation checklist, the progress drawer and the next-best-action pill. They can no longer disagree with each other.',
        why: 'Members saw different counts in different places, which made it unclear what was actually left to do.',
        how: 'Nothing to do — progress simply reads consistently across the app.',
      },
      {
        area: 'Home & Navigation',
        title: 'No dead ends, and you land back where you meant to go',
        what: 'When you open a step that is still locked, the screen explains what to finish first and keeps a clear button to the next action. After you complete the requirement, the app returns you to the page you were originally headed to instead of leaving you on the locked screen.',
        why: 'Getting bounced to a locked page with no way forward was the most common way to get stuck.',
      },
      {
        area: 'Website',
        title: 'Honest preview hints in your own builder',
        what: 'In your website builder’s preview, if you have not added a contact email or phone yet, the Contact area shows a quiet dashed “add a contact email or phone” hint. This appears only to you while editing — the template gallery and your published site never show it.',
        why: 'The preview used to look finished even when a key detail patients need was missing.',
        how: 'Website Builder → Preview. Fill in the detail and the hint disappears.',
      },
      {
        area: 'Platform',
        title: 'One plan, shown everywhere',
        what: 'The plan in effect (Free or Pro) is now resolved in one place, so the sidebar badge and the Subscription tab’s “Current” marker always match. Admin “preview as” personas also stay consistent while previewing.',
        why: 'The sidebar and Subscription tab could show different plans at the same time.',
      },
      {
        area: 'Platform',
        title: 'Release Notes inside the app',
        what: 'When you are signed in, Release Notes open within the normal app shell (sidebar and top bar) instead of a bare page. Signed-out visitors still see the standalone page.',
        why: 'Reading what changed should not feel like leaving the app.',
        how: 'Open /release-notes while signed in.',
      },
      {
        area: 'Website',
        title: 'Cleaner “preview as” for the team',
        what: 'When an admin previews the app as a new free member or a sample pro member, template previews now use a self-contained sample practice instead of leaking the admin’s own saved details. Real member data is never shown or changed during a preview.',
        why: 'Preview personas occasionally showed a real account’s practice name or test values.',
      },
      {
        area: 'Website',
        title: 'Clearer name for the premium template set',
        what: 'The template filter previously labeled “Premium Web 150K” is now “Flagship Websites,” so it reads plainly when you are choosing a starting point.',
        why: 'The old label was an internal name that did not mean anything to members.',
        how: 'Website Builder → Choose a starting point → Flagship Websites.',
      },
      {
        area: 'Website',
        title: 'Every template — and Write with AI — free for everyone',
        what: 'All website templates, including the Flagship designs, are now free to choose and build on for every member. “Write with AI” editing is also free and unlimited on every plan — the previous monthly limit for free accounts has been removed.',
        why: 'We want every practice to start from the best possible design and get help writing their copy, regardless of plan.',
        how: 'Website Builder → pick any template → edit by hand or ask AI to write it for you.',
      },
    ],
    knownLimits: [
      'The new onboarding guardrails ship behind a switch that is off by default, so everyday members see today’s behavior exactly until it is turned on.',
    ],
    verified: 'Each change was type-checked and built. The website builder preview, Release Notes in-shell, the plan badges and the welcome dialog focus behavior were checked in a browser on a signed-in account; the progress and return-to rules are covered by unit tests.',
  },
  {
    version: '0.37',
    title: 'Outreach Inbox, contact details finder with lead grades, rep logins, designated listing emails, and a stability pass',
    summary:
      'A catch-up release. Replies to your introduction emails now land in an Outreach Inbox inside Referrals. The contact drawer can look up a practice\'s email, phone, website and address and grades each lead. Team reps get their own logins for directory-listing work, and every listing is registered with a designated address on npcollaborator.io instead of your own email and password. The Practice Toolkit admin area was removed and the Referrals "Listings" tab is now "Contacts". Alongside, a stability pass fixed plan changes, duplicate digest emails, a stuck listings queue, admin status indicators, pricing numbers and several member-facing bugs.',
    areas: ['Referrals', 'Listings', 'Platform', 'Public Pages'],
    highlights: [
      'Referrals → Email Outreach → Inbox: replies to your introductions arrive in the app, linked to the contact, with one-tap reply',
      'Contact drawer → "Find Contact Details": web lookup of email, phone, website, address and NPI with Accept / Reject, a lead grade on every contact, and "Who works here"',
      'Reps sign in with their own account and see only directory-listing fulfillment; open requests are shared and can be delegated or auto-assigned',
      'Directory listings are registered with a designated address (your login name @npcollaborator.io) — codes and verification links show up in the request drawer',
      'Stability pass: plan changes are team-only, digest emails cannot send twice, the listings queue no longer stalls on an inactive rep, and contact-limit errors explain what to do',
    ],
    changes: [
      {
        area: 'Referrals',
        title: 'Outreach Inbox',
        what: 'Replies to introduction emails are received on a per-member reply address and shown in Referrals → Email Outreach → Inbox (two panes on desktop, full-screen reader on phones). Each reply is matched to the contact, gets an intent label (interested, question, not interested, asked not to be emailed), and can be answered from a prefilled composer, marked warm, archived or turned into a visit. The contact timeline shows "Reply received" with an Open in Inbox link, and a forward copy can still go to your own email.',
        why: 'Replies used to go only to your personal inbox, so the pipeline never knew who answered.',
        how: 'Referrals → Email Outreach → Inbox, or the shareable link /referrals?inbox=1.',
      },
      {
        area: 'Referrals',
        title: 'Find Contact Details and lead grades',
        what: 'Open any contact and press "Find Contact Details". The app searches the practice\'s website and public registries for email, phone, website, address and NPI, shows each finding with a confidence level, and auto-fills only a high-confidence, deliverable email into an empty email field — everything else waits for your Accept or Reject. A lead grade (out of 95) summarises how reachable the contact is, with "Why this grade?". "Who works here" lists other clinicians at the same address with an Add button. A "Select contacts" mode runs it for up to 100 contacts at once, new contacts are enriched automatically, and daily allowances follow your plan.',
        why: 'Most contacts arrived with a name and a practice but no way to reach them.',
        how: 'Referrals → Contacts → open a contact → Find Contact Details; or Select contacts → Find details.',
      },
      {
        area: 'Listings',
        title: 'Rep logins, shared queue and auto-assign',
        what: 'Team members marked as reps get their own sign-in and land on a Fulfillment workspace that shows only directory-listing tasks. All open requests sit in one shared list; an admin can delegate a request to one rep, and anything left undelegated for two hours is assigned to the least-loaded active rep. Reps get an email when tasks are assigned to them. Admins can open a rep\'s view from the account menu ("Rep logins") and switch back with one click.',
        why: 'Fulfillment help no longer needs access to the whole Admin Hub.',
        how: 'Admin Hub → Listings Ops → Team card; reps sign in at /fulfillment.',
      },
      {
        area: 'Listings',
        title: 'Designated listing emails',
        what: 'When a directory listing is requested, the app creates a designated sign-up address for the member (login name @npcollaborator.io) and a strong password kept sealed in the app. Reps use these to register the listing instead of the member\'s own email. Confirmation codes and verification links sent to that address appear in the request drawer as copyable chips, with a warning on mail from unknown senders. Password views are logged on the request timeline.',
        why: 'Members should never hand their personal email or password to anyone.',
      },
      {
        area: 'Platform',
        title: 'Practice Toolkit removed; "Listings" tab renamed "Contacts"',
        what: 'The admin Practice Toolkit (toolkit, bot, listing copy, tasks) was retired; the Admin Hub keeps Listings Ops, People, Gap Finder, Money, Settings and Roadmap. In Referrals, the "Listings" tab is now "Contacts" so it is not confused with directory listings, and the Pro badge was removed from the Send Mail tab (only the branded format is Pro).',
        why: 'Fewer places to look, and names that mean what they say.',
      },
      {
        area: 'Public Pages',
        title: 'Parked previews are no longer reachable by link',
        what: 'Go Live and Content Studio were already hidden from the menu; their direct links now go Home until they are brought back.',
        why: 'Sample-data previews should not look like live features.',
      },
    ],
    fixes: [
      'Plan changes are made by the team only (Settings → Plan shows "Request Starter / Pro" instead of switching the plan itself); the weekly digest and win-back emails go only to real members and never send twice for the same week.',
      'The listings queue no longer assigns work to a disabled rep or to an account with a placeholder email; the overdue digest warns when nobody is eligible.',
      'Admin configuration shows the true status of each API key and checklist item; the postcard provider key is read from one setting; unused email routes were removed.',
      'Pricing page, Settings → Plan, help articles and the app enforce the same limits (see 0.36).',
      'Hitting your contact limit now shows a clear message with a "See plans" link instead of a silent failure; the confetti animation no longer errors on some browsers; introduction emails fall back to "your area" when a county is unknown; the premium template gallery no longer repeats the same photo.',
      'Code health: every lint error was cleared (54 → 0) without changing behavior.',
    ],
    knownLimits: [
      'Inbound mail (replies and listing codes) is received through a Cloudflare email route that still has to be connected by the owner; until then the Inbox shows demo replies and reply addresses fall back to your own email.',
      'Web lookups in Find Contact Details need the search provider key to be set; without it the app uses registry data only.',
    ],
    verified: 'Each piece was type-checked and built; the Inbox, contact drawer and contact-limit message were clicked through in a browser on desktop and phone sizes. The rep login flow and listing-email ingestion were verified with HTTP tests rather than in a browser.',
  },
  {
    version: '0.36',
    title: 'Plan limits now match the pricing page, and upgrades are one tap away',
    summary:
      'The numbers on the pricing page, in Settings → Plan, in Sprout\'s answers and in the app itself are now the same: Starter gets 75 contacts, 15 searches a day, 25 AI-drafted intros and follow-ups a month and 20 AI website photos a month; Pro is unlimited. Until billing is self-serve, the old greyed-out Upgrade buttons are replaced by a one-tap request that reaches the team in chat.',
    areas: ['Public Pages', 'Referrals', 'Website', 'Platform'],
    highlights: [
      'Starter: 15 provider searches a day (was 10) and 25 drafted intros a month — the monthly cap is now enforced as a monthly cap, not a daily one',
      'Free: 10 drafted intros a month; Pro: unlimited intros, searches and AI photos',
      'AI website photos (Starter 20 / month, Pro unlimited) read from the same plan table as every other limit',
      'Settings → Plan: "Request Starter" / "Request Pro" sends the request to the team and opens the support chat; the admin gets an email',
      'Pricing page: signed-in members see "Request upgrade" instead of a sign-up button on paid tiers',
    ],
    changes: [
      {
        area: 'Referrals',
        title: 'Drafted intros are a monthly allowance',
        what: 'AI-drafted intros and follow-ups count per calendar month (Free 10, Starter 25, Pro unlimited) instead of per day. The limit message says when the allowance resets.',
        why: 'The pricing page promised a monthly number while the app enforced a different daily one.',
      },
      {
        area: 'Public Pages',
        title: 'One set of plan numbers everywhere',
        what: 'Pricing page, plan comparison table, Settings → Plan, the help articles and Sprout\'s plan knowledge all show the same limits, including the AI photo allowance.',
        why: 'Members were being told one thing and hitting another.',
      },
      {
        area: 'Platform',
        title: 'Request an upgrade in one tap',
        what: 'Starter and Pro buttons in Settings → Plan now send an upgrade request: it opens (or continues) your support conversation and emails the team, who confirm the change with you. Plan changes themselves stay with the team until billing is wired.',
        why: 'A disabled "coming soon" button is a dead end.',
        how: 'Settings → Plan → Request Starter or Request Pro.',
      },
    ],
    knownLimits: [
      'No payments are collected in the app yet; the team switches plans by hand after confirming in chat.',
    ],
    verified: 'Type-checked, built and started in the preview; the request flow has not yet been clicked through in a browser.',
  },
  {
    version: '0.35',
    title: 'Chat Support: Sprout answers from the knowledge base, with a one-tap handoff to a real person',
    summary:
      'The Sprout chat bubble now helps signed-in members directly: it answers questions from an in-app knowledge base and, when that is not enough, one tap on "Talk to a human" sends the conversation to the team. Reps get a Support Inbox; admins get a Support page with a live board, the knowledge base editor, settings and searchable history.',
    areas: ['Home & Navigation', 'Platform'],
    highlights: [
      'Ask Sprout anything about the platform — answers come from 31 seeded help articles, with "Was this helpful?" feedback',
      '"Talk to a human" hands the whole conversation to the support team in one tap; replies show up in the same bubble with a badge',
      'Reps: new Support Inbox at /support (waiting / mine / all, quick replies, close with a note) — replying auto-claims the chat',
      'Admins: Support page with live board ("Take it myself", reassign, close), knowledge base editor with AI drafts from unanswered questions, office hours and SLA, history export',
      'Hourly cleanup job closes stale chats and trims old AI turns',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Sprout chat support for members',
        what: 'When you are signed in, the Sprout bubble opens a support panel. Type a question and Sprout answers from the knowledge base and suggests related articles. If the answer does not help, tap "Talk to a human" and the conversation (with what you already typed) goes to the team. Unread replies show as a badge on the bubble and a short toast.',
        why: 'Most questions get an instant answer; the ones that need a person reach one without re-explaining.',
        how: 'Click the Sprout bubble at the bottom-right of any page while signed in.',
      },
      {
        area: 'Platform',
        title: 'Support Inbox for reps and Support page for admins',
        what: 'Team members marked as support agents see a Support Inbox at /support (also reachable from the Fulfillment workspace switch). Admins get Admin Hub → Support with a live board, knowledge base, settings (agents, office hours, SLA, away message, quick replies, Sprout intro) and a searchable history with CSV export. A red badge in the admin menu shows how many members are waiting.',
        why: 'One place to see who is waiting, answer fast, and keep improving the self-serve answers.',
        how: 'Admin Hub → Support. Switch an agent on under the Settings tab.',
      },
    ],
    knownLimits: [
      'The hourly cleanup job points at the published site, so it only runs once this release is deployed.',
      'Support emails (reply and waiting alerts) use the platform sender; no custom-domain sender yet.',
    ],
    verified: 'Type-checked, built and started in the preview; member, rep and admin flows have not yet been clicked through in a browser.',
  },
  {
    version: '0.34',
    title: 'AI site editor, local demand insights everywhere, booking preview and 10 free postcard credits',
    summary:
      'The website builder gained a full AI editing assistant — select any text or section and ask it to rewrite, restyle or add content, generate photos, and embed videos. Local referral-pool data now surfaces across the dashboard, email composer, postcard studio and your public website. The builder shows a live booking-calendar preview, a Draft/Live badge and deep-linkable views. New accounts start with 10 free handwritten-postcard credits.',
    areas: ['Website', 'Referrals', 'Home & Navigation', 'Platform'],
    highlights: [
      'AI site assistant: select text, circle a section, or type a request — the assistant rewrites, restyles and adds content in place',
      'Generate AI photos for hero, about and service sections (Starter 20/mo, Pro unlimited); embed YouTube, Vimeo or Loom videos',
      'Local demand stat from the PMHNP referral pool now appears on the dashboard, in emails, on postcards, and on your public site',
      'Live booking-calendar preview in the builder with a desktop/mobile toggle; Draft/Live badge; shareable ?view= deep links',
      'Every new account starts with 10 free handwritten-postcard credits',
    ],
    changes: [
      {
        area: 'Website',
        title: 'AI site editing assistant',
        what: 'A floating assistant panel in the website builder is now the single tool for editing your site with AI. It supports three selection modes — click individual fields, draw a circle around a group of fields, or type a freeform instruction — and returns a scoped copy edit previewed in a calm bubble. Quick actions adapt to what you have selected (a heading gets "Make it shorter"; a body section gets "Add a paragraph"). Undo and redo track every change. The assistant replaces the old toolbar strip; nothing was removed.',
        why: 'Selecting exactly what you want to change and seeing the result before it applies means fewer surprises and faster edits.',
        how: 'Open My Website. Use the Select or Circle tool in the assistant toolbar, highlight the text you want to change, then type your request or pick a quick action.',
      },
      {
        area: 'Website',
        title: 'AI photo generation',
        what: 'Hero, About and Service image pickers now have a "Generate with AI" section. Describe the photo you want and the assistant creates a healthcare-safe, stock-style image sized for the slot. Starter accounts get 20 generations per month; Pro is unlimited. The provider headshot is never AI-generated — that stays upload-only.',
        why: 'A relevant, original photo makes your site look more personal without needing a professional shoot.',
        how: 'Click any image on your site in the editor, scroll to "Generate with AI", describe the photo, and click Generate.',
      },
      {
        area: 'Website',
        title: 'Video embeds (YouTube, Vimeo, Loom)',
        what: 'Paste a YouTube, Vimeo or Loom link and it appears as a responsive 16:9 player on your practice site, positioned after any section you choose. Up to 24 videos per site. Raw embed code and unsupported hosts are rejected with a friendly message.',
        why: 'A short intro video or a telehealth walkthrough builds trust before a patient books.',
        how: 'In the assistant toolbar, click Add → Video, paste the link, pick which section it should appear after, and optionally add a caption.',
      },
      {
        area: 'Website',
        title: 'Section background colours and styles',
        what: 'Selectable sections (Services, About, FAQ, Insurance, Testimonials, Booking, Contact) can now receive a solid colour, gradient or AI-generated photo background through the assistant. Light and dark text tones are applied automatically. The styles are stored per section and travel with publish.',
        why: 'Visual variety between sections keeps a visitor scrolling without needing a designer.',
        how: 'Select a section background using the Circle tool, then ask the assistant to change it — or use the background control that appears on hover.',
      },
      {
        area: 'Website',
        title: 'Booking calendar preview in the builder',
        what: 'When your plan supports embedded booking and you have set a booking URL in Settings → Booking, the builder now shows a live preview of the calendar right on the editing canvas with a desktop/mobile width toggle. If no URL is set or the URL is invalid, a placeholder explains what to do.',
        why: 'Seeing the calendar as patients will see it means fewer surprises after you publish.',
        how: 'Open My Website → Settings → Booking, paste your scheduler link, then switch to the Edit view to see the live preview.',
      },
      {
        area: 'Website',
        title: 'Draft/Live badge and shareable view links',
        what: 'The builder top bar now shows a green "Live" badge when your site is published or a "Draft · not published" badge when it is not. The current workspace view (edit, style, preview, results, domain) is stored in the URL as ?view=, so you can bookmark or share a direct link to any view.',
        why: 'Knowing at a glance whether your edits are live prevents the "did I publish?" question, and shareable links let you point someone to exactly the right screen.',
      },
      {
        area: 'Referrals',
        title: 'PMHNP referral pool on the dashboard, in emails, on postcards and on your site',
        what: 'The local demand data from your referral pool — how many therapists and prescribers are near your ZIP, the ratio, and a sentence about local mental-health need — now appears in five places: a tile on the dashboard home, a "Local demand stat" insert button in the email composer, an "Include local stat" toggle on postcard drafts, a stat inside the AI follow-up coach, and a new "Local Need" website section your practice site can display. The website section is available on Starter and Pro and can be added through the assistant.',
        why: 'A concrete local fact ("14 therapists for every prescriber in your area") makes an introduction email or card more credible than a generic pitch.',
        how: 'Dashboard: the Referral Pool tile appears automatically. Emails: look for the "Local demand stat" chip in the composer (Starter+). Postcards: toggle "Include local stat" on the message step. Website: ask the assistant to add a Local Need section.',
      },
      {
        area: 'Platform',
        title: '10 free handwritten-postcard credits for new accounts',
        what: 'Every new account created through the signup page now starts with 10 free handwritten-postcard credits. The credits appear immediately and are logged as a welcome bonus. Existing accounts are not affected; an admin script can grant credits to existing accounts if needed.',
        why: 'Letting new members send a few handwritten introductions at no cost removes the biggest friction point in trying the mail channel.',
      },
      {
        area: 'Website',
        title: 'Rectangular assistant widget',
        what: 'The floating assistant pill and its open panel now use straight corners (rounded-md) instead of fully rounded corners, matching the app\'s overall rectangular style.',
        why: 'Consistent shape language across the app — the widget no longer looks like it belongs to a different product.',
      },
      {
        area: 'Platform',
        title: 'Dead link fix: Review Booster link in website health panel',
        what: 'The website health panel linked to /review-booster, which did not exist as a page. It now links to /reviews, where the Review Booster actually lives.',
        why: 'Clicking a link that goes nowhere erodes trust in the tool.',
      },
      {
        area: 'Home & Navigation',
        title: 'Simplified journey unlock: website built → everything unlocks',
        what: 'The setup path for new Free members is now two stages instead of three. Stage 1: build your website. Stage 2: once your website is built or published, every other tool (Referral Network, Directory Listings, Get Found on Google, Reviews) unlocks at once. The old middle step — which required starting a listing or adding a referral contact before unlocking the last two tools — has been removed.',
        why: 'Three stages added confusion about which tool to open next. Two stages are clearer: build the website, then use everything.',
      },
      {
        area: 'Public Pages',
        title: 'How It\'s Built page contrast fix',
        what: 'Four eyebrow labels on /how-its-built (Foundation, Engagement Engine, Standing on Giants, Architecture) were nearly invisible because their purple text was set to 40% opacity. They are now fully opaque.',
        why: 'Text should be readable without squinting.',
      },
    ],
    fixes: [
      'Website health panel /review-booster dead link → now points to /reviews',
      '/how-its-built eyebrow labels contrast: text-[#6f5fb5]/40 → solid text-[#6f5fb5]',
      'Onboarding strategy labels that mentioned "review-booster" now say "reviews"',
    ],
    knownLimits: [
      'AI photo generation is not available for the provider headshot — that stays upload-only to keep your site honest.',
      'Video embeds support YouTube, Vimeo and Loom only. Raw iframe or embed code is rejected.',
      'The Local Need website section uses ZIP-level data, not a full multi-county catchment. County-level coverage is planned.',
      'Census population data is currently unavailable app-wide (the keyless Census API is rate-limited). The referral pool degrades gracefully without it.',
      'Postcard credits are granted only to accounts created through the signup page. Existing accounts can be topped up by an admin.',
      'Testimonial quotes, FAQ questions and answers, the provider photo region, and the hero image in certain layout variants are not yet selectable in the AI editor.',
    ],
    verified:
      'Type-checked and production-built clean. AI assistant verified in the browser: the toolbar (Select, Circle, Add, Undo, Redo, Clear) renders correctly on the editing canvas with the rectangular widget styling. Video embed logic tested with acceptance cases (YouTube, Vimeo, Loom, unsupported hosts, raw iframe) — all pass.',
  },
  {
    version: '0.33',
    title: 'A website-first setup path, and a done-for-you website option in onboarding',
    summary:
      'New members on the Free plan are now guided one step at a time, starting with their website. Referral Network, Directory Listings, Get Found on Google and Reviews appear grayed out until the step before them is done, with a short hover hint explaining how to unlock each one. Onboarding now starts with the website too: members choose whether our team builds it or they do it themselves, then add practice information and specialties. Booking the free done-for-you build happens on a calendar embedded right inside onboarding.',
    areas: ['Onboarding', 'Home & Navigation', 'Website'],
    highlights: [
      'New Free members start with their website; four tools show grayed out with a hover hint until unlocked',
      'Website built → Directory Listings and Referral Network unlock; a listing started or a real referral contact added → Get Found on Google and Reviews unlock',
      '“Your setup path” card in the sidebar and a full-page path screen on locked tools',
      'Onboarding order: website → built by us or DIY → practice information → specialties → build',
      'Free done-for-you website build, booked on an embedded calendar inside onboarding',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Website-first setup path',
        what: 'For new Free members, Referral Network, Directory Listings, Get Found on Google and Reviews are grayed out in the sidebar. Hovering shows a bubble saying what unlocks the tool, and opening a locked tool shows the three-step path instead of an empty screen. Step 1 is building your website. Once the website is built or published, Directory Listings and Referral Network unlock. Once a listing is started or a real referral contact is added, Get Found on Google and Reviews unlock. A short message appears once each time a new step unlocks. Pro members, admins and existing members who already have a website or listings are not locked.',
        why: 'Your website is the place every listing, referral and review points to. Building it first means each later step has somewhere to send patients, and nobody ends up with four half-finished tools on day one.',
        how: 'Follow the “Your setup path” card in the sidebar. It disappears once everything is unlocked.',
      },
      {
        area: 'Onboarding',
        title: 'Website first in onboarding, with “built by us or DIY?”',
        what: 'For Free members, onboarding now runs website → who builds it → practice information → specialties → build. Choosing to build it yourself shows best-practice pointers, a note that a free call is still available, and the statement “New users who build it with us got 1 new referral a week within the first 3 months.” Academy and website-only signups keep their existing onboarding.',
        why: 'The website is the first real asset a new practice needs, so onboarding now asks about it before anything else.',
      },
      {
        area: 'Onboarding',
        title: 'Done-for-you website card and embedded booking calendar',
        what: 'The goal card for a free done-for-you website build is now highlighted with a tinted background, a “Highly recommended” badge and the same member statement. The call is booked on a Google appointment calendar embedded inside the onboarding step. If it does not load, an “Open the calendar in a new tab” link is shown, and if the browser blocks the new tab, the link can be copied instead.',
        why: 'Booking without leaving onboarding removes a step where people drop off.',
        how: 'Pick the done-for-you website goal during onboarding and choose a time on the calendar.',
      },
    ],
    knownLimits: [
      'The “1 new referral a week” line is a statement provided by our team about members who built with us. It is not a guarantee of results.',
      'The setup path applies to Free members only. Pro members and admins never see the locks.',
    ],
    verified:
      'Type-checked and built clean. Checked in the browser with the admin “New Free User” preview: the four tools show grayed out with the hover bubble and the setup path card appears, and exiting the preview restores the normal view.',
  },
  {
    version: '0.32',
    title: 'Your own domain, a PMHNP referral pool, smoother plan changes and fewer pop-ups',
    summary:
      'My Website now shows your website address and lets Pro members request their own domain. Discover gained a referral pool card that counts the therapists and prescribers around your ZIP, and the email composer can insert a local demand sentence. Plan changes now apply without signing out, the sidebar upgrade button points to the real plans, and things that used to pop up on their own now wait for you. Admins can also preview the app as a brand-new Free member.',
    areas: ['Website', 'Referrals', 'Home & Navigation', 'Platform'],
    highlights: [
      '“Your website address” panel in My Website, with an own-domain request on Pro (Requested → Connected)',
      'Referral pool card in Discover: therapists, prescribers and the ratio around your ZIP',
      '“Local demand stat” button in the email composer on Starter and Pro',
      'Plan changes show up without signing out; sidebar button now reads “See Pro plans”',
      'Sprout’s greeting bubble and the wins share window no longer open on their own',
    ],
    changes: [
      {
        area: 'Website',
        title: 'Your website address and your own domain',
        what: 'My Website has a new panel showing the address your site lives on, available on every plan. Pro members can request their own domain there. The status shows Requested after you ask and Connected once it is live, and our team emails you the DNS records to add at your domain registrar.',
        why: 'Your own domain looks more established to patients and referral partners, and it stays yours.',
        how: 'Open My Website and find “Your website address”.',
      },
      {
        area: 'Referrals',
        title: 'Referral pool around your ZIP',
        what: 'At the top of Discover → Real Providers, a card shows how many therapists and prescribers are registered around your practice ZIP in the public NPI Registry, the therapists-per-prescriber ratio, and a plain label (strong, healthy, competitive or limited data). When public CDC data is available, it adds one sentence about local mental-health need. The ratio is hidden when fewer than three prescribers are found.',
        why: 'More therapists per prescriber means more clinicians who need someone to refer medication management to — the core of a PMHNP referral network.',
        how: 'Referral Network → Discover → Real Providers.',
      },
      {
        area: 'Referrals',
        title: 'Local demand stat in introduction emails',
        what: 'On Starter and Pro, the email composer has a “Local demand stat” button that inserts a ready-written sentence about need around your ZIP where your cursor is. On Free it shows as locked.',
        why: 'A specific local fact makes an introduction feel researched rather than generic.',
      },
      {
        area: 'Home & Navigation',
        title: 'Plan changes apply right away, and fewer pop-ups',
        what: 'The app now picks up a plan change without signing out and back in, so Pro members no longer see upgrade prompts. The sidebar upgrade button reads “See Pro plans” and opens Settings → Subscription instead of quoting a price. Sprout’s greeting bubble no longer appears on its own (the chat opens when you click it), and the wins share window no longer opens by itself. The confetti for your first outreach send and the “Setup complete” celebration stay, because they mark real milestones.',
        why: 'You stay in control of your screen, and the plan you pay for is the plan you see.',
      },
      {
        area: 'Platform',
        title: 'Preview the app as a new Free member (admins)',
        what: 'Admins can choose “Preview app as → New Free User” from the account menu. The app then shows the Free plan and replays first-run screens — tours, welcome, locked tools — on every load, with an amber banner to switch or exit. Nothing in the stored account changes, and Exit restores the real plan.',
        why: 'Our team can see exactly what a brand-new member sees without creating test accounts.',
        how: 'Account menu → Preview app as.',
      },
    ],
    fixes: [
      'Exiting the New Free User preview now restores your real plan right away (it previously stayed on Free until you signed in again).',
      'Fixed a page-load mismatch warning on the preview banner.',
      'Public CDC mental-health data now loads by ZIP across Market Intelligence (it previously came back empty).',
      'Admin Settings now edits object-style settings, like the listings setup checklist, as JSON instead of showing “[object Object]”.',
    ],
    knownLimits: [
      'The referral pool covers the area around your ZIP, not a full multi-county catchment.',
      'Census population figures are currently unavailable, so the card does not show population.',
      'The admin preview replays first-run screens in the browser only; it does not reset an account’s real milestones.',
      'Own domains are connected by our team by hand.',
    ],
    verified:
      'Type-checked and built clean. The referral pool was run against a real ZIP (97205) and returned a strong band with the CDC need sentence. Entering and exiting the New Free User preview was checked end to end in the browser.',
  },
  {
    version: '0.31',
    title: 'Handwritten mail redesign, Email Outreach, and a batch of improvements across all four pillars',
    summary:
      'Sending a handwritten introduction now follows a clear step-by-step path that never sends anything until you press Send. Address forms gained searchable City and ZIP dropdowns. Referral Network has a new Email Outreach tab for introduction emails, sent from the platform under your name with replies going to your inbox, and test mode on by default. Alongside that, a batch of smaller improvements landed across the website, listings, reviews and referrals.',
    areas: ['Referrals', 'Website', 'Listings', 'Platform'],
    highlights: [
      'Handwritten mail: practice → message → preview → addresses → review and Send; saving an address never sends',
      'AI can draft the card from the contact’s public website, or from saved details if the site can’t be read',
      'Searchable City and ZIP dropdowns in address forms, with manual entry still allowed',
      'New Email Outreach tab (Emails / Sequences / Analytics / Settings) with test mode on by default',
      'Website health panel, review QR/SMS share card, listing-drift alerts, partner scoring and weekly digest tiles',
    ],
    changes: [
      {
        area: 'Referrals',
        title: 'A step-by-step handwritten introduction',
        what: 'Handwritten mail now runs in five steps: pick the practice first, then the message (a ready-made introduction, your own words, or an AI draft), then a preview on the chosen stationery and pen, then addresses, then a final review where you tick a confirmation and press Send. Saving a recipient or return address only saves it and never triggers a send. If your return address is missing, a short form opens right there. Smart quotes and similar punctuation are converted so the pen can write them.',
        why: 'You see exactly what will be mailed, and nothing goes out until you decide.',
        how: 'Referral Network → a contact → “Send a handwritten mail”.',
      },
      {
        area: 'Referrals',
        title: 'AI drafts that read the contact’s website',
        what: 'When you ask for an AI draft, it reads the contact’s public website for professional facts to mention. If there is no website, or it can’t be read, the draft uses the details already saved on the contact and says so.',
        why: 'A card that mentions something specific about the other practice is more likely to be read and remembered.',
      },
      {
        area: 'Referrals',
        title: 'City and ZIP dropdowns',
        what: 'Recipient and return address forms now have searchable City and ZIP dropdowns filtered by the state you pick, based on a US postal code list. Typing a ZIP can fill in the city and state, and you can still type any address by hand.',
        why: 'Fewer typos in addresses means fewer returned cards.',
      },
      {
        area: 'Referrals',
        title: 'Email Outreach (first version)',
        what: 'A new Email Outreach tab in Referral Network with Emails, Sequences, Analytics and Settings. The only email type is an introduction. Plain format is the default; a branded format with your logo is on Pro. Emails are sent from the platform with your name as the sender, and replies go to your own email address. Test mode is on by default, so sends arrive in your own inbox first. Every email includes a one-click opt-out page, and admins have an outreach panel under Money.',
        why: 'A short, personal introduction email is the fastest way to start a conversation with a local therapist or primary care office.',
        how: 'Referral Network → Email Outreach, or choose Email when you add a contact and reach out.',
      },
      {
        area: 'Website',
        title: 'Website health and structured data',
        what: 'My Website shows a health panel with your page speed check and Google rating. Practice sites now include service and breadcrumb structured data for search engines.',
        why: 'Speed and clear structure help search engines understand and show your site.',
      },
      {
        area: 'Listings',
        title: 'Listing quality and drift alerts',
        what: 'Directory cards show how consistent your name, address and phone are, plus profile completeness for Psychology Today and Healthgrades. You are alerted when a listing’s consistency drops noticeably.',
        why: 'Matching details across directories is one of the signals Google uses for local results.',
      },
      {
        area: 'Referrals',
        title: 'Partner scoring, received referrals, review sharing and digest tiles',
        what: 'Referral partners get a score and a Top partners card, and you can log referrals you receive. A review share card gives you a QR code and a text message link for asking patients for reviews. The weekly digest now shows a tile for each pillar.',
        why: 'You can see which relationships are actually sending patients and focus your time there.',
      },
      {
        area: 'Referrals',
        title: 'Partner matches confirmed across NPI and Google',
        what: 'Discover now matches each provider from the NPI Registry with their Google listing, and the other way round. A match is only accepted when the address or phone agrees, never on name alone. Matched providers show their rating, practice name, website and a “Matched in NPI Registry + Google” badge.',
        why: 'You get a fuller, more trustworthy picture of each potential partner before reaching out.',
      },
    ],
    fixes: [
      'Mentions of clinical terms in outreach emails are now warnings instead of blocking the send step.',
    ],
    knownLimits: [
      'Handwritten mail runs on a test key, so sends are test sends and nothing is physically mailed yet.',
      'Email replies are not detected automatically yet. Mark them by hand with “They replied”.',
      'The page speed check is not enabled yet, so the health panel shows a friendly message instead of a score.',
      'The handwritten preview is a visual approximation, not a proof from the mail provider.',
    ],
    verified:
      'Type-checked and built clean. The handwritten flow was walked through in the browser to a test send (no real mail), the City and ZIP dropdowns were checked in the browser, and the outreach composer was stepped through without sending.',
  },
  {
    version: '0.30',
    title: 'Four pillars, rebuilt: premium sites, verified listings, real referral partners and tracked mail',
    summary:
      'Each of the four pillars got a deeper second version. A premium site studio writes a full multi-page site from your practice information. Listings now show whether a listing was verified live or marked live by our team. Referral Discover finds real local partners with a fit score and drafts introductions with a tracked link. Handwritten mail checks addresses, guards against duplicate sends and supports quarterly introduction batches.',
    areas: ['Website', 'Listings', 'Referrals', 'Platform'],
    highlights: [
      '“Premium site (beta)”: a full multi-page draft from your Practice Information, with a quality check, publish and revert',
      'Listings show “Verified live” with a date, or “Marked live by our team”',
      'Real partners from the NPI Registry and Google with a fit score; AI introduction drafts with a tracked link',
      'Address checks and a duplicate-send guard on handwritten mail; Pro includes 25 per quarter',
      'Quarterly introduction batches approved by our team, then by you',
    ],
    changes: [
      {
        area: 'Website',
        title: 'Premium site studio (beta)',
        what: 'A new studio writes a complete multi-page practice site from your Practice Information, runs a quality check on it, and lets you publish it or revert to the previous version.',
        why: 'A fuller site with a page per service gives patients and search engines more to find.',
        how: 'My Website → “Premium site (beta)”.',
      },
      {
        area: 'Listings',
        title: 'Listings with evidence',
        what: 'Each live listing now says either “Verified live” with the date it was checked, or “Marked live by our team”. Our team has an evidence panel with Verify now and Rewrite copy, and listing copy is written to suit each directory. A weekly check flags listings that have disappeared, and you can see each listing’s history on its card.',
        why: 'You can trust that a listing marked live is really there, and you hear about it when one goes missing.',
      },
      {
        area: 'Referrals',
        title: 'Real referral partners and tracked introductions',
        what: 'Discover → Real Providers finds actual clinicians near you from the NPI Registry and Google, each with a fit score. Partner Types gives advice on which kinds of partners to approach and never invents names. AI writes an introduction draft that includes a link to your practice; when the recipient clicks it, the contact moves to warm. A “They replied” button records replies. Searches and drafts have daily limits.',
        why: 'You spend your time on real, nearby people who are likely to refer, and you can see who engaged.',
        how: 'Referral Network → Discover → Real Providers.',
      },
      {
        area: 'Referrals',
        title: 'Safer, tracked handwritten mail',
        what: 'Addresses are checked before sending and marked verified, corrected or undeliverable. The same card can’t be sent twice within ten minutes. Test sends are supported, Pro includes 25 cards per quarter, and returned mail can be marked. Quarterly introduction batches are proposed, approved by our team, then approved by you before anything is sent.',
        why: 'Fewer wasted cards, and you always approve what goes out in your name.',
      },
    ],
    knownLimits: [
      'Introduction links track clicks, not email opens.',
      'Handwritten mail runs on a test key, so nothing is physically mailed yet.',
      'Replies are recorded by hand.',
    ],
    verified:
      'Type-checked and built clean. Quality checks were run for the premium sites, listings copy and referral Discover/introductions before release.',
  },
  {
    version: '0.29',
    title: 'Guided tours, one handwritten introduction, a simpler Admin Hub and a new Home',
    summary:
      'Tours now show once and can be replayed, and new “Guide me” walkthroughs point at each step as you do it. Mail was simplified to a single piece: the handwritten introduction. The Admin Hub was reorganized from thirteen sections into four, with an action inbox, search and faster listing operations. Home was redesigned around a greeting, your next step and Today’s Plan.',
    areas: ['Home & Navigation', 'Referrals', 'Listings', 'Platform'],
    highlights: [
      'Tours show once across the app; “Take the tour” replays them',
      '“Guide me” walkthroughs with a pointer for adding a contact, the handwritten card and listing requests',
      'One mail piece only: the handwritten introduction',
      'Admin Hub reduced to Listings Ops, People, Money and Settings',
      'New Home: greeting, “Your next step”, Today’s Plan and an activation checklist',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Tours and “Guide me” walkthroughs',
        what: 'Guided tours appear only once across the app, and “Take the tour” replays any of them. “Guide me” walkthroughs point at each control while you actually do the task: adding a referral contact, creating your first handwritten card, and (for our team) working a listing request.',
        why: 'You learn by doing, without the same tour interrupting you on every page.',
      },
      {
        area: 'Referrals',
        title: 'One handwritten introduction',
        what: 'Cards were simplified to a single piece: the handwritten introduction. Other card types and the separate printed postcard tier were removed.',
        why: 'One clear, high-quality piece is easier to choose and more effective than a menu of options.',
      },
      {
        area: 'Platform',
        title: 'Admin Hub overhaul (our team)',
        what: 'The admin sections went from thirteen to four: Listings Ops, People, Money and Settings. It added Orders & Credits, an action inbox with system health, ⌘K search, CSV export, a redesigned listings queue with inline assignment, alerts for new listing requests, a Waiting / In progress / Past SLA strip, a weekday overdue digest email, Triggers and Audit log tabs, and a People page for activation, health and engagement.',
        why: 'Our team handles your listing requests faster and misses fewer of them.',
      },
      {
        area: 'Listings',
        title: 'Emails when your listings move',
        what: 'You get an email when our team posts an update on one of your listings or marks it live.',
        why: 'You know where things stand without checking the page.',
      },
      {
        area: 'Home & Navigation',
        title: 'Home redesign and lighter navigation',
        what: 'Home now opens with a greeting and “Your next step”, followed by Today’s Plan with the first-referral path, a collapsed Practice Information section and an activation checklist. Navigation was decluttered, mobile layouts were tightened, and weekly digest and re-engagement emails were added.',
        why: 'You always know the one thing to do next.',
      },
    ],
    knownLimits: [
      'Content Studio is parked and hidden from the sidebar.',
      'Go Live is a preview that uses sample data.',
    ],
  },
  {
    version: '0.28',
    title: 'Website builder: premium templates and an easier builder',
    summary:
      'Seven premium templates joined the six free ones, and the builder was reorganized into Edit, Style, Results and Preview with autosave, undo and saved versions. AI suggestions now open a review before anything changes. Paid plans can embed a booking calendar on their site.',
    areas: ['Website', 'Referrals'],
    highlights: [
      'Seven premium templates (Atelier, Evergreen, Meridian, Aurora, Harbor, Solstice, Opaline) on paid plans',
      'Builder workspace: Edit / Style / Results / Preview, with autosave, undo and named versions',
      'AI suggestions open a review first, with factual safeguards and a tone choice',
      'Embedded booking calendar on paid plans',
      'Google “Nearby Practices” as a Discover source',
    ],
    changes: [
      {
        area: 'Website',
        title: 'Premium templates',
        what: 'Atelier, Evergreen, Meridian, Aurora, Harbor, Solstice and Opaline are available on paid plans alongside the six free templates.',
        why: 'A polished design makes a new practice look established from day one.',
      },
      {
        area: 'Website',
        title: 'An easier builder',
        what: 'The builder now has Edit, Style, Results and Preview. It autosaves with a visible status, supports undo, and lets you name and restore versions. It adds coordinated style presets, a visual section library, pre-publish checks, an optional mobile booking button and a “Write with AI” toolbar. AI suggestions open in a review before they are applied. Results shows 7- and 30-day views and clicks. Plan changes are picked up without signing in again.',
        why: 'You can experiment freely and always get back to a version you liked.',
        how: 'My Website → open the builder.',
      },
      {
        area: 'Website',
        title: 'Booking calendar on your site',
        what: 'Paid plans can embed a booking calendar directly on the site. Free sites keep a booking button.',
        why: 'Patients can book without leaving your site.',
      },
      {
        area: 'Referrals',
        title: 'Nearby Practices from Google',
        what: 'Discover gained a Google “Nearby Practices” source that lists therapists, counselors, psychologists and primary care offices near your ZIP with phone and website.',
        why: 'More real local practices to consider as referral partners.',
      },
    ],
    fixes: [
      'Removed the legal banners from the landing page and the logo trust-mark banner from the listings page.',
    ],
    knownLimits: [
      'Website Results counts views and clicks, not unique visitors or bookings.',
    ],
  },
  {
    version: '0.27',
    title: 'Directory Listings redesign',
    summary:
      'Directory Listings was rebuilt around a simple pipeline on every card: switch on “list me here” and follow it from Requested to Submitted to Live, with updates from our team shown on the card. Free and social directories come first, X.com was added, and cards now use real directory logos.',
    areas: ['Listings', 'Home & Navigation', 'Referrals'],
    highlights: [
      'Free and social directories first; X.com added; real brand logos; full listing names',
      'Each card shows Requested → Submitted → Live, with “From our team” updates',
      'Directory details are now collected in Home → Practice Information',
      'Referral pipeline cards can be dragged between stages',
    ],
    changes: [
      {
        area: 'Listings',
        title: 'A pipeline on every listing card',
        what: 'Listings are shown in a three-column grid with free and social sections first. Turning on “list me here” moves a card through Requested, Submitted and Live, and updates from our team appear on the card. X.com was added, cards use real logos and full names, and social and free cards are compact on mobile.',
        why: 'You see at a glance which directories you are on and what is still in progress.',
        how: 'Open Directory Listings.',
      },
      {
        area: 'Home & Navigation',
        title: 'Directory details move to Practice Information',
        what: 'The details directories need are now collected once in Home → Practice Information. Get Found on Google moved under Directories.',
        why: 'You fill in your details once and they are reused for every listing.',
      },
      {
        area: 'Referrals',
        title: 'Drag-and-drop referral pipeline',
        what: 'Contact cards can be dragged between pipeline stages. The three-dot menu still works for moving cards.',
        why: 'Updating where a relationship stands takes one motion.',
      },
    ],
    fixes: [
      'Dialogs are now opaque, so the card creator is easy to read.',
      'The mobile navigation menu is now opaque.',
    ],
  },
  {
    version: '0.26',
    title: 'Purple glass interior, Home brand kit, one Sprout chat and a landing refresh',
    summary:
      'The inside of the app now matches the landing page’s purple style. Home gained a Practice Brand Kit with logo upload or AI generation, a welcome prompt and a Practice Information hub, and a growth score with Today’s Plan. Sprout became the single chat on every page, and the landing page was refreshed with testimonials and success stories.',
    areas: ['Home & Navigation', 'Public Pages', 'Referrals'],
    highlights: [
      'Interior restyled in the landing page’s purple glass look',
      'Home: Practice Brand Kit (upload or AI-generate a logo), welcome prompt and Practice Information',
      'Growth score with Today’s Plan and a first-referral path',
      'Sprout is the one chat on every page, with a “Book my free demo call” button',
      'Landing refresh with testimonials, success stories, a cookie banner and a Privacy & Cookie Policy page',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Home as your practice hub',
        what: 'Home now holds your Practice Brand Kit (logo upload or AI generation, colors and contact details), a welcome prompt and Practice Information. The top of Home shows your growth score with Today’s Plan and a first-referral path. The interior of the app uses the landing page’s purple glass style.',
        why: 'Everything about your practice lives in one place and is reused across your website, listings and outreach.',
      },
      {
        area: 'Referrals',
        title: 'Branded outreach emails and coach tours',
        what: 'Outreach emails gained a branded option with your logo. Coach tours were added to the Website Builder, Referrals and Card Orders.',
        why: 'Your introductions look like they come from an established practice.',
      },
      {
        area: 'Public Pages',
        title: 'Landing refresh and one chat',
        what: 'The homepage was rebuilt for nurse practitioners with testimonials and success stories, a glass design pass and scroll reveals. A cookie banner and a Privacy & Cookie Policy page were added. Sprout is now the single chat widget on every page, replacing the old help widget, and offers a “Book my free demo call” button.',
        why: 'One clear assistant and a clearer homepage make it easier for a prospective member to get answers and book a call.',
      },
    ],
  },
  {
    version: '0.25',
    date: 'September 15, 2026',
    title: 'One pricing source of truth, with member pricing built in',
    summary:
      'Pricing used to live in two places that had drifted apart — the homepages said one thing, the directory-listings page said another. Now there is a single canonical pricing definition that feeds every page, plus a new dedicated /pricing page. Prices are final: Free $0, Starter $99/mo, Pro $199/mo. NP Collaborator clients see a standing member rate — Starter $49/mo, Pro $99/mo — shown as a strikethrough next to the public price, with the member view on by default. Every plan’s feature list was reconciled to what the product and our team actually deliver, so nothing overclaims. The real twelve directories are unchanged.',
    areas: ['Home & Navigation', 'Public Pages', 'Platform'],
    highlights: [
      'New /pricing page — one canonical pricing source shared by all three homepages and the directory-listings page',
      'Final prices: Free $0, Starter $99/mo, Pro $199/mo',
      'NP Collaborator member rate ($49 / $99) shown as a strikethrough beside the public price, member view on by default',
      'Every plan’s feature list reconciled to what the product and team actually deliver — no software overclaims',
      'The real twelve directories are unchanged; tiers were not restructured',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'A single pricing definition behind every page',
        what: 'All pricing now comes from one canonical definition. The three homepage variations and the directory-listings page render the exact same plans, prices, feature lists and directory counts from that one source, and a new /pricing page presents it on its own. No more two tables that disagree.',
        why: 'Prospects were seeing different prices depending on which page they landed on. One source means the numbers are always consistent and only have to be changed in one place.',
        how: 'Visit /pricing, or the pricing section on any homepage — they are now identical.',
      },
      {
        area: 'Public Pages',
        title: 'Final prices and built-in member pricing',
        what: 'Public prices are set: Free $0, Starter $99/mo, Pro $199/mo. NP Collaborator clients get a standing discount — Starter $49/mo, Pro $99/mo — shown as a strikethrough next to the public price. The member view is on by default, and the public price stays visible alongside it.',
        why: 'Members should see the price they actually pay without hunting for it, while the real public price stays honest and visible.',
        how: 'Toggle “I’m an NP Collaborator client” on the pricing section to switch between member and public views.',
      },
      {
        area: 'Public Pages',
        title: 'Feature lists reconciled to what we deliver',
        what: 'Each plan’s feature list was rewritten to match exactly what the software plus our team actually do — no implied automation we do not run. Caps are stated plainly (for example, Pro includes hand-picked referral sources and one handwritten-card run per quarter; “unlimited” refers to software actions only).',
        why: 'Overclaiming erodes trust fast with a careful clinical audience. The lists now describe the real deliverable.',
        how: 'See the per-plan feature lists on /pricing.',
      },
    ],
    verified:
      'Type-checked and built clean. Verified the same plans and prices render on all three homepages, /pricing and /directory-listings, and that the member toggle switches between public and member prices.',
  },
  {
    version: '0.24',
    date: 'September 8, 2026',
    title: 'Product Owner briefing — an internal, unlisted overview page',
    summary:
      'A single confidential page for the incoming product owner that pulls the last 48 hours into one place: the nine releases and three tracks of work, the three homepage variations with preview links, the streamlined landing pages, the new directory-listings engine, a researched look at the competitor (Blume Health) with their claims and pricing side by side with ours, an honest read on how the channels stack up, and the one decision left open on purpose — pricing. The page is reachable only by its direct URL: it is not in the nav, not in the sitemap, and is marked no-index so search engines skip it.',
    areas: ['Platform', 'Home & Navigation'],
    highlights: [
      'New /product-owner briefing page — direct-URL only, no-index, not in the nav or sitemap',
      'Covers the 48-hour arc, the three homepage variations, streamlined landing pages and the listings engine',
      'Competitor section on Blume Health: their 450-client claim flagged as unverified, their tiers next to ours',
      'Honest channel read (directories are part of the puzzle, referral outreach has more upside but more work, the website is the owned asset)',
      'Pricing framed as the open decision the new owner gets to make',
    ],
    changes: [
      {
        area: 'Platform',
        title: 'Confidential product-owner briefing at /product-owner',
        what: 'A standalone page summarizing everything shipped and re-thought over 48 hours, with a sticky table of contents, preview links to each homepage variation, a Blume Health research section (their positioning, the reality behind "40+ directories", their tiers vs ours), a channel-weighting read, and a pricing section left deliberately open. Blume figures — including the ~450-client number — are labeled as their own claims or our inference, unverified.',
        why: 'The new product owner needed one honest, easy-to-follow place to get up to speed instead of a scattered set of releases and documents.',
        how: 'Open /product-owner directly. It is intentionally not linked anywhere and is hidden from search engines; share the URL with whoever should see it.',
      },
    ],
  },
  {
    version: '0.23',
    date: 'September 7, 2026',
    title: 'Directory Listings landing page, plus Listings in every top nav',
    summary:
      'The public /directory-listings page was rebuilt as a full product landing page: a navy hero with the free "what Google shows today" audit, a fact strip (one form, twelve directories, our estimate of hands-on hours saved, $0 markup), an illustrated "We’re handling it" tracker, how it works, the one form itself, all twelve directories laid out as cards with who verifies what, a telehealth section, plans with directory counts, an honest comparison against typical listing services, an ownership promise with what we will not do, a fuller FAQ and a final call to action. Directory Listings now appears as a Listings link in the top nav and footer of all three homepage variations and both sibling public pages, and as a feature card on the homepages.',
    areas: ['Public Pages', 'Home & Navigation', 'Listings'],
    highlights: [
      '/directory-listings rebuilt as a fourteen-section landing page around the one-form promise',
      'Illustrated tracker mock (fictional practice, labeled) shows what members see after the form',
      'All twelve directories shown as cards with fee, our time estimate and who does the claiming',
      'Listings link added to the top nav and footer of A1, A2, B, /practice-websites and /referral-network',
      'Directory Listings feature card on A1 and A2; fourth "what you get" item on the default homepage',
    ],
    changes: [
      {
        area: 'Public Pages',
        title: '/directory-listings landing page v2',
        what: 'New sections in order: hero with two CTAs and the audit form, fact strip, tracker illustration, how it works, the one form (field chips), the twelve directories, telehealth, plans, comparison, ownership promise + what we will not do, FAQ, final CTA. Fact-strip hours are computed from our per-directory estimates and footnoted as estimates, not guarantees.',
        why: 'The previous page explained the tool; the new one sells the outcome and answers every objection a prospective member has before they hand us their practice details.',
        how: 'Visit /directory-listings signed out. Get me listed opens sign-up with the listings intent; See the 12 directories jumps to the directory cards.',
      },
      {
        area: 'Home & Navigation',
        title: 'Listings in the top nav, footers and feature grids',
        what: 'Listings link (desktop and mobile) on all three homepage variations and on /practice-websites and /referral-network; Directory Listings footer link everywhere; a Directory Listings feature card on A1 and A2; a fourth "Listed where patients search" item in the default homepage’s what-you-get row; "two tools" copy updated to three.',
        why: 'The product exists; the front door did not mention it.',
        how: 'Open any homepage variation and look at the top nav.',
      },
    ],
  },
  {
    version: '0.22',
    date: 'September 7, 2026',
    title: 'Directory Listings — one form, done for you',
    summary:
      'The Directory Listings tool now asks a member for one thing: a five-minute form about their practice. From that, the system writes the copy pack, enrolls every directory included in the plan into the team queue, and shows a "We\'re handling it" tracker — live count, what is being set up, and anything that needs the member (a login, a document, a verification call). The previous per-directory workbench with paste-ready fields, step-by-step guides, audit and attribution is still available behind an Open the workbench link for members who want to do it themselves. The public /directory-listings page and plan summaries were re-pitched around the same promise.',
    areas: ['Listings', 'Public Pages', 'Platform'],
    highlights: [
      'One intake form replaces twelve task sheets as the default /listings experience',
      'Submitting enrolls every plan-included directory as a team request in one step; locked directories show what Starter/Pro adds',
      '"We\'re handling it" tracker with live-of-included progress, Needs you cards, and Update my details',
      'Workbench (audit, copy pack editor, task sheets, Mark live) kept one click away',
      'Public page: "One form. Listed everywhere patients search. We do the rest — in your name."',
    ],
    changes: [
      {
        area: 'Listings',
        title: 'Intake form and done-for-you enrollment',
        what: 'New members on /listings see a single form (practice name, NPI, phone, website, booking link, licensed states, city, specialties, insurance, fee models, years in practice, bio, tagline, notes for the team, consent to act on their behalf). Saving writes the master profile, stamps the intake date, regenerates the copy pack from it, and enrolls every directory included in the member\'s plan as a team request. Directories already live or already in progress are left alone.',
        why: 'The twelve-card checklist read as too much work for a prospective member. The job is to get listed, not to learn twelve directories. The system does the writing and the claiming; the team steps in where a directory needs a human.',
        how: 'Sidebar → Directory Listings → fill in the form → Get me listed. Update my details re-opens it; saving again updates the copy and enrolls anything newly included after a plan change.',
      },
      {
        area: 'Listings',
        title: '"We\'re handling it" tracker',
        what: 'After intake the page shows: live-of-included progress, counters for Being set up / Needs you / Your copy, amber cards for any directory whose status is Needs something from you (opens the task panel with the team\'s note), the full status list of included directories, locked directories with a plan link, and a three-step strip (You told us → We write, claim and verify → You watch which directory sends patients). Coverage, live, clicks and patients stats stay below it.',
        why: 'Members should be able to answer "is this done yet?" in one glance and only be asked to act when a directory genuinely requires them.',
        how: 'Automatic once the form is saved. Open the workbench shows the detail view; Back to "We\'re handling it" returns.',
      },
      {
        area: 'Public Pages',
        title: '/directory-listings re-pitched to one form',
        what: 'Hero, how-it-works, directory set labels, plan headline and FAQ answers rewritten around the one-form promise. Plan summaries (shared with Settings and the workbench) now read: Free — see where you stand, first two listings set up for you; Starter — every self-serve directory written and set up for you, unlimited updates; Pro — everything including Google verified for telehealth, Apple, Bing, Zocdoc, priority queue. Free audit form, comparison table and ownership promise unchanged.',
        why: 'The public page should make the same promise the product now keeps.',
      },
      {
        area: 'Platform',
        title: 'Admin queue receives intake enrollments; roadmap for the listings platform',
        what: 'Intake enrollments arrive in Admin → Listings Ops → Assist queue as assisted-lane requests with the member\'s note. Feature Tracker gained the one-form item (live) plus three planned items: publisher API adapters (Google, Apple, Bing, Meta, optional aggregator), drift monitor + NPPES sync, and directory reviews with HIPAA-safe reply drafts.',
        why: 'Done-for-you starts as team work from the queue and becomes system work adapter by adapter; the roadmap makes that ladder explicit.',
        how: 'Admin → Listings Ops; Roadmap → Feature Tracker.',
      },
    ],
    knownLimits: [
      'Enrollment creates team requests; publishing is still completed by the team from the queue. No publisher API integration is live yet.',
      'Plan is switched in Settings for testing — no billing is wired, so "included" follows the plan flag.',
      'Directory fees (e.g. Psychology Today membership, Zocdoc) are billed by the directory to the member; the team will pause and ask before any paid step.',
      'The audit still reflects what Google shows today and can miss a profile under a different name spelling.',
    ],
    verified: 'Type-check and production build pass; browser-verified the /listings intake → tracker flow and the admin queue.',
  },
  // --------------------------------------------------------------------------
  {
    version: '0.21',
    date: 'September 7, 2026',
    title: 'Directory Listings Engine — audit, copy pack, self-serve and assisted lanes',
    summary:
      'A new Directory Listings tool gets a psychiatric NP listed where patients search — Psychology Today, Google Business Profile, Healthgrades, WebMD/Vitals, Zocdoc, Apple, Bing, Facebook, TherapyDen, Mental Health Match, Therapist.com and GoodTherapy — with copy generated from one master profile, tracked booking links, and a free Google visibility audit. Easy directories are self-serve; the hard ones (Google verification for telehealth, Apple, Bing, Zocdoc) are done for you on Pro. A public /directory-listings page embeds the free audit, and an admin Listings Ops console holds the assist queue plus a must-complete setup checklist.',
    areas: ['Listings', 'Public Pages', 'Platform'],
    highlights: [
      'Free visibility audit: which directories already show you on Google, scored out of 100',
      'One master profile → size-perfect copy for every directory, with copy buttons and character counters',
      'Self-serve lane on Free/Starter; "Have us do it" assisted lane on Pro for Google, Apple, Bing, Zocdoc (and PT/Healthgrades/WebMD on request)',
      'Tracked booking links per directory so you see which one sends patients',
      'Admin → Listings Ops: assist queue, setup checklist with step-by-step instructions, publisher registry, audit log',
    ],
    changes: [
      {
        area: 'Listings',
        title: 'Directory Listings dashboard (/listings)',
        what: 'A new tool in the sidebar. It shows a visibility audit (run from your saved profile, up to three a day), a generated copy pack you can edit and approve, and every directory grouped into Quick wins, Worth the afternoon, and We handle these. Each directory opens a task panel with paste-ready fields, the exact steps, the claim link, and a Mark live button. Status, live URL, and clicks from each directory are tracked.',
        why: 'Most listing work is copy-writing and knowing where to paste. Once the copy is written from your own profile and trimmed to each directory\'s limits, a Starter member can finish the self-serve set in an afternoon.',
        how: 'Sidebar → Directory Listings. Complete your practice profile first; generate the copy pack; open any directory to start.',
      },
      {
        area: 'Listings',
        title: 'Assisted lane (Pro)',
        what: 'Google Business Profile, Apple Business Connect, Bing Places and Zocdoc are assisted-only: a Pro member clicks Have us do it, adds a note, and the request goes to the team. Psychology Today, Healthgrades and WebMD/Vitals can be done either way. Progress notes from the team show in the task panel; every account is created in the member\'s name.',
        why: 'Google requires video verification for telehealth practices without a storefront and rejects hidden-address setups often. It is the most valuable listing and the hardest to get right, so it is done with you rather than handed over as a checklist.',
        how: 'Open the directory on /listings → Have us do it (Pro). Starter/Free members see what the assisted lane includes and a plan CTA.',
      },
      {
        area: 'Public Pages',
        title: '/directory-listings marketing page with embedded free audit',
        what: 'A public page in the editorial design language: two-column hero with the free audit form (name, credential, state, city, email), how-it-works, the directory set (self-serve vs done-for-you), Free/Starter/Pro plan cards, an honest comparison against done-for-you listing services, the ownership promise, and FAQ. Audit results show what Google returns today per directory, with a create-account CTA.',
        why: 'The audit is a concrete, honest reason to sign up: it shows the gaps in seconds without contacting any directory or logging in as the NP.',
        how: 'Visit /directory-listings. Two audits per email per day; results are also visible in Admin → Listings Ops → Visibility audits, and each creates a lead.',
      },
      {
        area: 'Platform',
        title: 'Admin → Listings Ops console',
        what: 'Four tabs. Assist queue: every Pro request with NP details, status, assignee, notes and live URL, plus a Show paste-ready fields panel with copy buttons, publisher steps and claim link. Setup checklist: the company-side tasks that must be completed before the assisted lane runs (Serper key — detected automatically; Google Business Profile organization account and video-verification kit; Apple Business Connect partner account; Bing Places agency account; terms-of-service review; ownership clause; rep training), each with owner, estimate, what it blocks, numbered steps, links and notes. Publisher registry with a pause switch. Visibility audits log.',
        why: 'The assisted lane is a small, deliberate amount of back-office service. The queue keeps it accountable and the checklist makes sure the one-time setup actually happens.',
        how: 'Admin → Listings Ops.',
      },
      {
        area: 'Listings',
        title: 'Tracked booking links and Channels card',
        what: 'Each directory gets a tracked link (/l/{practice}/{directory}) that records the click and forwards to your booking link or website with UTM tags. A sixth channel, Directory Listings, appears in the dashboard Channels Activated card once any listing is live.',
        why: 'You should know which directory is worth its fee. Attribution shows it.',
      },
    ],
    knownLimits: [
      'The audit reports what Google shows for a handful of searches — it is not a crawl of each directory\'s database and can miss profiles under a different name spelling.',
      'No billing is wired: plan is switched in Settings for testing. Pro pricing and the assisted lane assume that follows.',
      'Directory fees (e.g. Psychology Today membership) are billed by the directory to the NP; nothing is marked up or collected here.',
      'Assisted work is done manually by the team from the queue; there is no automated publisher API integration.',
      'The existing /visibility-check (NPI-based) remains separate from the new Google-based directory audit.',
    ],
    verified: 'Type-check and production build pass; browser-verified /listings, /admin/listings and the public /directory-listings audit form.',
  },
  // --------------------------------------------------------------------------
  {
    version: '0.20',
    date: 'September 7, 2026',
    title: 'Warmth Pass — Real-Feeling Provider Imagery Across Every Homepage & Public Page',
    summary:
      'The homepages and public pages read as capable but a little cold — clean navy chrome with almost no people in it. This release adds a consistent "warmth" treatment everywhere a prospective provider first lands: photographs of nurse practitioners actually running their practices (at a laptop, on a tablet in clinic, on a telehealth call, checking their phone over coffee, in a plant-filled home office), arranged in a gentle offset collage under a "Made for you" band, plus soft fade-in-on-scroll motion so sections arrive calmly rather than snapping in. The exact same pattern that was approved on the default homepage now runs across all three homepage variations (A1, A2, and the default) and the practice-websites and referral-network pages, so the whole front door feels human and cohesive. No copy claims changed, no testimonials or named customers were invented — the photos are generic provider imagery, never labeled as specific customers.',
    areas: ['Home & Navigation', 'Public Pages', 'Website', 'Referrals'],
    highlights: [
      'Warm provider photography added to all three homepage variations and the practice-websites + referral-network pages',
      'New "Made for you" human band with an offset photo collage, matching the version already approved on the default homepage',
      'Gentle fade-in-on-scroll motion so sections arrive calmly instead of snapping in',
      'Honest by design — generic provider photos, no invented testimonials, quotes, faces or metrics, and no directory logos',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Warmth treatment rolled out to all three homepage variations',
        what: 'The default homepage (approved earlier) already had the warm provider photo card in its hero, a "Made for you" four-image collage band, and soft fade-in motion. That same treatment was added to the other two homepage variations: each now carries the "Made for you" human band (nurse practitioners at a laptop, on a tablet in clinic, over coffee on a phone, and in a home office) with gentle fade-in-on-scroll, placed mid-page after the social-proof/quotes section. Existing hero layouts and all copy were left exactly as they were.',
        why: 'The pages felt cold and product-only. Showing real-feeling providers using the product makes the value emotionally concrete, and doing it identically across variations keeps the A/B comparison fair.',
        how: 'Signed out, open the homepage in each variation: /?v=original, /?v=original-enhanced, and /?v=ownership. Scroll to the "Made for you" band.',
      },
      {
        area: 'Public Pages',
        title: 'Human imagery added to the practice-websites and referral-network pages',
        what: 'Both public marketing pages gained a lighter two-image "Made for you" band, styled to match each page. Practice-websites shows a provider building her site from a home office alongside a plant-filled office shot, under the line "A site that looks like your practice." Referral-network shows a provider on a telehealth call and one checking her phone over coffee, under "Building referrals, the way you\'d actually do it." Both use the same gentle fade-in motion.',
        why: 'These pages were all UI mockups and navy panels with no people. A calm human moment makes them feel like they are about real providers, consistent with the homepages.',
        how: 'Open /practice-websites and /referral-network — both public, no sign-in needed — and scroll past the opening problem section.',
      },
    ],
    knownLimits: [
      'The provider photos are generic imagery, deliberately never labeled as named customers or testimonials.',
      'No customer quotes were added — the testimonials row is still held until real, consented quotes are available.',
      'The heroes of the two non-default homepage variations were left as-is; the warmth on those pages comes from the mid-page "Made for you" band rather than a hero photo change.',
    ],
    verified:
      'Build- and type-checked (exit 0). The default homepage was reviewed earlier; the other variations and both public pages were checked on the development server to confirm the bands render, the photos load, and the motion is gentle on desktop and phone widths.',
  },
  // --------------------------------------------------------------------------
  {
    version: '0.19',
    date: 'September 7, 2026',
    title: 'Practice-Websites Hero Redesign + Handwritten Proof on Referrals',
    summary:
      'Two focused upgrades to the public pages. The practice-websites page had an above-the-fold that was mostly empty navy space — a centered headline and two buttons with nothing showing what the product actually makes. It is now a two-column editorial hero: the same copy on the left, and a realistic (fictional) practice-site mock on the right so a visitor sees the finished website the moment the page loads. On the referral-network page, the existing handwritten-card spotlight (with the photo of the nurse practitioner writing a card, which we kept) gained the persuasive proof that already lives on the homepage: two stat cards over the photo (99% open rate, 37x response) and a compact "Why handwritten cards win" benchmark block (4.09% / 135% / 509%), each clearly labeled as an industry direct-mail benchmark rather than a guarantee.',
    areas: ['Public Pages', 'Website', 'Referrals'],
    highlights: [
      'Practice-websites hero is now two columns — copy plus a real practice-site mock — instead of empty navy space',
      'Referral handwritten spotlight keeps the writing-a-card photo and adds 99% / 37x stat cards over it',
      'New "Why handwritten cards win" block on the referral page reuses the homepage benchmarks (4.09% / 135% / 509%)',
      'All figures are labeled as industry direct-mail benchmarks, not promised results',
    ],
    changes: [
      {
        area: 'Website',
        title: 'Practice-websites above-the-fold redesigned as a two-column hero',
        what: 'The hero kept its exact headline, subtext, buttons and helper line, but moved from a single centered column on empty navy to a two-column layout: copy on the left (left-aligned on desktop, still centered on mobile) and a realistic practice-site mock on the right, set in an offset outline frame with a small "Fictional practice" caption. The stat strip below it is unchanged. On true mobile the mock is hidden so only the copy shows.',
        why: 'The old hero was mostly empty navy and never showed what the product produces. Putting an example finished website next to the promise makes the value obvious at first glance.',
        how: 'Open /practice-websites — public, no sign-in needed. View on a desktop width to see the mock beside the copy.',
      },
      {
        area: 'Referrals',
        title: 'Handwritten-card spotlight gains proof stats',
        what: 'The existing spotlight on the referral-network page kept its photo of a nurse practitioner writing a card, its heading, paragraph, bullets and button. Added over the photo are two stat cards (99% open rate for physical mail vs 21% email; 37x response vs email marketing), and between the paragraph and the bullets a compact "Why handwritten cards win" block listing 4.09% (healthcare direct-mail response rate), 135% (lift when personalized with a name), and 509% (more revenue from direct-mail leads). A caption labels them as industry direct-mail benchmarks, not guarantees.',
        why: 'The spotlight explained the card feature but offered no evidence for why handwritten mail works. These are the same benchmarks already shown on the homepage, so the referral page now makes the same honest, sourced case.',
        how: 'Open /referral-network and scroll to the Handwritten Card Studio section — public, no sign-in needed.',
      },
    ],
    knownLimits: [
      'The five handwritten figures (99%, 37x, 4.09%, 135%, 509%) are general industry direct-mail benchmarks reused from the homepage, not measured results from this product.',
      'The practice-site mock in the hero is a fictional example, not a live customer site.',
    ],
    verified:
      'Build- and type-checked. Both pages were reviewed on the development server: the practice-websites hero shows the mock beside the copy, and the referral spotlight shows the kept photo with the 99% / 37x cards and the 4.09% / 135% / 509% benchmark block.',
  },
  // --------------------------------------------------------------------------
  {
    version: '0.18',
    date: 'September 7, 2026',
    title: 'Public Marketing Pages — Professionalism/Design Pass',
    summary:
      'The three standalone public pages — the practice-websites page, the referral-network page, and the honest listing-services comparison — were given the same professionalism and design pass the homepage received. Every word and every section stays exactly as it was; only the look changed. The three-stop navy hero gradients with their dot-grid texture and cyan glow were replaced with a single solid navy, the warm section bands lost their floating blur blobs for a solid warm neutral, and the scattered accent colors (slate, blue, amber, emerald, rose, fuchsia, violet) were unified to one navy accent — including the referral pipeline, which now steps through shades of navy instead of a rainbow. The result reads like a considered product rather than a colorful template.',
    areas: ['Public Pages', 'Home & Navigation'],
    highlights: [
      'Practice-websites and referral-network heroes: solid navy instead of a three-stop gradient with dot texture and a cyan glow',
      'Warm section bands are now a solid warm neutral — no more floating blur blobs',
      'The referral pipeline sample steps through shades of navy instead of slate / blue / amber / emerald',
      'Course tiles, the bell icon, the Card Studio chip and the comparison page all aligned to the single navy-and-warm-neutral palette',
      'Copy and structure are unchanged on all three pages',
    ],
    changes: [
      {
        area: 'Public Pages',
        title: 'Practice-websites and referral-network pages decolorized',
        what: 'Both public landing pages keep their exact copy, sections and order, but the presentation was reworked to the editorial palette. The hero backgrounds changed from a three-stop navy gradient (with a radial dot-grid texture overlay and a cyan glow blob) to a single solid navy. The warm bands behind the templates gallery and the how-it-works section changed from a tinted gradient with two floating blur blobs to a solid warm neutral. On the referral-network page, the sample pipeline stages moved from slate / blue / amber / emerald to a single-navy shade progression, the course icon tiles went from blue / fuchsia / violet to navy, the alert bell went from amber to navy, and the Card Studio chip went from rose to navy.',
        why: 'The pages had strong, honest copy but the gradients, texture and rainbow of accent colors made them read like a generic, colorful template. A single navy accent on warm neutral makes them look like a considered product without touching the message.',
        how: 'Open /practice-websites and /referral-network — both are public, no sign-in needed.',
      },
      {
        area: 'Public Pages',
        title: 'Listing-services comparison aligned to the warm palette',
        what: 'The /compare/listing-services page was already clean and editorial, so it only needed a light consistency pass: the "Home" pill in the header, the comparison table header row, and the "Start free" button hover moved from a cool slate tint to the same warm neutral used elsewhere. The navy call-to-action band and the professional slate body text were left as they were.',
        why: 'A small alignment so the comparison page shares the exact warm-neutral accents of the other two public pages.',
        how: 'Open /compare/listing-services — public, no sign-in needed.',
      },
    ],
    knownLimits: [
      'This was a visual pass only — no copy, section, or structural changes on any of the three pages.',
      'The browser-window mock dots on the template previews and pipeline mock were kept intentionally as a legitimate UI convention.',
    ],
    verified:
      'Build- and type-checked. The three pages were reviewed on the development server to confirm the solid-navy heroes, solid warm bands, and single navy accent, with no gradients, dot texture, glow blobs, or rainbow accents remaining.',
  },
  // --------------------------------------------------------------------------
  {
    version: '0.17',
    date: 'September 7, 2026',
    title: 'Interactive "How it works" (B) + Original Homepage Design Pass',
    summary:
      'Two homepage improvements. First, the default homepage (Variation B) now has an interactive "How it works": three steps you can click through — be easy to find, get referred, know what to do next — each swapping the product illustration beside it, with a gentle auto-advance that pauses the moment you take over. Second, the original homepage (Variation A1) got a professionalism and design pass: the same words and sections, restyled to a calm, editorial palette so it reads like a considered product rather than a colorful template. One navy accent, ink text, warm neutral bands and hairline-bordered white cards replace the earlier rainbow of tinted panels across the tools grid, the timeline, the handwritten-letter section, the objection columns and the Growth Academy.',
    areas: ['Home & Navigation'],
    highlights: [
      'Default homepage (B): "How it works" is now a click-through of three steps, each swapping the illustration beside it; it auto-advances until you interact, then pauses',
      'Original homepage (A1): same copy and structure, restyled to one navy accent, ink text, warm bands and hairline white cards — no more multi-color panels',
      'The tools grid, Day 7 / 14 / 30 timeline, handwritten-letter section, objection columns and Growth Academy were all decolorized to a single, consistent palette',
      'Rating stars kept their gold, and the concern-vs-reality contrast on the objection section was preserved — just in restrained navy and neutral tints',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Interactive "How it works" on the default homepage',
        what: 'On Variation B, the three-step "How it works" section is now interactive. The steps — 01 Be easy to find, 02 Get referred, 03 Know what to do next — are clickable; the active step expands its description with a left navy rule and a progress bar, and the product illustration on the right swaps to match (a practice-site mock, a drafted referral introduction, and a daily-task view). It auto-advances every few seconds until the first time you click, then stays on the step you chose.',
        why: 'A moving, clickable explainer holds attention and shows the product doing the three jobs, rather than describing them in a static list.',
        how: 'Open the homepage (the default is Variation B). Click any of the three steps, or just watch it advance on its own.',
      },
      {
        area: 'Home & Navigation',
        title: 'Original homepage (A1) professionalism and design pass',
        what: 'The original homepage keeps every word, section and section order, but its look was reworked to a single restrained palette: one navy accent, ink-colored text, warm neutral section bands, and white cards with thin hairline borders. The multi-color treatment was removed from the hero social proof, the problem stats, the Day 7 / 14 / 30 timeline and first-week panel, the "Every tool a PMHNP needs" grid, the website-builder band, the handwritten-letter spotlight, the objection section and the Growth Academy. The objection section keeps its concern-versus-reality distinction, now shown as a neutral warm column against a soft navy column instead of red against green, and the testimonial rating stars keep their gold.',
        why: 'The content was strong but the earlier rainbow of tinted panels read as a generic, colorful template. A consistent, editorial palette makes the original homepage look like a considered product without changing a single line of its message.',
        how: 'Sign out and open /?v=original to preview the original homepage. The floating switch at the bottom-left flips between A1, A2 and B.',
      },
    ],
    knownLimits: [
      'Only the original homepage (A1) was restyled in this pass; the copy and structure of A1 are unchanged.',
      'The interactive "How it works" was added to the default homepage (B) only, not to A1 or A2.',
    ],
    verified:
      'Build- and type-checked. The interactive "How it works" on Variation B was checked in a browser (auto-advance and click-to-pause both confirmed). The A1 design pass was reviewed on the development server at desktop and phone widths to confirm the decolorized, editorial look.',
  },
  // --------------------------------------------------------------------------
  {
    version: '0.16',
    date: 'September 6, 2026',
    title: 'Variation A2 — the Original Homepage, Redesigned',
    summary:
      'The homepage now has a third variation. A2 keeps every word, section and section order of the original homepage (A1) but re-sets it in the editorial design language introduced for Variation B: typography and hairlines instead of stacked cards, one navy accent with a serif-italic phrase, alternating light and warm bands, numbered lists, and no scroll animations. A1 itself is untouched, so the two can be swapped and compared. The floating preview switch, the /?v= preview links and the admin readout all understand the three variations.',
    areas: ['Home & Navigation', 'Platform'],
    highlights: [
      'New Variation A2: same copy and sections as the original homepage, in the editorial layout (hero with offset-framed photo, hairline stat rows, numbered lists, warm bands)',
      'Three homepages now: A1 · Original, A2 · Original redesigned, B · Simplified — the floating switch has three buttons',
      'Preview any of them while signed out: /?v=original, /?v=original-enhanced, /?v=ownership',
      'Admin → Config → Homepage Variant accepts original-enhanced as the mode and shows A2 visits, signups and conversion alongside A1 and B',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Variation A2 (original copy, editorial design)',
        what: 'A new page component re-sets the original homepage without changing its content: the same hero headline and subline, the problem stats (73% / 89% / $2.4K), the three forum quotes, the Day 7 / 14 / 30 timeline and first-week steps, all ten tools with their Available now / Coming soon status, the website builder band with the template list, the handwritten-letter section and its stats, the objection section, the Growth Academy with all ten courses, the two-tier pricing, the final call to action and the footer. What changed is only the presentation: a 12-column hero with the photo in an offset outline frame, stats as hairline-divided rows instead of tinted cards, quotes as figures with a serif quote mark, numbered 01 / 02 / 03 lists, a dark navy builder band, hairline pricing columns, and a light footer.',
        why: 'It lets you compare the original message in a calmer, more designed setting against both the untouched original and the simplified Variation B, without giving up any of the content that already exists.',
        how: 'Sign out, then open /?v=original-enhanced. The floating switch at the bottom-left flips between A1, A2 and B; the × hides it again.',
      },
      {
        area: 'Platform',
        title: 'Variant system extended to three homepages',
        what: 'The homepage variant ids are now original (A1), original-enhanced (A2) and ownership (B). The preview switch lists all three (short A1 / A2 / B labels on phones), the Homepage Variant setting accepts original-enhanced as a mode, and the split-test readout shows a third column for A2. Signups made from A2 are attributed to it.',
        why: 'Serving A2 to everyone is one setting change, and its visits and signups are counted from the day it goes live so a later comparison is honest.',
        how: 'Admin → Config → Homepage Variant: set the mode to original-enhanced to show A2 to all visitors. Stats appear in the same card.',
      },
    ],
    knownLimits: [
      'Split mode still alternates only between A1 and B; A2 is not part of the 50/50 rotation yet. To test A2 against another variation, switch the mode manually.',
      'A2 statistics start at zero with this release — there is no historical traffic for it.',
      'Variation A1 and Variation B were not changed in this release.',
    ],
    verified:
      'Build- and type-checked. A2 was rendered on the development server at desktop and phone widths and reviewed section by section (hero orphan and image-frame sizing fixed during review); the three-button switch and the A2 preview URL were checked in a browser. Admin mode set to original-enhanced was not exercised end to end in a browser.',
  },
  // --------------------------------------------------------------------------
  {
    version: '0.15',
    date: 'September 6, 2026',
    title: 'Website Tiers (Basic vs. Full) + Variation B Design Pass',
    summary:
      'The practice website now comes in two levels that match the plans: the Free plan gets a Basic one-page website, and Starter ($39) unlocks the Full website — dedicated service pages, "Write with AI" editing, your own photos, and removal of the "Made with" footer line. Every one of those four features is enforced on the server, not just hidden in the builder, and the Settings → Subscription tab now shows the three real tiers. Separately, Variation B of the homepage got an expert design pass: an editorial layout built on typography and hairlines instead of stacked cards, one realistic practice-site illustration, and a calmer rhythm of light and warm sections. Variation A (original) is untouched.',
    areas: ['Website', 'Home & Navigation', 'Onboarding', 'Platform'],
    highlights: [
      'Free = Basic website (one page, all core sections, all six templates, edit every line yourself). Starter = Full website (service pages, Write with AI, photo uploads, no "Made with" line)',
      'Locked features show a quiet "Starter" notice in the builder with a link to the Subscription tab — nothing already published was removed',
      'Settings → Subscription rewritten as three tiers (Free / Starter $39 / Pro $99) and reachable directly at /settings?tab=subscription',
      'Variation B redesigned: editorial hero with a serif-italic accent, numbered "How it works", first-week timeline, hairline pricing columns, warm section tint, light footer',
    ],
    changes: [
      {
        area: 'Website',
        title: 'Two website tiers, defined in one place',
        what: 'A single definition (lib/website-plan.ts) lists what each plan\'s website includes. Basic (Free): a one-page practice website that is live today, with about, services, insurance, FAQ, booking and contact sections, all six psychiatry-specific templates, and full manual editing. Full (Starter and Pro): everything in Basic plus dedicated service pages with their own URLs, "Write with AI" conversational editing, uploading your photo and a hero image, and hiding the "Made with" footer line. Templates are deliberately not gated — a Free site should still look like a real practice.',
        why: 'The Free tier needs to be genuinely useful (a real, live website) while giving a concrete, visible reason to move to Starter. Keeping the rules in one file means the builder, the APIs and the public page can never disagree about what a plan includes.',
        how: 'Nothing to configure. The plan on your account decides which level you get; the builder tells you exactly what Starter adds where it applies.',
      },
      {
        area: 'Website',
        title: 'Server-side enforcement of Starter features',
        what: 'Creating a service page, running a Write-with-AI edit, and uploading a photo now return a clear "upgrade required" response for Free accounts. Saving website settings with the "Made with" line hidden is ignored for Free accounts, and the public practice page itself re-checks the owner\'s plan before hiding the line — so the badge cannot be removed by editing a request by hand.',
        why: 'A tier that is only hidden in the interface is not a tier. Enforcing on the server keeps the plans honest and makes the upgrade path meaningful.',
      },
      {
        area: 'Website',
        title: 'Builder shows locks instead of dead ends',
        what: 'On the Free plan the Content tab shows a dashed "Starter" notice in place of the AI editor, the Service Pages tab shows the same notice in place of the create form (existing pages stay listed and editable), and the "Made with" switch in Settings becomes a labelled Starter feature. Each notice links to the Subscription tab with the price ($39/mo) stated. In the image picker, a photo upload attempt on Free explains that the built-in image library is still available.',
        why: 'People should always know why something is unavailable and what it costs to unlock — never see a button that silently fails.',
        how: 'Website → Content, Service Pages, or Settings on a Free account.',
      },
      {
        area: 'Onboarding',
        title: 'Settings → Subscription shows the three real tiers',
        what: 'The old Free/Pro toggle was replaced by three columns — Free $0 (Get set up), Starter $39 (Build your referral list, marked most popular), Pro $99 (Stay top of mind) — each listing referral limits and which website level it includes. The tab opens directly from /settings?tab=subscription, which is where builder locks send you.',
        why: 'The pricing shown inside the product now matches the homepage and the website tiers, so there is one story everywhere.',
        how: 'Settings → Subscription, or any "See the Starter website" link in the builder.',
      },
      {
        area: 'Public Pages',
        title: 'Copy updated for Basic vs. Full',
        what: 'The practice-websites landing FAQ ("What does it cost to launch?") and the llms.txt plan lines now describe the Basic website on Free and the Full website on Starter.',
        why: 'Public pages should describe the same two tiers the product enforces.',
      },
      {
        area: 'Home & Navigation',
        title: 'Variation B design pass',
        what: 'The layout no longer relies on uniform rounded cards with centered eyebrows. The hero is an editorial 12-column composition: a thin rule and eyebrow, "More patients." set large with "Less marketing." in serif italic navy, and a realistic practice-website illustration (a fictional PMHNP practice, labelled as such) sitting in an offset outline frame. Below it a hairline-divided three-column list states what you get. "How it works" uses a sticky heading and a numbered 01/02/03 list on a warm off-white band; "Your first week" is a four-point timeline; the Academy section pairs a headline with a numbered two-column course list; pricing is three columns separated by hairlines with a navy rule on the featured Starter column and a "Your website, by plan" block that reuses the same tier definition as the product; the closing call to action and a light, six-link footer finish the page.',
        why: 'The previous version read as machine-made: identical cards, identical spacing, an eyebrow above every heading. Typographic hierarchy, hairlines, one accent colour plus a serif italic, and alternating light and warm bands give it the feel of a designed brand page — and it is lighter to read on a phone.',
        how: 'Sign out and open /?v=ownership, or use the floating A/B switch. Variation A is unchanged at /?v=original.',
      },
      {
        area: 'Home & Navigation',
        title: 'One product illustration',
        what: 'The unused referral-map and pipeline mock components were deleted; the single remaining illustration is a realistic one-page practice site (nav, hero, trust strip, three services, booking button) rather than an abstract wireframe.',
        why: 'A recognisable website is a better promise than a generic box diagram, and less code to keep in sync.',
      },
    ],
    knownLimits: [
      'There is still no billing: the Starter and Pro buttons in Settings are disabled with a "coming soon" note, and plans are changed by the team. The tiers, limits and website levels are real; the checkout is not.',
      'Service pages that Free accounts created before this release remain published and editable; only creating new ones requires Starter.',
      'The Free tier keeps all six templates on purpose.',
    ],
    verified:
      'Build-tested. Full-page desktop and phone captures of /?v=ownership reviewed for layout. The Free-plan gates were verified by code review and build only — not exercised with a Free account in the browser.',
  },
  // --------------------------------------------------------------------------
  {
    version: '0.14',
    date: 'September 6, 2026',
    title: 'Simplified Homepage Variation (B) + Front-End A/B Switch',
    summary:
      'Variation B was rewritten. The "own, don\'t rent a listing" framing assumed visitors already think about directories as a strategy; most solo PMHNPs do not, so it has been replaced with a plain-language, outcome-first message: "More patients. Less marketing." The page is also much simpler — six sections instead of eleven, one product illustration, no scroll-reveal animation, and shorter pricing bullets. A floating A/B switch lets you flip between Variation A (original) and B on the live site. The original homepage is untouched.',
    areas: ['Home & Navigation', 'Platform'],
    highlights: [
      'Variation B now leads with "More patients. Less marketing." and explains where new patients actually come from (found, referred, know what to do next)',
      'Layout cut from eleven sections to six; comparison strip, three "pillar" sections, forum quotes, and coming-soon rail removed from this variation',
      'Floating A/B switch (bottom-left) appears after opening /?v=original or /?v=ownership while signed out; pick a variation and plain "/" keeps showing it until you hide the switch',
      'Admin → Config → Homepage Variant readout now labels the variations "A · Original" and "B · Simplified"',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Variation B rewritten around outcomes, not ownership',
        what: 'The hero now reads "More patients. Less marketing." with a sub-line that says you opened a practice, not a marketing department. The "Rented vs. owned" strip and the three "Own your…" pillar sections were replaced by a single "How it works" section: 1) Be easy to find (website), 2) Get referred (therapists and primary care near you), 3) Know what to do next (Academy). Pricing tier names changed to plain jobs — Get set up / Build your referral list / Stay top of mind — with four or five bullets each. Prices and limits are unchanged (Free / $39 Starter / $99 Pro).',
        why: 'Feedback on the previous version: most NPs are not at the point of weighing "renting" a listing against owning a site, so the contrast landed as jargon, and the page had grown complex. The new copy meets people where they are — a new or half-empty caseload and no idea where patients come from.',
        how: 'Preview at /?v=ownership (the internal id for Variation B is unchanged so existing split-test data keeps counting). The original remains at /?v=original.',
      },
      {
        area: 'Home & Navigation',
        title: 'Simpler design',
        what: 'Six sections: hero with one practice-website illustration, How it works, Your first week, Growth Academy (all ten course names shown as chips, certificates noted), Pricing, and a final call to action. Scroll-reveal animation was removed so the whole page renders immediately, including for reduced-motion users and full-page screenshots. The referral-map and handwritten-card imagery were dropped from this variation; the compare-with-listing-services link was removed from its footer (the /compare page itself is still live).',
        why: 'Fewer ideas per screen, one accent color, and no motion make the page calmer and faster to read on a phone.',
      },
      {
        area: 'Platform',
        title: 'Front-end A/B switch',
        what: 'A small floating pill (bottom-left) with two buttons — "A · Original" and "B · Simplified" — plus a note of what visitors currently see and a hide button. Choosing a variation stores a 30-day preview cookie, so the plain homepage address keeps showing your pick until you hide the switch. It only appears after you open /?v=original or /?v=ownership; ordinary visitors never see it.',
        why: 'Switching back and forth to compare the two pages should not require typing URLs or changing the admin setting that controls what the public sees.',
        how: 'Sign out, open /?v=original, and use the pill at the bottom-left. Click the × to hide it and go back to whatever the admin setting serves.',
      },
    ],
    knownLimits: [
      'The switch is a preview tool for you; it does not change what visitors see. Use Admin → Config → Homepage Variant for that.',
      'Signed-in users are still sent to the dashboard from "/", so previewing requires being signed out.',
    ],
    verified: 'Build-tested. Browser-checked: /?v=ownership renders the new Variation B, /?v=original still renders the original, and the floating switch flips between them and pins the choice on plain "/".',
  },
  // --------------------------------------------------------------------------
  {
    version: '0.13',
    date: 'September 6, 2026',
    title: 'Ownership Homepage Variation, Split Testing, Starter Tier, Visibility Check',
    summary:
      'A second homepage built around one idea — own your practice\'s growth instead of renting a directory listing — now runs alongside the original. You pick which one visitors see (new, original, or a 50/50 split) from Admin → Config, and the split records exposures and attributed signups. It ships with a $39 Starter tier, an honest comparison page for listing-management services, a free instant Visibility Check, Google sign-in, and an llms.txt file for AI assistants. Nothing on the original homepage was removed.',
    areas: ['Home & Navigation', 'Public Pages', 'Onboarding', 'Platform'],
    highlights: [
      'New "ownership" homepage variation; the original is kept and can be restored in one click',
      'Admin → Config → Homepage Variant: ownership / original / split, plus a conversion readout per variation',
      'Job-named pricing: Free "Get live and get learning", Starter $39 "Build your pipeline", Pro $99 "Put your name in their hands"',
      '/compare/listing-services and /visibility-check are live and public',
      '"Continue with Google" appears on both homepages once Google credentials are added',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Ownership homepage variation',
        what: 'A full second homepage: an H1 of "Own your practice\'s growth. Don\'t rent a listing." with the empathy line as the sub-head; a rented-vs-owned contrast strip; three pillars (a front door you own, a referral pipeline you run, know-how you keep) each illustrated with a CSS product mock labelled "Illustration · sample data" instead of stock photography; a first-week plan; the same three forum quotes as the original; pricing with three tiers; a coming-soon rail that points to the Academy lesson for each unbuilt tool; and a footer with the compare page, visibility check, research, how it\'s built, and release notes. Sections reveal on scroll but are always visible when motion is reduced or before scripts load, so a full-page render is never blank.',
        why: 'Being found by name is housekeeping, not patient acquisition. The variation says plainly what the product is for — assets the NP owns — so a visitor can tell in one screen whether this is for them.',
        how: 'It is the default homepage for signed-out visitors. Preview it any time at /?v=ownership; the original is at /?v=original.',
      },
      {
        area: 'Platform',
        title: 'Homepage variant control and split test',
        what: 'A new admin setting, landing_variant_mode (Admin → Config → Homepage Variant), accepts ownership, original, or split. In split mode each visitor is assigned a variation at random (50/50) and pinned to it with a 90-day cookie so they never flip between designs. Each homepage records one exposure per visitor session, and every signup records which variation it came from. The Homepage Variant card shows visits, signups, and conversion for each variation over the last 90 days with a preview link to each.',
        why: 'You asked to keep the original homepage so you can go back to it and, ideally, split test. The cookie pin and per-variation attribution are what make a split test meaningful rather than noisy.',
        how: 'Admin → Config → Homepage Variant. Type ownership, original, or split into the landing_variant_mode field and save. The ?v= preview parameter always overrides the setting for that page load.',
      },
      {
        area: 'Onboarding',
        title: 'Starter tier and job-named pricing',
        what: 'Pricing on the new variation shows Free ($0, "Get live and get learning"), Starter ($39/month, "Build your pipeline": 75 referral contacts, 10 provider searches a day, 25 AI-drafted intros and follow-ups a month, weekly digest), and Pro ($99/month, "Put your name in their hands"). Starter limits are recognised by the subscription API, and the plan a visitor clicked is recorded with their signup so you can see which tier draws interest.',
        why: 'Solo NPs weighing a listing service at a comparable price point need an in-between option, and naming tiers by the job they do makes the choice about outcomes instead of feature counts.',
        how: 'Choosing Starter or Pro on the homepage opens signup with that tier named at the top. Accounts still start on Free; there is no billing yet.',
      },
      {
        area: 'Public Pages',
        title: '/compare/listing-services',
        what: 'A public, generic comparison of done-for-you directory listing services and NP Marketing Hub across seven rows: what you get, who does the work, time to first result, who it is built for, whether it creates new demand, what happens when you cancel, and directory listings. No company is named. The directory-listings row states that our tooling is not live and the Academy teaches it today. Renders as a table on desktop and stacked cards on phones.',
        why: 'Visitors compare anyway; giving them a fair table — including the row where the other side wins — builds more trust than avoiding the topic.',
        how: 'Linked from the homepage contrast strip and footer, or visit /compare/listing-services.',
      },
      {
        area: 'Public Pages',
        title: 'Free instant Visibility Check',
        what: 'At /visibility-check an NP enters first name, last name, state, ZIP, and optionally city and NPI. Without any email or phone, the check reports: NPI registry record (found, with credential, taxonomy, and location); whether the NPI address matches where they said they practice; whether they own a practice website on NP Marketing Hub; and how many therapists, psychologists, social workers, and family/internal-medicine providers the NPI registry lists in their three-digit ZIP area (shown as "200+" when capped). Google Business Profile, Psychology Today, and reviews are shown as "Couldn\'t check" with a link to the relevant Academy lesson. A "Fix these first" list links each gap to the Website Builder, the Referral Network, or NPPES. Only an anonymous count by ZIP area is stored. Rate-limited to ten checks per connection per ten minutes.',
        why: 'A lead magnet that is instant and honest. It only claims what public records confirm, and every "not found" turns into an owned next step.',
        how: 'Visit /visibility-check or use the "Check how findable you are" link on the homepage.',
      },
      {
        area: 'Onboarding',
        title: 'Sign in with Google',
        what: 'Both homepages show a "Continue with Google" button above the email form. It renders only when Google credentials are configured on the server. Signing in with a Google address that already has an email-and-password account links the two rather than creating a duplicate. Accounts created through Google are recorded with signup source "google" and have no password; the email login form tells them to use Google.',
        why: 'One click removes the most common drop-off point on a signup form.',
        how: 'Add the Google Client ID and Client Secret in the app settings and redeploy; the button appears automatically.',
      },
      {
        area: 'Platform',
        title: '/llms.txt for AI assistants',
        what: 'A plain-text file at /llms.txt describing what the platform is, who it is for (PMHNPs only), what is live, what is coming soon, the three pricing tiers, key page URLs, and facts to keep straight (not a directory, not an agency, no invented metrics).',
        why: 'People increasingly ask AI assistants what a product does. This gives them an accurate source to quote.',
      },
    ],
    fixes: [
      'The subscription API now returns limits for any known plan (free, starter, pro) instead of treating everything that is not Pro as Free.',
      'Signups from the original homepage are now tagged with their variation so the split-test readout covers both sides.',
    ],
    knownLimits: [
      'Google sign-in stays hidden until a Google Client ID and Secret are configured; the credentials are placeholders right now.',
      'Starter is a pricing and plan-limit definition only. No payment processing is wired, and the Settings page still offers Free/Pro switching only; accounts created from the Starter button start on Free.',
      'The Visibility Check verifies only the NPI registry and NP Marketing Hub data. It does not check Google, Psychology Today, review sites, or personal websites, and says so.',
      'Referral-source counts use the NPI registry\'s three-digit ZIP prefix and cap at 200 per specialty group, so dense metro areas read "200+".',
      'Split-test exposure tracking started with this release; earlier traffic is not counted, and the rate limit on the Visibility Check is per server instance.',
    ],
    verified: 'Build-tested. Browser-checked: /?v=ownership and /?v=original render their respective homepages; /compare/listing-services, /visibility-check, and /llms.txt load publicly; a real Visibility Check was run against the NPI registry. Google sign-in could not be exercised because no Google credentials are configured yet.',
  },
  // --------------------------------------------------------------------------
  {
    version: '0.12',
    date: 'September 6, 2026',
    title: 'Roadmap Navigation Cleanup + Release Notes URL',
    summary:
      'The Roadmap tabs no longer hide below a long strategy card in a side-scrolling strip. Navigation now sits directly under the page title, grouped into four labeled sets, and the tab you are on lives in the URL so it can be shared or bookmarked. Release Notes also has its own page at /release-notes, linked from the sidebar and the ⌘K search.',
    areas: ['Home & Navigation', 'Platform'],
    highlights: [
      'Roadmap tabs moved to the top of the page and grouped: What\'s shipped, Product strategy, Academy & members, Quality',
      'The active tab is in the URL (e.g. /roadmap?tab=release-notes) — shareable and bookmarkable',
      'New standalone page: /release-notes, plus a sidebar link and a ⌘K search entry',
      'The "One Practice Growth OS" north-star card moved into its own tab instead of pushing everything down',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Grouped roadmap navigation at the top of the page',
        what: 'The fourteen roadmap tabs were a single horizontal strip that sat under a tall north-star card, so you had to scroll down and then slide sideways to find a tab. The strip is replaced by one card directly under the title with four labeled groups of pill-style tabs: What\'s shipped (Feature Tracker, Release Notes), Product strategy (North Star, Website Builder, Get Found on Google, Engagement Strategy, Research Library, AI Automation, Growth Intelligence), Academy & members (Academy Growth, Academy Audit, Certificates, Onboarding), and Quality (UX Intelligence, QA & Testing). Pills wrap on small screens instead of scrolling off the edge.',
        why: 'A roadmap you cannot navigate is a roadmap nobody reads. Grouping also makes it obvious which tabs are about things that shipped versus things being planned.',
        how: 'Open the Roadmap; the groups are the first thing under the title. Tap any pill to switch.',
      },
      {
        area: 'Platform',
        title: 'Tab state in the URL',
        what: 'The selected tab is written to the address bar as ?tab=<name> (for example /roadmap?tab=release-notes). Opening a link with a tab parameter lands on that tab; an unknown value falls back to the Feature Tracker, which is now the default tab.',
        why: 'You can send a teammate straight to the Release Notes or the Website Builder research instead of describing where to click.',
        how: 'Switch tabs and copy the address bar, or type the tab parameter directly.',
      },
      {
        area: 'Platform',
        title: 'Standalone /release-notes page',
        what: 'Release Notes now renders on its own page at /release-notes with the same header, area filters, and expandable release cards as the Roadmap tab, plus a "Back to the Roadmap" link. The page is public like the Roadmap, appears under Account in the sidebar, and is searchable in ⌘K under "Release Notes".',
        why: 'Release notes are something you link to — from a support reply, a team message, or a bookmark — so they needed a direct address.',
        how: 'Visit /release-notes, use the sidebar link under Account, or press ⌘K and type "release".',
      },
      {
        area: 'Home & Navigation',
        title: 'North Star card moved into its own tab',
        what: 'The "One Practice Growth OS" unification card that used to sit above the tabs is now the North Star tab inside Product strategy. Nothing in it was removed.',
        why: 'It is a strategy reference, not something to read on every visit; keeping it above the tabs was the main reason the tabs were out of view.',
      },
    ],
    knownLimits: [
      'Only the roadmap tab is stored in the URL; filters inside a tab (area filter, wave filters) are not.',
    ],
    verified: 'Build-tested and browser-checked on desktop: grouped navigation renders under the title, tabs switch and update the URL, /roadmap?tab=release-notes opens directly on Release Notes, and /release-notes renders standalone.',
  },
  // --------------------------------------------------------------------------
  {
    version: '0.11',
    date: 'September 6, 2026',
    title: 'Release Notes & Change Log',
    summary:
      'The Roadmap now carries an in-depth Release Notes section that describes every shipped change — what changed, why it matters, and how to use it — and the team process now requires a Roadmap update plus a release note for every change going forward.',
    areas: ['Platform'],
    highlights: [
      'New Release Notes tab on the Roadmap, newest release first',
      'Every entry explains what changed, why, and how to use it',
      'Filter by area (Website, Referrals, Academy, Home, Onboarding, Google, Public Pages, Platform)',
      'Seeded with the full history from the first easy-button features to the focused launch',
    ],
    changes: [
      {
        area: 'Platform',
        title: 'Release Notes tab',
        what: 'A new tab on the Roadmap lists every release as an expandable card: version, date, summary, highlights, grouped changes, fixes, known limits, and how it was verified. The latest release is open by default; older ones are one tap away.',
        why: 'Practice owners and the team can see exactly what changed and when, without digging through the Feature Tracker or guessing from the UI.',
        how: 'Roadmap → Release Notes. Use the area chips at the top to narrow to, for example, only Website changes.',
      },
      {
        area: 'Platform',
        title: 'Roadmap + release note on every change (process)',
        what: 'From this release on, each shipped change adds or updates a Feature Tracker item and a Release Notes entry before it goes live.',
        why: 'Keeps the Roadmap a trustworthy single source of truth instead of an occasionally-updated list.',
      },
    ],
    knownLimits: [
      'Dates before September 2026 are month-level approximations (marked "approx.") — exact days were not recorded at the time.',
    ],
    verified: 'Build-tested; Release Notes tab checked in the browser on desktop.',
  },

  // --------------------------------------------------------------------------
  {
    version: '0.10',
    date: 'September 5, 2026',
    title: 'Public Site Honesty & Polish Pass',
    summary:
      'Live practice sites at /practice/[slug] now show only what is true about the provider — real name or practice name, real licenses and insurers, no sample reviews, no stock photo standing in for the provider — with cleaner section layout on every screen size. Triggered by a review of a real account whose public site still carried template placeholder data.',
    areas: ['Website', 'Public Pages'],
    highlights: [
      'Sample template testimonials are never rendered on a live site',
      'Trust badges are data-backed only — no hardcoded "Board-Certified" or "Telehealth Available"',
      'About heading falls back safely: real name → practice name → "About the Practice"',
      'Comma-separated service lists render as a checklist grid',
      'Choosing a new template keeps every word you wrote',
    ],
    changes: [
      {
        area: 'Website',
        title: 'Placeholder testimonials hidden everywhere',
        what: 'A shared helper recognizes every sample testimonial that ships with the templates. The public renderer drops them (and hides the section when nothing real remains); the in-app canvas shows an amber note that sample reviews are hidden until you add real ones.',
        why: 'Fabricated patient quotes on a healthcare site are an ethics and FTC problem, and they undermine trust the moment a patient notices.',
        how: 'Add real testimonials in the Testimonials section of the editor; they appear on the live site as soon as you publish.',
      },
      {
        area: 'Website',
        title: 'Data-backed trust strip and contact card',
        what: 'Badges are derived from your profile: certifications, years in practice, "Licensed in Georgia" / "Licensed in 3 States", "Accepts Aetna & BCBS + 1 more", and telehealth only if your own copy mentions it. The strip disappears when there is nothing to show. The contact card lists City, ST ZIP, licensed states, telehealth (if mentioned), and accepted insurers.',
        why: 'Every claim on the page can be traced to something you actually entered.',
        how: 'Update Settings → Practice Profile (certifications, years, states, insurances) and republish.',
      },
      {
        area: 'Website',
        title: 'Provider name and photo rules',
        what: 'The About heading uses your first + last name, then your practice name, then "About the Practice" — never a login handle such as "testing". No stock image is shown as "you"; About renders text-only until you upload a provider photo. The hero eyebrow reads "Psychiatric Care · City, ST".',
        why: 'Prevents embarrassing placeholder names and misleading photos on a site patients will actually visit.',
      },
      {
        area: 'Website',
        title: 'Layout consistency',
        what: 'Name-only service lists (three or more, no descriptions) render as a compact checklist grid; single-line comma/semicolon lists are split into items. Insurance, FAQ, Booking, and Contact sections share the same centered title style with eyebrows.',
        why: 'Older sites created from comma-separated copy looked like a run-on paragraph; now they read as a scannable list.',
      },
      {
        area: 'Website',
        title: 'Template switching keeps your copy',
        what: '"Change template" now fills only empty hero/about/services/FAQ fields and never applies template testimonials.',
        why: 'Trying a new look should never overwrite the copy you already wrote.',
      },
      {
        area: 'Website',
        title: 'Review prompt only when Google is connected',
        what: 'The "How was your experience?" survey widget appears only when a Google Business listing is connected to the profile.',
        why: 'Avoids a review prompt that leads nowhere.',
      },
    ],
    fixes: [
      'Starter-copy banner ("Write with AI") now appears for any site whose copy was not AI-written, including pre-existing sites with no copy source recorded.',
    ],
    verified:
      'Browser-verified on two real accounts (a legacy template-data site and a freshly generated one); builder canvas and template switching build-tested.',
  },

  // --------------------------------------------------------------------------
  {
    version: '0.9',
    date: 'September 5, 2026',
    title: 'Website Launch Review + AI-First Draft',
    summary:
      'Finishing the website wizard now lands you on one calm review of your own site — real name, real focus areas, real area — with a short readiness checklist and a single Publish button. The old post-wizard screen stacked seven intro surfaces and could show template placeholders like "About Your Name"; both problems are gone.',
    areas: ['Website'],
    highlights: [
      'Personalized draft saved instantly from your answers, then upgraded by AI in your voice',
      'One Launch Review header replaces seven stacked intro cards',
      'Readiness checklist scrolls to the exact section that needs attention',
      'Post-publish next steps: Referral Network, Academy course, and an honest Coming-soon card',
      'Fixed a save bug that reset personalization to "Your Name"',
    ],
    changes: [
      {
        area: 'Website',
        title: 'Instant draft, then AI upgrade',
        what: 'The wizard saves a deterministic draft built from your profile the moment you finish, so there is never a blank template. AI then rewrites the copy in your voice; if it cannot finish in time or fails validation, the starter draft stands and a one-tap "Write with AI" button waits in the review.',
        why: 'No more blank "Your Name" sites, and no waiting on a spinner to see something real.',
        how: 'Complete the wizard → the Launch Review shows your draft. If it says "Your draft uses starter copy", tap Write with AI.',
      },
      {
        area: 'Website',
        title: 'Practice-type copy playbook',
        what: 'AI copy follows a PMHNP playbook: 6th–8th grade reading level, benefit-first headlines that name the concern, real trust signals, no outcome guarantees or "cure" language, no invented testimonials, and a 988 crisis note. Drafts are validated (hero length, About length, at least three services and FAQs) before they replace your copy.',
        why: 'Consistent, compliant, readable copy — and a single place to add new practice types later.',
      },
      {
        area: 'Website',
        title: 'Launch Review header',
        what: 'States: "almost ready" (N essentials left, Publish disabled), "ready to publish", and "is live" (checklist collapses; View live site + Republish; "unpublished edits" only when truly dirty). An overflow menu offers Save draft now, Change template, Rewrite all copy with AI, and Start over from the wizard.',
        why: 'One clear status and one clear action instead of a pile of banners.',
        how: 'Tap any checklist item to jump to that section of the page; profile items open Settings.',
      },
      {
        area: 'Website',
        title: 'Next steps after first publish',
        what: 'Three cards appear after your first publish: pair the site with your Referral Network, open the practice-website Academy course, and a clearly labeled "Coming soon" card for Get Found on Google.',
        why: 'Momentum — the site is live, here is what to do next.',
      },
      {
        area: 'Home & Navigation',
        title: 'Recommendations respect the focused release',
        what: 'Next Best Action, the Growth OS next step, and the dashboard next-milestone all skip Coming-soon tools.',
        why: 'Nothing nudges you toward a tool you cannot open yet.',
      },
    ],
    fixes: [
      'Saving website settings previously returned no user/profile data, so every save wiped personalization back to "Your Name" — root cause of the placeholder screenshots. Fixed.',
      '"You have unpublished edits" no longer appears immediately after publishing (empty fields are now normalized consistently).',
    ],
    knownLimits: [
      'AI drafting is nondeterministic; occasionally it falls back to the starter draft. The Write with AI button covers that case.',
    ],
    verified:
      'Browser-verified end-to-end on a fresh account: signup → onboarding → wizard → Launch Review → checklist → save → publish → next steps → public site.',
  },

  // --------------------------------------------------------------------------
  {
    version: '0.8',
    date: 'September 2026',
    dateApprox: true,
    title: 'Focused MVP Release — Website + Referrals + Academy',
    summary:
      'The app now launches with two finished tools you can win with today — your Practice Website and your Referral Network — plus the full Growth Academy. Every other tool stays visible with its full description, is marked "Coming soon", and points you to the course that teaches it now. Applies to every account; no grandfathering.',
    areas: ['Home & Navigation', 'Referrals', 'Academy', 'Onboarding', 'Public Pages', 'Platform'],
    highlights: [
      'Six-item sidebar: Home · My Website · My Referral Network · Growth Academy · Roadmap · Settings',
      'Coming-soon tools keep their descriptions, link to the Academy course, and offer the closest thing you can do now',
      'Card Studio: design, order, and track handwritten referral cards in one place',
      'New public /referral-network page; honest Available-now / Coming-soon chips on the home page',
      'Admin release switch to reveal every tool again',
    ],
    changes: [
      {
        area: 'Platform',
        title: 'Release switch',
        what: 'A single admin setting (Admin → Config → Release Mode) controls focused mode. Coming-soon tools are marked locked and render a Coming Soon screen with the verbatim tool description, a "Learn it now" Academy link, the closest available action, and a "Tell me when it is ready" button that records interest.',
        why: 'Launch with confidence on two polished tools while keeping the full vision visible and one switch away.',
      },
      {
        area: 'Home & Navigation',
        title: 'Two-pillar Home',
        what: 'Home opens on two pillars — get your website live, build your referral network — and daily moves are filtered to those goals. Command search tags unavailable tools "Soon".',
        why: 'One screen, two clear jobs.',
      },
      {
        area: 'Onboarding',
        title: 'Two onboarding tracks',
        what: 'Onboarding forks to Referrals or Website and lands you in the matching tool. Signing up from the referral-network landing page pre-selects the referrals goal.',
        why: 'The promise on the landing page matches the first screen after signup.',
      },
      {
        area: 'Referrals',
        title: 'Card Studio and pipeline fixes',
        what: 'One Card Studio combines card design, ordering, and order history. Contact detail, pipeline, and card-order screens received targeted fixes; /referrals?tab=discover deep-links to provider discovery.',
        why: 'The handwritten-card flow is the signature referral feature and needed to be seamless.',
      },
      {
        area: 'Academy',
        title: 'Academy stays whole',
        what: 'All 10 courses remain live. The learning page labels courses whose tool is available now and sorts them first.',
        why: 'Education is never watered down by the focused release.',
      },
      {
        area: 'Public Pages',
        title: 'Honest landing pages',
        what: 'Removed a fabricated "500+ PMHNPs" claim; features grid shows Available-now / Coming-soon chips with Academy links; results timeline labeled illustrative. New /referral-network page mirrors /practice-websites (facts checked against the code: 8 provider types, 4 pipeline stages, real pen-and-ink cards); sample pipeline mock labeled "Sample data".',
        why: 'Every public claim is true today.',
      },
    ],
    fixes: [
      'Logged-out visitors to /referral-network were bounced to the home page — added to the public allowlist.',
      'Referral-network hero clipped on 390px phones — fixed grid sizing.',
      'Upgrade-card text contrast improved in the sidebar.',
    ],
    knownLimits: ['Free-tier handwritten-card credit policy is still undecided (credits required today).'],
    verified: 'Browser-verified on desktop (1024px) and mobile (390px) for all three public pages.',
  },

  // --------------------------------------------------------------------------
  {
    version: '0.7',
    date: 'July 2026',
    dateApprox: true,
    title: 'Calm Front Doors, Adaptive First Win & Post-Onboarding Cleanup',
    summary:
      'Busy tools now open with a simple "what would you like to do?" screen; onboarding ends with a goal-specific first win; the first minutes after onboarding no longer fire false alarms; and the landing-page demo was rebuilt as an auto-playing walkthrough with an illustrative (never guaranteed) results timeline.',
    areas: ['Referrals', 'Onboarding', 'Home & Navigation', 'Public Pages'],
    highlights: [
      'Reusable Tool Launcher front door applied to Reviews and Referrals',
      'Returning users skip the menu and land where they left off',
      'Onboarding step 5 delivers a real first win per goal (live NPI scan, Google path, first moves, bio draft)',
      'No day-zero "streak at risk" or "pipeline needs attention" alarms',
      'Auto-playing "Watch It Work" landing demo',
    ],
    changes: [
      {
        area: 'Referrals',
        title: 'Tool front doors',
        what: 'Reviews opens with three choices (get reviews, reply to a review, collect private feedback); Referrals opens with two (build & nurture your network, design & send cards). Picking one opens just that surface with a small switcher to hop between them. Your last choice is remembered so you skip the menu next time; deep links still work.',
        why: 'Website Builder and Get Found on Google felt calm because they lead with a choice; this brings the same feel to the busiest tools.',
      },
      {
        area: 'Onboarding',
        title: 'Adaptive first win',
        what: 'Referrals goal: a live NPI Registry scan shows real referral-fit providers near your ZIP plus a drafted intro email, then drops you into your pipeline. Visibility goal: one Google Business question yields a drafted post or a drafted profile description plus a claim checklist. Patients goal: your first three daily moves previewed. Brand goal: a bio first draft handed to Write My Bio.',
        why: 'You leave onboarding having already done something real.',
      },
      {
        area: 'Referrals',
        title: 'Referral hub declutter',
        what: 'Pipeline first; the value forecast shows on first visit only; the profile prompt shrinks to a one-line banner that disappears when your profile is complete.',
        why: 'The work surface is the star.',
      },
      {
        area: 'Home & Navigation',
        title: 'Post-onboarding landing cleanup',
        what: 'Streak-at-risk and pipeline nudges wait for real history; the "Let us get your first win" pop-up no longer repeats after onboarding; the dashboard puts today\'s moves first; Write My Bio opens straight onto your draft when arriving from onboarding.',
        why: 'A brand-new account should never be told its streak is broken.',
      },
      {
        area: 'Public Pages',
        title: 'Landing demo rebuilt',
        what: 'Eight auto-playing scenes with play/pause, a tool chip row that checks off, and a final first-90-days scene explicitly labeled "Illustrative timeline — every practice grows at its own pace."',
        why: 'Sells the easy button and outcomes without fabricated statistics.',
      },
    ],
    verified: 'Referrals onboarding path browser-verified end-to-end; other onboarding paths verified on their destination pages.',
  },

  // --------------------------------------------------------------------------
  {
    version: '0.6',
    date: 'July 2026',
    dateApprox: true,
    title: 'Guided Google Setup Tracker & Just-in-Time Profile',
    summary:
      'Get Found on Google became a step-by-step, checkable setup tracker with saved progress and done-for-you assists, and tools began asking for profile details only at the moment they unlock value.',
    areas: ['Google', 'Platform'],
    highlights: [
      '9-step Google Business setup library, filtered to your path, one step open at a time',
      'AI-drafted business description and a 45–60 second video-verification script',
      'Licensed states captured inside the tools that need them and synced everywhere',
    ],
    changes: [
      {
        area: 'Google',
        title: 'Setup tracker',
        what: 'Your four-question readiness result becomes a personalized plan with a progress bar and resume-where-you-left-off. Steps deep-link into the right Google Business Profile screens. Assists: HIPAA/FTC-safe business description, video-verification script with shot list, service areas pre-filled from your profile. The full guide and myth-busters remain as a collapsible reference.',
        why: 'Setting up a Google Business Profile is the most confusing task new practices face; this turns it into a checklist.',
      },
      {
        area: 'Platform',
        title: 'Just-in-time profile unlocks',
        what: 'Licensed states are asked inside Market Intelligence and ZIP Rotation, framed as unlocking multi-market reach. Answers save to one shared profile, so a state added in one tool appears in every other tool instantly.',
        why: 'One intent question upfront; everything else asked when it matters.',
      },
    ],
    knownLimits: ['Google step completion is self-reported — we cannot verify actions inside your Google account without Google sign-in.'],
    verified: 'Desktop browser-verified: plan generation, step completion, assists, persistence, cross-tool state sync.',
  },

  // --------------------------------------------------------------------------
  {
    version: '0.5',
    date: 'July 2026',
    dateApprox: true,
    title: 'MVP De-Clutter — Navigation, Tool Headers, Progressive Disclosure',
    summary:
      'Three waves of simplification: a starter sidebar organized around what a practice does, one consistent tool header replacing stacks of banners, big-number results with details tucked away, and mobile-ready tabs with a "More" menu.',
    areas: ['Home & Navigation', 'Platform'],
    highlights: [
      'Starter nav: Home · Grow your practice · Learn · Account, plus a "More tools" drawer',
      'Unified Tool Header with a "How it works" side-sheet and "Take the tour" button',
      'My Results leads with four headline numbers; charts behind "See details"',
      'Core tabs + "More" menu on Psychology Today, Referrals, and Community Groups',
      'Plain-language names: Psychology Today, My Results, Write My Bio',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Starter navigation',
        what: 'Grouped sidebar with power tools in a collapsible drawer that remembers its state; nothing removed, everything still searchable with ⌘K.',
        why: 'Twenty flat menu items overwhelmed new users.',
      },
      {
        area: 'Platform',
        title: 'Unified Tool Header',
        what: 'One tight row — icon, title, one-line description, "How it works" (opens the education panel in a side-sheet), and "Take the tour" where an interactive coach-mark tour exists. Value forecasts show on first visit only.',
        why: 'Tools used to push the actual work 500–700px down the page on first visit.',
      },
      {
        area: 'Home & Navigation',
        title: 'Progressive disclosure',
        what: 'Dashboard restructured core-first: momentum strip, today\'s plan, then collapsible "More ways to grow", "Your progress", and "Tips & help". My Results shows big numbers with details behind a toggle.',
        why: 'Lead with the answer; keep depth one tap away.',
      },
    ],
    verified: 'Desktop browser-verified; mobile safety by flex-wrap construction.',
  },

  // --------------------------------------------------------------------------
  {
    version: '0.4',
    date: 'July 2026',
    dateApprox: true,
    title: 'Website Studio — Guided Launch, Edit on the Page, Design & Publishing, Templates',
    summary:
      'The website builder was rebuilt around a "confirm, don\'t collect" guided launch, Mobirise-style editing directly on the page, a real design-and-publishing studio, six designer-grade templates with real rendered previews, and a professional /practice/[slug] public address — plus public marketing pages and sharing.',
    areas: ['Website', 'Public Pages'],
    highlights: [
      'Guided Launch wizard pre-filled from your profile',
      'Click-to-edit on the page with per-section toolbar, add-a-section picker, and an AI assistant bar',
      'Section layout variants, inline image management, six palettes + five font pairings',
      'Draft & Publish with a frozen published snapshot and dirty-aware badge',
      'Six named templates with real previews and distinct design personalities',
      'Public sites moved from /site/ to /practice/ (old links redirect)',
    ],
    changes: [
      {
        area: 'Website',
        title: 'Guided Launch (Phase 1)',
        what: 'Six-step wizard: conditions pre-checked from your specialties, audience, visual template gallery, essentials pre-filled from your profile, generate. Advanced editor preserved behind a skip link.',
        why: 'We already know the provider from onboarding — ask only what is new.',
      },
      {
        area: 'Website',
        title: 'Edit on the Page (Phase 2)',
        what: 'Inline click-to-edit for headline, about, services, testimonials, FAQs and contact fields with autosave; hover toolbar per section (move, hide, regenerate); curated "Add a section" picker; persistent "Ask the site assistant" bar.',
        why: 'No more edit-here/preview-there split.',
      },
      {
        area: 'Website',
        title: 'Design & Publishing Studio (Phase 3)',
        what: 'Hero/About/Services layout variants, image library + upload, six palettes and five font pairings, and Draft & Publish control that freezes a published snapshot so private edits never leak live.',
        why: 'Real control without freeform drag-anywhere (which breaks mobile).',
      },
      {
        area: 'Website',
        title: 'Template Gallery + Design Kits',
        what: 'Six templates (Calm & Clinical, Warm & Human, Modern Telehealth, Family & Youth, Recovery & Compassion, Elevated Slate) rendered with the same engine patients see, personalized with your profile in the preview. Each carries a design kit (eyebrows, hero decoration, radii, card style, title treatment).',
        why: 'Each template looks individually designed, not just recolored.',
      },
      {
        area: 'Public Pages',
        title: 'Marketing pages, checklist, and sharing',
        what: 'Public /practice-websites landing with live template previews; an 8-point Converting Psychiatric Website Checklist; a first-publish share moment; a share panel with QR code; optional "Made with NP Marketing Hub" footer badge. Signup carries intent (website / academy / referrals) to the right onboarding.',
        why: 'Turns the builder into a growth channel of its own.',
      },
    ],
    verified: 'Browser-verified across phases; legacy /site/ links verified to redirect.',
  },

  // --------------------------------------------------------------------------
  {
    version: '0.3',
    date: 'Mid-2026',
    dateApprox: true,
    title: 'Practice Growth OS — Learn → Act → Master',
    summary:
      'Tools and Academy lessons fused into one adaptive system: five pillars that pair a growth channel with its course, a persona-guided "Grow My Practice" journey, in-tool knowledge checks, a share-your-win engine with attribution, a retention layer (streaks, cohorts, spaced refreshers), momentum on the single Practice Growth Score, and configurable accreditation banners.',
    areas: ['Home & Navigation', 'Academy', 'Platform'],
    highlights: [
      'Five pillars: Psychology Today, Google, Referrals, Website, Reviews — each Learn + Act',
      'Guided journey ordered by your goal; weekly alternating learn/do focus',
      'Finish one lesson → its tool unlocks; use a tool → its lesson is suggested',
      'Program certificates auto-issued; certificate pages carry referral attribution',
      'One score only — no competing numbers',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Growth OS and Grow My Practice journey',
        what: 'Each pillar shows a state (start, level up, put it live, mastered) with one contextual CTA. The /grow journey orders pillars by your goal in a connected stepper; a compact card on Home summarizes it.',
        why: 'A guided path instead of a dashboard of options.',
      },
      {
        area: 'Academy',
        title: 'Learn in the flow of work',
        what: 'Each tool carries a slim, collapsible education panel with a quick knowledge check (points awarded once) and an "apply it now" action that scrolls to the tool. Weekly spaced refreshers revisit older checks.',
        why: 'Microlearning at the moment of need beats a separate course tab.',
      },
      {
        area: 'Platform',
        title: 'Momentum, wins, and retention',
        what: 'Daily score snapshots power "+N this week" and "Personal best" chips; new wins trigger a Facebook-first share dialog once; weekly streaks, anonymized cohort momentum, and refreshers live in a "Keep it going" card.',
        why: 'Amplifies the one score rather than adding new ones.',
      },
      {
        area: 'Academy',
        title: 'Accreditation banners (claims-safe)',
        what: 'A single config file drives recognition banners on certificates, course pages, and the Academy. Only truthful, enabled entries render; pending accreditations are labeled "in progress".',
        why: 'Ready for real CE accreditation without making premature claims.',
      },
    ],
    verified: 'Desktop and mobile (400px) browser-verified for Growth OS, knowledge checks, share moment, and retention panel.',
  },

  // --------------------------------------------------------------------------
  {
    version: '0.2',
    date: 'Mid-2026',
    dateApprox: true,
    title: 'Guided Journey, Clear Names, Journey Navigation & Google Readiness',
    summary:
      'A one-time first-run router to your highest-impact easy button, an always-on Next Best Action chip, ⌘K command search, conversational website edits, plain-language renames, journey-based navigation with Content and Referral hubs, a full Community Groups posting workflow, and a Google Business readiness check with myth-busters.',
    areas: ['Home & Navigation', 'Website', 'Google', 'Platform'],
    highlights: [
      'Next Best Action chip and ⌘K search in the header',
      '"Growth Advisor" → Ask the Coach; "Growth Guide" → Playbook; one Practice Growth Score',
      'Sidebar regrouped: Home · Get Found · Get Referred · Get Chosen · Grow & Learn · Account',
      'Community Groups: per-group Composer, Planner, and Engage reply assist',
      'Google readiness questionnaire → recommended path + education hub',
    ],
    changes: [
      {
        area: 'Home & Navigation',
        title: 'Guided first run and Next Best Action',
        what: 'A one-time full-screen router sends new users to the easy button matching their goal. A header chip always shows the single next move, with alternates in a popover.',
        why: 'Reduce confusion without hiding any capability.',
      },
      {
        area: 'Website',
        title: 'Conversational website edits',
        what: 'Describe a change in plain English → see a before/after diff → apply to your draft. Only whitelisted fields can change.',
        why: 'Edit without hunting through form tabs.',
      },
      {
        area: 'Google',
        title: 'Google readiness journey',
        what: 'Four questions recommend a path (create a service-area business, storefront, fix visibility) with education blocks and six myth/truth pairs. HIPAA-safe and FTC-safe review guidance baked in.',
        why: 'Home-office practices routinely set up Google wrong; this prevents it.',
      },
      {
        area: 'Platform',
        title: 'Community Groups workflow',
        what: 'Compose for a named group with platform-specific tone, schedule with best-time hints, keep a library, and draft HIPAA-safe replies to comments. Posting stays copy-and-open (no automated posting, per platform terms).',
        why: 'Turns generic AI copy into a real per-group routine.',
      },
    ],
    verified: 'Build-tested and browser-verified on desktop and mobile widths.',
  },

  // --------------------------------------------------------------------------
  {
    version: '0.1',
    date: 'Mid-2026',
    dateApprox: true,
    title: 'Easy-Button Foundations & Website Builder v2–v3',
    summary:
      'The first "system does the work" features: a results strip with a growth story, one-click Psychology Today profile optimization, one-click referral network bootstrap from real provider data, one-click whole-website generation, Google profile autopilot, and demand signals — followed by a structured, sanitized website generator with refine, inline edit, copy-help chips, and photo upload.',
    areas: ['Website', 'Referrals', 'Google', 'Home & Navigation'],
    highlights: [
      'Your Results strip + deterministic Growth Story',
      'One-click PT profile optimize (paste, never scrape — Psychology Today terms)',
      'Build my referral network from real NPI data by ZIP',
      'Generate my whole website from your profile, with structured services and FAQs',
      'Render-time sanitizer removes stray HTML/markdown from every published site',
    ],
    changes: [
      {
        area: 'Website',
        title: 'Website generator v2–v3.1',
        what: 'Profile validation blocks junk input; output is structured (services list, what-to-expect, FAQs, CTA); refine with a request; mobile/desktop preview and inline text edit; idea chips for hard-to-write fields; headshot and office photo upload to cloud storage.',
        why: 'Clean, patient-ready sites from day one.',
      },
      {
        area: 'Referrals',
        title: 'Referral network bootstrap',
        what: 'Discover nearby referral-fit providers by ZIP and add them to your pipeline in bulk (free-tier cap applies).',
        why: 'A pipeline with real names in it on day one.',
      },
      {
        area: 'Google',
        title: 'Google profile autopilot',
        what: 'Generates Q&A and posts for your Google Business Profile for you to approve.',
        why: 'An active profile ranks better than a dormant one.',
      },
    ],
    fixes: ['Onboarding redirect loop caused by the session not receiving the completed stage — fixed.'],
    verified: 'Verified in the browser at the time; legacy published sites confirmed clean of stray markup.',
  },
];

export const RELEASE_AREAS: ReleaseArea[] = [
  'Website',
  'Referrals',
  'Academy',
  'Home & Navigation',
  'Onboarding',
  'Google',
  'Listings',
  'Public Pages',
  'Platform',
];

export function latestRelease(): ReleaseNote {
  return RELEASE_NOTES[0];
}
