# AI Workspace — Canonical Activity, Live Browser, Team History, and Agent History Specification

## 1. Purpose

The AI Workspace is the product surface where users observe current work and inspect the complete record of what Sprout and its specialist agents have done. The history is not merely a chat transcript. It is the readable, searchable projection of actual task, tool, browser, user-control, and verification events.

**One canonical persisted event ledger powers the entire experience.** Team history and agent-specific history are filters/projections of that ledger, not separately written histories.

The **existing AI Workspace is the single primary user-facing place** where the live browser, current action, all team logs, and every individual agent's history are visible and searchable. Do not force users to visit a separate admin/logging page to understand what their agents have done.

Keep authority boundaries explicit: the actual browser/task/tool runtime proves what happened; the canonical ledger is the durable historical system of record; the AI Workspace renders the live session and queries that record. The UI and agent narration must never invent or override execution facts.

## 2. Required user-facing views

The existing AI Workspace should expose a combined team timeline, a focused run timeline, and a persistent cross-run history for every agent. Preserve existing activity/history UI and extend it in place where possible.

### 2.1 Team view

Inside Sprout's AI Workspace, provide both an access-scoped Team Activity view across runs and a focused Run History view for a selected orchestration run. The team activity view includes:

- Sprout's goal interpretation, planning, and delegation events.
- Every specialist assignment and dependency handoff.
- Events from all participating agents in chronological order.
- Task status and agent status transitions.
- Browser sessions and actual browser actions.
- Relevant screenshots/frames attached to action records.
- Tool/MCP/connector invocations and outcomes.
- Approvals, user takeovers, checkpoints, pauses, resumes, errors, and recoveries.
- Deliverables and verification status.

Each record identifies the actor and allows the user to open the responsible agent/task/session.

### 2.2 Agent view

Every agent workspace must contain an Activity / History view showing that agent's own complete record **across all tasks and orchestration runs**. It must not be limited to the currently selected run. Provide an all-time agent history and filters for run/project, task, browser session, date range, event type, actor, and status:

- Its assigned tasks and instructions.
- Its action summaries and actual tool/browser interactions.
- Its AX3/AXTree inspections and target-resolution summaries.
- Its screenshots/frames at meaningful points.
- Its verification results and errors.
- Its pauses/checkpoints/resumes.
- Its created or updated artifacts.
- Its task and execution lifecycle.

Agent history remains available after completion, panel close, navigation, and browser disconnect. It is not deleted when the agent is hidden.

### 2.3 Navigation between views

A user should be able to:

1. See a team event.
2. Select it to open the originating task and agent.
3. Switch to that agent's own history, already filtered to the relevant task/session.
4. Open the correlated browser session or screenshot evidence.
5. Return to the team timeline without losing filters or scroll position.

Use existing AI Workspace UI patterns wherever possible. Extend the existing Activity/History feature if one already exists; do not add a second activity center beside it.

## 3. What counts as a log event

Record observable, useful operational events:

- Run and task creation/planning/delegation.
- Agent assignment, task start, progress milestone, wait, block, checkpoint, resume, completion, failure, cancellation.
- Tool invocation/result/error and required approvals.
- Browser session open/close/attach/recovery/navigation.
- AX snapshot capture and semantic target resolution (summary and reference, not huge dumps by default).
- Actual mouse, keyboard, scroll, drag, navigation, upload/download, and page interaction events at a meaningful granularity.
- Screenshot/frame references with capture timestamps and correlation IDs.
- Action execution and verification results.
- User takeover/return and user commands that materially change execution.
- Artifact creation/update and output verification.
- Actual token/resource usage where available.

Do not log hidden chain-of-thought. Do not log secret values or password keystrokes. Store concise factual summaries of operational decisions and evidence.

## 4. Canonical event data contract

Minimum fields (adapt to repository naming):

- `event_id` — globally unique and idempotent.
- `run_id` — team orchestration run.
- `run_sequence` — ordered position within the run.
- `agent_id` — nullable for purely team/system events; required for agent-owned events.
- `agent_sequence` — ordered per-agent sequence where applicable.
- `task_id` and optional `parent_task_id`.
- `browser_session_id` where relevant.
- `actor_type` and `actor_id`.
- `event_type` and `status`.
- `occurred_at` (source time) and `persisted_at`.
- `correlation_id` / `causation_id` for related actions.
- `summary` and safe structured `payload`.
- `frame_reference` / `artifact_reference` where relevant.
- `verification_status` and evidence reference where relevant.
- visibility/authorization metadata.

Do not put large screenshots or video frames directly in event rows. Store them in the existing authorized object/media storage and keep references in the ledger.

## 5. Write path and real-time path

1. A task/tool/browser/user runtime emits a factual event.
2. The event service validates authorization and schema.
3. Persist the event durably and assign run/agent sequence numbers. Use a transactional outbox or equivalent so event publication cannot silently diverge from persistence.
4. Publish the persisted event over the existing authenticated real-time transport.
5. Update all workspace views from that same event.
6. On disconnect, replay from the last acknowledged sequence/cursor.
7. Deduplicate by event ID and sequence; preserve ordering.

A UI-optimistic event may be shown as pending, but it must not appear as executed/verified until the runtime confirms it.

## 6. Browser frame and event relationship

Every frame/screenshot used to explain an action should include:

- Browser session ID.
- Frame sequence.
- Capture timestamp.
- Viewport dimensions and device-pixel ratio.
- Related action/event/correlation ID where known.
- Storage reference and integrity metadata.

The AI Workspace should show frame freshness (`LIVE`, `DELAYED`, `STALE`, `DISCONNECTED`). If the stream stalls, keep the last frame visible but clearly mark it stale and show when it was captured. Never label a stale frame as live.

A live visual stream is independent of model inference. Do not send every frame to an LLM merely to display it.

## 7. Team and agent history are views, not duplicate storage

Suggested query semantics:

- Team Activity: all authorized events in the selected team/workspace/tenant scope, across runs, ordered by occurrence time with stable sequence tie-breaking.
- Run History: all events where `run_id = selected_run`, ordered by `run_sequence`.
- Agent History: all authorized events where `agent_id = selected_agent`, across runs, ordered by occurrence time with stable sequence tie-breaking.
- Agent-in-Run History: events where `run_id = selected_run AND agent_id = selected_agent`, ordered by `agent_sequence` or `occurred_at` with stable tie-breaking.
- Task view: events filtered by `task_id` (including child tasks if requested).
- Browser view: events filtered by `browser_session_id`.

The same event must not be separately rewritten to a team log and an agent log. Use query views or rebuildable materialized projections for performance. The canonical ledger remains authoritative.

## 8. Search, filters, and retention

Required filters:

- Run/project.
- Agent.
- Task/subtask.
- Browser session.
- Time range.
- Event category.
- Status/verification.
- Actor.

Provide pagination or virtual scrolling for large timelines. Search must not load the entire history into the browser at once.

Retention must distinguish high-volume transient signals from durable audit events:

- Preserve all meaningful action, status, task, delegation, approval, verification, and artifact events according to the product retention policy.
- Throttle/sample high-frequency cursor/frame events; preserve important action-linked screenshots.
- Keep screenshot/media retention configurable and secure.
- Preserve provenance; corrections must create new events rather than silently mutate old ones.

## 9. Reliability requirements

- Reconnect and replay after disconnect.
- No missing events after a recoverable disconnect.
- No duplicate visible actions after retries.
- Correct ordering across agents and tasks.
- Correct attribution under concurrent execution.
- Durable history when an agent panel is closed or app is refreshed.
- Authorization enforced for every event and media reference.
- Data migration path for the existing AI Workspace history.

## 10. Acceptance criteria

- User can see the full team's timeline in the AI Workspace.
- User can select any agent and see only that agent's complete cross-run history, with the ability to filter down to one run/task/session.
- Agent history remains available after the panel is closed and task completed.
- The current browser frame, action indicator, event timeline, and task state agree.
- Each action has honest execution and verification status.
- Team and agent history originate from the same persisted events.
- A disconnected feed can replay missed events without duplicates.
- Old frames are marked stale, not presented as current.
- Existing AI Workspace history is extended/migrated rather than duplicated or discarded.
