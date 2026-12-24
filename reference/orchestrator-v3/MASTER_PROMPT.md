# MASTER PROMPT — NP SPROUT AI-FIRST AUTONOMOUS TEAM ORCHESTRATOR

> **Primary instruction for the coding agent:** Transform the existing NP Sprout codebase into an AI-first, multi-agent operating workspace led by Sprout. Sprout automatically plans and delegates work to specialist agents. Every agent uses the shared AX3/AXTree + screenshot browser workflow. The live browser, activity feed, team history, and agent-specific histories must all be grounded in one persistent execution-event source of truth and rendered inside the existing AI Workspace.
>
> Read every file in this package before changing code. Inspect the repository before selecting technologies or creating new infrastructure. Reuse what already exists. Implement and test incrementally. Do not create mock-only interfaces or simulated activity.

---

## 0. Non-negotiable product outcome

NP Sprout is an **AI-first operating environment**, not a conventional dashboard with a chatbot attached.

The user gives Sprout an outcome. Sprout acts as the team leader/orchestrator: it understands the goal, plans the work, chooses suitable specialist agents, delegates tasks, coordinates dependencies, supervises execution, verifies deliverables, and presents one consolidated result.

Specialist agents must be able to operate autonomously for extended periods, use real tools, navigate real browser sessions, inspect web interfaces through AX3/AXTree and screenshots, and expose their real work through a live browser feed and durable activity history.

The user must be able to see:

1. **The whole team's history** for an orchestration run, including Sprout's planning/delegation and every specialist's activity.
2. **Each agent's separate history**, containing that agent's own actions, browser sessions, tool operations, status transitions, verification results, and work artifacts.
3. **The live browser and current action** inside the AI Workspace while work is happening.
4. **The historical record** after the task completes, the agent panel closes, the browser session disconnects, or the user returns later.

These are not separate sources of truth. They are different views over one canonical, persistent execution-event ledger.

**The canonical event ledger and the AI Workspace's team/agent activity views are a core product requirement, not optional observability or a later enhancement.**

## 1. Repository-first audit — mandatory before implementation

Do not assume that module names in this prompt exactly match the codebase. Inspect and map actual source files, services, packages, database models, and runtime behavior first.

Audit at least:

- Existing AI Workspace, chat interface, activity feed, task history, logs, execution timeline, and any current single-source-of-truth event system.
- Existing browser automation, browser session manager, browser process/context/page model, and browser control APIs.
- Existing screenshot capture, live frame/screencast stream, screenshot storage, cursor overlay, and browser preview components.
- Existing AX3 / AXTree / accessibility-tree module. Confirm its exact name, implementation, data format, freshness rules, and current consumers. Do not assume “AX3” is a standard library or replace a proprietary module without evidence.
- Existing mouse, keyboard, scrolling, navigation, file upload/download, and user-takeover mechanisms.
- Existing agent registry, specialist profiles, skills, prompts, MCP/connectors, tool execution, and model routing.
- Existing orchestration logic, task queue, workers, durable checkpoints, retries, cancellation, and resume behavior.
- Existing database, event bus, WebSocket/SSE infrastructure, background job scheduler, object/blob storage, and authorization model.
- Existing website-builder specialist. Identify whether its name/ID is Webster, Dexter, or another value; do not duplicate or rename it merely because this prompt uses an example name.
- Existing frontend framework, routing, AI Workspace layout, state management, and animation system.
- Existing resource/token metering, CPU/RAM metrics, and operational monitoring.

For every relevant capability, record:

| Field | Required finding |
|---|---|
| Capability | What it does today |
| Source location | Exact file/module/service/model |
| Runtime proof | How it is actually invoked and tested |
| Reuse decision | Reuse, extend, replace, or do not use |
| Gap | Missing behavior, if any |
| Risk | Compatibility, performance, security, or migration concerns |
| Proposed change | Smallest safe implementation |

### Existing AI Workspace history must be inspected first

The repository may already have an AI Workspace activity timeline or execution history. Find it and determine whether it is already connected to real runtime events.

- If it already contains a canonical event ledger, **extend and reuse it**.
- If it already displays execution history but lacks agent attribution, team aggregation, durable persistence, or live browser correlation, extend that implementation.
- If it is merely a UI-local list or LLM-generated narration, do not treat it as authoritative. Connect it to the actual persisted execution events.
- Do not create a second history/log system alongside an existing working one.
- Do not discard existing history. Preserve and migrate it where feasible, marking legacy records accurately if their provenance or verification cannot be established.

Deliver the audit and a migration plan before significant code changes. Do not stop after writing a plan if implementation can safely proceed; continue phase by phase and report tested results.

## 2. Product principles

1. **Sprout leads; specialists execute.** Automatic task decomposition and delegation are core behavior.
2. **All agents share browser intelligence.** Every browser-capable agent receives the same mandatory AX3/AXTree + screenshot workflow and uses it, regardless of specialty.
3. **One canonical execution truth.** Browser controller, tool runtime, task engine, persistent ledger, and AI Workspace must agree on what happened.
4. **The workspace is the record.** The AI Workspace shows team-wide history and each agent's independent history from the same canonical ledger.
5. **Live and historical are one continuous record.** A live event becomes a durable historical record; it must not disappear when the live feed ends.
6. **Show real execution, not theater.** No fabricated screenshots, cursor movement, action logs, completion statuses, or resource measurements.
7. **Agents are autonomous but supervised.** Persist progress, recover work, checkpoint, honor approval gates, and allow immediate human intervention.
8. **Visible does not mean running.** An open agent panel must not trigger constant LLM calls. A hidden panel must not terminate an active task.
9. **Reuse before rebuild.** Existing browser, AX3, workspace, history, event, and execution infrastructure takes priority over new libraries.
10. **Resource-aware by design.** Control model concurrency, browser sessions, frame rate, storage, CPU/RAM, and token budgets.

## 3. Sprout — team leader and orchestrator

Sprout is the user's primary entry point and the central coordination authority for multi-agent work.

### 3.1 Responsibilities

For each user goal, Sprout must:

1. Parse the desired outcome, scope, constraints, deadlines, and definition of done.
2. Inspect available agents, skills, tools, MCP/connectors, permissions, availability, and resource budgets.
3. Decide whether to act directly or delegate.
4. Break complex goals into well-scoped subtasks and explicit deliverables.
5. Identify dependencies and independent work that can safely run in parallel.
6. Assign subtasks to the best-fit agents using capability matching, not hardcoded name assumptions.
7. Give each agent the minimal relevant context, references, artifacts, and permissions needed.
8. Record each delegation and handoff in the canonical event ledger.
9. Monitor execution from real task, tool, browser, and verification events.
10. Resolve dependencies, unblock or reassign work, and handle failed subtasks.
11. Review outputs against acceptance criteria and request revisions when needed.
12. Consolidate the team's work into one clear response, linking to actual artifacts and stating completed, pending, blocked, failed, and approval-required work accurately.

Sprout must delegate automatically when appropriate. Do not require the user to manually choose every specialist. Do not create unnecessary agents for trivial tasks or parallelize dependent operations.

### 3.2 Capability registry

Each agent profile should expose:

- Stable `agent_id`, display name, role, and description.
- Specialty skills and versioned skill references.
- Supported tools, connectors, MCP capabilities, and I/O types.
- Browser capabilities and required session types.
- AX3/AXTree + screenshot browser-intelligence skill version.
- Permission scopes and approval requirements.
- Model policy and cost/resource class.
- Concurrency limit, availability, and current workload.
- Known limitations and supported task classes.

Do not claim an agent has a capability until it exists in the registry and its tools/skill have been verified.

### 3.3 Planning and delegation record

Each orchestration run contains:

- User goal and plan version.
- Overall status.
- Subtask/dependency graph.
- Assigned agent IDs.
- Expected deliverables and verification criteria.
- Tool, browser, and permission requirements.
- Checkpoint policy and resource budget.
- Final consolidated report.

Every `task.created`, `task.assigned`, `task.started`, `task.blocked`, `task.completed`, `task.failed`, `task.cancelled`, and handoff event must be persisted and visible in the team history.

### 3.4 Example

For “research competitors, build a website, and prepare a launch email campaign,” Sprout may assign research to a research specialist, implementation to the registered website-development specialist (for example Webster or Dexter, depending on the actual registry), and email work to an email specialist. Sprout coordinates dependencies, passes research artifacts, checks the website preview, reviews the campaign, and reports the combined outcome.

The example agent names are illustrative. Use actual registered agent identities and role capabilities.

## 4. Canonical execution-event ledger — the single source of truth

This section is a hard architectural requirement.

### 4.1 One canonical ledger; multiple workspace views

Implement or extend **one append-only, durable execution-event ledger** for each user's/tenant's orchestration runs.

The ledger is the authoritative history for:

- Sprout's planning and orchestration actions.
- Team delegation and dependency handoffs.
- Every specialist agent's actions and status changes.
- Tool/MCP/connector calls and results.
- Browser session creation, navigation, interaction, screenshots, and verification.
- AX3/AXTree inspection and target resolution summaries.
- User takeovers, user-issued instructions, approvals, and stop/pause/resume actions.
- Checkpoints, recoveries, retries, failures, and task completion.
- Deliverables and artifact references.
- Resource/token usage events where actual metering data exists.

**The live browser, current action, team timeline, and agent-specific timelines must all be projections of this same ledger and its associated actual browser-frame stream.** Do not have one log for the browser, another unrelated log for the chat, and another independent log for each agent.

### 4.2 Two required history views in the existing AI Workspace

The AI Workspace must expose all of the following views without creating separate competing event stores:

**A. Team history / whole-team and whole-run history**

- Shows Sprout and all participating agents in one chronologically ordered timeline.
- Supports an access-scoped Team Activity view across runs as well as a focused timeline for one selected orchestration run.
- Identifies the actor for each event: Sprout, a named specialist, browser controller, user, tool, or system.
- Groups or filters by orchestration run, task, agent, browser session, event type, and status.
- Shows delegation, handoffs, dependencies, concurrent tasks, blockers, checkpoints, approvals, and deliverables.
- Allows the user to see how the entire team progressed from request to completion.

**B. Agent-specific history**

- Every agent has its own persistent, independently accessible history view across **all of that agent’s tasks and orchestration runs**, not just the currently open run.
- Shows only events attributed to that agent, with the relevant run, task, and browser session context.
- Supports an all-time agent history plus filters for run/project, task, browser session, date range, event type, and status.
- Includes its own messages/approved commentary, actions, browser activity, tool calls/results, AX inspection summaries, verification evidence, status transitions, checkpoints, failures, and artifacts.
- Remains available when the agent is hidden, closed, completed, or later reopened.
- Supports filtering and searching across that agent's past tasks.

These views must query/filter the same canonical ledger using `tenant_id`, `run_id`, `agent_id`, `task_id`, `browser_session_id`, and event metadata. The Team view must support team-wide activity across runs and a focused current-run timeline. Each agent view must support its own cross-run history and a focused per-run/per-task view. Do not duplicate event writes to different agent logs.

### 4.3 The existing AI Workspace is the single user-facing activity center

The user explicitly requires the live browser and **all meaningful team and agent activity logs to be discoverable inside the existing AI Workspace**. This is a core interaction requirement, not an optional admin/debug screen.

Do not create an unrelated admin-only page, separate monitoring product, or disconnected activity center as the only place where logs can be inspected. The AI Workspace must surface:

- The actual current live browser frame/viewport for each active browser session.
- Current action, target, action state, agent, task, browser session, and frame freshness.
- The whole team's activity across authorized runs, plus a focused history for a selected orchestration run.
- Each agent's own persistent history across all of that agent's tasks and runs.
- Browser session history, important screenshots, AX target summaries, and verification evidence.
- Tool/MCP/connector operations and outcomes.
- Delegations, dependencies, approvals, user takeovers, checkpoints, pauses, resumes, failures, recoveries, and deliverables.
- Search, date range, run, agent, task, browser-session, event-type, actor, and status filters.

Use clear Team Activity / Run History / Agent History views or equivalent navigation within the existing AI Workspace design. An agent's workspace must expose that agent's history; the team workspace must expose the combined team timeline. A user must be able to move from a team event to the responsible agent, task, browser session, and relevant screenshot/evidence without losing context.

If the current AI Workspace already has an activity timeline, history panel, or logs, **extend it in place** and preserve useful existing behavior. Do not add a second timeline or duplicate history database merely to satisfy this prompt.

### 4.3.1 Keep the authority boundaries explicit

There are three connected but distinct authorities:

1. **Actual runtime/browser state:** the existing browser controller and tool/task runtimes are authoritative for whether an action was actually dispatched, executed, failed, and what state was observed afterward. The live visual frame must come from the actual browser session.
2. **Canonical durable history:** the persistent execution-event ledger is the system of record for what happened over time, with actor, run, task, session, sequence, timestamps, result, and evidence references.
3. **AI Workspace:** the single primary user-facing place that presents the live browser and queries the canonical history. It is a projection/view, not a competing event store and not a source that invents browser outcomes.

Never let an LLM-generated sentence override the actual browser controller result or ledger. Never show an old frame as live. If runtime state, persisted history, and a UI projection disagree, surface a synchronization/error state, repair/replay from the authoritative records, and do not silently fabricate a reconciliation.

### 4.4 Event write and publish order

The canonical durable event store is authoritative for historical records. The browser/task/tool runtime remains authoritative for actual execution outcomes. Prefer this ordering:

1. Browser/tool/task runtime produces a structured factual event.
2. Event service validates identity, ownership, timestamp, sequence, and payload.
3. Persist the event durably (or use a transactional outbox so persistence and publish cannot diverge).
4. Publish the persisted event to the authenticated real-time channel.
5. AI Workspace updates team and agent projections from the same event.
6. On reconnect, fetch/replay events after the last acknowledged cursor.

Do not publish a success event that has not been durably recorded. Use idempotency keys and deduplication to prevent duplicate records after retries.

### 4.5 Event schema

Adapt names to existing codebase conventions, but every event should carry equivalent fields:

```json
{
  "event_id": "evt_uuid",
  "run_id": "run_uuid",
  "run_sequence": 142,
  "agent_id": "dexter",
  "agent_sequence": 37,
  "task_id": "task_uuid",
  "parent_task_id": null,
  "browser_session_id": "browser_session_uuid",
  "actor_type": "agent",
  "event_type": "browser.action.executed",
  "action_status": "executed",
  "occurred_at": "ISO-8601 UTC timestamp",
  "received_at": "ISO-8601 UTC timestamp",
  "correlation_id": "trace_uuid",
  "target": {
    "role": "button",
    "accessible_name": "Add Section",
    "ax_reference": "snapshot-scoped-ref"
  },
  "url": "https://example.test/editor",
  "coordinates": {"x": 420, "y": 180, "viewport_width": 1440, "viewport_height": 900, "device_pixel_ratio": 1},
  "frame_reference": "media-object-reference",
  "result_summary": "Section chooser opened",
  "verification": {"status": "pending", "evidence_reference": "media-or-event-reference"},
  "visibility": "team|agent|restricted",
  "metadata": {}
}
```

The example is conceptual. Do not persist secrets, passwords, auth tokens, full sensitive form values, or hidden model chain-of-thought. Record concise, user-safe action summaries and outcomes, not private internal reasoning.

### 4.6 Event categories

At minimum, support:

- `orchestration.*` — plan, delegate, dependency, reassignment, review, summary.
- `agent.lifecycle.*` — ready, active, waiting, paused, completed, failed.
- `task.*` — created, assigned, started, progress, blocked, checkpoint, resumed, completed, failed, cancelled.
- `tool.*` — invocation, result, error, approval.
- `browser.session.*` — created, attached, navigated, disconnected, restored, closed.
- `browser.action.*` — inspect, click, type/fill, scroll, drag, keypress, navigation, download/upload, executed, verified, failed.
- `browser.frame.*` — frame captured, published, stale, unavailable (store media references, not raw frame bytes in event rows).
- `browser.ax.*` — snapshot captured, target resolved, reference invalidated, visual fallback selected.
- `user.control.*` — takeover requested, granted, returned, emergency stop.
- `approval.*` — requested, approved, denied, expired.
- `artifact.*` — created, updated, verified, attached.
- `resource.*` — measured token, CPU/RAM, browser/frame usage; distinguish measured from estimated.

### 4.7 History retention and integrity

- Store event metadata durably in the existing database or suitable append-only event table.
- Store screenshots/frames in existing media/object storage with tenant-safe access controls and references in the ledger.
- Apply configurable retention/compaction to high-frequency frame/cursor samples; retain meaningful action events and required audit records.
- Preserve key screenshots before/after important actions, errors, and verification checkpoints.
- Do not store every raw video frame indefinitely by default.
- Provide pagination/search by run, agent, task, session, date, status, and event type.
- Preserve event provenance and timestamps. Never silently rewrite history; corrections should be new correction events.
- Maintain a rebuildable current-state projection derived from the ledger, not an independent source of truth.

## 5. Agent autonomy, task persistence, and checkpoints

Agents must operate for extended periods, potentially hours, using durable task execution rather than one long-running chat/model request.

### 5.1 Resumable execution loop

For each bounded step:

1. Load the latest durable task state and last event cursor.
2. Check permissions, dependencies, user control ownership, budget, and cancellation.
3. Select the next action.
4. Execute through the correct skill/tool/browser controller.
5. Record actual action and result events.
6. Verify the outcome when appropriate.
7. Persist execution cursor, artifacts, and status.
8. Continue, wait, checkpoint, escalate, or complete.

Use model inference when planning, interpreting, resolving ambiguity, or choosing a new action. Do not call the model repeatedly only to keep a task alive or to narrate every frame.

### 5.2 Default policy for general tasks

For general autonomous tasks, use a configurable checkpoint interval of approximately 20 minutes of active autonomous work by default.

At a checkpoint, finish/safely settle the current atomic operation, persist progress and browser state references, create a concise factual summary, and pause for the user's Continue / Change instructions / Stop decision.

Checkpoint timing is a maximum uninterrupted autonomy window, not a limit on how long the task can take overall. The task can continue for hours through approved checkpoint/resume cycles.

### 5.3 Website development — Dexter / website-development role: up to 60 minutes

Website-development work should be allowed a longer uninterrupted execution window of **up to 60 minutes** before the standard user checkpoint.

- If the repository's registered website builder specialist is named Dexter, apply the policy to Dexter.
- If the current agent is named Webster or something else, map the policy to the registered `website_development` capability/role. Do not rename or duplicate the agent just to match the example name.
- Default website-development maximum continuous active execution window: **60 minutes** (configurable by administrators).
- This is not one 60-minute LLM request. Use bounded actions, repeated persistence, tool calls, short model decisions, and verified checkpoints throughout.
- Persist task state after every meaningful action/step and after every important artifact save. Keep the live activity feed continuously updated.
- Show concise progress summaries at useful milestones (for example, after completed page/section groups) without forcibly pausing at 20 minutes.
- At 60 minutes, reach a safe boundary, persist all state, summarize verified progress and remaining work, then request Continue / Change instructions / Stop.
- A 60-minute window is not permission to bypass safety, user approvals, budget limits, or emergency stop.
- Earlier checkpoints still occur for blockers, ambiguous requirements, access/permission challenges, consequential actions, errors requiring user choice, or resource limits.

### 5.4 All other roles

Use role-specific checkpoint policies. Keep the 20-minute default for general tasks unless another reviewed role policy is defined. Store the policy in configuration/agent capability metadata rather than scattering agent-name conditionals throughout the code.

### 5.5 Resume and recovery

Persist plan version, execution cursor, completed/verified steps, pending work, browser-session references, URLs, last event cursor, intermediate artifacts, approvals, and resource counters. After a restart or uncertain action, inspect the actual environment before retrying. Never blindly repeat non-idempotent actions.

## 6. Mandatory shared browser intelligence for EVERY agent

All agents that can use a browser must have the same baseline browser-understanding capability, regardless of their specialty.

This must be delivered as a shared, versioned, reusable system skill/tool contract (for example `browser_intelligence_ax_visual`) attached to every browser-capable agent profile. It is not enough to give the instructions only to Webster/Dexter.

“Trained” here means equipped with shared skills, tool schemas, reference material, examples, tested workflows, and runtime access. Do not assume model-weight fine-tuning is required. Consider fine-tuning only if a measured evaluation demonstrates that prompt/skill/tool improvements are insufficient.

### 6.1 Mandatory observe → understand → act → verify loop

Every browser-capable agent must follow this workflow:

1. **Observe session:** identify the authorized browser session, current URL, page title, viewport, current control owner, and session health.
2. **Capture initial evidence:** obtain a current screenshot/frame reference and an AX3/AXTree accessibility snapshot when supported.
3. **Understand elements:** inspect roles, accessible names, labels, values, enabled/visible state, hierarchy, and current snapshot version.
4. **Choose a target:** prefer a fresh semantic AX target; use a reliable DOM locator/browser API when appropriate; use screenshot-based visual targeting for custom/canvas/ambiguous or inaccessible controls.
5. **Act:** execute through the existing browser controller. Use bounded action sequences; do not blindly batch steps whose intermediate results affect later choices.
6. **Record:** emit actual started/executed/result events with the target, session, URL, and evidence references.
7. **Verify:** reacquire relevant AX state and/or screenshot after meaningful actions; confirm the intended UI change or classify it as pending/failed.
8. **Refresh references:** reacquire AX references after navigation, page reload, significant DOM mutation, modal changes, tab/frame switch, or when a target is stale.
9. **Recover:** if semantics fail, inspect a fresh screenshot and use a justified visual fallback; then verify again.
10. **Continue:** persist task progress and use the next observed state, not assumptions.

### 6.2 AX3/AXTree guidance

- Use the exact existing AX3/AXTree implementation discovered in the audit.
- Keep AX references scoped to the snapshot/page/session version that generated them.
- Do not treat transient node IDs or refs as permanent selectors.
- Prefer role/name/label/state semantics for accessible controls.
- Handle iframes and shadow DOM according to the current adapter's verified capabilities.
- Detect stale, hidden, disabled, covered, or offscreen targets before acting.
- Log a concise target description and snapshot reference, not an entire unnecessary tree dump on every action.

### 6.3 Screenshot and visual understanding guidance

- Screenshots are mandatory where the task requires visual understanding, where AX semantics are incomplete/ambiguous, after meaningful visual changes, and for verification of rendered output.
- Do not call a vision model for every video frame. UI frame streaming and AI image reasoning are separate paths.
- Use screenshot capture/vision when needed to reason about layout, visual hierarchy, canvas content, custom controls, responsive design, or whether a visible change is correct.
- Coordinate clicks must be tied to a known screenshot/frame timestamp and viewport transform. Do not use coordinates from stale frames.
- Before/after screenshots should be associated with the same action/correlation ID when possible.

### 6.4 Universal access, specialist-specific expertise

Every browser-capable agent gets the shared browser-intelligence skill. Specialist skills add domain knowledge on top:

- Dexter/Webster/website-development role: builder UI, sections, components, copy, responsive design, save/publish and preview validation.
- Research agent: search workflows, source capture, citation and evidence extraction.
- CRM/email agent: safe navigation, data entry, campaign setup, approvals and preview checks.

No specialist should bypass the shared browser workflow. Domain skills may optimize known deterministic sequences, but must still validate the current page state and record real actions.

## 7. GitHub open-source tool research, evaluation, and installation

The coding agent must actively investigate whether an existing open-source project can materially improve AXTree understanding, browser interaction, screenshots, visual grounding, browser session control, or agent efficiency.

### 7.1 Search requirement

Search GitHub (and the repository's normal dependency registries/documentation) for current projects. Begin with these candidates, but do not limit the search to them:

- `https://github.com/vercel-labs/agent-browser` — browser CLI/automation with accessibility snapshots and compact element references; investigate session control, CDP attach, screenshots, and its current visual/streaming capabilities.
- `https://github.com/browserbase/stagehand` — TypeScript browser-agent SDK with observe/act/extract patterns; investigate how its snapshots, visual inspection, self-healing, and local/existing-browser support fit the codebase.
- `https://github.com/browser-use/browser-use` — Python browser-agent infrastructure; investigate its runtime weight, CDP/browser integration, and whether its language/runtime fit is justified.
- Search for newer/better alternatives compatible with the existing stack.

### 7.2 Evaluation criteria

For each candidate, record:

- Current repository activity, recent releases/commits, maintainers, issue health, and archived status.
- License and obligations; do not add incompatible or unclear-license dependencies.
- Language/runtime fit with the repository.
- Support for the existing browser or connecting to it (CDP/WebDriver/Playwright/etc.).
- Accessibility tree/AX snapshots, semantic targeting, stable refs, stale-reference handling.
- Screenshot capture, annotations, visual grounding, and any live screencast/stream capability.
- Mouse, keyboard, scroll, navigation, frames, shadow DOM, and multi-session behavior.
- Reliability, error semantics, retries, observability, performance, memory, and token implications.
- Security model, secret handling, permissions, sandboxing, and supply-chain risks.
- Install size, transitive dependencies, operational complexity, and ability to keep the current browser as the source of browser truth.
- Compatibility tests against NP Sprout's existing browser, AX3 adapter, event ledger, and UI.

### 7.3 Benchmark before installation

Build a small evaluation harness using representative NP Sprout tasks:

1. Find and click a labelled builder button via AX semantics.
2. Detect an element that becomes stale after navigation/rerender.
3. Interact with a custom or poorly labelled control using screenshot fallback.
4. Capture a screenshot and tie it to an action event.
5. Attach to or reuse the existing browser if supported.
6. Run two isolated agent sessions without state leakage.
7. Measure latency, reliability, CPU/RAM, package size, and model-token usage where measurable.

Compare at least the current implementation with the strongest candidate(s). Do not choose based on GitHub stars alone.

### 7.4 Installation instruction

If one candidate provides a clear, measured improvement and can be integrated without replacing or duplicating the existing browser stack, **complete the installation and integration as part of this coding task; do not stop at a recommendation or ask the user to repeat this instruction**:

- Install it in the project's existing package/runtime using a pinned version.
- Record the exact repository URL, version/tag/commit, license, dependencies, reason for selection, and benchmark results.
- Use a thin adapter behind NP Sprout's existing browser/AX abstraction so the application does not become coupled directly to a library's internal API.
- Update lockfiles, dependency/license notices, and setup documentation.
- Run type checks, tests, build, security/dependency audit, and the browser acceptance suite.
- Keep rollback instructions.

Do not blindly install all candidates. Do not install a second browser engine or start a second browser process if the current one can be reused. If no candidate is clearly better, retain the current implementation, document the comparison and why no installation was justified, and propose the smallest enhancement instead. Do not silently install abandoned, unsafe, incompatible, or incompatible-license packages.

## 8. Live browser visualization inside the AI Workspace

The AI Workspace is the primary user-facing place where the user watches agent work and inspects its history.

### 8.1 Live browser view

Inside each active agent workspace, show:

- Actual browser viewport/frame stream from the existing browser.
- Agent name, task, status, session name, current URL, and frame freshness.
- Visible cursor position and click indicator derived from actual input events.
- Actual scrolling, typing, navigation, loading, and page changes.
- Expand/maximize and restore controls.
- Current action and target element.
- Recent actions and verification status.

The user should be able to watch Dexter/Webster build a site, watch another agent research in its own browser, and view a real preview of the website being edited. Do not substitute placeholder screenshots or AI-generated mockups for actual browser output.

### 8.2 Current action and timeline

Render a current-action indicator and chronological event history beside or below the live view. Distinguish:

- Proposed/planned action.
- Action dispatched.
- Action currently executing.
- Action executed.
- Result verified.
- Failure/unknown result.

A click acknowledgement is not proof of success. Verification must come from fresh browser/AX/screenshot evidence.

### 8.3 Visual stream synchronization

Use the existing frame/screencast transport. If it does not meet requirements, extend it minimally. Do not create a parallel browser runtime for streaming.

- Associate frames with browser session, capture timestamp, frame sequence, and relevant action/event ID.
- Show frame age and `LIVE`, `DELAYED`, `STALE`, or `DISCONNECTED` honestly.
- On reconnect, resume from the current real browser state and fetch missing event history.
- Cursor mapping must account for viewport size, zoom, device-pixel ratio, scaling, cropping, and orientation.
- Keep high-frequency visual frames separate from AI inference. A frame arriving must not automatically trigger an LLM call.
- Adapt frame rate/quality to visible state and network performance; preserve key screenshots for important actions.

## 9. Browser action and event truth

Every browser action must be attributable to the browser controller that performed it.

Recommended sequence:

`planned → dispatched → started → executed → verifying → verified`

Failure/unknown states must be explicit. Not all actions need every state, but the UI must never overstate certainty.

Examples:

- `browser.action.started` means the controller accepted and began the operation.
- `browser.action.executed` means the controller reports it performed the operation.
- `browser.action.verified` means a fresh observation confirmed the expected outcome.
- `browser.action.failed` means the operation failed or expected state was not reached.

Tie AX target details, URL, screenshot/frame references, and action result to the same correlation ID.

## 10. User takeover and human control

Use explicit browser control ownership/lease: `agent`, `user`, or `none`.

When the user takes control:

- Immediately prevent conflicting agent input.
- Display that the user has control.
- Preserve the browser session and live view.
- Record user takeover and meaningful user actions in the canonical history, with appropriate actor attribution.

When the user returns control:

- Reinspect the current screenshot and AX tree.
- Reacquire stale refs/locators.
- Compare the page with the saved plan.
- Reconcile user changes before continuing.

Provide an emergency stop that cancels future actions immediately. Hiding/closing a workspace panel is not a stop command.

## 11. AI-first Workspace and navigation

- The AI Workspace is the default/primary application surface.
- Opening an agent takes over the full available application workspace; do not leave the old dashboard/sidebar visible behind the chat.
- Traditional navigation remains hidden by default and opens as an on-demand side drawer sliding horizontally from left to right (not from the top).
- The menu must not permanently consume workspace width when closed.
- Preserve state when navigating away/back. Lazy-load/unmount expensive inactive views only when state can be safely restored.
- Agent header shows avatar, name, specialty, status, and actual workspace tabs such as Chat, Activity/History, Browser sessions, Research, and Website Preview.
- The agent's history and browser feed must be available in that agent workspace.
- Sprout's AI Workspace must show the whole team activity. Selecting an agent filters to that agent's history.
- Multiple agents may be visible in an adaptive split workspace. Each has isolated conversation, browser sessions, execution state, and history.
- Closing/hiding a panel must not terminate its underlying task/session.

## 12. Resource and cost management

Separate and measure:

- Model workers/inference and token usage.
- Browser processes, contexts, pages, and sessions.
- Frame streaming and screenshot capture.
- Event/history storage.
- Frontend rendering and animation.

Implement configurable limits for concurrent model workers, browser sessions, per-agent/task token budgets, tool budgets, screenshot/frame rates, and queue depth.

- Queue tasks beyond configured concurrency.
- Pass focused context and references, not every agent's entire conversation history.
- Use deterministic semantic actions for known workflows when reliable.
- Do not invoke vision models for every frame.
- Suspend unnecessary visual streaming for hidden views where safe without destroying active sessions.
- Record measured CPU/RAM and token usage; label estimates clearly.
- Keep history views query-based and paginated; use materialized projections only as rebuildable read optimizations.

## 13. Dexter / website builder specialist

The website-development agent (Dexter if present; otherwise the existing registered website-builder specialist) must be equipped with:

1. The universal browser-intelligence skill used by every browser-capable agent.
2. A specialized, versioned website-builder playbook with verified UI knowledge.
3. Long-running website-development policy permitting up to 60 minutes of continuous active execution before a user checkpoint.

The playbook should cover the actual builder in the repository/use case: page/section management, components, text/media editing, layout settings, responsive controls, save/publish, preview, and verification. Do not invent builder controls; inspect and document them.

Expected workflow:

- Inspect current site and builder state.
- Research using one browser session while editing in another when useful.
- Use AXTree for semantic controls and screenshot vision for visual layout/custom controls.
- Add/edit content and components through real browser interactions.
- Verify changes through fresh AX/screenshot evidence.
- Keep a real preview of the website being edited in the AI Workspace.
- Persist each meaningful step and publish progress/history events to the canonical ledger.
- Ask for approval before publication or other consequential actions if required by permissions.

## 14. Multi-browser and website preview behavior

Each agent may open multiple browser sessions/pages within resource limits. Example:

- Browser A: research and references.
- Browser B: website builder/editor.
- Preview: actual local, staging, or builder-generated preview of the site being modified.

Keep browser session identity and ownership explicit. Show multiple sessions simultaneously in split view when useful. Do not confuse browser tabs with isolated sessions.

A website preview must show actual output from the real builder/development environment. It must not be an AI-rendered approximation or static placeholder. Refresh/subscribe to the actual preview mechanism when changes occur.

## 15. Agent personality animations (supporting requirement)

If the existing product includes animated agent avatars or a huddle, preserve the current character design and support independent idle/interaction behaviors such as blinking, breathing, tilting, bouncing, yawning, waving, and brief reactions to teammates. Use the animation technology already present unless an audit justifies a new one. Stagger behaviors; avoid synchronized loops; respect reduced motion and minimize GPU usage. Animations must never be treated as proof of agent execution or task completion.

## 16. Security, privacy, and approval gates

- Enforce user/tenant authorization on runs, tasks, events, histories, browser sessions, and frame/media references.
- Keep browser control endpoints private behind the authenticated backend bridge.
- Never expose raw CDP/debug ports to the public frontend.
- Use least-privilege permissions and tool scopes per agent/task.
- Redact credentials, tokens, sensitive form values, and private information from logs/screenshots where feasible.
- Never log password keystrokes or secret values as ordinary activity text.
- Do not store hidden model chain-of-thought; store concise task summaries, decisions necessary for audit, observable actions, results, and evidence.
- Require explicit approval for consequential operations according to existing product policy (publishing, external communications, purchases, deletion, account/permission changes, and other irreversible/high-impact actions).
- Retain a durable attribution trail for user, Sprout, agent, browser, tool, and system events.

## 17. Failure handling and recovery

Handle worker crashes, browser disconnects, stale AX references, lost/duplicate/reordered events, frame delays, model errors/rate limits, user takeover, failed verification, tool timeouts, and partial task completion.

Use idempotency keys, event sequence numbers, durable cursors, bounded retries/backoff, and recovery inspection. Do not blindly repeat non-idempotent actions after uncertain outcomes. Show honest error and stale states in the AI Workspace; never silently replace missing live content with an old screenshot.

## 18. Implementation and delivery requirements

Read all package documents, then:

1. Complete repository audit.
2. Map every requirement to existing code or a planned change.
3. Inspect existing AI Workspace history/logging and define the reuse/migration path.
4. Inspect all browser-capable agents and make the shared AX3 + screenshot skill universally available.
5. Search and evaluate open-source GitHub candidates; benchmark before installing.
6. Produce a technical design and staged plan with risks.
7. Implement the canonical event ledger and workspace team/agent history integration before adding new log surfaces.
8. Implement/extend browser event and frame correlation.
9. Implement orchestrator delegation, durable task execution, and role-specific checkpoints.
10. Implement browser intelligence adapter and specialist skills.
11. Implement UI, resource controls, tests, and docs.
12. Run all tests, record evidence, and report remaining gaps honestly.

For each phase: state files changed, migrations, tests run, test outcomes, performance observations, and rollback path. Do not claim completion without evidence.

## 19. Definition of done

The product is done only when:

- Sprout automatically decomposes and delegates suitable requests to registered agents.
- The team can run parallel and dependent tasks under resource limits.
- Every browser-capable agent has the shared AX3/AXTree + screenshot observe/act/verify workflow.
- The system has evaluated current GitHub options and either integrated a justified, pinned dependency or documented why the existing implementation is better.
- The existing browser stack is reused unless a proven gap requires a compatible extension.
- Agents can run long tasks with durable state and recover/resume correctly.
- General tasks follow the configured default checkpoint policy.
- Dexter/the website-development role can run for up to 60 minutes between checkpoints, with continuous persistence and earlier safety/approval interruptions.
- Browser interactions are visible as real cursor/actions and real browser frames inside the AI Workspace.
- **The AI Workspace exposes the canonical team-wide execution history and each agent's independent history.**
- **The whole-team timeline and agent-specific histories are query/filter views over the same canonical persisted event ledger.**
- The live event stream, browser frame, timeline, and task state remain synchronized and truthful.
- Closing/hiding an agent panel does not terminate its task.
- Users can take control, redirect, pause, approve, resume, or stop work.
- The UI is AI-first, full-workspace by default, and traditional navigation is an on-demand horizontal drawer.
- Resource use, history retention, security, and tenant isolation are tested.

**Final principle: Sprout leads the team. Every specialist uses shared browser intelligence. The AI Workspace is the single place to see the team's real-time work and complete history, with a separate durable history for every agent — all powered by one canonical source of truth.**
