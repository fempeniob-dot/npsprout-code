# NP Sprout — Visible Browser Integration Kit

This package is an implementation handoff for Abacus to integrate **Vercel Agent Browser** into the existing NP Sprout application.

## Critical instruction: use the VISIBLE browser

NP Sprout must use a **visible / headed Chromium browser by default**. Do not make headless mode the normal user-facing experience.

- Launch Agent Browser with its documented headed option (`--headed`) or the supported `headed: true` configuration.
- The real browser viewport must also appear inside NP Sprout's existing Browser Monitor through Agent Browser's WebSocket stream.
- The user must be able to click, type, scroll and otherwise interact with that same live browser from NP Sprout.
- The visible OS browser window and the in-app Browser Monitor must represent the same browser session, not two separate browsers.
- Headless execution may only be an explicit optional mode for background jobs, CI or environments where the user has not requested a visible browser. It is not the default for interactive tasks.

## Upload and run

1. Upload this ZIP to Abacus together with, or in the same project workspace as, the NP Sprout repository.
2. Open `ABACUS_MASTER_BUILD_PROMPT.md` and submit its full contents as the build instruction.
3. Make sure Abacus can inspect and edit the actual NP Sprout source repository. This ZIP is a specification; it does not contain the NP Sprout source code.
4. Ask Abacus to implement the feature in the existing project, run the acceptance tests, and report the changed files and any remaining blockers.

## Package contents

- `ABACUS_MASTER_BUILD_PROMPT.md` — the copy/paste implementation instruction for Abacus.
- `spec/ARCHITECTURE.md` — target architecture and integration boundaries.
- `spec/WORKFLOWS.md` — task lifecycle and interaction workflows.
- `spec/HUMAN_OVERRIDE.md` — user takeover, pause, and safe resume rules.
- `spec/EVENT_MODEL.md` — single-source-of-truth event model for the monitor, workspace and timeline.
- `spec/SECURITY_AND_FAILURES.md` — security, authentication, failure handling and recovery.
- `spec/TEST_AND_ACCEPTANCE.md` — implementation phases and verifiable acceptance criteria.
- `spec/AGENT_BROWSER_REFERENCE.md` — verified Agent Browser commands, stream protocol and upstream links.

## Non-negotiable product decisions

1. Integrate `vercel-labs/agent-browser` with Chromium as the initial browser engine.
2. Use **headed/visible mode by default** for interactive tasks.
3. Keep one persistent browser session per browser task; do not relaunch for every action.
4. Stream the real browser viewport into NP Sprout's existing Browser Monitor.
5. Let the user take control at any time; pause the agent safely and resume from a fresh observation.
6. Use one authoritative event pipeline for the Browser Monitor, AI Workspace and Activity Timeline.
7. Preserve NP Sprout's existing LLM provider and agent orchestration. Do not add or migrate to the Abacus LLM API as part of this browser integration.
8. Inspect the actual repository before coding. Do not invent its framework, file paths, APIs, or current UI structure.
9. Build the real integration. A static mockup or a design-only change is not completion.

