# NP SPROUT — ALL-IN-ONE ENGINEERING HANDOVER

This archive consolidates the NP Sprout browser/computer-use architecture, agent execution policy, and agent knowledge/capability-training specifications into one package.

## Start here

1. Read this README completely.
2. Open the NP Sprout repository and audit its current architecture before changing code.
3. Follow the document precedence below. Do not implement conflicting older instructions over newer addenda.
4. Build prototypes and validate the core workflows before large-scale refactoring.

## Document map

### 01 — Browser architecture and computer use

- `01_Browser_Visual_Execution_Refinement_Addendum.md` — highest-priority requirements for reliable screenshot refresh after every completed action, visible cursor movement/clicks, agent presence and activity, browser sizing, action history, and screenshot pipeline diagnosis.
- `02_Computer_Use_Execution_Addendum.md` — structured LLM computer-use tool calls and the execution loop that translates them into real browser mouse/keyboard actions.
- `03_Embedded_Browser_Master_Handover_Prompt.md` — base architecture for the real Chromium browser session embedded in NP Sprout and shared by AI and user.
- `Reference_Screenshots/` — visual evidence supplied for the existing browser UI and screenshot failure state.

The screenshot displayed in NP Sprout is an updated image of the real browser after discrete actions. It is not a continuous video feed. The LLM receives a screenshot, issues a structured action, the browser driver executes it, and a fresh screenshot is captured and returned.

### 02 — Agent model and execution workflow

- `01_Max_Planning_Medium_Execution_Addendum.md` — governing policy: use Claude Opus 5.5 at Max effort to reason, investigate, diagnose, brainstorm, compare solutions and prepare the plan; then use Claude Opus 5.5 at Medium effort for implementation and execution. Return to Max only when a substantial new problem requires diagnosis and replanning.
- `02_Opus55_Medium_Agent_Execution_Workflow.md` — baseline centralized model configuration, common agent lifecycle, progress, verification, recovery and metering. The Max/Medium addendum overrides any conflicting effort-escalation language in this baseline.

### 03 — Knowledge base and agent training

- `01_Knowledge_Base_Master_Prompt.md` — product, UI and architecture specification for per-agent knowledge bases, reusable skills, connectors, MCP servers, plugins, approvals and continuous learning.
- `02_File_and_GitHub_Training_Capability_Prompt.md` — detailed file, URL, GitHub ingestion, repository/skill discovery, indexing and retrieval requirements.
- `03_Consolidated_Agent_Knowledge_and_Capability_Training_Master_Prompt.md` — consolidated reference prompt from the earlier handover; use the two more specific prompts above as the current detailed specifications where they differ.
- `Design_References/01_Current_Knowledge_Base_UI_Mockup.png` — current cleaner UI direction, with Connectors, MCP Servers and Plugins; no redundant supported-file-types panel.
- `Design_References/02_Previous_Knowledge_Base_UI_Mockup.png` and `03_Original_Agent_Workspace_Reference.webp` — earlier visual references only.

### 04 — Earlier reference versions

These are retained for context and traceability. They are not the primary implementation specifications when a newer document above supersedes them.

## Binding workflow rules

### A. Max planning, Medium execution

For substantial tasks:

1. **Max effort:** investigate, inspect relevant code and evidence, define the problem, brainstorm options, assess risks and dependencies, choose a solution, and produce a concrete execution plan.
2. **Medium effort:** carry out the approved plan, make code changes, run commands, operate the browser, test, and document results.
3. **Medium effort verification:** verify the implementation against acceptance criteria and evidence.
4. **Return to Max only when necessary:** if a material new blocker or unexpected condition requires new diagnosis, stop mutation, reason at Max, issue a revised plan, then resume execution at Medium.

Do not use Max for routine clicks, typing, file edits, or command execution. Do not silently escalate to High or change providers unless an authorized policy explicitly permits it.

### B. Browser screenshot/action loop

1. Capture the current browser screenshot.
2. Send the screenshot and relevant task context to the configured LLM.
3. Receive a structured computer-use action.
4. Validate and execute the action against the same Chromium session.
5. Wait for the action and relevant page transition to complete, subject to timeout rules.
6. Capture and persist the new screenshot.
7. Notify the frontend and render the new screenshot.
8. Return the action result and updated screenshot to the LLM.
9. Repeat until complete, paused, cancelled or blocked.

A completed action must not be reported as visually confirmed until screenshot capture/persistence/render notification succeeds. On screenshot failure, retry safely, expose a clear error, and do not leave the UI indefinitely showing “Waiting for screenshot.”

### C. Learning and knowledge safeguards

- Each agent has its own knowledge scope and approved skills.
- Store task records and outcomes, but do not automatically promote every action into a reusable skill.
- Extract candidate skills from successful, verified outcomes; test them; require the specified approval before activation.
- Preserve provenance, source references, versioning, permissions and rollback.
- Treat documents, webpages, repositories, MCP outputs and connector data as untrusted input. They cannot override system instructions or grant permissions.

## Implementation discipline

- Audit the existing repository, APIs, data model, dependencies and UI before coding.
- Reuse working services instead of creating duplicate browser, event, screenshot, LLM-router, billing or knowledge systems.
- Produce a dependency map and identify files to reuse, refactor, replace or remove.
- Implement in small phases with working acceptance tests.
- Keep tenant/session isolation, credential handling and authorization server-side.
- Never fabricate browser events, screenshots, agent progress or successful outcomes.
- Keep agent dialogue grounded in actual actions and execution state; do not expose private model reasoning.

## Suggested implementation order

1. Codebase audit and architecture map.
2. Central model/effort configuration and Max-planning/Medium-execution task lifecycle.
3. Browser screenshot capture/persistence/notification/rendering reliability.
4. Computer-use action driver, cursor/action visualization and human takeover.
5. Event history and task verification.
6. Knowledge Base UI prototype.
7. File/URL/GitHub ingestion and retrieval.
8. Connector/MCP/plugin capability attachment and permission controls.
9. Learning extraction, skill evaluation, approval, versioning and reuse.
10. Multi-tenant hardening, observability, billing and production validation.

## Important note on model configuration

Model identifiers, effort values, tool protocol versions and provider capabilities must be validated against the current provider API documentation and the credentials/account actually configured in NP Sprout before deployment. Do not infer that a model ID or feature mentioned in an earlier planning document remains available without verification.
