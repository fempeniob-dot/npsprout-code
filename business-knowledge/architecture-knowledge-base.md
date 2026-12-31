# NP Sprout — Application & Architecture Knowledge Base

Generated: December 24, 2026 · Source: the NP Sprout codebase (repo `EdocEdoc/Marketing-App`, app folder `nextjs_space`; inspected commit `c7f8998`)

This is the internal, comprehensive reference for the whole app: what it is, how it is structured, every surface (public site, member app, admin hub, APIs, jobs), the data model, integrations and operating rules. The companion file `ava-knowledge-base.md` is the member-facing subset used to train Ava; this file is for the team, for onboarding new builders, and as the source the automation re-generates from.

Facts here come from the code as it exists today (route files, models, config constants). Where a number comes from live configuration (plan catalog, feature flags) it is labelled as such.

---

## 1. Product summary

NP Sprout (by NP Collaborator) is a practice-growth platform for nurse practitioners, built first for PMHNPs running independent practices. It is sold as three pillars — **Website**, **Directory Listings**, **Referral Network** — with supporting tools (Home daily plan, patient Inbox, Growth Academy, reviews, Google readiness, analytics). The app is operated by a small internal team through an Admin Hub that fulfils done-for-you work (listings, custom domains, handwritten mail, support).

Audience and voice: non-technical clinicians. Every member surface uses short forms, plain-English copy, a "Guide me" coach tour and a help assistant (Ava). Patient data is never stored as clinical records; outreach content is checked for patient details before sending.

Release model: a feature flag called MVP focus mode (`AdminConfig` key `mvp_focus_mode`) controls the focused versus full navigation. The code defaults to focused mode if the setting is missing; hidden tools retain their routes, and selected tools show a "Coming soon" screen (`COMING_SOON_TOOLS` in `lib/feature-access.ts`). The focused navigation includes AI Workspace in the Home group alongside the three pillars, Inbox, Settings and collapsed links for Guides and Release Notes.

---

## 2. Technical architecture

- **Framework**: a modern full-stack web application (React 18 front end, server-rendered pages, file-based routing under `app/`, API route handlers under `app/api/`). Styling with Tailwind CSS and the "Quiet Practice" design tokens in `app/globals.css` (forest / clay / paper / mist / line). UI primitives in `components/ui/*` (shadcn-style).
- **Database**: a relational database accessed through Prisma ORM (`prisma/schema.prisma`, 201 models at inspected commit). One database serves preview and production; writes in preview affect real data.
- **Auth**: NextAuth v4 (`lib/auth.ts`, `lib/auth-providers.ts`): email + password, Google, Apple and Microsoft Entra ID sign-in, email verification challenges (`EmailAuthChallenge`, `EmailAuthRateLimit`). Roles: `member` (default), `admin`. Admin routes additionally require the email to be on the internal allowlist (`lib/internal-access.ts`).
- **Request guard**: `proxy.ts` (edge proxy) handles access control, no-store headers for admin APIs, landing variant cookies.
- **AI**: application AI capabilities include website editing, Ava support, referral and content drafting, and the AI Team. The Copilot and AI Team use defined agent/tool registries, server-side task execution, approvals for consequential actions, and browser-vision/remote-browser modules (`lib/copilot/*`, `lib/ai-team/*`, `lib/browser-vision/*`). Ava's signed-in action mode has a separate capability registry and audience checks (`lib/support/ava-actions/*`). Existing model/provider routes are implemented in `lib/ai/*`; avoid assuming a single model/provider across all agents.
- **Files / media**: S3-compatible cloud storage via `lib/s3.ts` and `lib/aws-config.ts` (logos, website assets, support sources, mail attachments). Only `cloud_storage_path` is stored in the DB.
- **AI Team / Copilot**: the signed-in `/workspace` coordinates Sprout (team leader/growth coach), Webster, Maildred and Revi; Desi is unavailable/coming soon and Ava is standby-only. The workspace now supports multiple chat panels with swap/minimize/restore behavior, cross-agent draft sharing, reusable agent skills with review and text-only rehearsal before explicit approval, execution history, and a read-only saved-website-draft preview that does not publish. Browser activity, approvals and results remain separate workspace surfaces. The NP Sprout Copilot Chrome extension connects devices using hashed connection-token records (`CopilotToken`); its connect page describes manual early-access installation. Browser actions are governed by policies and approval flows.
- **Domains**: `/domains` is a flag- and owner-gated domain information/beta page. Feature configuration uses `DOMAIN_SALES_ENABLED` and an exact practice-ID allowlist; the page explicitly states purchasing and automatic connection are not enabled there. Existing website custom-domain fields and builder flow remain separate.
- **Email**: platform notification API (`NOTIF_ID_*` env keys, one per notification type) for transactional mail; Mailgun for outreach sending domains, provisioned mailboxes and inbound replies (`lib/mailgun`, `lib/outreach-mailbox`); listing mailboxes with a vault-encrypted credential store (`lib/listings/vault.ts`, `LISTING_VAULT_KEY`).
- **SMS / voice**: Twilio (`lib/messaging/twilio.ts`) for the patient Inbox (missed-call text-back, two-way SMS, WhatsApp templates). Web push via `web-push` + VAPID keys for staff alerts.
- **Payments**: Stripe (`lib/stripe.ts`, `lib/stripe-plans.ts`, `StripeWebhookEvent`, `Subscription`, `SubscriptionPayment`). Plan catalog is editable at Admin → Billing → Pricing (`lib/billing-catalog-store.ts`) and served by `GET /api/billing/plans`. Upgrades are request-based for members (`NOTIF_ID_UPGRADE_REQUEST`), not self-serve checkout.
- **Handwritten mail**: Thanks.io / Handwrite API (`THANKSIO_API_KEY`, `HANDWRITE_API_KEY`, `MAIL_PROVIDER`) via `lib/mail/*`; credits tracked in `MailCreditState/Period/Purchase/Reservation`.
- **Data / search**: Serper (Google search), Google Places, Apify actors and the NPI registry for provider discovery and enrichment (`lib/lead-search`, `lib/enrichment`, `lib/market`).
- **Scheduled jobs**: `app/api/jobs/*` endpoints guarded by `JOBS_SECRET` (`lib/jobs/auth.ts`), called by the platform scheduler. Jobs: admin-sla-digest, contact-enrichment, custom-domain-verify, knowledge-refresh, knowledge-sync, lead-topup, listing-drift, mail-quarterly-run, mail-status-sync, outreach-sequence-run, reengagement, support-cleanup, website-archive-cleanup (daily; deletes website safety copies after 90 days), weekly-digest.
- **Health**: `GET /api/health` checks DB connectivity and core tables.
- **Tests**: `tests/*.test.ts` and `scripts/test-*.ts` run with `yarn tsx` against mocked boundaries; quality gates (`scripts/*-quality-gate.ts`) for listings, outreach, referrals, site.

Counts at inspected commit `c7f8998`: 119 page files, 396 route handlers, 201 Prisma models and 453 TypeScript files under `lib/`.

---

## 3. Surfaces

### 3.1 Public marketing site
Routes: `/` (landing, variants by cookie/search param), `/pricing`, `/how-it-works`, `/compare`, `/testimonials`, `/resources`, `/support`, `/visibility-check` (free audit by name + ZIP; `VisibilityAudit`), `/practice-websites`, `/website-builder` (public demo), `/referral-network`, `/directory-listings`, `/academy` and `/academy/[courseSlug]`, `/release-notes`, `/roadmap` (internal strategy tabs incl. Activity Plan and Feature Tracker), `/tools/[toolSlug]` (tool previews), `/certificate/[token]`, `/certificate/program/[token]`.
Visitor concierge chat: `lib/concierge-knowledge.ts` (fixed knowledge text, lead capture into `ConciergeLead`, admin alert `NOTIF_ID_NEW_CONCIERGE_LEAD`).
Member websites are served publicly at `/practice/[slug]` (+ `/[serviceSlug]`) and `/site/[slug]`, with custom-domain canonical URLs when a domain is connected; tracked booking links at `/l/[slug]/[publisher]?a=ZIP` write `ListingClick` rows. `/domains` is a separately feature-gated domain information/beta page; its copy says domain purchase and automatic connection are not enabled there.

### 3.2 Member app (signed in)
Shell: `components/dashboard-shell.tsx` (focused/full navigation, plan indicator via `useEffectivePlan`), `components/command-search.tsx` (⌘K palette), `components/coach-tour.tsx` (guided tours, `GuideProgress`), `components/help-chat-widget.tsx` (Ava + human handoff). `/workspace` is in the Home navigation group and is gated by the dashboard feature. The current registered roles are Sprout (Team Leader & Growth Coach), Webster (Website & SEO), Maildred (Referrals & Email), Revi (Reviews & Reputation), Desi (Front Desk, unavailable), and Ava (standby-only). The workspace has a live browser/activity panel, multi-panel chats, approvals/results panels, and status for other agents working in the background. Consequential operations use the team action approval flow. Release 0.38 uses the effective plan source for both the sidebar and Subscription view. The standalone `/onboarding-roadmap` page renders a data-driven beta-tester timeline and phases; per-item status and notes are saved in browser local storage.

Feature areas and their main code:
- **Home** `/dashboard`: includes the new AI team card (`components/ai-team/home-team-card.tsx`) with agent status, Ask/Open Workspace actions and pending-approval count, plus `practice-pulse-hero.tsx` (next best action), `daily-moves-client.tsx` (`MoveTemplate`, `MoveInteraction`), First Referral rail (`/api/first-referral-progress`) and onboarding summaries. Journey logic in `lib/journey.ts`, `lib/activation.ts`, `lib/home`.
- **AI Workspace** `/workspace`: `components/ai-team/*`, `lib/ai-team/*`, `app/api/ai-team/*`; agent chats can use NP Sprout tools, knowledge, file handling, and browser tasks. The chat UI supports multiple persistent panels, panel swap/minimize/restore, shared message drafts between agents, file attachments, task controls, and approval-mode selection. `SkillCards` supports describing a reusable procedure, editing its structured steps/safety boundary, text-only sample rehearsal and explicit saving; it does not schedule or execute real-world tasks. The workspace shows execution history, browser activity, approvals and results; a separate read-only website preview reflects saved visual-builder revisions and never publishes. Isolated-browser research observations are stored with the execution and can be surfaced in the live work view and saved conversation: source URLs are sanitized (query/fragment omitted), excerpts are redacted and bounded, and blocked or unreadable sources remain explicitly incomplete rather than being presented as findings. These observations are not independent fact-checks. Results from designated data tools are also saved as bounded receipts in chat, separately from browser events; returned website links are not treated as inspected research sources, and prepared-for-approval results are not represented as completed actions. Active browser tasks support member task corrections through the chat and human takeover in the assigned in-app work view. Corrections are text-only, validated against sensitive patient/personal/credential requests, persisted as task context, and leave the task paused; they do not approve an action. The in-app task frame prevents trusted user input unless takeover is active and the frame is visible; returning control re-inspects before the agent continues, while Keep paused turns off automatic return. `POST /api/ai-team/actions/confirm` uses a single-use approval flow for send/reply/publish and other action types, with action logs. `/workspace/agent` is a signed-in work-area route.
- **NP Sprout Copilot for Chrome** `/copilot/connect`: early-access extension download/connection screen (`components/copilot/connect-client.tsx`, `lib/copilot/*`). Connection tokens are stored as hashes; the extension page supports connected-browser listing and disconnect. Browser actions have safety boundaries for credentials, CAPTCHA and consequential submissions.
- **Practice Information** `/practice-info` and **Brand Kit** `/practice-brand-kit`: `practice-assets-hub.tsx`, `/api/practice-assets` (+ `/logo` presign/complete/generate). Single source of truth (`PracticeProfile`) read by website, listings and outreach. Five basics gate the website step.
- **My Website** `/website-builder`: the largest module (`lib/website-*.ts`, `lib/visual-builder`, `lib/site`): templates and design kits, website agent (`website-agent-executor.ts`, capabilities, editor targets), drafts/versions (`WebsiteSettings`, `WebsiteVersion`, `VisualWebsite`, `VisualWebsiteRevision`), service pages (`ServicePage`), embed providers for booking (google, calendly, acuity, simplepractice, intakeq, jane, other; probe with 4 s timeout and up to 5 redirects), health and link checks, daily metrics, archives (`ArchivedWebsite`, admin `/admin/website-archives`), custom domains (`lib/custom-domain`, admin `/admin/custom-domains`, job `custom-domain-verify`). The builder now exposes a Domain area; eligible accounts without a legacy domain see `DomainStartPanel`, which shows the shared address and explicitly says buying and automatic connection are not enabled. Legacy setups continue to use `LegacyDomainPanel`. The separate `/domains` page is guarded by `getDomainAccess()` and server-side rollout configuration. Website AI editing is free and unlimited on every plan (`lib/website-allowance.ts`); AI image generations remain quota-limited by `lib/plan-limits.ts`. All templates are free (`lib/website-plan.ts`). The noindex domain-flow design mockup at `public/images/mockups/domain-v1` remains illustrative and is not the operational rollout flow.
- **Directory Listings** `/listings`: `components/listings/directory-client.tsx`, `lib/listings/*` (registry of 35 channels in `directory-channels.ts`: 17 free, 12 paid, 6 social; `FREE_LISTING_CAP = 15`), statuses in `ListingStatus`/`ListingEvent`, copy packs, NAP consistency, publisher specs, fulfilment team assignment (`lib/listings/fulfillment.ts`, `auto-assign.ts`), listing mailboxes and handover tokens, Smart Rotation for Psychology Today (`RotationProgram`, `ListingAreaChange`, `InquiryPulse`, job `listing-drift`). Assisted requests use `lib/listings/assisted-request.ts` to transactionally save preferences/status/events; new requests are queued for staff review and manual submission. Member requests notify ops once per cooldown (`request-notify.ts`).
- **My Referral Network** `/referrals` (+ `/discover`, `/pipeline`, `/outreach`): `referral-hub-client.tsx`, `referral-builder-client.tsx`; contacts (`ReferralContact`, `ContactActivity`), discovery (`DailyDiscoveryLog`, `DiscoveryCampaign`, enrichment runs), pipeline stages Introduced → Warm → Referring, email outreach (`lib/outreach/*`: render, merge fields, quota, rules, sequences, send; `OutreachEmail`, `OutreachSequence`, `FollowUpSequenceRun`, `OutreachReply`, `EmailSuppression`; branded template in `lib/referral-email-template.ts`), handwritten cards (`card-creator.tsx`, `CardOrder`, `MailBatch`, credits), templates (`Template`), follow-ups, outreach analytics. Sandbox mode delivers only to self until go-live (`scripts/outreach-go-live.ts`).
- **Inbox** `/inbox` (patient messaging): `components/np-inbox/*`, `lib/messaging/*` and `lib/np-inbox`; models `MsgPhoneNumber`, `MsgStaff`, `MsgContact`, `MsgConversation` (handling `ai|staff|handed_off`, tags, crisisAt), `MsgMessage`, `MsgCall`, `MsgConsentEvent`, `MsgBooking`, `MsgSavedReply`, `MsgNote`, `MsgPushSubscription`, `MsgWaTemplate`, `MsgWebhookEvent`. Rules: AI replies only when status open and handling `ai` (`aiMayReply`); staff reply auto-takes over; crisis regex flags, hands off and pushes; only handoff and crisis trigger push.
- **Growth Academy** `/learning`: `Course`, `Lesson`, `QuizQuestion`, progress and certificates (`Certificate`, `ProgramCertificate`), `AcademyReferral`, recommendations; content in `lib/learning-content.ts`; admin analytics at `/admin/academy`.
- **Other member tools** (visible in full mode or via ⌘K): Reviews `/reviews` (`PracticeReview`, `ReviewRequest`, negative-feedback alert), Get Found on Google `/get-found-on-google` (`GoogleReadiness`, `GbpAutopilot`), My Results `/analytics`, Lead attribution `/lead-attribution` (`PatientAttribution`), Market Intelligence `/market-intelligence` (`MarketSnapshot`, `CompetitorProfile`, `MarketAlert`), Growth Guide `/growth-guide`, `/grow`, Templates, Follow-up sequences, Mail credits `/mail-credits`, Card orders `/card-orders`, Community Groups, Content/Content Calendar/Social Content, Bio generator, Ask the Coach (`GrowthAdvisorChat`) — the last six are gated "coming soon" in focus mode.
- **Settings** `/settings`: tabs Practice Profile, Account, Notifications (`NotificationPreference`, governed by `lib/notification-governor.ts` to keep email frequency low), Subscription (plan, usage, Request upgrade).
- **Support**: Ava (`lib/support/ava.ts`), articles (`SupportArticle`, seeded by `lib/support/articles-seed.ts`), knowledge sources (`SupportSource` + `SupportSourceChunk`, chunk 900/120, keyword + bigram matcher, max 4 chunks), conversations and presence (`SupportConversation`, `SupportMessage`, `SupportPresence`), optional ChatNode provider (`SUPPORT_AI_PROVIDER=chatnode`). Signed-in action mode (`/api/support/act`, `lib/support/ava-actions/*`) provides session-scoped tools for website draft edits, app navigation and outreach-email preparation; consequential sends require a confirmation card, website draft edits are undoable, and admin settings writes are restricted to an allowlist. Human handoff SLA: ~15 min in office hours, else 1 business day.

### 3.3 Admin Hub (`/admin/*`, admin role + allowlist)
Pages: Listings Ops (`/admin/listings`, default landing), SiteBot (`/admin/sitebot` — dashboard, bot, posts, tasks, listings, skills and knowledge; `SiteBot*` models), Users and user detail, People, Subscriptions, Billing (Pricing catalog, Stripe), Orders (cards), Outreach, Email (+ per-user inbox), Mailgun integration, Custom domains, Website archives, Support (conversations, articles), Knowledge (sources, ChatNode panel, article export), Knowledge-base, Daily moves, Triggers (`BehavioralTrigger`, `SmartNudge`), Reviews, Analytics, Funnel, Growth intelligence, Gap finder, Lead generation (`LeadGen*`, `LeadPool*`, `Lead*`), Academy, Config (`AdminConfig` flags such as `mvp_focus_mode`), Implementation, Playbook, NP Sprout (`Nps*` models — practice/provider/keyword/review data), Future roadmaps (Brand voice, Content network, Content studio). Every admin write is logged to `AdminAuditLog`.

---

## 4. Data model map (201 models at inspected commit, grouped)

- **Identity & billing**: User, Account, Session, VerificationToken, EmailAuthChallenge, EmailAuthRateLimit, Subscription, SubscriptionPayment, StripeWebhookEvent, CreditTransaction, ApiSpend, AdminConfig, AdminAuditLog, NotificationPreference.
- **Practice**: PracticeProfile, PracticeInterviewState, ProfileConsent, PracticeContentDraft, ProfileConsent, GoogleReadiness, GbpAutopilot, MonthlyGoal, UserMilestone, UserHealthScore, GrowthScoreSnapshot, EngagementSnapshot, UserEvent, ActionLog.
- **Website**: WebsiteSettings, WebsiteVersion, WebsiteDailyMetric, WebsiteHealthReport, ServicePage, ArchivedWebsite, VisualWebsite, VisualWebsiteRevision, VisualBuilderAsset, CalendarIntegration.
- **Domains**: PracticeDomain (source/provider/status, purchase and Cloudflare status fields, owner relation), DomainEvent, EntriWebhookEvent. These are the domain-sales foundation; `/domains` currently states that purchase and automatic connection are not enabled there.
- **AI Team / Copilot**: CopilotToken, CopilotConversation, CopilotMessage, CopilotActionLog, AgentChatFile, AgentKnowledgeSource/Chunk/Event, AgentToolConnection/Assignment, AgentKnowledgeSkill/SkillVersion and AgentKnowledgeMemory.
- **Listings**: DirectoryListingPref, ListingStatus, ListingEvent, ListingCopyPack, ListingClick, ListingMailbox, ListingHandoverToken, ListingMailMessage, RotationProgram, RotationInquiry, ListingAreaChange, InquiryPulse, CompetitionCapture, LocationExploration, VisibilityAudit, PracticeTask (fulfilment tasks).
- **Referrals & outreach**: ReferralContact, ContactActivity, ContactEnrichmentField, EnrichmentRun, DailyDiscoveryLog, DiscoveryCampaign, Template, OutreachSequence, FollowUpSequenceRun, OutreachEmail, OutreachReply, OutreachPreference, OutreachMailbox, OutreachDomain, OutreachProvisionedMailbox, OutreachProvisioningEvent, OutreachBackfillJob, EmailSuppression, MailgunInboundMessage/Attachment/Event, SharedLead, Lead, ConciergeLead.
- **Handwritten mail**: CardOrder, MailBatch, MailCampaign, MailCreditState, MailCreditPeriod, MailCreditPurchase, MailCreditReservation, MailSendAttempt.
- **Patient Inbox**: MsgPhoneNumber, MsgStaff, MsgContact, MsgConversation, MsgMessage, MsgCall, MsgConsentEvent, MsgBooking, MsgWebhookEvent, MsgWaTemplate, MsgSavedReply, MsgNote, MsgPushSubscription.
- **Academy**: Course, Lesson, QuizQuestion, UserCourseProgress, UserLessonProgress, Certificate, ProgramCertificate, AcademyReferral, LearningRecommendation, ShareEvent.
- **Engagement**: MoveTemplate, MoveInteraction, BehavioralTrigger, SmartNudge, WeeklyDigest, ReengagementEmail, ScheduledJob, GuideProgress, HealthCheck, ErrorLog.
- **Market & reviews**: MarketSnapshot, MarketDataCache, CompetitorProfile, CompetitorInsight, MarketAlert, PracticeReview, ReviewRequest, PatientAttribution, GrowthAdvisorChat, ContentCalendarItem, GeneratedContent, CommunityGroup, GroupPost.
- **Support**: SupportArticle, SupportSource, SupportSourceChunk, SupportConversation, SupportMessage, SupportAiTurn, SupportPresence, AvaRun, AvaPendingAction.
- **Admin / internal**: SiteBotPost, SiteBotTask, SiteBotClient, SiteBotListing, SiteBotSkill, SiteBotActivity, AdminActivity, AdminPost, AdminClient, AdminClientListing, AdminIntegrationKey (legacy), LeadGenProspect, LeadGenRun, LeadPoolEntry, LeadIdentity, LeadFact, LeadFactFeedback, LeadAudit, Nps* (Practice, Provider, Keyword, Review, ReviewReply, Article, Integration, AuditLog, AiUsage), Cn* (Network, Destination, Campaign, Draft), Studio* (Draft, Revision, Approval, AuditEvent, Preferences, Generation), BrandVoice* (Agent, Channel, Source, Chunk, Example, Conversation, Message, Event).

The full list of page routes and API handlers is in `appendix-routes.md`.

---

## 5. Plans, limits and gating (live configuration)

Plan catalog (`GET /api/billing/plans`, editable in Admin → Billing → Pricing): **Free $0** and **Pro $199/mo ($99 member price)**. Hard limits per plan live in `lib/plan-limits.ts` (free / starter / pro keys; `starter` remains in code but is not in the live catalog):

| Limit | Free | Pro |
|---|---|---|
| Referral contacts | 15 | unlimited |
| Searches per day | 3 | unlimited |
| AI intro drafts / month | 5 | unlimited |
| AI images / month | 1 | unlimited |
| Handwritten cards / quarter | 0 (+1 welcome credit) | 25 |
| Outreach emails / day | 10 | 25 |
| Branded emails / month | 10 | unlimited |
| Active sequence enrollments | 1 | 100 |
| Custom sequences | 1 | unlimited |
| Enrichments / day | 1 | 30 |
| Website AI editing | unlimited | unlimited |
| AI image generations / month | 1 | unlimited |
| Free-directory listings | 15 | unlimited |

Feature gating: `lib/feature-access.ts` (`MVP_FOCUS_FEATURES`, `COMING_SOON_TOOLS`, `ALWAYS_AVAILABLE`) and `components/gated-page.tsx`. Journey gating: Practice Information basics → My Website → Listings and Referrals.

---

## 6. Operations and conventions

- **Release notes** are code: `lib/release-notes.ts` (newest first; every shipped change gets an entry and a Feature Tracker item in `components/roadmap-client.tsx`; `RELEASE_NOTES_COVERED_THROUGH` marker). A new version entry here is the signal that a feature is published.
- **Current release note (0.38)**: setup progress is computed once for Home, the activation checklist, progress drawer and next-best-action pill; when enabled, locked steps explain their prerequisite and return the member afterward. The onboarding guardrails are staged behind `AdminConfig` key `onboarding_v2`, default OFF (`lib/onboarding/flag.ts`). The website builder preview shows a contact-method reminder only in the member's own preview when both email and phone are missing; it is excluded from template previews and published sites. All templates, including Flagship Websites, are free, and “Write with AI” editing is free and unlimited on every plan (`lib/website-plan.ts`, `lib/website-allowance.ts`); AI image generations remain quota-limited. “Preview as” uses a self-contained sample practice rather than another account's saved practice details. The effective Free/Pro plan is shared across sidebar and Subscription, and signed-in members see Release Notes inside `DashboardShell` (`app/release-notes/page.tsx`). At inspected commit `98784c6`, 0.38 remains the newest `RELEASE_NOTES` entry.
- **Seeding**: `scripts/seed.ts` and `safe-seed.ts` use upserts only; `seed-support-articles.ts` for Ava articles; `seed-daily-moves.ts` / `seed-core-moves.ts`.
- **Admin API security**: session-gated `requireAdmin()`; the earlier Bearer-key integration layer (`AdminIntegrationKey`, `/admin/integrations/api-keys`) is retired and unused.
- **Environment** (names only): database and auth secrets, OAuth providers (Google, Apple, Microsoft Entra), `ABACUSAI_API_KEY`, Serper / Google Places / Apify, Thanks.io / Handwrite, AWS bucket, Mailgun (+ inbound webhook signing), Twilio via messaging module, VAPID keys, `JOBS_SECRET`, `LISTING_VAULT_KEY`, `NOTIF_ID_*` per notification type, `SUPPORT_AI_PROVIDER` / ChatNode, `NEXT_PUBLIC_STAGE`, and domain-rollout names declared in `lib/domains/config.ts` (including `DOMAIN_SALES_ENABLED` and `DOMAIN_SALES_PRACTICE_ALLOWLIST`).
- **Deployments**: production hostnames include npsprout.com, beta.npsprout.com and several abacusai.app previews; a checkpoint updates preview only, a deploy updates the listed hostnames.
- **Notification philosophy**: low frequency — weekly digest, twice-weekly nudges at most, governed centrally.

---

## 7. Glossary

- **Pillar** — one of Website, Directory Listings, Referral Network.
- **Practice Information** — the single editor for practice facts (`/practice-info`).
- **Essentials** — the required items before Publish is enabled in My Website.
- **Smart Rotation** — ZIP-area testing for the Psychology Today listing.
- **Sequence** — an automated multi-step outreach email series that stops on reply.
- **Mail credit** — one handwritten card.
- **Handling (Inbox)** — who answers a patient thread: AI, staff, or handed off.
- **Focus mode** — the admin flag that trims the sidebar to the MVP.
- **Ava** — the help assistant (in-app helper and public concierge).
- **SiteBot** — the internal admin module for client posts, tasks, listings and skills.
