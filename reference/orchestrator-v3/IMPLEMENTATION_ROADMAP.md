# NP Sprout — Implementation Roadmap

Implement in dependency order. The repository audit may adjust phase boundaries, but must not omit any requirement. Each phase should deliver a working, testable vertical slice.

## Phase 0 — Repository audit and current-state map

- Map AI Workspace, existing history/logs, agent runtime, browser, AX3/AXTree, screenshots/streaming, task persistence, realtime transport, skills, GitHub/dependency conventions, and resource telemetry.
- Identify whether the existing workspace history is already connected to real execution events.
- Identify exact website-builder agent identity (Dexter, Webster, or other) and its role.
- Produce a reuse/gap/security/performance matrix.
- Add an architecture map and migration strategy.

**Exit:** No implementation plan assumes nonexistent modules. Existing AI Workspace history and browser systems are explicitly assessed.

## Phase 1 — Canonical execution ledger and workspace history integration

This is a foundational phase. Do not defer it until after new browser UI work.

- Reuse/extend current event/log infrastructure; avoid a duplicate event database.
- Define stable event schema, run and per-agent sequences, correlation IDs, idempotency, actor attribution, visibility, and retention.
- Persist before publish; use transactional outbox or equivalent.
- Add team-wide history across runs, focused run history, and per-agent cross-run history queries over the same ledger.
- Extend the existing AI Workspace in place to show the live browser/current action, whole-team logs, and each agent's complete history; it must be the primary user-facing history surface.
- Migrate legacy records where practical and mark provenance accurately.
- Add tests for event integrity, ordering, tenant isolation, and agent filters.

**Exit:** A test orchestration run appears in the Team history and each agent's own history, sourced from the same persisted events.

## Phase 2 — Sprout orchestration and delegation

- Build or extend the capability/skill registry.
- Implement user-goal parsing, plan creation, dependency graph, agent selection, task assignment, concurrency rules, and deliverable review.
- Persist all delegation and orchestration events to the canonical ledger.
- Show assignments, task dependencies, and progress in AI Workspace.
- Ensure delegation is automatic where appropriate and not hardcoded to names.

**Exit:** Sprout automatically assigns a multi-part request to registered agents and team history shows the full handoff chain.

## Phase 3 — Durable execution, checkpoint policies, and resume

- Use existing queue/worker/job infrastructure.
- Persist bounded action progress, execution cursor, plan version, browser references, last event cursor, approval state, and artifacts.
- Implement crash recovery, idempotent retry, stop/pause/resume, and recovery inspection.
- General task checkpoint default: approximately 20 minutes active work.
- Website-development role checkpoint maximum: up to 60 minutes (Dexter if registered; otherwise map the current builder specialist by role/capability).
- Persist after every meaningful operation; never wait for the checkpoint interval to save progress.
- Earlier approval/blocker/safety/resource checkpoints always apply.

**Exit:** General and website-development test tasks pause at configured thresholds, preserve state, and resume without repeating verified completed actions.

## Phase 4 — Universal AX3/AXTree + screenshot browser intelligence

- Identify the existing AX3/AXTree API and snapshot freshness model.
- Build a common versioned skill/adapter and attach to every browser-capable agent.
- Implement observe → understand → target → act → verify → persist.
- Add fresh semantic reference handling, visual fallback, stale detection, and event evidence.
- Add tests proving that two different browser-capable specialists use the shared workflow.

**Exit:** No browser-capable agent can start a browser task without receiving the shared skill and tools; tests demonstrate semantic and visual paths.

## Phase 5 — GitHub research, benchmark, and conditional install

- Search current GitHub projects, including the candidate shortlist in `GITHUB_BROWSER_TOOL_EVALUATION.md` and newer alternatives.
- Inspect licenses, maintenance, releases, dependencies, security posture, browser attach/reuse, AX snapshots, screenshots, event hooks, and runtime fit.
- Benchmark the current stack and promising alternatives on the same tasks.
- If one option is clearly better, install one pinned dependency behind the existing browser/AX abstraction.
- Do not create a second browser runtime or install overlapping frameworks without evidence.
- Record results, lockfile changes, notices, tests, and rollback.

**Exit:** A documented, evidence-based keep/upgrade/install decision exists. If installed, the integration passes build and browser tests.

## Phase 6 — Browser action events and live visual feed

- Reuse existing browser session, frame, screenshot, and WebSocket infrastructure.
- Correlate frames to browser session, action event, capture timestamp, and viewport metadata.
- Render the actual browser with real cursor/click/typing/scroll signals.
- Build current-action and timeline UI from the canonical ledger; show the browser feed and logs directly in the existing AI Workspace.
- Add LIVE/DELAYED/STALE/DISCONNECTED indicators and reconnect/replay.
- Separate frame rendering from AI inference.

**Exit:** A user watches real browser actions and the history timeline updates with corresponding persisted events.

## Phase 7 — Website development specialist and live preview

- Map the real builder UI and existing specialist skill.
- Create/update a verified website-builder playbook layered on universal browser intelligence.
- Support research browser + editing browser + actual website preview.
- Verify real page changes and responsive layouts.
- Apply the 60-minute website-development checkpoint policy.
- Record all actions and preview evidence in the event ledger.

**Exit:** The specialist builds a real page, user sees real activity/preview, and a long-running test checkpoints/resumes correctly.

## Phase 8 — Full AI-first workspace and multi-agent shell

- Extend existing AI Workspace with Team activity across runs, focused Run History, and each agent's persistent cross-run Activity/History views.
- Make agent workspace full-viewport; remove dashboard/sidebar behind it.
- Keep traditional navigation hidden until opened as a horizontal left-to-right sliding drawer.
- Add agent identity, task status, chat, browser session tabs, activity/history, and live preview.
- Support multiple agents and adaptive split views without mixing histories or sessions.
- Closing a panel hides the UI only; it does not cancel work.

**Exit:** AI Workspace is the main interface and team/agent histories work across navigation, reload, and panel closure.

## Phase 9 — Resource management, privacy, and hardening

- Measure token/model, browser, frame, storage, CPU/RAM, and frontend rendering costs separately.
- Enforce concurrency, browser session limits, token budgets, and queueing.
- Add screenshot/event retention and redaction.
- Test tenant isolation, authorization, approval gates, emergency stop, user takeover, and session recovery.
- Ensure no hidden LLM reasoning is recorded as an activity feed.

**Exit:** Resource telemetry is accurate, limits are enforced, and security/reliability tests pass.

## Phase 10 — Release validation

- Run all acceptance tests.
- Run type checks, lint, unit/integration tests, production build, dependency/security audit, and browser E2E tests.
- Record evidence and known gaps.
- Provide rollback/migration plan and developer documentation.

**Exit:** Critical acceptance tests pass or each failure has documented severity, mitigation, owner, and release decision.

## Recommended first complete vertical slice

1. User asks Sprout to improve a website.
2. Sprout delegates to the registered website-development specialist.
3. The agent receives the universal AX3/AXTree + screenshot skill and its builder-specific playbook.
4. It uses the existing browser session infrastructure.
5. Actual browser actions and screenshots are correlated to persisted canonical events.
6. The AI Workspace shows the live browser, current action, Team history, and the agent's separate history.
7. The specialist makes and verifies one meaningful change and updates the actual preview.
8. A test clock advances to the website-development checkpoint threshold; task state is saved and the agent pauses.
9. User continues; the agent resumes from its saved cursor without repeating completed work.
