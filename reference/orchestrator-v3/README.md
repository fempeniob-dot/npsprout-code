# NP Sprout — Autonomous Orchestrator & AI Workspace Package

This is the complete coding-agent handoff for making **Sprout the team leader/orchestrator** and building the AI-first autonomous multi-agent workspace.

## Start here

1. Open the NP Sprout repository in your coding agent.
2. Add this entire folder to the coding agent's context (or extract the ZIP into the project/specification directory).
3. Give it `MASTER_PROMPT.md` as the primary implementation instruction.
4. Require it to read every supporting Markdown file before making architectural changes.
5. Require the repository audit first, followed by staged implementation and tests.

### Copy/paste instruction

> Read `MASTER_PROMPT.md` and every supporting `.md` file in this package before changing code. Treat the master prompt as the product and engineering requirements. First inspect the actual repository, especially the existing AI Workspace history, browser runtime, AX3/AXTree, screenshot/frame streaming, agent profiles/skills, task persistence, and event transport. Reuse existing systems and extend the current AI Workspace. Make Sprout automatically plan and delegate tasks. Give every browser-capable agent the shared AX3/AXTree + screenshot observe/act/verify workflow. Make one persistent canonical execution-event ledger the single source of truth for historical records; render the actual live browser, the full team timeline across runs, focused run history, and each agent's separate cross-run history inside the existing AI Workspace as views over that same ledger. The AI Workspace must be the primary user-facing place where all meaningful team and agent logs can be found. Ensure actual live browser frames/actions are correlated to the same events. Configure general tasks for a default ~20-minute checkpoint and the website-development role (Dexter if registered; otherwise the current website specialist) for up to 60 minutes between checkpoints, with state persisted after every meaningful step. Research and benchmark GitHub browser/AX candidates and install only a clearly superior compatible option behind the existing browser abstraction. Then implement the roadmap, run all acceptance tests, and report real evidence. Do not create duplicate browser engines, duplicate histories, fake browser feeds, simulated cursor activity, fabricated task status, or mock-only functionality.

## Package contents

- `MASTER_PROMPT.md` — complete primary implementation prompt.
- `SYSTEM_ARCHITECTURE.md` — component boundaries, canonical event ledger, event/data model, AI Workspace views, browser synchronization, orchestration, security, and resource architecture.
- `AI_WORKSPACE_HISTORY_SPEC.md` — detailed team-wide and per-agent activity/history requirements inside the existing AI Workspace.
- `UNIVERSAL_BROWSER_INTELLIGENCE.md` — mandatory shared AX3/AXTree + screenshot observe/act/verify skill for every browser-capable agent.
- `GITHUB_BROWSER_TOOL_EVALUATION.md` — candidate repositories, research procedure, benchmark requirements, conditional installation rules, and decision report format.
- `IMPLEMENTATION_ROADMAP.md` — phased delivery plan and exit criteria.
- `ACCEPTANCE_TESTS.md` — orchestration, history, browser intelligence, GitHub integration, 60-minute development checkpoints, live feed, UI, security, and resource tests.
- `CHANGELOG.md` — summary of this package revision and its key decisions.

## Important architecture decisions

1. **Sprout is the team leader.** It automatically decomposes suitable requests, delegates to registered specialists, coordinates dependencies, and consolidates results.
2. **One canonical execution ledger.** Team history and agent-specific history are views over the same durable events. Do not write duplicate logs to separate stores.
3. **The AI Workspace is where the truth is visible.** Extend the existing workspace to display live browser activity, team history, and each agent's own history.
4. **Every browser-capable agent gets the shared browser intelligence skill.** AX3/AXTree and screenshots are complementary. Use semantic targeting when reliable and visual grounding when needed; verify meaningful actions.
5. **Website-development work can run up to 60 minutes between checkpoints.** Save state after each meaningful step. At the configured threshold, safely pause and request user direction. Earlier approval/blocker stops always apply.
6. **Reuse the current browser.** Evaluate open-source repositories and install one only if it demonstrates a clear, tested improvement and can integrate without duplicating the browser runtime.

## Scope note

This package specifies desired product behavior and a repository-first implementation process. The actual runtime/browser is authoritative for action outcomes, the canonical ledger is authoritative for durable history, and the AI Workspace is the single primary user-facing place that presents both. It does not claim that any named module or feature currently exists. The coding agent must verify the actual codebase and map the instructions to real source files before making changes.
