# Package Revision Notes

## Version 3 — 22 December 2026

This revision further hardens the NP Sprout orchestrator handoff after a consistency review of the complete package.

### Added and clarified

- **AI Workspace as the canonical activity surface:** the existing AI Workspace must show the live browser, current action, whole-team activity, run history, and each agent's own activity history.
- **One canonical event ledger:** team history and agent histories are filtered/query views over the same durable records, not duplicated log stores. Runtime/browser results establish what actually happened; the ledger preserves it durably; the AI Workspace presents it.
- **AI Workspace as the primary activity center:** the existing AI Workspace must contain the live browser/current action, team-wide history across runs, focused run history, and every agent's own cross-run history. Users should not need a separate admin log page to see agent work.
- **Explicit authority boundaries:** the actual browser/task/tool runtime establishes what happened; the canonical event ledger is the durable historical record; the AI Workspace is the single primary user-facing surface that renders the live work and queries that history.
- **Stronger GitHub shortlist notes:** candidate capabilities and limitations are distinguished; the coding agent must benchmark existing-browser reuse, streaming fit, AX behavior, performance, and cost before selecting a pinned dependency.
- **Cross-run agent histories:** each agent retains its own history across all of its tasks and orchestration runs, with filters back to a particular run, task, or browser session.
- **Team-wide activity across runs:** users can see Sprout and every authorized team member's activity, as well as a focused timeline for one orchestration run.
- **Shared AX3/AXTree + screenshot workflow for every browser-capable agent:** the skill is centrally versioned and attached by default to all agents that can use a browser.
- **Verified observe/act/verify loop:** semantic AX targets, screenshot grounding, stale reference handling, actual browser actions, and post-action verification are required.
- **GitHub research and install task:** the coding agent must search and benchmark current open-source browser/AX tools, including the initial candidate shortlist, then install one pinned compatible option if it clearly improves the existing system.
- **Website development checkpoint policy:** Dexter (or the actual registered website-development specialist if the codebase uses another name) may run up to 60 minutes between user checkpoints, with durable state saved after every meaningful operation and earlier approval/blocker interrupts preserved.
- **Expanded acceptance tests:** cross-run history, single-store consistency, universal agent browser skill, GitHub candidate evaluation, and one-hour website-development execution are all release checks.

### Preserved from version 1

- Sprout as the automatic team leader/orchestrator.
- Capability-based agent delegation and dependency coordination.
- Existing browser reuse before introducing a new engine.
- Real screenshot/browser interaction feed and cursor correlation.
- Durable long-running tasks, checkpoints, user takeover, and resource management.
- AI-first full-workspace UI and on-demand horizontal navigation.
- Independent agent workspaces and specialist skills.

### Non-negotiable implementation guardrail

The coding agent must inspect the actual repository, extend the existing AI Workspace and browser/logging infrastructure where possible, and provide tested evidence. Do not build parallel browser engines, duplicate history stores, fake activity feeds, or unverified completion claims.
