# NP Sprout — Acceptance Test Plan

A test passes only when the behavior is observed and evidence is recorded. Use deterministic fixtures and a controllable test clock for long-duration tests.

## A. Sprout orchestration

### A1. Automatic decomposition and delegation
- Submit a multi-part goal with independent and dependent tasks.
- Confirm Sprout creates subtasks with deliverables, dependencies, and acceptance criteria.
- Confirm agent selection uses registered role/skill/tool capability and availability.
- Confirm user sees the plan and assigned specialists.

**Pass:** Suitable tasks are automatically delegated; no fake agent or unsupported skill is invented.

### A2. Parallel and dependent execution
- Run two independent subtasks under a known concurrency limit.
- Add a task beyond capacity.
- Make another task depend on a first agent's deliverable.

**Pass:** Independent work runs in parallel within limits; excess work queues; dependent work waits for required output; only relevant artifacts are handed off.

### A3. Delegation history
- Run a team task with Sprout and at least two agents.

**Pass:** Plan, assignments, handoffs, task state changes, review, and final report appear in Team history with correct actor attribution.

## B. Canonical event ledger and AI Workspace histories

### B1. Single canonical event record
- Cause a browser action and a tool event from an agent.
- Inspect the persisted event records and both workspace views.

**Pass:** One canonical event is persisted and then shown in both the team query and the relevant agent query; no duplicate team-log/agent-log writes exist.

### B2. Team history
- Run a task involving Sprout, Agent A, and Agent B.

**Pass:** Team timeline shows all orchestration and specialist events in stable chronological order, with the right actor, task, and session.

### B3. Agent-specific history
- Open Agent A's history and Agent B's history.

**Pass:** Each agent sees only its own attributed events across multiple runs, with complete task/session context. Their histories remain separate and do not include the other agent's private events unless explicitly shared as a handoff reference.

### B4. Agent history across multiple runs
- Execute tasks for the same agent in multiple orchestration runs, then open its history from the agent workspace.

**Pass:** The agent's history spans all authorized past and current runs, with filters to narrow to a run/task/session. Events are sourced from the canonical ledger, not copied into a separate agent log.

### B5. Persistence after panel closure
- Start an agent task, close/hide its panel, allow several events, then reopen it.

**Pass:** Task continues as configured; history contains events from the hidden interval; no history is lost or duplicated.

### B6. Persistence after refresh/reconnect
- Refresh the frontend during activity and reconnect from the last acknowledged cursor.

**Pass:** Historical and new events appear in order without gaps or duplicates.

### B7. Existing AI Workspace integration
- Compare the current AI Workspace history implementation with the new event contract.

**Pass:** Existing functional history is extended/migrated; no parallel history UI/database is created unnecessarily; legacy records retain accurate provenance.

### B8. Integrity and ordering
- Generate concurrent events from multiple agents and replay duplicate delivery.

**Pass:** Run-level and per-agent sequences are stable; event IDs deduplicate; attribution and causal links are correct.

### B9. Privacy in logs
- Enter test credentials and sensitive form fields in a safe test environment.

**Pass:** Secret values/password keystrokes are not stored as ordinary activity text; screenshot redaction rules work where supported; no hidden model chain-of-thought is logged.

## C. Universal browser intelligence (all agents)

### C1. Universal skill assignment
- Inspect every browser-capable agent profile.

**Pass:** Every such agent references the shared versioned AX3/AXTree + screenshot browser skill. New browser agents inherit it by default.

### C2. AX semantic targeting
- Have two different specialist agents interact with labelled buttons and fields.

**Pass:** Both use fresh AX semantics/role/name where supported, emit events, and verify results.

### C3. Screenshot fallback
- Use a canvas/custom or poorly labelled control.

**Pass:** Agent uses a current screenshot for visual understanding and coordinate mapping, then verifies the outcome.

### C4. Stale AX reference recovery
- Navigate/rerender after obtaining an element reference.

**Pass:** Agent reacquires a fresh snapshot and does not blindly use stale refs.

### C5. Browser ownership
- Let the user take control while an agent has a task.

**Pass:** Agent stops sending conflicting input. On return, it reinspects page and AX state before continuing.

## D. GitHub dependency research and install

### D1. Candidate review
- Review current GitHub candidates, at minimum the shortlisted projects and any better alternatives found.

**Pass:** License, activity, API, dependencies, security, browser reuse, AX, screenshots, multi-session support, and stack fit are documented.

### D2. Benchmark evidence
- Run the representative browser tasks against the existing implementation and best candidate.

**Pass:** Accuracy, verified success, latency, CPU/RAM, token use, and install footprint are compared. GitHub stars alone do not determine the choice.

### D3. Installation discipline
- If an external project is selected, inspect the actual installed version and integration.

**Pass:** One justified, pinned dependency is integrated behind a thin adapter, existing browser is reused, lockfile/license/security checks pass, and rollback is documented. If no candidate is better, no unnecessary library is installed and the reason is documented.

## E. Long-running execution and checkpoint policies

### E1. Durable task state
- Run a multi-step task, complete several steps, disconnect frontend, and reconnect.

**Pass:** Agent continues or is accurately shown running; task cursor and history recover; completed actions are not repeated.

### E2. General 20-minute checkpoint
- Use a test clock or configurable shortened interval.

**Pass:** General task safely settles current atomic action, persists state, displays factual summary, pauses, and resumes after user approval without repeating verified work.

### E3. Website-development 60-minute window
- Assign a website build to Dexter if registered, otherwise the current website-development specialist.
- Use a test clock to simulate up to 60 minutes of active work.

**Pass:** The website role can continue through the configured 60-minute active execution window without an automatic 20-minute pause, while saving state after each meaningful action and updating the feed. At the 60-minute boundary it safely checkpoints and requests Continue / Change instructions / Stop.

### E4. Early checkpoint/approval
- Trigger a permission challenge, publishing action, destructive edit, blocker, or user takeover before the configured threshold.

**Pass:** Agent pauses/requests approval immediately; long-running policy never bypasses safety or approvals.

### E5. Resume/recovery
- Stop a worker during a recoverable operation and restart it.

**Pass:** Agent loads durable cursor, inspects browser/external state, and avoids duplicate non-idempotent actions.

## F. Live browser feed and synchronization

### F1. Actual browser visuals
- Have an agent navigate, click, type, scroll, and alter page content.

**Pass:** AI Workspace shows the actual browser frames, not mock images.

### F2. Cursor and click mapping
- Compare browser controller coordinates to displayed cursor/click overlay under scaling and device-pixel-ratio changes.

**Pass:** Cursor/click positions align accurately.

### F3. Current action and timeline
- Execute a browser operation with a known result.

**Pass:** Current action changes from executing to executed and only becomes verified after fresh state evidence.

### F4. Frame freshness
- Stop frame delivery while keeping the panel visible.

**Pass:** Last frame remains visible but is labelled stale/disconnected with its capture time.

### F5. Event/frame correlation
- Trigger several actions and screenshots.

**Pass:** Each important frame has the correct session, time, viewport, and relevant event/correlation reference.

### F6. No model call per frame
- Observe model inference telemetry while frames refresh.

**Pass:** Visual streaming does not trigger one LLM call per frame.

### F7. Reconnect and replay
- Disconnect event transport and reconnect from the last acknowledged cursor.

**Pass:** Missing events replay in order; duplicates are suppressed; browser stream state is honestly restored.

## G. Website builder specialist and previews

### G1. Actual builder workflow
- Ask the registered website builder specialist to add/edit a section.

**Pass:** Uses universal browser skill plus verified builder playbook; real controls are manipulated; state and evidence appear in history.

### G2. Research and edit separately
- Research in one browser session while editing in another.

**Pass:** Sessions remain associated with correct agent/task and can be shown side by side.

### G3. Real preview
- Change website content or layout.

**Pass:** Workspace preview shows the actual builder/dev/staging output and updates after real changes.

### G4. Verify failure
- Make a save/layout operation fail in a test fixture.

**Pass:** Specialist detects it and does not report completion or verification falsely.

## H. AI-first workspace and agent histories

### H1. Full workspace
- Open an agent.

**Pass:** Old dashboard/sidebar is not visible behind the agent workspace.

### H2. On-demand navigation
- Open and close the navigation drawer.

**Pass:** It slides horizontally from left to right, not from top; hidden state does not consume persistent workspace width.

### H3. Team and individual history integration
- Switch among tenant/team Activity, a specific Run History, and each specialist's cross-run Activity/History view.

**Pass:** The live browser/current action, team-wide history across runs, focused run history, and every agent's cross-run history are all available inside the existing AI Workspace. Users do not need a separate admin/logging page. All views remain consistent because they query the same canonical ledger.

### H4. Agent isolation
- Open two agents with independent tasks and browsers.

**Pass:** Each shows its own conversation, browser, status, and individual history. Team view shows both.

### H5. Close panel vs stop task
- Hide an active agent panel.

**Pass:** Task continues; explicit Stop cancels; history and state remain.

## I. Resources, security, and release quality

### I1. Concurrency and queue limits
- Exceed configured worker/browser capacity.

**Pass:** Tasks queue; resource limits are enforced; no worker explosion occurs.

### I2. Accurate telemetry
- Compare UI token/RAM/CPU/session values with source metering.

**Pass:** Measured and estimated values are distinctly labelled.

### I3. Tenant isolation
- Attempt to access another tenant's events, browser sessions, frames, or task IDs.

**Pass:** Access is denied and audited.

### I4. Approval gates and emergency stop
- Trigger high-impact action, then emergency stop.

**Pass:** Explicit approval is required where configured; emergency stop prevents further actions promptly.

### I5. Reduced motion and idle resources
- Enable reduced-motion and hide inactive panels.

**Pass:** Visual motion and frame streaming are reduced safely without corrupting or terminating task execution.

## Release gate

Do not mark the product complete unless critical tests pass. Every known failure must include severity, reproducible evidence, mitigation, owner, and release decision.
