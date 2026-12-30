# NP SPROUT — MAX-EFFORT PLANNING, MEDIUM-EFFORT EXECUTION

## Mandatory workflow addendum — place this BEFORE the existing Opus 5.5 Medium Agent Execution Workflow

**Purpose:** Separate deep reasoning and solution design from hands-on execution. NP Sprout must use Claude Opus 5.5 at **Max effort** to analyze, diagnose, brainstorm, compare solutions, and prepare a robust execution plan for substantial tasks. After the plan is ready, NP Sprout must execute the plan using the same Claude Opus 5.5 model at **Medium effort**.

**This is a two-phase workflow, not an automatic escalation from Medium to High.** The planning phase uses Max. The execution phase uses Medium. The system must not use Max effort to perform routine browser clicks, type into forms, edit files, run implementation commands, or carry out other mutating actions.

This addendum overrides any conflicting instruction in the existing workflow that says to escalate execution from Medium to High. The required policy is **Max for planning; Medium for execution**. High and xhigh are not part of the default workflow. They may only be enabled later by an authorized administrator as a separately tested policy.

---

# 1. NON-NEGOTIABLE MODEL AND PHASE CONFIGURATION

Use the following model for both phases:

- Provider: Anthropic
- Model: `claude-opus-5-5`
- Reasoning mode: Adaptive reasoning (always enabled for this model)
- Planning effort: `max`
- Execution effort: `medium`

The model does not change between phases. Only the effort setting changes.

| Phase | Purpose | Model | Effort | Tool permissions |
|---|---|---|---|---|
| Phase A — Think and Plan | Understand, research, diagnose, brainstorm, compare options, design a solution, prepare an execution plan | `claude-opus-5-5` | `max` | Read-only inspection and research tools; no mutating execution tools |
| Phase B — Execute | Implement the selected solution, operate the browser, edit files, run approved commands, and complete the task | `claude-opus-5-5` | `medium` | Approved execution tools, subject to permissions and confirmation gates |
| Phase C — Verify | Test the outcome against acceptance criteria and report evidence | `claude-opus-5-5` | `medium` | Read-only verification tools and safe test tools |
| Phase D — Re-plan, if needed | Diagnose a blocker, failed approach, unexpected state, or material change in scope; create a revised plan | `claude-opus-5-5` | `max` | Read-only inspection and research tools; no mutating execution tools |

All five NP Sprout agents must follow this phase policy. Their role-specific responsibilities remain unchanged:

- Webster — Browser Agent
- Sage — Research Agent
- Mailedred — Analysis Agent
- Revi — Verification Agent
- Desi — Creative Agent

The orchestrator may invoke a dedicated planning pass before assigning work to the specialist agents. Each specialist may also receive a Max-effort planning/diagnostic pass for a substantial subtask, but its actual execution requests must use Medium effort.

## 1.1 Anthropic API configuration

Claude Opus 5.5 uses adaptive reasoning. The `effort` parameter controls the reasoning depth. Anthropic documents `low`, `medium`, `high`, `xhigh`, and `max` for this model. Set effort per request; do not assume a setting from a previous request carries over.

### Phase A — Max-effort planning request

```typescript
const planningResponse = await anthropic.messages.create({
  model: "claude-opus-5-5",
  // Anthropic recommends starting at 64k for xhigh/max so reasoning
  // and the visible response have enough combined output headroom.
  max_tokens: 65536,
  output_config: {
    effort: "max"
  },
  messages: planningMessages,
  tools: readOnlyPlanningTools
});
```

### Phase B — Medium-effort execution request

```typescript
const executionResponse = await anthropic.messages.create({
  model: "claude-opus-5-5",
  max_tokens: executionMaxTokens,
  output_config: {
    effort: "medium"
  },
  messages: executionMessages,
  tools: approvedExecutionTools
});
```

Implementation requirements:

1. Omit the `thinking` field or set it to `{ type: "adaptive" }`. Adaptive reasoning is always enabled for Opus 5.5.
2. Never send `thinking: { type: "disabled" }` or a manual `thinking: { type: "enabled", budget_tokens: ... }` request for Opus 5.5; those configurations are unsupported.
3. Set `output_config.effort` explicitly on every model request. Use `max` only for Phase A and Phase D. Use `medium` for Phase B and Phase C.
4. For Max-effort calls, begin with at least 64,000 `max_tokens`, subject to the model's current documented limits and the application's infrastructure limits. Remember that the output limit covers reasoning plus visible response text. Do not mechanically set 64k for every Medium request.
5. Parse returned content blocks by their `type`; do not assume the first block is a text block.
6. In tool-use loops, preserve and return Anthropic reasoning blocks and signatures exactly as required by the API. Do not reconstruct, reorder, or partially discard signed blocks.
7. Do not expose private reasoning blocks or raw chain-of-thought in the UI. Display a concise plan, decisions, progress messages, evidence, and results instead.
8. Record the exact model, effort, request ID, task ID, agent ID, token usage, latency, and cost for every request.
9. Do not rely on a previous request's effort value. The backend must set the correct effort for every phase transition.

Official references:
- https://platform.claude.com/docs/en/models/opus-5-5/migration-guide
- https://platform.claude.com/docs/en/build-with-claude/effort

---

# 2. PHASE A — MAX-EFFORT THINKING, DIAGNOSIS, AND SOLUTION DESIGN

For every substantial task, the orchestrator must first run a Max-effort planning pass before allowing the execution phase to begin.

A substantial task includes any task that involves one or more of the following:

- Multiple dependent steps.
- Research, investigation, or comparison.
- Debugging or diagnosing a problem.
- Code changes or architecture changes.
- Browser automation with multiple actions.
- Decisions involving meaningful cost, risk, or irreversible effects.
- Coordination among multiple agents.
- A task with ambiguous requirements or several plausible approaches.

Trivial, single-step, low-risk operations may bypass a separate planning pass when the correct action is obvious. They must still execute at Medium effort.

## 2.1 What the Max planner must do

The Max-effort planning pass must:

1. Restate the desired outcome in operational terms.
2. Inspect the relevant task context, files, screenshots, browser state, logs, code, dependencies, and existing implementation using read-only tools.
3. Separate confirmed facts from assumptions, hypotheses, and unknowns.
4. Identify the root cause or likely causes of the problem. Do not jump to the first plausible explanation.
5. Brainstorm multiple viable solution paths when alternatives exist.
6. Compare alternatives for correctness, reliability, complexity, security, maintainability, latency, and cost.
7. Identify the smallest safe solution that satisfies the user's goal without unnecessary redesign.
8. Select a recommended solution and explain the key trade-offs concisely.
9. Break the solution into ordered, testable implementation steps.
10. Identify files, modules, APIs, database entities, browser tools, agents, and dependencies likely to be affected.
11. Define prerequisites, dependencies, migration steps, rollback options, and failure handling.
12. Define acceptance criteria and the evidence required to prove success.
13. Identify actions that require user approval.
14. Produce a structured execution plan for the Medium-effort executor.

The planner should investigate enough to produce a grounded plan. It must not invent repository files, APIs, browser state, test outcomes, or capabilities that it has not verified.

## 2.2 Planning-phase permission boundary

The Max planner is a reasoning and planning role, not the implementation executor.

It may use read-only capabilities such as:

- Read files and source code.
- Search the repository.
- Inspect package manifests and lockfiles.
- Read logs and error traces.
- Inspect browser screenshots and page state.
- Inspect DOM and accessibility snapshots without changing the page.
- Search documentation and relevant external sources.
- Run non-mutating diagnostics and tests that do not change user data or production state.
- Compare implementation options and generate a plan.

It must not perform mutations during Phase A, including:

- Editing, creating, moving, or deleting project files.
- Installing, upgrading, or removing dependencies.
- Running database migrations or changing records.
- Clicking submit, purchase, delete, send, publish, or confirmation controls in a live browser.
- Sending emails or messages.
- Making purchases or payments.
- Deploying, releasing, or changing production settings.
- Running commands that modify the environment or user data.

If inspection requires a potentially mutating action, the planner must identify that requirement and leave it for Phase B or request approval where required.

## 2.3 Required Max-planning output

The planning phase must return a machine-readable plan object and a concise human-readable summary.

Suggested plan schema:

```json
{
  "task_id": "...",
  "objective": "...",
  "confirmed_facts": [],
  "assumptions": [],
  "unknowns": [],
  "diagnosis": {
    "root_cause": "...",
    "supporting_evidence": [],
    "confidence": "high | medium | low"
  },
  "options_considered": [
    {
      "name": "...",
      "benefits": [],
      "risks": [],
      "cost_and_complexity": "..."
    }
  ],
  "recommended_solution": "...",
  "execution_steps": [
    {
      "step_id": "step_001",
      "description": "...",
      "owner_agent": "...",
      "dependencies": [],
      "files_or_systems_affected": [],
      "expected_result": "...",
      "verification_method": "...",
      "approval_required": false
    }
  ],
  "risks_and_mitigations": [],
  "rollback_plan": "...",
  "acceptance_criteria": [],
  "approval_gates": [],
  "recommended_execution_order": []
}
```

The schema may be extended to fit the actual codebase, but the fields above must remain represented.

The plan must be actionable: the Medium executor should not need to repeat the entire brainstorming exercise before starting implementation. It should still verify that prerequisites and current state have not changed.

---

# 3. PHASE B — MEDIUM-EFFORT EXECUTION

Once the Max planner has produced the plan, the orchestrator must pass the approved plan, relevant evidence, task context, and constraints to the execution agent.

The execution agent must use Claude Opus 5.5 at Medium effort.

## 3.1 Execution responsibilities

The Medium executor must:

1. Read the approved plan and acceptance criteria.
2. Confirm that required files, browser sessions, permissions, and dependencies still exist.
3. Follow the planned sequence and respect step dependencies.
4. Execute the smallest safe change that accomplishes each step.
5. Use the existing NP Sprout architecture and components wherever practical.
6. Avoid unrelated refactoring or scope expansion.
7. Capture actual outputs, screenshots, test results, and action events.
8. Update the task state after each meaningful step.
9. Verify each step before proceeding when the next step depends on its result.
10. Report blockers honestly and preserve completed work.

The executor may make minor implementation decisions within the approved plan. It must not silently change the architecture, add major scope, or perform a high-impact action outside the plan.

## 3.2 Execution must stay at Medium

All normal implementation and browser-control requests use:

```typescript
output_config: {
  effort: "medium"
}
```

This includes:

- Browser navigation, clicking, typing, scrolling, and screenshot loops.
- File creation and edits.
- Code implementation.
- Dependency changes that have been included in the approved plan.
- Running implementation and test commands.
- Agent coordination during execution.
- Normal verification and quality checks.

Do not use Max for every browser click, every file edit, or every small implementation decision. The purpose of the Max pass is to think through the problem before acting; the purpose of the Medium pass is to carry out the solution efficiently and accurately.

## 3.3 When execution must return to Max planning

If the executor encounters a material issue not anticipated by the plan, it must stop the affected work and request a new Max-effort planning pass.

Triggers include:

- The diagnosed root cause is disproven by new evidence.
- The proposed fix cannot be implemented safely.
- A required dependency or API is unavailable.
- A migration would break existing functionality.
- The browser state differs materially from the planned state.
- Two implementation approaches conflict and the choice affects architecture.
- The same step fails twice after fresh evidence and a reasonable retry.
- A new security, data-loss, financial, or production risk emerges.
- The user's desired outcome or scope has materially changed.

The re-planning request must contain:

- Original objective and approved plan.
- Completed steps and their evidence.
- Exact failed step.
- Error messages, screenshots, logs, and current state.
- Attempts already made and their results.
- Remaining constraints and deadlines.

The Max planner then diagnoses the new evidence and returns a revised plan. Execution resumes at Medium from the last verified checkpoint.

Do not escalate the executor to High or Max as a substitute for proper diagnosis. Max is used for the planning/re-planning role; Medium remains the execution effort.

---

# 4. PHASE C — MEDIUM-EFFORT VERIFICATION AND COMPLETION

The verification phase also uses Opus 5.5 Medium by default.

Revi or the designated verification process must:

- Compare the completed result with the original objective and acceptance criteria.
- Inspect actual files, test output, browser state, screenshots, and operation results.
- Confirm that changes are present and functional.
- Check for regressions and unintended side effects.
- Confirm that the requested artifact or outcome exists at the expected location.
- Confirm that user approvals were obtained where required.
- Mark each criterion as passed, failed, or not verified.

Do not treat the planner's prediction or executor's claim as proof. Use observable evidence.

If verification reveals a material, non-trivial defect or an incorrect diagnosis, return to Phase D at Max effort for diagnosis and a revised plan. The subsequent fix and re-verification return to Medium effort.

---

# 5. HOW THE FIVE NP SPROUT AGENTS USE THE TWO-PHASE WORKFLOW

All five agents use the same model ID. Their effort depends on the phase, not their name.

| Agent | Max-effort planning duties | Medium-effort execution duties |
|---|---|---|
| Webster — Browser | Analyze the target website, plan navigation, identify likely page states, controls, risks, and verification evidence | Perform browser actions, inspect fresh screenshots, click/type/scroll, record events, and verify page outcomes |
| Sage — Research | Define research questions, source strategy, source-quality criteria, comparison framework, and evidence gaps | Search sources, collect facts, compare evidence, preserve citations, and prepare findings |
| Mailedred — Analysis | Select analytical approach, assumptions, formulas, scenarios, and decision criteria | Perform calculations, analyze datasets, build comparisons, and produce conclusions |
| Revi — Verification | Design test strategy, acceptance criteria, likely failure cases, and verification plan | Run tests, inspect outputs, check evidence, report pass/fail results, and identify defects |
| Desi — Creative | Analyze brief, audience, goals, brand constraints, concepts, and creative direction | Draft, design, revise, and produce the approved deliverables |

The orchestrator may run multiple independent planning or research passes in parallel. Shared state-changing execution must remain serialized or coordinated through the relevant task, file, database, or browser lock.

---

# 6. USER-FACING STATUS AND TRANSPARENCY

Do not expose hidden reasoning or raw chain-of-thought. Give the user a clear summary of the work without pretending to reveal private internal reasoning.

Use meaningful statuses for each phase:

### Planning phase — Max effort

Examples:
- "Mailedred is analyzing the problem and identifying likely causes."
- "Webster is inspecting the current page and mapping the required browser steps."
- "Sage is comparing sources and checking the evidence."
- "Revi is defining the checks needed to verify the fix."
- "Desi is exploring concepts and selecting a direction."
- "The planning phase is comparing solution options before execution."

### Execution phase — Medium effort

Examples:
- "Webster is executing the approved browser plan."
- "Mailedred is applying the selected analysis method."
- "Revi is running the planned verification checks."
- "Desi is producing the selected creative direction."
- "NP Sprout is implementing step 3 of 6."

### Re-planning phase — Max effort

Examples:
- "A blocker was detected. NP Sprout is diagnosing the issue and revising the plan."
- "The current page state differs from the expected result. Webster is reassessing the next steps."

Display the model and effort phase in authorized diagnostics or a compact task-details area, not as intrusive UI noise. Example: `Claude Opus 5.5 · Max — Planning` and `Claude Opus 5.5 · Medium — Execution`.

Progress statements must be generated from real phase and execution events. Do not claim an action has happened before the corresponding tool confirms it.

---

# 7. BILLING, COST, AND AUDIT REQUIREMENTS

Max planning can consume substantially more output tokens than Medium execution. Track it separately rather than blending the costs.

For every model request record:

- Task ID and phase ID.
- Agent ID.
- Phase: `planning`, `execution`, `verification`, or `replanning`.
- Provider and model ID.
- Effort (`max` or `medium`).
- Input, output, and cache token usage where provided.
- Request ID and timestamps.
- Estimated and reconciled provider cost.
- Whether tools were available and which tool categories were used.
- Completion status and failure reason.

Report:

- Planning cost per task.
- Execution cost per task.
- Verification cost per task.
- Re-planning cost per task.
- Total AI cost per successfully completed task.
- Retry and failure cost.

Use the actual provider usage and pricing catalog; do not hardcode assumed prices. Apply the NP Sprout customer markup only after recording the underlying provider cost.

---

# 8. REQUIRED ORCHESTRATION STATE MACHINE

Implement an explicit phase state machine:

```text
TASK_RECEIVED
    |
    v
TASK_CLASSIFIED
    |
    +-- trivial, single-step, low-risk --> EXECUTION_MEDIUM
    |
    v
PLANNING_MAX
    |
    v
PLAN_READY
    |
    +-- approval required --> WAITING_FOR_USER
    |                           |
    |                           v
    |                       PLAN_APPROVED
    |                           |
    +---------------------------+
    |
    v
EXECUTION_MEDIUM
    |
    v
VERIFICATION_MEDIUM
    |
    +-- passed --> COMPLETED
    |
    +-- material defect / failed diagnosis --> REPLANNING_MAX
                                              |
                                              v
                                         PLAN_REVISED
                                              |
                                              v
                                      EXECUTION_MEDIUM
```

The state machine must persist across page refreshes, worker restarts, and browser reconnections. A phase transition must create an auditable event and explicitly select the correct effort for the next model call.

---

# 9. IMPLEMENTATION ACCEPTANCE TESTS

The workflow is not complete until these tests pass.

## Test A — Max planning, Medium execution

Submit a multi-step coding or browser task.

Verify:
1. The planner request uses `claude-opus-5-5` with `output_config.effort = "max"`.
2. The planner uses read-only tools and returns a structured plan.
3. The executor receives that plan.
4. Every implementation/browser action request uses `claude-opus-5-5` with `output_config.effort = "medium"`.
5. No mutating tool is invoked by the Max planning phase.
6. The task is verified at Medium effort.

## Test B — Re-plan after new evidence

Cause an implementation step to fail in a controlled environment.

Verify:
1. The Medium executor records the failure and stops the affected step.
2. It sends the exact evidence to the Max planner.
3. The Max planner returns a revised plan.
4. Execution resumes at Medium from the last verified checkpoint.
5. Completed actions are not repeated unnecessarily.

## Test C — No accidental High/Max execution

Verify that no normal execution request uses `high`, `xhigh`, or `max`. Max must only appear in planning and re-planning requests. Medium must be used for execution and verification requests.

## Test D — All agent roles

Run representative tasks through Webster, Sage, Mailedred, Revi, and Desi. Verify that each follows Max planning where the task is substantial and Medium execution for actual work.

## Test E — Token and cost attribution

Verify planning and execution costs are separated and the Max request has sufficient `max_tokens` headroom. Confirm that task billing includes both phases without duplicate usage charges.

## Test F — User-facing transparency

Verify the UI displays the current phase and effort, while never exposing raw private reasoning. Verify progress messages correspond to real planning, execution, and verification events.

---

# 10. FINAL NON-NEGOTIABLE DIRECTIVE

**Think deeply first. Execute efficiently second.**

For substantial tasks, NP Sprout must use Claude Opus 5.5 at Max effort to understand the problem, inspect evidence, brainstorm options, diagnose root causes, select the best solution, and produce a detailed execution plan.

Then NP Sprout must use Claude Opus 5.5 at Medium effort to carry out that plan through its agents and tools.

If execution uncovers a material new problem, pause the affected work, return to Max-effort diagnosis and re-planning, and then resume execution at Medium.

Do not use Max effort for routine clicking, typing, browser actions, file edits, or implementation steps. Do not use High as an intermediate default. Do not expose private chain-of-thought.

The required operating pattern is:

**MAX PLAN → MEDIUM EXECUTE → MEDIUM VERIFY → MAX RE-PLAN ONLY WHEN NEEDED → MEDIUM RESUME.**

The model remains Claude Opus 5.5 throughout. Only the effort setting changes by phase.
