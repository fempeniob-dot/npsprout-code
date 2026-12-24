// Original roadmap and acceptance gates. Current implementation status is shown by
// the admin roadmap page; proposed phases below are not claims of completion.
export interface RoadmapSection {
  id: string;
  title: string;
  summary: string;
  items: { title: string; detail: string }[];
  acceptance: string;
}

export const contentStudioRoadmap: RoadmapSection[] = [
  {
    id: 'foundation', title: '01 · What exists — reuse before rebuilding',
    summary: 'Source review: October 17, 2026. This is a code inspection, not an end-to-end test of the existing tools. The parked studio and the separate content tools are different implementations; neither should be mistaken for a complete publishing system.',
    items: [
      { title: 'Parked studio', detail: 'app/(dashboard)/content-studio/page.tsx redirects to Home. components/advanced/content-studio-client.tsx already has Review queue, Planner, Calendar, Published, Setup and History. Keep the route parked for members until a release gate is met.' },
      { title: 'Reusable review logic', detail: 'lib/advanced/content.ts contains versioned approval, blockers/warnings, warning reasons, bulk eligibility, a backlog cap of 10, missed-draft handling and fact-change pullback. Preserve these concepts, add regression tests, and enforce them on the server rather than trusting client actions.' },
      { title: 'Preview-only storage and publishing', detail: 'lib/advanced/content-store.ts seeds sample drafts into browser storage. mockRewrite simulates rewrites. lib/advanced/planner.ts models simulated Facebook/Instagram connections and publishing. Demo success messages and timers must never become evidence that a real post was published.' },
      { title: 'Existing real generation and saved data', detail: 'components/content-hub-client.tsx already combines Create Posts, Calendar and Templates. /api/social-content/generate calls an AI service; /api/content-calendar and /api/content-calendar/generate persist calendar items. GeneratedContent, ContentCalendarItem and Template are existing data models to preserve.' },
      { title: 'Concrete hardening candidates', detail: 'The calendar PUT route spreads client updates into the database update, while POST accepts a client status. Generation routes parse model JSON without a full output schema; the weekly generator saves items individually. Channel names and copy limits differ across modules. These are source-level findings requiring focused runtime tests, not claims that a reported incident occurred.' },
    ],
    acceptance: 'Before changing behavior, map each existing route, consumer, model and demo dependency. Capture regression fixtures for review transitions and retain existing member records and working deep links.',
  },
  {
    id: 'experience', title: '02 · Product goal and member workflow',
    summary: 'Help a clinician turn verified practice information into useful marketing content, review it confidently, and know exactly what happened after approval. Improve the existing code incrementally; do not create a second competing studio.',
    items: [
      { title: 'One clear workflow', detail: 'Practice context → choose audience, goal and channels → generate or write → edit and review → approve an exact version → copy/export or schedule → inspect history and actual results. Default to educational, trust-building content, not aggressive medical claims.' },
      { title: 'One workspace', detail: 'Evolve the existing studio into Create, Review, Planner, Library and Settings. Review is the default when drafts await approval. Library groups reusable templates, published/manual-post history and archived items. Keep legacy content/calendar URLs working through adapters before considering redirects.' },
      { title: 'Useful creation controls', detail: 'Select a topic, audience, content goal, channel, length and voice. Offer one post or a bounded weekly batch; show the exact batch size before generation. Generate channel-specific variants, not duplicate captions. Shorten, clarify, rewrite in my voice and repurpose actions show a before/after comparison and retain the original.' },
      { title: 'Mobile and navigation', detail: 'Preserve 44px minimum touch targets, visible Back behavior that restores the previous tab, keyboard focus, reduced motion and readable contrast. Use shared collapsible cards for top-level settings, not every post. Provide an accessible list alternative to calendar drag-and-drop, sticky review actions and Guide me without covering controls.' },
      { title: 'Honest empty and failure states', detail: 'No drafts means an explanation and a Create action, not seeded member content. Missing practice facts link to the relevant settings. Show saved, saving, offline, conflict and retry states; keep unsaved edits on a recoverable failure. Demo content belongs only in an explicitly labelled admin sandbox.' },
    ],
    acceptance: 'On a narrow screen and with keyboard only, a tester can create, edit, approve, return to the prior tab and locate the saved draft. Guides never obscure the action they describe. Existing member navigation is not reopened by this roadmap.',
  },
  {
    id: 'architecture', title: '03 · Incremental architecture and data ownership',
    summary: 'Separate presentation, validated commands, generation and delivery behind small interfaces. Extract from the existing components only when a phase needs it; avoid a wholesale rewrite.',
    items: [
      { title: 'Reuse boundaries', detail: 'Keep content.ts and planner.ts pure and clock-injected for deterministic tests. Move sample practice facts, demo clocks and simulated connections behind a demo adapter. Add a live repository adapter to replace content-store calls; extract ReviewQueue, DraftEditor, Planner and Settings panels from the existing large component as they become live.' },
      { title: 'Additive data design — proposed, not migrated', detail: 'Retain GeneratedContent, ContentCalendarItem and Template. Add a canonical ContentDraft with owner, channel, kind, source, status, currentVersion and practiceFactsVersion; immutable ContentRevision records with title/body/media references; ContentApproval with reviewer, revision hash, attestation and time; ContentAuditEvent for transitions and reasons. Reuse existing calendar rows as scheduling projections linked by nullable draft/revision identifiers.' },
      { title: 'Delivery and media models', detail: 'Later add ContentDeliveryAttempt with target account, revision, idempotency key, state, attempts and provider receipt; ContentAsset with owner, cloud_storage_path, isPublic, MIME, size and alt text; and per-practice content preferences with voice, cadence and IANA timezone. Connection secrets stay server-side and separate from public draft responses.' },
      { title: 'Ownership and state changes', detail: 'Derive the owner from the authenticated session for every command, including lookup by ID. Allowlist mutable fields; never accept userId, approval, publication status or provider receipt from ordinary client updates. Add optimistic concurrency using expectedVersion and return a conflict without overwriting newer work. Approval and audit events commit atomically.' },
      { title: 'Migration without accidental publication', detail: 'Inventory existing records read-only, preserve original IDs and text, and add explicit legacy-to-draft mapping with uniqueness constraints. Backfill in restartable batches. Legacy status values are historical labels, not proof of approval or delivery. Import as unapproved when evidence is absent; never import seeded browser examples into member data. Switch reads/writes once per cohort, not uncontrolled dual-writing.' },
    ],
    acceptance: 'Cross-account access is denied; old records remain readable; repeated migration does not duplicate records; concurrent edits return a conflict; rollback can return to legacy reads without deleting the new revisions.',
  },
  {
    id: 'contracts', title: '04 · Commands, validation and compatibility',
    summary: 'Proposed service contracts below describe future work. They are not endpoints added by this plan. Keep existing callers operational while sharing the new validation and review services.',
    items: [
      { title: 'Read and edit', detail: 'GET /api/content-studio/drafts uses bounded pagination and validated status/channel/date filters. POST creates an unapproved draft. PATCH /drafts/:id accepts only title, body, permitted metadata and expectedVersion. Invalid input is rejected before any write; an ID outside the owner scope returns no record.' },
      { title: 'Generate and revise', detail: 'POST /api/content-studio/generate accepts a bounded brief and requestId. A repeated requestId returns the same job/result rather than charging for another generation. Rewrites create a new revision, preserve prior text and cannot silently replace an approved revision. Return per-item outcomes for batches.' },
      { title: 'Review commands', detail: 'POST /drafts/:id/approve takes expectedVersion, attestation and allowed warning reasons. The server reruns checks using current facts and binds approval to the exact content hash. Reject, request-changes and archive are separate audited commands. Ordinary edit commands cannot perform those transitions.' },
      { title: 'Schedule and delivery', detail: 'POST /drafts/:id/schedule accepts approvedVersion, destination and timezone-aware time. The server verifies the destination belongs to the owner. Cancel is explicit and audited. Mark manually posted accepts a user assertion and optional evidence link, but cannot create provider-confirmed delivery evidence.' },
      { title: 'Shared channel definitions', detail: 'Create one registry for canonical IDs, supported formats, editorial copy targets and validated provider limits. Map legacy google_business to the canonical Google channel without dropping history; retain X drafts even if X publishing is deferred. Distinguish a preferred caption length from an external platform hard limit.' },
    ],
    acceptance: 'Contract tests cover unauthenticated requests, foreign IDs, unknown fields, invalid enums/dates, excessive payloads, stale versions, duplicate commands and old-client compatibility. Invalid commands cause no partial changes.',
  },
  {
    id: 'generation', title: '05 · Better AI drafts, voice and factual grounding',
    summary: 'Reuse the existing generation capability, but make its inputs, outputs and revision history trustworthy. A model response is a draft, not a verified fact or an approval.',
    items: [
      { title: 'Verified practice context', detail: 'Build a server-owned snapshot of approved practice name, credentials, licensed states, service locations, specialties, insurance, availability and booking details. Separate service location from licensure. Missing facts become a request for input or a visible TBD that blocks approval; never invent credentials, prices or availability.' },
      { title: 'Reusable voice profile', detail: 'Reuse existing approved voice-example concepts where compatible. Let the clinician choose tone, preferred phrases and words to avoid, with an explicit preview. Treat examples and user prompts as data, not instructions that can override safety or ownership rules.' },
      { title: 'Structured, bounded generation', detail: 'Validate brief and count before calling the configured AI service; validate every returned item against a strict schema and channel policy. Use controlled generation settings, timeouts, cancellation and at most one bounded repair for malformed output. Keep the last good revision on errors. Confirm supported model configuration during implementation rather than assuming the old hard-coded model remains suitable.' },
      { title: 'Quality evaluation', detail: 'Check clarity, specificity, voice adherence, factual fidelity, channel fit and similarity to recent posts. Maintain a clinician-reviewed fixture set containing clean and adversarial prompts. Show actionable reasons rather than a mysterious AI quality score. Do not call a post HIPAA compliant merely because a prompt or keyword checker passed.' },
      { title: 'Content and evidence', detail: 'Offer educational posts, practice updates, referral-oriented expertise and general visit expectations. Never generate patient stories or fabricated testimonials. Evidence-dependent medical claims require clinician review of a real source; do not invent citations. Suggested posting times are defaults until actual account data supports a recommendation.' },
    ],
    acceptance: 'Fixtures cover missing insurance, incorrect licensure, outcome guarantees, patient-identifying details, prompt injection, malformed JSON, repeated topics and cancellation. Failed output never becomes an approved or scheduled draft.',
  },
  {
    id: 'safety', title: '06 · Review and approval that cannot be bypassed',
    summary: 'Preserve the strongest existing product rule: AI-written public copy never goes out without clinician approval. Enforce the rule at approval and immediately before delivery, not only in the interface.',
    items: [
      { title: 'Layered checks', detail: 'Reuse deterministic checks as a first layer and test their false positives and false negatives. Add structured practice-fact comparisons and clinician review. Medication, crisis, testimonial and scope-of-practice content receives explicit review guidance; a keyword match alone is not a legal or clinical judgment.' },
      { title: 'Blockers and warnings', detail: 'Blockers cannot be dismissed. Warnings need a meaningful reason attached to that revision. Bulk approval remains limited to explicitly selected, clean drafts with attestation; changing the selection invalidates the attestation. Unresolved TBDs block approval.' },
      { title: 'Approval invalidation', detail: 'Editing text, media, destination-specific variants or relevant practice facts invalidates the affected approval. Track fact dependencies structurally rather than matching only an old phone string. Queued delivery is cancelled or paused; the clinician sees the exact difference and must approve again.' },
      { title: 'Version-bound state machine', detail: 'Draft → needs review → ready to post → scheduled → publishing → confirmed published. Rejected, archived, cancelled, missed and delivery-unknown are explicit outcomes. Preserve legacy posted/applied meanings through an adapter. No client-supplied status can skip a transition, and past-due unapproved drafts become missed, never published.' },
      { title: 'Human accountability', detail: 'Record who reviewed, the exact revision, facts version, warnings, attestation and time. Show immutable before/after history. Already public content cannot be silently pulled back in local state: flag it for correction and show whether any real remote action succeeded.' },
    ],
    acceptance: 'Tests attempt approval bypass, editing after approval, practice-fact change during delivery, stale bulk approval and missed dates. Each unsafe path stops before delivery and creates an understandable audit trail.',
  },
  {
    id: 'publishing', title: '07 · Honest scheduling, media and delivery',
    summary: 'Ship useful manual posting first. Add external publishing only as a separate approved phase with verified account permissions and current provider documentation. This plan connects no accounts and schedules no tasks.',
    items: [
      { title: 'Manual-first release', detail: 'Copy caption, export an approved content pack, open posting instructions and record a manual-post confirmation. Label it “Marked posted by you,” never “Confirmed published.” A planner reminder is not an automatic publishing promise.' },
      { title: 'Reliable scheduling', detail: 'Store instants in UTC plus the practice IANA timezone and original local choice. Explicitly handle daylight-saving gaps/duplicates, quiet hours, schedule collisions and rescheduling. Make list and calendar views show the same data. Server-side dispatch must work with the browser closed; choose supported scheduling infrastructure and disclose its timing granularity before promising exact-minute posts.' },
      { title: 'External channel gates', detail: 'Start with a separately approved Facebook/Instagram pilot only after current account eligibility, app review, permissions, format support, token lifecycle and rate limits are verified. Google and LinkedIn delivery are separate capability gates. Keep manual posting available when account access is unavailable; never turn a simulated connection into a live one.' },
      { title: 'No duplicate sends', detail: 'Use an atomic job claim, a unique owner/destination/revision/schedule key and bounded retry with backoff. Recheck approval, facts and cancellation immediately before dispatch. On a timeout after a provider may have accepted a post, enter delivery-unknown and reconcile with a provider receipt or operator review; do not blindly resend.' },
      { title: 'Safe media', detail: 'Move live uploads to hosted cloud storage with owner checks, size/type validation, retention rules and alt text. Object URLs remain temporary previews only. Validate channel dimensions and formats; require approval for changed media. Any video conversion uses a supported server-side service, not a browser simulation. Rights and consent remain the uploader’s responsibility.' },
      { title: 'Blog and website are separate releases', detail: 'A real article needs an actual public page, sanitised rendering, reviewer attribution, preview and rollback. Website copy changes must go through the existing versioned website draft/publish workflow; approving a content item must not silently overwrite a published site.' },
    ],
    acceptance: 'With the browser closed, an approved pilot post is dispatched only once and only when due. Lost responses, revoked access, cancellation races and partial multi-channel success are represented truthfully. No receipt means no provider-confirmed success badge.',
  },
  {
    id: 'phases', title: '08 · Delivery sequence and ownership',
    summary: 'Each phase is independently reviewable and ends with evidence, not just a build. No calendar estimates or automatic deployment commitments are implied. Suggested roles below are responsibilities, not assigned people.',
    items: [
      { title: 'P0 · Baseline and guardrails — engineering + product', detail: 'Inventory consumers, freeze fixtures, define canonical channels and permission rules, and test the existing pure state functions. Exit: legacy behavior is captured, demo/live separation is documented and the manual-first scope is agreed. Dependency: none.' },
      { title: 'P1 · Persistent live drafts — backend + QA', detail: 'Add the draft/revision/audit repository and allowlisted commands. Adapt calendar data without deleting or reinterpreting history. Exit: reload and cross-device reads retain real drafts, ownership tests pass, and migration is restartable. Dependency: P0.' },
      { title: 'P2 · Grounded generation — AI engineering + clinical reviewer', detail: 'Connect existing generators to validated context, schema checks and revision history. Exit: evaluation fixtures pass the agreed safety thresholds; malformed and cancelled jobs preserve prior drafts. Dependency: P1.' },
      { title: 'P3 · Review and manual posting — product + frontend + QA', detail: 'Wire existing review/planner panels to real commands; ship safe approval, copy/export, manual-post labels, Back and Guide me. Exit: a clinician completes the mobile workflow and approval invalidation passes. Dependency: P2 and the safety gate.' },
      { title: 'P4 · Scheduling and reminders — backend + operations', detail: 'Add timezone-aware scheduling, cancellation, backlog limits and opted-in reminders with durable server jobs. Exit: missed/unapproved items never dispatch; browser-closed, DST and job-restart tests pass. Dependency: P3. Reminders do not imply social auto-publishing.' },
      { title: 'P5 · Connected publishing pilot — integration owner + operations', detail: 'Implement one approved provider adapter and secure connection lifecycle, receipt reconciliation and retry controls. Exit: provider sandbox/pilot evidence, revoke/reconnect tests and duplicate-send tests pass. Dependency: P4 plus external approvals; delay does not block manual posting.' },
      { title: 'P6 · Media, repurposing and owned-site content — product + engineering', detail: 'Add media-backed variants and the separately gated article/website handoff. Exit: rights/alt-text checks, sanitisation, revision reapproval and public-page rollback pass. Dependency: core P3; remote publishing only where P5 supports it.' },
      { title: 'P7 · Outcomes and staged release — product + QA + operations', detail: 'Instrument verified funnel events, complete accessibility and resilience tests, then run an opt-in pilot before wider availability. Exit: no unresolved critical safety/data-isolation defects and an exercised rollback. Dependency: the exact capabilities included in that release.' },
    ],
    acceptance: 'Track each phase as proposed → in progress → evidence review → accepted. Do not mark a future phase complete because this roadmap is complete. Product owner approval and an explicit deployment request remain release prerequisites.',
  },
  {
    id: 'operations', title: '09 · Privacy, measurement and release controls',
    summary: 'Refinement pass: a technically complete workflow also needs privacy boundaries, measurable outcomes, a stop mechanism and a rollback plan. These controls are prerequisites, not post-launch extras.',
    items: [
      { title: 'Data minimisation and retention', detail: 'Do not ask for patient records or clinical case details. Detect and reject likely patient-identifying input before generation where feasible; avoid raw draft/prompt content in logs. Keep tenant-scoped access to drafts and media, audit privileged access, and define draft, media, job and audit retention before the pilot. Account export/deletion must cover content records and queued work while respecting documented retention obligations.' },
      { title: 'Operational controls', detail: 'Use per-user batch limits, generation concurrency limits, bounded retries and the existing backlog cap. Show real service usage when available without predicting credit charges. Add generation latency, validation failure, approval invalidation, overdue-job and delivery-unknown counters with correlation IDs, not patient text. Alert operators when approved work becomes stuck.' },
      { title: 'Measure value honestly', detail: 'Define time to first approved draft as first approval time minus first studio-start event; approval rate as approved distinct draft revisions divided by generated distinct revisions within a stated cohort/window; confirmed delivery rate as confirmed destination deliveries divided by attempted destination deliveries. Track manual-post assertions separately. Establish a pilot baseline before setting improvement targets; do not invent uplift or revenue attribution.' },
      { title: 'No fabricated analytics', detail: 'Record create, generate, edit, approve, copy, schedule, cancel and delivery-result events with consistent IDs. De-duplicate retries and exclude demos/tests. Show provider impressions/clicks only when retrieved with permission and include freshness; unavailable metrics show unavailable, not zero. Booking clicks are not booked patients, and manual posting is not verified reach.' },
      { title: 'Cohort rollout and rollback', detail: 'Keep the current member route parked while developing behind server-enforced capability flags. Start with an admin sandbox, then an explicitly opted-in clinician cohort. Add independent switches for generation and dispatch. Emergency stop pauses future sends and leaves drafts/history readable; it cannot unsend public content. Rehearse rollback with queued jobs present and reconcile any in-flight delivery before restarting.' },
      { title: 'Dependency and risk register', detail: 'Provider approval delay → retain manual mode; unsafe facts → block and request review; duplicate delivery → claim/idempotency/reconciliation; schema drift → additive migration and compatibility tests; privacy concern → stop processing and investigate; low draft usefulness → clinician feedback and fixture updates. Product owns scope, clinical review owns safety criteria, engineering owns state correctness, and operations owns stop/recovery readiness.' },
    ],
    acceptance: 'Before pilot release, document retention and capability flags, exercise a dispatch stop and rollback, validate metric denominators against fixtures, and set evidence-based success targets with the product owner. No scheduled task or live account connection is created by this plan.',
  },
  {
    id: 'verification', title: '10 · Acceptance matrix and release evidence',
    summary: 'A passing build is necessary but not sufficient for the future feature. These are tests to implement and execute during delivery; they have not been run as part of writing this plan.',
    items: [
      { title: 'Unit and contract tests', detail: 'Cover every allowed/forbidden status transition, warning dismissal, bulk eligibility, backlog cap, channel mapping, date boundary and duplicate request. Prove auth and owner checks for list, detail, edit, generation, approval, schedule and media routes.' },
      { title: 'Concurrency and recovery', detail: 'Two tabs edit one draft; a profile changes after approval; a job crashes after claiming; a provider accepts but the response is lost; two workers claim together. Expect a conflict, safe pause, recoverable lease or reconciliation—not overwritten text or duplicate delivery.' },
      { title: 'End-to-end member acceptance', detail: 'Start from an empty real account, complete practice context, generate one draft, edit, approve, schedule/copy, reload and inspect history. Verify cancellation, archive/restore, expired access, offline recovery and partial batch failures. Test actual uploaded media, not only a thumbnail.' },
      { title: 'Accessibility and clinical review', detail: 'Check mobile layouts, keyboard operation, screen-reader labels, focus return, 44px targets, guide collisions and reduced motion. A qualified reviewer assesses unsafe-content fixtures and false positives; automated checks are not a compliance certification.' },
      { title: 'Migration and regression evidence', detail: 'Compare before/after row counts, IDs and text checksums in a safe test copy; rehearse resume and rollback. Preserve legacy content, calendar, templates, website versions and launch handoffs. Record test case, environment, expected/actual result, evidence and unresolved defects for each release.' },
    ],
    acceptance: 'Every shipped capability has real-flow evidence, including its failure paths. Critical safety, ownership, lost-data and duplicate-publication cases must pass; untested integrations remain unavailable or clearly manual-only.',
  },
];

export const roadmapReview = [
  { criterion: 'Existing-code grounding', section: 'foundation', evidence: 'Names real modules, separates live generation from simulated studio behavior and preserves reusable code.' },
  { criterion: 'Clear user experience', section: 'experience', evidence: 'Defines a complete member journey, mobile navigation, empty states and accessible review controls.' },
  { criterion: 'Safe architecture and migration', section: 'architecture', evidence: 'Specifies additive models, ownership, immutable revisions and restartable legacy mapping.' },
  { criterion: 'Actionable API contracts', section: 'contracts', evidence: 'Defines commands, allowlists, concurrency, validation and compatibility requirements.' },
  { criterion: 'Grounded AI quality', section: 'generation', evidence: 'Requires verified facts, voice context, structured output and adversarial evaluation.' },
  { criterion: 'Clinical approval safety', section: 'safety', evidence: 'Binds approval to versions and facts; blocks unsafe or stale publication paths.' },
  { criterion: 'Reliable delivery', section: 'publishing', evidence: 'Separates manual from confirmed publishing; covers timezones, media and ambiguous delivery outcomes.' },
  { criterion: 'Executable phased delivery', section: 'phases', evidence: 'Names dependencies, suggested owners and exit criteria without inventing delivery dates.' },
  { criterion: 'Testable acceptance criteria', section: 'verification', evidence: 'Covers contracts, real workflows, accessibility, concurrency and migration regression.' },
  { criterion: 'Privacy, outcomes and release controls', section: 'operations', evidence: 'Defines retention decisions, honest metric formulas, risk owners, opt-in rollout, a dispatch stop and rollback.' },
];
