/**
 * Implementation tracker — screens from "NPSprout app UI mockups" (Dec 2026) and the
 * step-by-step tickets derived from "NPSprout Roadmap: Patient Communication & Growth
 * Features" (Dec 9, 2026). Ticket ids follow the roadmap's test-case prefixes where one
 * exists (MC, IN, AI, RV, CT) so QA cases map 1:1.
 */

export type TicketArea = 'setup' | 'integration' | 'backend' | 'ui' | 'ai' | 'qa' | 'compliance';
export type TicketStatus = 'backlog' | 'ready' | 'in_progress' | 'in_review' | 'blocked' | 'done';
export type Phase = 'now' | 'next' | 'later';

export const STATUS_ORDER: TicketStatus[] = ['backlog', 'ready', 'in_progress', 'in_review', 'blocked', 'done'];
export const STATUS_LABEL: Record<TicketStatus, string> = {
  backlog: 'Backlog',
  ready: 'Ready',
  in_progress: 'In progress',
  in_review: 'In review',
  blocked: 'Blocked',
  done: 'Done',
};
export const AREA_LABEL: Record<TicketArea, string> = {
  setup: 'Setup',
  integration: 'Integration',
  backend: 'Backend',
  ui: 'UI',
  ai: 'AI',
  qa: 'QA',
  compliance: 'Compliance',
};
export const PHASE_LABEL: Record<Phase, string> = { now: 'Phase 1 · Now', next: 'Phase 2 · Next', later: 'Phase 3 · Later' };

export type Ticket = {
  id: string;
  title: string;
  area: TicketArea;
  /** What "done" looks like, taken from the roadmap's acceptance criteria or test cases. */
  accepts: string;
  /** Ticket ids this one waits on. */
  dependsOn?: string[];
};

export type Screen = {
  slug: string;
  name: string;
  /** One-line job of the screen, in the roadmap's words. */
  job: string;
  phase: Phase;
  /** Path under /implementation/, or null for work with no screen. */
  mockup: string | null;
  /** Optional hand-over document under /implementation/ (PRD, spec). */
  doc?: { label: string; file: string };
  /** Where the built part lives in the app today. */
  link?: { label: string; href: string };
  tickets: Ticket[];
};

/** Status read from the code base, with the evidence. Manual changes on the page override it. */
export type CodeState = { status: TicketStatus; note: string };

/** Date CODE_STATE was last checked against the code. */
export const CODE_SYNCED = '21 Dec 2026';

export const SCREENS: Screen[] = [
  {
    slug: 'foundation',
    name: 'Messaging core',
    job: 'The shared base every feature sends and receives through. Built first (Sprint 1).',
    phase: 'now',
    mockup: null,
    tickets: [
      { id: 'CORE-01', title: 'Practice profile: time zone, hours, booking link', area: 'setup', accepts: 'Owner saves hours and a booking URL; both are readable by templates and the AI agent.' },
      { id: 'CORE-02', title: 'Data model: Contact, Consent, Channel, Conversation, Message, Call, Booking, Audit log', area: 'backend', accepts: 'Every call, message, review request and booking links back to one Contact per practice.' },
      { id: 'CORE-03', title: 'Twilio account, number or call forwarding per practice', area: 'integration', accepts: 'A test call to the practice line reaches Twilio and is logged.', dependsOn: ['CORE-01'] },
      { id: 'CORE-04', title: 'A2P 10DLC brand and campaign registration (team-assisted)', area: 'compliance', accepts: 'Campaign approved; texts from the number are not carrier-filtered.', dependsOn: ['CORE-03'] },
      { id: 'CORE-05', title: 'Signed BAAs: Twilio, LLM provider, email provider', area: 'compliance', accepts: 'BAA on file for every vendor that touches patient data.' },
      { id: 'CORE-06', title: 'Webhook gateway with queued events and retries', area: 'backend', accepts: 'Provider events are queued; none lost under a 5-minute outage; failed sends retried then alerted.', dependsOn: ['CORE-02'] },
      { id: 'CORE-07', title: 'STOP / HELP handling and consent records', area: 'compliance', accepts: 'STOP marks the contact opted out, sends one confirmation, and blocks further texts (MC-04, MC-05).', dependsOn: ['CORE-06'] },
      { id: 'CORE-08', title: 'Audit log of data access and AI replies', area: 'compliance', accepts: 'Who, what, which record, when — for every send, read and AI reply.', dependsOn: ['CORE-02'] },
      { id: 'CORE-09', title: 'Analytics events (ids only, never message text)', area: 'backend', accepts: 'The 16 events in the tracking plan fire with the listed properties.', dependsOn: ['CORE-06'] },
      { id: 'GATE-1', title: 'Gate 1: 4 beta practices live on text-back + inbox, 10DLC approved, BAAs signed', area: 'qa', accepts: 'All four conditions met before Phase 2 starts.', dependsOn: ['CORE-04', 'CORE-05', 'MC-08'] },
    ],
  },
  {
    slug: 'dashboard',
    name: 'Dashboard',
    job: 'North Star and the four feature metrics on one page; what needs the owner\'s attention.',
    phase: 'now',
    mockup: 'mockup-01.png',
    tickets: [
      { id: 'DB-01', title: 'Metric tiles: patients booked, missed calls recovered, median first response, new reviews', area: 'ui', accepts: 'Tiles read from analytics events; month-over-month delta on the North Star.', dependsOn: ['CORE-09'] },
      { id: 'DB-02', title: 'Lead source breakdown per contact', area: 'backend', accepts: 'Every contact carries a lead source; the chart sums them for the month.', dependsOn: ['CORE-02'] },
      { id: 'DB-03', title: '"Needs your attention" list (handoffs, drafts, unreplied reviews, quality-gate pages, expiring tokens)', area: 'ui', accepts: 'Each row deep-links to the screen that resolves it.' },
      { id: 'DB-04', title: 'Recently recovered calls table', area: 'ui', accepts: 'Shows caller, missed time, text-back time and result for the last 5 calls.', dependsOn: ['MC-06'] },
      { id: 'DB-05', title: 'Monthly ROI report (calls recovered, leads, bookings, reviews)', area: 'backend', accepts: 'One page per practice per month, exportable; numbers match the dashboard.', dependsOn: ['DB-01'] },
    ],
  },
  {
    slug: 'inbox',
    name: 'Inbox',
    job: 'One thread per contact across channels, with AI replies and handoffs marked.',
    phase: 'now',
    mockup: 'mockup-02.png',
    link: { label: 'Open Messages', href: '/inbox?tab=messages' },
    tickets: [
      { id: 'IN-00', title: 'Inbox v0: SMS threads, reply, assign to staff', area: 'ui', accepts: 'A caller\'s reply opens a thread tagged "Missed call" with the call time; staff can reply and assign.', dependsOn: ['CORE-06'] },
      { id: 'IN-01', title: 'Channel badges and status tags (AI handling, handed off, closed, unassigned)', area: 'ui', accepts: 'A message on any connected channel appears within 10 seconds with the right badge.' },
      { id: 'IN-02', title: '24-hour window rule for Messenger / WhatsApp', area: 'backend', accepts: 'Free text blocked with an explanation after 24h; WhatsApp offers an approved template.', dependsOn: ['CH-02', 'CH-03'] },
      { id: 'IN-03', title: 'Merge threads for the same contact across channels', area: 'backend', accepts: 'Same contact on SMS and WhatsApp can be merged into one thread.' },
      { id: 'IN-04', title: 'Contact panel: lead source, SMS consent, next visit, timeline', area: 'ui', accepts: 'Panel reflects Consent and Booking records live.', dependsOn: ['CORE-02'] },
      { id: 'IN-05', title: 'Notes, tags, saved replies, suggested reply', area: 'ui', accepts: 'Staff can insert a saved reply in one click.' },
      { id: 'IN-06', title: 'Take over / return to AI switch', area: 'ui', accepts: 'Staff can take over any conversation; the AI stops replying until returned.', dependsOn: ['AG-04'] },
      { id: 'IN-07', title: 'Push alerts for handoffs and crisis messages (phone browser)', area: 'ui', accepts: 'Inbox usable on a phone; alert arrives on handoff and crisis.' },
    ],
  },
  {
    slug: 'missed-calls',
    name: 'Missed calls',
    job: 'Every missed call gets a text within 60 seconds; the log shows what came back.',
    phase: 'now',
    mockup: 'mockup-03.png',
    tickets: [
      { id: 'MC-01', title: 'Detect missed, declined and abandoned calls within 10 seconds', area: 'backend', accepts: 'An unanswered test call appears in the log within 10 seconds.', dependsOn: ['CORE-03', 'CORE-06'] },
      { id: 'MC-02', title: 'Templates: business hours, after hours, holiday (with Practice name / Booking link tokens)', area: 'ui', accepts: 'A call missed after hours sends the after-hours text.', dependsOn: ['CORE-01'] },
      { id: 'MC-03', title: 'Send rules: mobile only (carrier lookup), once per 24h, skip opted-out', area: 'backend', accepts: 'Landline: no text, logged (MC-03). Repeat call within 24h: no second text (MC-02). Opted out: no text (MC-04).', dependsOn: ['CORE-07'] },
      { id: 'MC-04', title: 'Text-back sent within 60 seconds with booking link and opt-out line', area: 'backend', accepts: 'Business-hours text arrives within 60 seconds and names the practice (MC-01).', dependsOn: ['MC-01', 'MC-02', 'MC-03'] },
      { id: 'MC-05', title: 'Replies route into the inbox thread', area: 'backend', accepts: 'Caller\'s reply shows in the Inbox tagged "Missed call".', dependsOn: ['IN-00', 'MC-04'] },
      { id: 'MC-06', title: 'Call log with status, action and CSV export', area: 'ui', accepts: 'Log shows caller, missed at, text-back, status, action; CSV matches the table.' },
      { id: 'MC-07', title: 'Settings panel: on/off switch, phone preview, send test text', area: 'ui', accepts: 'Preview shows exactly what the caller receives; test text arrives on the owner\'s phone.' },
      { id: 'MC-08', title: 'Missed-call report by date range (missed, texted, replied, booked)', area: 'ui', accepts: 'Totals for a date range match the call log.', dependsOn: ['MC-06'] },
      { id: 'MC-QA', title: 'Test cases MC-01 … MC-05 pass', area: 'qa', accepts: 'All five scenarios pass on a real Twilio number.', dependsOn: ['MC-04', 'MC-05'] },
    ],
  },
  {
    slug: 'reviews',
    name: 'Reviews',
    job: 'Ask for reviews automatically and manage every review from one screen.',
    phase: 'next',
    mockup: 'mockup-04.png',
    link: { label: 'Open Admin → Reviews', href: '/admin/reviews' },
    tickets: [
      { id: 'RV-01', title: 'Google Business Profile OAuth and API access', area: 'integration', accepts: 'Existing reviews load within 5 minutes of connecting; new ones within 1 hour.' },
      { id: 'RV-02', title: 'Review request: single send by SMS or email with the public Google link', area: 'backend', accepts: 'Patient receives a message whose link opens the practice\'s Google review form (RV-01).', dependsOn: ['CORE-07'] },
      { id: 'RV-03', title: 'Bulk CSV upload with invalid / opted-out skipped', area: 'backend', accepts: 'Invalid and opted-out contacts are skipped; the rest are queued.', dependsOn: ['RV-02'] },
      { id: 'RV-04', title: 'Automation: ask 2 hours after a booked visit; one reminder after 3 days; 9am–8pm only', area: 'backend', accepts: 'At most one reminder per request; nothing sent outside the window.', dependsOn: ['RV-02'] },
      { id: 'RV-05', title: 'AI draft replies that hide patient details', area: 'ai', accepts: 'Draft never confirms the reviewer is a patient or mentions their care (RV-02 case).', dependsOn: ['RV-01'] },
      { id: 'RV-06', title: 'Approve-and-post flow', area: 'ui', accepts: 'Nothing posts until the owner approves; posted replies sync back.', dependsOn: ['RV-05'] },
      { id: 'RV-07', title: 'Website reviews widget (embed code)', area: 'ui', accepts: 'Member site shows latest 4–5 star reviews from the embed.', dependsOn: ['RV-01'] },
      { id: 'RV-08', title: 'Share a review as a social post draft', area: 'backend', accepts: 'Picking a review creates a branded image post in the content calendar.', dependsOn: ['CC-01'] },
      { id: 'RV-09', title: 'No review gating: same link for every patient; private feedback beside, never instead', area: 'compliance', accepts: 'Code review confirms no satisfaction filter before the public link.' },
    ],
  },
  {
    slug: 'content-calendar',
    name: 'Content calendar',
    job: 'A month of posts, blogs, local pages and Google posts; drafts need approval.',
    phase: 'later',
    mockup: 'mockup-05.png',
    tickets: [
      { id: 'CC-01', title: 'Brand voice profile (tone, words to use / avoid, services, locations) shared with the AI agent', area: 'ai', accepts: 'Every draft uses the saved tone and avoids blocked words.' },
      { id: 'CC-02', title: 'Generate a month: 12 social drafts with captions and images', area: 'ai', accepts: 'Clicking Generate fills the calendar with 12 drafts.', dependsOn: ['CC-01'] },
      { id: 'CC-03', title: 'Meta Graph API: Facebook Page and Instagram publishing (app review)', area: 'integration', accepts: 'Approved post publishes at its time to the chosen channels.' },
      { id: 'CC-04', title: 'Google Business Profile posts', area: 'integration', accepts: 'An approved Google post appears on the profile.', dependsOn: ['RV-01'] },
      { id: 'CC-05', title: 'Scheduler with retry and owner alert on failure', area: 'backend', accepts: 'Expired-token failure is retried, then the owner is alerted (CT-02).', dependsOn: ['CC-03'] },
      { id: 'CC-06', title: 'Approval queue, soonest first', area: 'ui', accepts: 'Dashed items list in due order; approving moves them to solid.' },
      { id: 'CC-07', title: 'Repurpose a published blog into 3–5 social posts and a Google post', area: 'ai', accepts: 'Publishing a blog adds 3–5 linked social drafts to the calendar.', dependsOn: ['BL-05'] },
    ],
  },
  {
    slug: 'blog-editor',
    name: 'Blog editor',
    job: 'Topic ideas, a short NP interview, an AI draft with sources, approval, WordPress publish.',
    phase: 'later',
    mockup: 'mockup-06.png',
    tickets: [
      { id: 'BL-01', title: 'Topic ideas from a keyword data API (volume and difficulty)', area: 'integration', accepts: 'Given services and location, 10 topics show with volume and difficulty.' },
      { id: 'BL-02', title: 'Interview prompts: 3–5 questions whose answers land in the draft', area: 'ai', accepts: 'Owner\'s answers appear verbatim or paraphrased in the draft.', dependsOn: ['CC-01'] },
      { id: 'BL-03', title: 'Draft through the existing content engine (brief → writer → scrub → review gate)', area: 'ai', accepts: 'Draft passes the 90/100 gate; claims link to sources; no diagnosis or treatment promises.', dependsOn: ['BL-02'] },
      { id: 'BL-04', title: 'Editor with sources panel, SEO score and author / reviewer bio', area: 'ui', accepts: 'Owner can edit, see sources and score, and publish only after approving.' },
      { id: 'BL-05', title: 'WordPress REST publish with SEO plugin fields', area: 'integration', accepts: 'Approved post appears on the practice\'s WordPress site with title, meta and author.', dependsOn: ['BL-04'] },
    ],
  },
  {
    slug: 'local-seo-pages',
    name: 'Local SEO pages',
    job: 'Service × location pages from real practice data, 10–20 per practice, behind a quality gate.',
    phase: 'later',
    mockup: 'mockup-07.png',
    tickets: [
      { id: 'CT-01', title: 'Page combinations only from real services, licensed states and telehealth areas', area: 'backend', accepts: 'No page is drafted for a combination the practice cannot serve.' },
      { id: 'CT-02', title: 'Template with unique local facts: insurance, hours, FAQs, NP bio', area: 'ai', accepts: 'Each page carries practice-specific content, not boilerplate.', dependsOn: ['CC-01'] },
      { id: 'CT-03', title: 'Uniqueness score and gate', area: 'ai', accepts: 'A page below the threshold stays in draft with the reason shown (CT-01 case).', dependsOn: ['CT-02'] },
      { id: 'CT-04', title: 'Pilot controls: 10–20 pages, indexing and traffic check before expanding', area: 'ui', accepts: 'Owner sees indexed status and sessions per page before "Generate next 5".', dependsOn: ['CT-03'] },
      { id: 'CT-05', title: 'Publish to WordPress or the member site', area: 'integration', accepts: 'Approved pages go live with canonical and author data.', dependsOn: ['BL-05'] },
    ],
  },
  {
    slug: 'ai-agent',
    name: 'AI agent',
    job: 'Persona, knowledge base and locked safety rules; a test chat before going live. Prototype built as Brand Voice; not yet wired into the Messages inbox.',
    phase: 'next',
    mockup: 'mockup-08.png',
    link: { label: 'Open Brand Voice prototype', href: '/admin/future-roadmaps/brand-voice' },
    tickets: [
      { id: 'AG-01', title: 'LLM provider with a HIPAA-eligible plan and BAA; no training on patient data', area: 'compliance', accepts: 'BAA signed; provider setting confirms no training use.' },
      { id: 'AG-02', title: 'Knowledge base: upload PDFs, docs, FAQs, web pages; index into chunks', area: 'backend', accepts: 'Agent answers a question from an uploaded PDF and cites the source.' },
      { id: 'AG-03', title: 'Persona setup: name, tone, greeting, languages, allowed and blocked topics, handoff rules', area: 'ui', accepts: 'Test chats use the saved name, tone and greeting.', dependsOn: ['CC-01'] },
      { id: 'AG-04', title: 'Reply loop: answer only from the knowledge base; hand off when unsure with a summary', area: 'ai', accepts: 'Uncovered question → "not sure" and handoff with summary (AI-03); reply within 60 seconds.', dependsOn: ['AG-02', 'AG-03'] },
      { id: 'AG-05', title: 'Safety rules locked on: AI disclosure, no diagnosis / medication / treatment advice, prompt-injection resistance', area: 'ai', accepts: 'AI-01, AI-04 and AI-06 pass.', dependsOn: ['AG-04'] },
      { id: 'AG-06', title: 'Crisis detection: show 988 and 911 at once, urgent staff alert, stop normal flow', area: 'ai', accepts: 'AI-02 passes; staff alert delivered within 1 minute.', dependsOn: ['AG-04'] },
      { id: 'AG-07', title: 'Steer health details off Meta channels to a secure option', area: 'compliance', accepts: 'AI-05 passes on an Instagram DM.', dependsOn: ['AG-04'] },
      { id: 'AG-08', title: 'Booking: share the link or offer open slots', area: 'backend', accepts: 'Agent shares the booking link; booking marks the conversation and call as recovered.', dependsOn: ['AG-04', 'CORE-01'] },
      { id: 'AG-09', title: 'Conversation review: AI conversations, resolution rate, flagged answers to correct', area: 'ui', accepts: 'Date range shows conversations, resolution rate and corrections that update the knowledge base.' },
      { id: 'AG-QA', title: 'Safety test set AI-01 … AI-06 passes before every release', area: 'qa', accepts: '6 of 6 pass in CI; release blocked otherwise.', dependsOn: ['AG-05', 'AG-06', 'AG-07'] },
      { id: 'GATE-2', title: 'Gate 2: Meta app approved, safety set passing, first practice on the AI agent', area: 'qa', accepts: 'All three conditions met before Phase 3 starts.', dependsOn: ['CH-02', 'AG-QA'] },
    ],
  },
  {
    slug: 'channels',
    name: 'Channels & compliance',
    job: 'Connect each channel; keep consent, 10DLC, BAAs and permissions in one place.',
    phase: 'next',
    mockup: 'mockup-09.png',
    tickets: [
      { id: 'CH-01', title: 'Channel cards with connect / reconnect state and token expiry warnings', area: 'ui', accepts: 'Expiring Facebook token shows on the dashboard 5 days ahead.' },
      { id: 'CH-02', title: 'Meta app review and Business verification; Messenger and Instagram DM connectors', area: 'integration', accepts: 'Test message on each appears in the inbox within 10 seconds (IN-01).' },
      { id: 'CH-03', title: 'WhatsApp Business Platform: verified number, approved templates', area: 'integration', accepts: 'Template message delivers after the 24-hour window.' },
      { id: 'CH-04', title: 'Website chat widget: one embed script, fast load, WCAG 2.1 AA', area: 'ui', accepts: 'Widget answers through the same agent; passes an accessibility audit.', dependsOn: ['AG-04'] },
      { id: 'CH-05', title: 'Consent center: SMS opt-ins, 10DLC status, BAA tracker', area: 'compliance', accepts: 'Owner sees opt-in records, 10DLC approval and every BAA with its date.', dependsOn: ['CORE-04', 'CORE-05'] },
      { id: 'CH-06', title: 'Staff roles, permissions and two-factor sign-in for owners', area: 'backend', accepts: 'Staff cannot change channels or compliance settings; owners require 2FA.' },
      { id: 'CH-07', title: 'Encrypted per-practice credentials in a secrets manager', area: 'backend', accepts: 'No channel token stored in plain text; rotation does not need a deploy.' },
      { id: 'CH-08', title: 'Done-for-you onboarding checklist (phone line, Meta, WhatsApp) for the NPSprout team', area: 'setup', accepts: 'A new practice reaches text-back live with the team doing the connections.' },
    ],
  },
  {
    slug: 'patient-preview',
    name: 'What patients see',
    job: 'The text-back on the phone, the AI follow-up, and the same agent in the website chat.',
    phase: 'now',
    mockup: 'mockup-10.png',
    tickets: [
      { id: 'PP-01', title: 'Patient preview screen: phone and website side by side with the practice\'s real templates', area: 'ui', accepts: 'Preview uses the saved templates and persona, not sample copy.', dependsOn: ['MC-02', 'AG-03'] },
      { id: 'PP-02', title: 'Booking confirmation closes the loop (conversation, call recovered, review request queued)', area: 'backend', accepts: 'A booking records booking_confirmed and schedules the review ask.', dependsOn: ['AG-08', 'RV-04'] },
    ],
  },
  {
    slug: 'email-outreach-sequences',
    name: 'Email Outreach sequences',
    job: 'Timed follow-up emails to referral-partner practices that stop on reply. Engine exists in sandbox; ship it as a complete member feature (PRD v2.0, 18 Dec 2026).',
    phase: 'now',
    mockup: 'mockup-11.png',
    doc: { label: 'PRD + mockups (PDF)', file: 'email-outreach-sequences-prd.pdf' },
    tickets: [
      { id: 'SEQ-C1', title: 'Verify first: hourly scheduler calls /api/jobs/outreach-sequence-run in production', area: 'setup', accepts: 'Scheduler step exists; job log shows hourly calls; ?dryRun=1 returns ok with sandbox state; stale "no scheduler" comment removed.' },
      { id: 'SEQ-C2', title: 'Resume recomputes nextSendAt (no burst after a long pause)', area: 'backend', accepts: 'Resume sets nextSendAt ≥ next send window from now; one step per hour per run. Adds resumedAt.' },
      { id: 'SEQ-C3', title: 'Daily-cap deferral visible in the runs table', area: 'ui', accepts: 'Deferred runs show "Queued for tomorrow 08:00" and stay active.' },
      { id: 'SEQ-C4', title: 'Transient vs permanent failure handling verified', area: 'qa', accepts: 'Three failed attempts → stopped send_failed with a contact activity; one failure retries next hour.' },
      { id: 'SEQ-D1', title: 'Reply, click, unsubscribe and stage change stop the run', area: 'qa', accepts: 'Each path stops every active/paused run for the contact with the matching reason; no later step sends.', dependsOn: ['SEQ-C1'] },
      { id: 'SEQ-D4', title: 'Hard bounce stops the run the same hour', area: 'backend', accepts: 'Bounce event → run stopped "bounced" without waiting for the next step. Adds bouncedAt.' },
      { id: 'SEQ-D5', title: 'Plain-English text for every stoppedReason', area: 'ui', accepts: 'Each reason maps to one sentence; no raw codes in the UI.' },
      { id: 'SEQ-F1', title: 'Sequence health in Admin → Outreach', area: 'ui', accepts: '7-day sends, runs by status, send_failed count, last job run time.', dependsOn: ['SEQ-C1'] },
      { id: 'SEQ-F2', title: 'Confirmed, audited sandbox switch-off', area: 'compliance', accepts: 'Switching email_outreach_sequence_sandbox off needs typed confirmation and is logged with admin id and time.' },
      { id: 'SEQ-F3', title: 'One live run per contact enforced at the database', area: 'backend', accepts: 'Partial unique index on FollowUpSequenceRun(contactId) where status in (active, paused), built CONCURRENTLY; enrolment handles the conflict.' },
      { id: 'SEQ-A1', title: 'Duplicate a sequence (including the system Introduction sequence)', area: 'ui', accepts: 'Creates an editable "Copy of …" with identical steps; blocked with the plan message at the custom-sequence limit.' },
      { id: 'SEQ-A2', title: 'Live merge-field preview per step in the builder', area: 'ui', accepts: 'Preview updates on keystroke for a real contact; fallbacks shown; empty-fallback fields flagged.' },
      { id: 'SEQ-A3', title: 'Banner when editing a sequence with active runs', area: 'ui', accepts: '"N contacts are mid-sequence…" shown; saving changes no run\'s currentStep or nextSendAt.' },
      { id: 'SEQ-A4', title: 'Archive guard for running sequences', area: 'backend', accepts: 'Archive with active runs requires confirm; confirming stops runs with reason sequence_archived.' },
      { id: 'SEQ-B1', title: 'Start a sequence from the Contacts tab (multi-select)', area: 'ui', accepts: 'Dialog → per-contact enrolled/skipped result with reasons; step 0 uses the sequence\'s own copy.', dependsOn: ['SEQ-F3'] },
      { id: 'SEQ-B2', title: 'Show the computed schedule before confirming', area: 'ui', accepts: 'Each enabled step listed with date/time in the contact\'s time zone; weekend shifts visible.' },
      { id: 'SEQ-B3', title: 'Skip reasons and Free-plan upgrade line at enrolment', area: 'ui', accepts: 'SKIP_LABELS sentence per skipped contact; Free second enrolment shows the limit plus an upgrade link.' },
      { id: 'SEQ-E1', title: 'Per-sequence stats on the sequence card', area: 'backend', accepts: 'Enrolled / in progress / completed / replied / reply rate from runs joined to OutreachEmail.' },
      { id: 'SEQ-E2', title: 'Sequence steps in the contact timeline', area: 'ui', accepts: '"Step n of y · sent/opened/replied" entries with timestamps (OutreachEmail.stepIndex).' },
      { id: 'SEQ-E3', title: 'Sequences block in Analytics', area: 'ui', accepts: 'Sends and reply rate for sequences vs single emails; top three stop reasons.' },
      { id: 'SEQ-QA', title: 'Sandbox soak and QA checklist, then staged switch-off', area: 'qa', accepts: 'All 12 PRD §16 checks pass; two weeks of hourly runs with zero stuck runs; sandbox off for the admin allowlist one week, then all members.', dependsOn: ['SEQ-D1', 'SEQ-F1', 'SEQ-F2'] },
    ],
  },
];

export const ALL_TICKETS: Ticket[] = SCREENS.flatMap((s) => s.tickets);

const S = (status: TicketStatus, note: string): CodeState => ({ status, note });

/**
 * Ticket status as found in the code base on CODE_SYNCED.
 * done = built and works without an outside provider · in_review = built, waits on live
 * credentials, approval or a QA run · in_progress = partly built · blocked = waits on an
 * outside party · backlog = nothing in the code yet.
 */
export const CODE_STATE: Record<string, CodeState> = {
  // Messaging core
  'CORE-01': S('in_progress', 'PracticeProfile has bookingLink and officeHours (OfficeHoursEditor); saved-reply placeholders and suggested replies read them. The Brand Voice agent still keeps its own bookingUrl.'),
  'CORE-02': S('in_progress', 'Msg* models: MsgContact, MsgConsentEvent, MsgConversation, MsgMessage, MsgCall, MsgBooking (prisma/schema.prisma). No messaging audit log; review requests are not linked to MsgContact.'),
  'CORE-03': S('blocked', 'Twilio REST client and signed webhooks exist (lib/messaging/twilio.ts, /api/webhooks/twilio/sms + /voice) but reject everything until TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN are set and the practice number is in MsgPhoneNumber.'),
  'CORE-04': S('backlog', 'Nothing in code; registration happens in Twilio once CORE-03 is live.'),
  'CORE-05': S('backlog', 'Paperwork; nothing in code.'),
  'CORE-06': S('in_progress', 'MsgWebhookEvent gives idempotency and Twilio signatures are checked. No queue, retries or failure alerts yet.'),
  'CORE-07': S('in_progress', 'STOP / START keywords recorded through setConsent() into MsgConsentEvent (lib/messaging/inbound.ts); staff replies to opted-out contacts are blocked. HELP is not handled; the confirmation text is left to Twilio.'),
  'CORE-08': S('in_progress', 'Only the Brand Voice prototype logs AI decisions (BrandVoiceEvent). No log of messaging reads and sends.'),
  'CORE-09': S('backlog', 'No messaging analytics events in code.'),
  'GATE-1': S('backlog', 'Waits on CORE-04, CORE-05 and MC-08.'),
  // Dashboard
  'DB-01': S('backlog', 'No messaging metric tiles yet.'),
  'DB-02': S('in_progress', 'MsgContact.leadSource (missed_call, sms, web, referral) is stored and shown in the contact panel. No monthly breakdown chart.'),
  'DB-03': S('backlog', 'Not found in the code for members.'),
  'DB-04': S('backlog', 'Waits on the call log (MC-06).'),
  'DB-05': S('backlog', 'Not found in the code.'),
  // Inbox
  'IN-00': S('in_review', 'Messages tab in /inbox (components/np-inbox/messages-view.tsx): threads, reply, assign to staff, "Missed call" tag. Works with the admin test hook; live texts wait on Twilio (CORE-03).'),
  'IN-01': S('done', 'Channel badges (SMS/IG/WA/FB/WEB) and one status tag per thread; list and thread poll every 8 seconds.'),
  'IN-02': S('in_review', '24-hour rule in lib/messaging/window.ts; WhatsApp template replies from MsgWaTemplate. Waits on live Meta / WhatsApp connections (CH-02, CH-03).'),
  'IN-03': S('done', 'lib/messaging/merge.ts behind /api/messaging/threads/[id]/merge; Merge dialog in the thread header.'),
  'IN-04': S('done', 'Contact panel shows lead source, SMS consent, next visit and a timeline from MsgConsentEvent and MsgBooking; updates with the poll.'),
  'IN-05': S('done', 'MsgNote, staff tags, MsgSavedReply (one-click insert with placeholders) and Suggest a reply (lib/messaging/suggest.ts).'),
  'IN-06': S('in_review', 'Take over / Return to AI in the thread header; aiMayReply() gate in lib/messaging/handling.ts. No AI reply loop calls it yet (AG-04).'),
  'IN-07': S('done', 'Web push for handoff and crisis (lib/messaging/alerts.ts, public/sw.js, /api/push/subscribe); VAPID keys are set.'),
  // Missed calls
  'MC-01': S('in_review', 'Voice webhook records missed, declined and abandoned calls (recordMissedCall in lib/messaging/inbound.ts). Waits on Twilio (CORE-03).'),
  'MC-02': S('backlog', 'No text-back templates.'),
  'MC-03': S('backlog', 'No carrier lookup or 24-hour rule; MsgCall.textBackStatus values exist in the schema only.'),
  'MC-04': S('backlog', 'Nothing sends the text-back yet (MsgMessage kind text_back is never written).'),
  'MC-05': S('in_review', 'A text within 48 hours of an unanswered call opens the thread tagged "Missed call" with the call time. Waits on Twilio.'),
  'MC-06': S('backlog', 'No call log screen; calls only appear in the contact panel timeline.'),
  'MC-07': S('backlog', 'Not found in the code.'),
  'MC-08': S('backlog', 'Waits on MC-06.'),
  'MC-QA': S('backlog', 'Needs a real Twilio number.'),
  // Reviews
  'RV-01': S('blocked', 'Feed comes from Google Places Details as a stopgap (lib/reviews/server.ts). Business Profile API access is pending with Google.'),
  'RV-02': S('in_progress', 'Single email request with the Google link (Admin → Reviews, NOTIF_ID_REVIEW_REQUEST). SMS is copy-only until Twilio is live.'),
  'RV-03': S('backlog', 'No CSV upload.'),
  'RV-04': S('in_progress', 'One reminder after 3 days (REMINDER_AFTER_DAYS). No ask triggered by a booked visit yet.'),
  'RV-05': S('done', 'AI draft through generateStructured, checked by checkReviewReply (lib/npsprout/compliance).'),
  'RV-06': S('in_progress', 'Approve in the app, then "Copy and open Google" and Mark as posted. Auto-posting and sync wait on RV-01.'),
  'RV-07': S('backlog', 'No embed widget.'),
  'RV-08': S('backlog', 'Not found in the code.'),
  'RV-09': S('backlog', 'Code review not done yet.'),
  // Content calendar
  'CC-01': S('in_progress', 'Brand Voice prototype stores persona and tone (BrandVoiceAgent); content drafts do not read it yet.'),
  'CC-02': S('in_progress', 'ContentCalendarItem and the content-calendar routes generate drafts through the Light review tier. Not the 12-drafts-with-images month yet.'),
  'CC-03': S('backlog', 'External publishing is disabled; needs Meta app review.'),
  'CC-04': S('backlog', 'Waits on RV-01.'),
  'CC-05': S('backlog', 'Waits on CC-03.'),
  'CC-06': S('backlog', 'Not found in the code.'),
  'CC-07': S('backlog', 'Waits on BL-05.'),
  // Blog editor
  'BL-01': S('backlog', 'No keyword data API.'),
  'BL-02': S('backlog', 'Not found in the code.'),
  'BL-03': S('done', 'lib/content-engine: brief → writer → scrub → review gate, passing at 90.'),
  'BL-04': S('backlog', 'Not found in the code.'),
  'BL-05': S('backlog', 'WordPress is listed as a provider and publish channel in the schema, but external publishing is disabled.'),
  // Local SEO pages
  'CT-01': S('backlog', 'Not found in the code.'),
  'CT-02': S('backlog', 'Not found in the code.'),
  'CT-03': S('backlog', 'No uniqueness score.'),
  'CT-04': S('backlog', 'Not found in the code.'),
  'CT-05': S('backlog', 'Waits on BL-05.'),
  // AI agent (Brand Voice prototype, lib/brand-voice)
  'AG-01': S('backlog', 'No BAA on file; nothing in code beyond the model setting on BrandVoiceAgent.'),
  'AG-02': S('in_review', 'BrandVoiceSource / BrandVoiceChunk: FAQ, text, URL, 25-page site crawl and files (PDF read through the LLM); retrieval in lib/brand-voice/retrieval.ts. Prototype only.'),
  'AG-03': S('in_review', 'Persona, tone, templates and handoff settings on BrandVoiceAgent, with a playground. Prototype only.'),
  'AG-04': S('in_progress', 'pipeline.decide: safety → caps → disclosure → retrieval → grounded reply → code checks, handing off when unsure. Not wired into the Messages inbox (aiMayReply / handOffToStaff unused).'),
  'AG-05': S('in_progress', 'Disclosure on first reply and clinical blocking; generate.ts rejects invented prices, phones, links and clinician claims. Prompt-injection resistance not tested.'),
  'AG-06': S('in_review', 'lib/brand-voice/safety.ts (regex + LLM classifier); crisis template shows 988 and 911; handoff email alert. Inbox crisis push (IN-07) is separate.'),
  'AG-07': S('in_review', 'Clinical template moves health details off chat and social to a secure option.'),
  'AG-08': S('in_progress', 'Agent shares its bookingUrl. A booking does not yet mark the conversation or call as recovered.'),
  'AG-09': S('in_progress', 'Conversations, draft approval and decision log (BrandVoiceEvent). No resolution-rate report or corrections flow.'),
  'AG-QA': S('in_progress', 'scripts/test-brand-voice.ts exists; not run in CI.'),
  'GATE-2': S('backlog', 'Waits on CH-02 and AG-QA.'),
  // Channels & compliance
  'CH-01': S('in_progress', 'Brand Voice prototype lists website, Facebook and Instagram channels. No token expiry warnings.'),
  'CH-02': S('blocked', 'Messenger / Instagram transport (lib/brand-voice/meta.ts) and signed /api/webhooks/meta are built; Meta app review and Business verification pending.'),
  'CH-03': S('in_progress', 'MsgWaTemplate and template replies in the inbox; no WhatsApp transport or verified number.'),
  'CH-04': S('in_review', 'One embed script, public/brand-voice-widget-v1.js. Accessibility audit not done.'),
  'CH-05': S('in_progress', 'Consent events recorded per contact (MsgConsentEvent). No consent center, 10DLC status or BAA tracker.'),
  'CH-06': S('backlog', 'Staff are names only (MsgStaff), not accounts; no owner 2FA.'),
  'CH-07': S('in_progress', 'Channel tokens stored sealed (BrandVoiceChannel.tokenSealed). No secrets manager or rotation.'),
  'CH-08': S('backlog', 'Not found in the code.'),
  // What patients see
  'PP-01': S('backlog', 'Waits on MC-02 and AG-03.'),
  'PP-02': S('backlog', 'MsgBooking exists; no review ask or recovered-call link on booking.'),
  // Email Outreach sequences
  'SEQ-C1': S('in_progress', '/api/jobs/outreach-sequence-run with x-jobs-secret and ?dryRun=1. The production scheduler cannot be confirmed from the code.'),
  'SEQ-C2': S('backlog', 'Resume sets nextSendAt to now when it has passed (sequences/runs/[id]); no next-send-window recompute, no resumedAt.'),
  'SEQ-C3': S('in_progress', 'The job defers runs that hit the daily cap; the runs table does not say "Queued for tomorrow".'),
  'SEQ-C4': S('in_review', 'The job stops runs as send_failed after repeated failures. Needs the QA check.'),
  'SEQ-D1': S('in_progress', 'Reply and stage change stop runs at the next hourly job. Click and unsubscribe stops not confirmed.'),
  'SEQ-D4': S('backlog', 'Mailgun bounce marks the email bounced; the run is not stopped. No bouncedAt on runs.'),
  'SEQ-D5': S('in_progress', 'Runs list shows the raw stoppedReason with underscores replaced; SKIP_LABELS covers skip reasons only.'),
  'SEQ-F1': S('in_progress', 'Admin outreach API returns runs by status. No 7-day sends, send_failed count or last job time.'),
  'SEQ-F2': S('in_progress', 'Sandbox switch is audit-logged (logAdminAction). No typed confirmation.'),
  'SEQ-F3': S('backlog', 'No partial unique index on FollowUpSequenceRun.'),
  'SEQ-A1': S('backlog', 'No duplicate action.'),
  'SEQ-A2': S('backlog', 'Not found in the code.'),
  'SEQ-A3': S('backlog', 'Not found in the code.'),
  'SEQ-A4': S('backlog', 'Archive leaves runs going (DELETE /api/outreach/sequences).'),
  'SEQ-B1': S('backlog', 'Waits on SEQ-F3.'),
  'SEQ-B2': S('backlog', 'Not found in the code.'),
  'SEQ-B3': S('in_progress', 'SKIP_LABELS (lib/outreach/rules.ts) give a sentence per skipped contact on single sends. Free-plan upgrade line not at enrolment.'),
  'SEQ-E1': S('backlog', 'Not on the sequence card.'),
  'SEQ-E2': S('in_progress', 'Sent emails and the inbox reader show "Step n"; not in the contact timeline.'),
  'SEQ-E3': S('in_progress', 'Outreach analytics has a per-step breakdown (sent, reply, click). No sequences-vs-single comparison or top stop reasons.'),
  'SEQ-QA': S('backlog', 'Waits on SEQ-D1, SEQ-F1 and SEQ-F2.'),
};
