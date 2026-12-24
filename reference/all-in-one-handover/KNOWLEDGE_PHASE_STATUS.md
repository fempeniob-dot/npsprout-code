# Knowledge implementation status

## Delivered core phase
Authenticated owner + selected-agent source API; private cloud originals; text/file/public-page import; bounded extraction and archive checks; provenance; review/approve/disable/cancel/retry; lexical retrieval of approved sources; citations passed into the team planner. Additive source/chunk/event schema preserves the existing chat-file table. No member records were created for acceptance.

The supplied December handover mockup is used for panel placement: agent rail, central header/capability panels/recent learning, right training actions and sources. Existing agent names/roles and unavailable-agent gate are authoritative. Metrics report real references rather than invented approved skills or connections. Mobile uses a compact agent selector.

## Evidence
- tests/agent-knowledge.test.ts: real service and route with memory persistence/cloud, owner/agent negative tests, review gate, stale revisions, approval/disable, citations, interrupted cancellation and retries, text/CSV/XLSX/ZIP parsing and unsafe archive rejection.
- tests/team-action-flow.test.ts: real team engine including scoped reference injection into delegated target planner; existing delegation/queue tests pass.
- tests/website-agent-routing.test.ts: signed-in task routing regression passes.
- reference/knowledge-acceptance/result.json: real browser text and file imports through real API/extraction and private cloud IO, with memory-only source records; approval/search/disable/reload and agent isolation. Temporary cloud originals removed afterward. Authentication itself was fixture-based for these mutation tests.
- TypeScript and production build passed. General site checker reported unrelated existing public-page button findings; these were not changed.

## Not complete / not claimed
- PDF/image model transcription and real public-page import have not been exercised end-to-end.
- Semantic/vector retrieval, immutable source revisions, refresh/sync, export/delete/retention controls, queue-worker durability and full format coverage remain.
- Private GitHub member authorization/repo import/sync, connector/MCP/plugin discovery and per-agent grants are not implemented. Owner-wide connector credentials must not be substituted for member authorization.
- Continuous task learning, skill evaluation/versioning/activation/rollback are not implemented. knowledge-learning-draft.ts is design-stage code outside the app and is not shipped or invoked; its proposed schema was not applied.
- Model-phase lifecycle and durable screenshot work from the broader handover remain separate incomplete areas.
- This is not full acceptance of the all-in-one handover. No deployment has been performed. A branch-target choice is required; do not merge into production for a beta-only request.
