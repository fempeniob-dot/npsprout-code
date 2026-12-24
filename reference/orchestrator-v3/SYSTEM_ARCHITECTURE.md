# NP Sprout — Target System Architecture

> This is a logical target architecture. Adapt names, frameworks, services, and schemas to the real repository. Reuse existing modules whenever they already satisfy a responsibility.

## 1. Core architecture

```mermaid
flowchart TD
    U[User] --> W[AI Workspace]
    W --> S[Sprout Orchestrator]
    S --> P[Planner / Dependency Graph]
    P --> C[Capability + Skill Registry]
    C --> Q[Task Queue / Scheduler]
    Q --> A[Specialist Agent Runtimes]
    A --> SK[Universal Browser Intelligence Skill]
    SK --> AX[Existing AX3 / AXTree Adapter]
    SK --> BC[Existing Browser Controller]
    BC --> FR[Actual Browser Frames / Screenshots]
    BC --> BE[Browser Action Events]
    A --> TE[Tool / Connector Events]
    S --> OE[Orchestration Events]
    AX --> BE
    BE --> EL[Canonical Execution Event Ledger]
    TE --> EL
    OE --> EL
    Q --> EL
    EL --> RT[Authenticated Realtime Transport]
    EL --> DB[(Durable Event Store)]
    FR --> MS[(Authorized Media / Object Store)]
    EL --> PROJ[Rebuildable Query Projections]
    DB --> REC[Recovery / Replay / Resume]
    RT --> UI[AI Workspace Live View]
    PROJ --> UI
    MS --> UI
    REC --> Q
```

The diagram describes responsibilities, not a mandate to create new services. Existing browser, AX3, workspace, event, and persistence systems should be reused or extended.

## 2. Component ownership

| Component | Owns | Must not own |
|---|---|---|
| Sprout Orchestrator | Goal interpretation, plan, delegation, dependencies, review, consolidated answer | Raw browser pixels or low-level mouse execution unless the existing architecture assigns it |
| Capability/Skill Registry | Agent roles, skills, tool grants, checkpoint policy, resource class | Per-task execution cursor |
| Task Scheduler | Queue, concurrency, priorities, retry policy | Chat transcript or workspace layout |
| Agent Runtime | Specialist-specific bounded reasoning/execution steps | Team event history storage as a separate private log |
| Universal Browser Intelligence | Shared AX3/AXTree + screenshot observe/act/verify procedure | Browser process lifecycle or canonical event database |
| Browser Session Manager | Browser process/context/page sessions, session health, ownership | LLM conversation state |
| Browser Controller | Actual navigation, click, keyboard, scroll, frames, screenshot capture | Fabricated narrative or task completion claims |
| AX3/AXTree Adapter | Fresh semantic snapshots, target references, snapshot versioning | Independent execution truth |
| Canonical Event Service | Event validation, durable append, ordering, idempotency, publication | UI layout |
| Event Store | Durable canonical history for runs and agents | Duplicate per-agent copies of the same events |
| Realtime Transport | Authenticated live delivery and replay cursor | Historical source of truth |
| Media Store | Screenshot/frame/artifact blobs and authorized references | Event metadata/status |
| Workspace Manager | Fullscreen agent workspace, tabs, split views, visibility | Agent task lifecycle |
| AI Workspace UI | Team view, agent-specific view, live browser, timeline, filters | Independent fake activity state |
| Resource Manager | Measured budgets, concurrency, sessions, frame rates, CPU/RAM | Guessed measurements |

## 3. Core identities and data model

### 3.1 AgentProfile

- `agent_id`, `display_name`, `role`, `description`
- `skill_refs[]`, `tool_capabilities[]`, `connector_capabilities[]`
- `browser_capable`, `browser_intelligence_skill_version`
- `permission_scopes[]`, `approval_policy`
- `checkpoint_policy`, `model_policy`, `token_budget`
- `resource_class`, `max_concurrency`, `availability`

### 3.2 OrchestrationRun

- `run_id`, `tenant_id`, `user_id`, `goal`, `status`
- `plan_version`, `created_at`, `updated_at`
- `budget_policy`, `concurrency_policy`
- `team_history_cursor`, `completion_summary`

### 3.3 Task/Subtask

- `task_id`, `run_id`, `parent_task_id`, `assigned_agent_id`
- `description`, `inputs[]`, `deliverables[]`
- `dependency_task_ids[]`, `status`, `execution_cursor`
- `checkpoint_policy`, `last_checkpoint_at`, `next_checkpoint_at`
- `attempt_count`, `idempotency_key`
- `approval_requirements[]`, `verification_evidence[]`

### 3.4 BrowserSession

- `browser_session_id`, `tenant_id`, `agent_id`, `task_id`
- `browser_engine_ref`, `context/page identifiers`
- `session_status`, `current_url`, `viewport`, `device_pixel_ratio`
- `control_owner`, `last_frame_at`, `last_event_sequence`

### 3.5 Canonical ExecutionEvent

- `event_id` (globally unique/idempotent)
- `run_id`, `run_sequence`
- `agent_id` (nullable for pure team/system events), `agent_sequence`
- `task_id`, `parent_task_id`, `browser_session_id`
- `actor_type`, `actor_id`
- `event_type`, `status`, `occurred_at`, `persisted_at`
- `correlation_id`, `causation_id`
- `summary`, safe structured `payload`
- `target` (role/name/AX ref/locator when relevant)
- `url`, `coordinates` and viewport metadata when relevant
- `frame_reference`, `artifact_reference`
- `verification_status`, `verification_evidence_reference`
- `visibility`/authorization metadata

Do not copy large image/frame bytes into event rows. Store them in authorized media storage and reference them from the event.

## 4. Single-source-of-truth event architecture

### 4.1 Write path

1. The actual runtime (Sprout, agent, tool, browser controller, user, or system) creates a factual event.
2. The event service validates identity, authorization, payload schema, timestamp, and correlation IDs.
3. Allocate stable run and agent sequence numbers and persist the event.
4. Publish only after durable persistence (or use a transactional outbox so persistence and publication are atomic/recoverable).
5. Push to AI Workspace clients over the existing authenticated realtime transport.
6. Build/update rebuildable projections for fast team/agent history queries.

Use idempotency keys and unique event IDs to avoid duplicates from retries. Do not treat a frontend-optimistic record as an actual executed event.

### 4.2 Read path

- **Team Activity:** query all authorized events for the selected tenant/team scope across runs, ordered by occurrence time with stable sequence tie-breakers.
- **Run history:** query all events for a selected `run_id`, ordered by `run_sequence`.
- **Agent history:** query all authorized events for the selected `agent_id` across runs, ordered by occurrence time with stable tie-breakers.
- **Agent-in-run history:** filter the same store by both `run_id` and `agent_id`, ordered by `agent_sequence` with stable tie-breakers.
- **Task history:** query by `task_id`, optionally including child tasks.
- **Browser history:** query by `browser_session_id`.
- **Live workspace:** subscribe to the run/agent stream after the last acknowledged cursor and merge with historical events idempotently.

Team and agent histories are views over the same events, not two separately written logs. Materialized views are allowed only as rebuildable read optimizations.

### 4.3 Event consistency

A successful action must not appear in the workspace before its actual result has been received and persisted. Distinguish dispatch, execution, and verification. A click acknowledgment is not verification.

Recommended lifecycle:

`planned → dispatched → started → executed → verifying → verified`

Failure/unknown result is explicit. For example, `executed` may be shown while verification is still pending.

## 5. AI Workspace composition

The existing AI Workspace is the single primary user-facing activity center. Extend it rather than creating a competing logs module or requiring users to open a separate admin page. It must surface the actual live browser, current action, team-wide activity across runs, run history, and each agent's own cross-run history.

Authority boundaries: the live browser/task/tool runtime is authoritative for actual execution outcomes; the canonical event ledger is the durable historical system of record; the AI Workspace is the primary presentation/query surface for live work and history. Do not let UI state or LLM narration invent execution results.

Required views:

1. **Live browser:** actual current browser frame/viewport, current URL, cursor overlay, frame health/age, expand/restore.
2. **Current action:** real action state, target description, current agent/task/session.
3. **Team history:** all Sprout/team/specialist events for the orchestration run.
4. **Agent history:** per-agent records, accessible from the agent workspace and filterable by task/session.
5. **Task/delegation view:** subtasks, assignments, dependencies, deliverables, blockers, checkpoints.
6. **Evidence/artifacts:** screenshots, previews, output artifacts, verification references.

The user should move from team event → exact agent → task → browser session/frame without losing context. Team Activity spans authorized runs; Run History focuses on one delegation; each Agent History is persistent across that agent’s completed and active tasks and runs.

## 6. Realtime browser visualization

Use the existing browser frame stream and action event system. Extend it only as needed.

### Frame metadata

- `browser_session_id`
- `frame_sequence`
- `captured_at`
- viewport width/height and device pixel ratio
- current URL
- related action/event/correlation ID
- media object reference

### UI freshness

Show `LIVE`, `DELAYED`, `STALE`, or `DISCONNECTED` based on the last actual frame timestamp and transport health. A stale frame may remain visible, but it must be visibly marked stale.

### Cursor coordinate mapping

The cursor overlay must use actual browser input coordinates and correctly account for viewport scaling, cropping, device pixel ratio, zoom, and panel dimensions. Do not animate a fake cursor independent of browser controller events.

### Resource behavior

Browser frame rendering is separate from LLM reasoning. Do not call an AI model for every frame. Adapt frame rate/quality based on whether the panel is visible, network health, and task needs. Retain key pre/post-action screenshots and QA evidence.

## 7. Universal AX3/AXTree + screenshot execution layer

All browser-capable agents use one shared, versioned browser intelligence skill and adapter.

Action order:

1. Confirm current authorized session and user/agent control ownership.
2. Capture relevant screenshot and fresh AX3/AXTree snapshot.
3. Resolve semantic target by role/name/label/state when possible.
4. Use a reliable locator/browser API for deterministic interaction where appropriate.
5. Use screenshot reasoning for visual layout, canvas/custom controls, ambiguous/unlabelled elements, or visual QA.
6. Execute through the same browser controller.
7. Emit started/executed/result events.
8. Verify through fresh AX state and/or screenshot.
9. Persist evidence and task cursor.
10. Reacquire AX refs after navigation/rerender/modal/tab/frame changes or stale-reference detection.

Keep AX node references scoped to the snapshot/page version that produced them. Never click coordinates from stale screenshots. Avoid passing enormous AX snapshots to the model when concise target information is sufficient.

## 8. Agent skills and universal rollout

- Register `browser_intelligence_ax_visual` centrally with version and tests.
- Attach it to every browser-capable agent.
- Load it automatically for browser tasks.
- Make new browser-capable agents inherit the skill by default.
- Record skill version and usage metadata in task/event history.
- Specialist skills layer domain workflow on top, never bypassing shared verification/security/event rules.
- Website development role adds a versioned builder playbook.

## 9. Agent orchestration and durable task execution

Sprout uses a capability registry, planner/dependency graph, task scheduler, and specialist runtimes.

- Parallelize independent work within configured concurrency.
- Respect dependencies and handoff only required artifacts/summaries.
- Persist each bounded execution step.
- Keep an execution cursor, task plan version, artifact references, browser session references, last event cursor, approval state, and resource usage.
- Recover by inspecting external/browser state before retrying uncertain actions.
- Use idempotency for side effects.

### Checkpoint policies

- General tasks: default checkpoint after approximately 20 minutes of active autonomous work (configurable).
- Website development (Dexter if the agent exists; otherwise the current registered website-development role): up to 60 minutes of continuous active work before a user checkpoint (configurable).
- Save after every meaningful action/step; checkpoint interval is not a save interval.
- The 60-minute window is not a single uninterrupted LLM request. Use bounded calls, tools, verified steps, and persisted execution state.
- Checkpoint earlier for blocker, ambiguity, required approval, permission challenge, error requiring user decision, budget limit, or user intervention.
- At checkpoint, settle current atomic operation, persist, summarize factual progress, pause, and request Continue / Change instructions / Stop.

## 10. Browser tool integration boundary

Open-source candidates must be evaluated behind the existing browser abstraction. No candidate gets to become a second source of browser truth.

- Benchmark against the current implementation.
- Prefer reuse/attach to the existing browser session.
- A library may improve semantic targeting/AX, but screenshots/frames must still be correlated to the actual browser controller session.
- If a candidate creates its own browser process/session by default, verify compatibility and overhead before integration.
- Keep a thin adapter so NP Sprout remains independent of third-party APIs.

## 11. Resource domains

Measure or estimate separately:

- LLM inference/token use.
- Agent worker concurrency.
- Browser processes, contexts, pages, sessions.
- Screenshot/frame bandwidth and storage.
- Event database writes and query load.
- Frontend rendering/GPU.

Show measured data only as measured. Queue excess work. Avoid one LLM worker per visible agent. Keep event history paginated and index by run/agent/task/session/time. Use retention for high-frequency frames while preserving meaningful audit events.

## 12. Security and tenancy

- Enforce tenant/user authorization on every run/task/event/media/session request.
- Keep browser debugging endpoints private.
- Use least-privilege browser/tool permissions.
- Redact credentials, tokens, password fields, and sensitive data from event payloads and screenshots as feasible.
- Never store hidden chain-of-thought; store concise factual summaries and observable evidence.
- Require explicit approval for publishing, external communication, purchases, destructive operations, and permission/account changes according to product policy.

## 13. Failure modes

Support browser disconnect, worker crash, event delivery loss, duplicate/reordered events, stale frames, stale AX refs, verification failure, model timeout/rate limit, user takeover, and task cancellation.

Recover through replay cursors, idempotency, persisted task state, bounded retry/backoff, and state inspection. Never claim live state when feed is stale. Never blindly repeat a non-idempotent action after an uncertain result.
