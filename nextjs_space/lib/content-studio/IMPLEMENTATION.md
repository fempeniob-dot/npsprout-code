# Content Studio implementation ledger

## Scope and reuse
This is an admin-only manual-posting pilot, not completion of the eight-phase roadmap. The existing member `/content-studio` stays parked. The admin roadmap links to `/admin/future-roadmaps/content-studio/workspace`.

Reuse: `ContentItem`, `checkContent`, `editBody`, warning dismissal/rejection/manual-post transitions, and the existing `QueueRow`/`ReviewPanel` remain in use. Their demo defaults remain compatible. The live repository never loads browser demo stores, sample drafts, simulated connections, `mockRewrite`, `publishNow`, or demo article/website approval transitions. The planner simulation stays inaccessible in this pilot. Existing social and calendar generation now share validated generation; calendar records and X history are retained.

## Implemented boundaries
- Additive StudioDraft, StudioRevision, StudioApproval, StudioAuditEvent, StudioPreferences and StudioGeneration models. No backfill/deletion of member records. Explicit calendar import copies original text once under a unique owner/source key, never imports approval.
- API owner comes from auth and database role verification, never client userId or preview role. Admin gate on every studio route and workspace page.
- Strict input allowlists, ownership checks, optimistic version tokens and atomic revision/audit writes. Approval hashes bind exact title/body/channel and a server-built practice snapshot. Editing/archive/restore invalidates approval. Copy/export/manual-post requires the stored approval hash and current facts. Publication is never inferred from calendar status.
- Generation uses existing configured AI access, low temperature, explicit known facts, strict count/schema/length validation, 55-second timeout and no fabricated fallback. Studio count is 1–5; queue cap 10; 10 generation requests per hour. One active generation lease per owner. Owner/requestId deduplicates repeated requests and verifies identical brief hashes. All output writes are atomic. Cancellation and final commit use the same owner lock, preventing cancelled output from saving after acknowledged cancellation. This does not promise reversal of provider processing already incurred.
- `CONTENT_STUDIO_GENERATION_ENABLED=false` stops studio generation at entry and before commit; existing drafts remain editable. No dispatch code or connected-provider credentials exist in this release.
- Review, manual copy/text export, explicit manual-post confirmation, archive/restore, immutable text history, saved voice preferences, Back-tab stack and Guide me. Editorial targets are not asserted to be provider hard limits.

## Evidence
`tests/content-studio.test.ts`: legacy state fixtures, input validation, blockers, attestation, stale versions, ownership, approval hashes, practice-fact change, manual-post semantics, archive/restore and database rollback. Run with `--real-generation` for one real configured AI request. Test fixtures use a rollback-only transaction; no seeded member content.

First run: 24 checks passed including real AI output validation and storing its unapproved text in a rollback-only transaction. Second run: 22 non-AI checks passed after refinements. Existing calendar/generated-content/user/draft counts unchanged after each run.

`tests/content-studio-http.ts`: read-only runtime access/contract tests. Execution result must be recorded separately; source alone is not evidence.

## Pending acceptance / intentionally unavailable
P0 baseline and P1–P3 core are implemented, not phase-accepted. Browser/mobile/keyboard acceptance, clinical fixture evaluation, full concurrency/cancellation race tests, generation idempotency under disconnect, batch repair/retry policy, bulk selected approval, explicit AI before/after decision, durable schedule/timezone/DST logic, opted-in reminders, media, provider publishing/reconciliation, owned-site handoffs, metrics and cohort rollout remain future work. No external accounts, notifications, scheduled tasks or deployment were activated. Existing calendar generation has output validation and atomic saving but does not yet share the studio's durable generation-job deduplication.

## Data handling and rollback
Do not enter patient data. Heuristic detection is not a privacy or compliance guarantee. No raw prompts/drafts in error logs; content remains in owner-scoped storage/revisions. Pilot drafts/revisions/approvals are retained until explicit account deletion (cascading relations); archive is not deletion. Generation metadata includes request/input hashes, IDs, state and timestamps, not prompts. No automatic retention purge is scheduled. Production retention/export/deletion UX and policy sign-off remain member-release gates.

Rollback: keep member route parked and stop studio generation through its server flag; remove access to the admin workspace if needed. Leave additive tables and legacy records in place; do not roll schema back or delete revisions. There are no queued external sends to reconcile in this manual-only release. A rollback cannot undo manual posts made outside the app.

## Content engine (Blog Best workflow) — `lib/content-engine/`

Every article/blog generation path runs through one engine (`lib/content-engine/pipeline.ts`):

- **Full tier** (`runEngine`): research brief (`research.ts`, Serper + `CONTENT_BRIEF_MODEL`, evidence restricted to URLs that actually appeared in results) → writer (`CONTENT_DRAFT_MODEL`, modes `pt_blog` 700–1,100 words / `repurpose` / `short_form`) → scrub (`scrub.ts`: invisible chars, em dashes, AI phrases) → mechanical checks (`mechanical.ts`: P0-1..P0-8, word count, headings, Key Points, citation domains, 988, patient stories, outcome promises, reviewed-by) → independent reviewer (`CONTENT_REVIEW_MODEL`, fallback `CONTENT_REVIEW_FALLBACK_MODEL`; 100-point rubric, pass ≥ 90 and no open P0, decision rule enforced in code). Up to 3 repair rounds. Used by the Studio Psychology Today blog variant and Content Network longform channels.
- **Light tier** (`lightReview`): existing prompts draft, then scrub + mechanical + one batched reviewer call (`CONTENT_LIGHT_REVIEW_MODEL`; `CONTENT_LIGHT_REVIEW=false` skips the model). Used by Studio PT profile + social, Network social, `/api/social-content/generate`, `/api/content-calendar/generate`.
- **Scrub tier** (`scrubOnly`): `/api/content/generate`.

Studio PT blogs are staged: the draft is saved with `payload.engine.status='reviewing'`, the reviewer/repairs finish in `after()` and are written with a version guard (`setEngineReport`); `POST /api/content-studio/generate {action:'review', id, expectedVersion}` re-runs a review. A blocked verdict raises the dismissable `engine_blocked` warning flag; it never bypasses `liveChecks`/`networkChecks`. Reports are stored additively (Studio `StudioDraft.payload.engine`; Network `CnDraft.complianceFlags.engine`; calendar/social in the response only). UI: `components/advanced/engine-review.tsx` (`EngineBadge`, `EnginePanel`). Tests: `tests/content-engine.test.ts` (mocked models). Budget knob: `CONTENT_BRIEF_DAILY_USD` (default 1.00).
