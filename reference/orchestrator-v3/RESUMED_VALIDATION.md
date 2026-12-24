# Huddle release and resumed orchestration validation

## Released UI scope
The restored drag-open/share interface plus double-click huddle was deployed to https://beta.npsprout.com only. Production and other deployment addresses were not updated. No application code changed after that deployment during this validation pass.

Browser acceptance used the signed-in local preview, real pointer double-clicks, and blocked mutating API requests. All six rail mascots huddled. A panel-header double-click preserved visible panels and the exact unsent draft. Ava had no composer. This is desktop browser evidence, not real-phone certification. The first harness attempt incorrectly waited for the zero-height rail container; waiting for its visible mascot fixed the harness without changing the app.

Evidence: ../huddle-check.py, ../huddle-results.json, ../huddle-check.log, ../huddle-desktop.png, ../huddle-regressions.log. Type checking and production build passed. Generic scanning still reported unrelated marketing-page button findings; those pages were not edited.

## Resumed ledger work: verified
Command: `yarn tsx --require dotenv/config tests/execution-ledger.integration.ts`

The real database integration test passed: atomic message/event correlation, system attribution, duplicate-event idempotency, run sequencing, ownership rejection, team/agent projections of the same event, pagination isolation and text redaction. The transaction rolled back and post-rollback assertions confirmed no retained fixtures. No member task was submitted.

Command: `yarn tsx tests/team-action-flow.test.ts`

The actual engine with scripted model and in-memory persistence passed: Sprout→Webster shared run with distinct child task, ordered events, follow-up queue behavior, original-run correlation for delayed results, queued-run restoration, stopped outcome, and delegation cycle bounds. This is not a live provider/browser end-to-end run.

Evidence: resumed-ledger-validation.log.

## Remaining roadmap, not certified complete
- Durable multi-task dependency graph, worker crash recovery and replay-safe resume.
- General 20-minute and website specialist 60-minute active-work checkpoint policy.
- Complete approval/result route coverage and full browser-event/frame correlation acceptance.
- Shared AX/screenshot workflow end-to-end proof across specialists.
- Measured comparison of GitHub browser alternatives; no new browser dependency was installed.
- Real-phone touch/keyboard acceptance and full release security/resource testing.

The rejected focused-tab/panel redesign must not be reintroduced. Keep the restored panel UI while extending the existing backend and workspace history.
