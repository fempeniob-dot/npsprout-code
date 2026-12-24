# Universal Browser Intelligence Skill — AX3/AXTree + Screenshot Observe/Act/Verify

## 1. Purpose and scope

This is the shared baseline browser skill for **every browser-capable NP Sprout agent**, regardless of specialty. It must be registered centrally and attached to all browser-capable agent profiles. A specialist may have an additional domain skill, but may not bypass this shared workflow.

“Train every agent” means provide the same versioned skill instructions, tool definitions, examples, evaluated workflows, and runtime adapter. Do not assume model-weight fine-tuning is necessary.

## 2. Required runtime tools

Expose through the existing browser abstraction and authenticated backend:

- Inspect current browser session and ownership.
- Read current URL/title/viewport.
- Capture current screenshot/frame reference.
- Obtain AX3/AXTree/accessibility snapshot.
- Resolve semantic targets by role/name/label/state.
- Query reliable locators when appropriate.
- Click, fill/type, select, press key, scroll, hover, drag/drop, navigate, upload/download where permitted.
- Wait for navigation/element/state.
- Capture after-action screenshot and fresh AX snapshot.
- Emit structured execution events and verification outcome.

Do not give the frontend direct unrestricted CDP/debug access. Route through the existing authenticated browser-control bridge.

## 3. Mandatory operating loop

### Step A — Establish context

- Confirm agent ID, task ID, browser session ID, URL, viewport, session health, and control owner.
- Ensure the agent currently owns browser control. If the user owns it, do not send conflicting input.
- Read the last known execution state and event cursor.

### Step B — Observe

- Capture a fresh screenshot when visual context is needed or when beginning a new meaningful interaction sequence.
- Request a current AX3/AXTree snapshot when supported.
- Record snapshot/page version and timestamp.
- Identify visible/enabled elements, roles, labels, names, values, hierarchy, and interactive state.

### Step C — Understand and choose target

Preferred order:

1. Fresh AX3/AXTree semantic target (role/name/label/state).
2. Fresh, reliable DOM or browser locator.
3. Existing deterministic browser API/known skill workflow.
4. Screenshot visual reasoning for custom, canvas, unlabeled, spatial, or ambiguous controls.
5. Coordinate targeting from a current screenshot only when the earlier methods are not suitable.

The choice should consider reliability and speed, but not bypass verification. Do not use old AX references after navigation, reload, significant DOM rerender, modal transition, tab/frame change, or detected stale reference.

### Step D — Act

- Execute through the real browser controller.
- Prefer one action or a bounded deterministic sequence with clear checkpoints.
- Do not batch actions when the next target depends on an unobserved intermediate state.
- Associate the operation with agent/task/session IDs and a correlation ID.
- Emit actual `started`, `executed`, and failure events as supplied by the controller.

### Step E — Verify

- Obtain a fresh AX snapshot and/or screenshot after meaningful changes.
- Confirm the target/result state, not just that the input was sent.
- Mark `verified` only when the expected result is observed.
- If result is uncertain, show `verification_pending` or `unknown` and inspect/recover.
- Attach evidence references to the same action event/correlation ID.

### Step F — Persist and continue

- Persist current task cursor, completed steps, evidence references, browser URL/session state, and event sequence.
- Publish concise progress to the AI Workspace from the canonical event ledger.
- Continue from the actual observed page state.

## 4. AX3/AXTree rules

- Use the actual AX3/AXTree module in the repository; identify and document its real API.
- Treat node IDs/refs as short-lived and snapshot-scoped.
- Prefer accessible roles/names/labels and actionable state.
- Detect hidden, disabled, covered, detached, or off-viewport targets where supported.
- Reacquire target references after material page changes.
- Use concise element summaries in activity history; avoid storing huge tree dumps for routine events.
- Do not assume every custom control appears in the accessibility tree.

## 5. Screenshot and coordinate rules

- Screenshot is required for visual layout understanding, custom/canvas controls, ambiguous targets, visual QA, and meaningful post-action evidence.
- Do not call the vision model for every live frame. Frame rendering and model reasoning are independent.
- Associate a coordinate action with frame ID, timestamp, viewport width/height, scale, zoom, and device-pixel ratio.
- Never click coordinates derived from stale frames or a different viewport.
- Store key before/after screenshots in the existing authorized media store; add references to the event ledger.
- Respect image privacy and redact sensitive content where feasible.

## 6. Common failure recovery

- AX target missing/stale: obtain a new snapshot and reacquire.
- Semantic target ambiguous: use screenshot reasoning or ask for clarification if high impact.
- Click dispatched but page did not change: mark unverified/failed and inspect overlay, disabled state, loading, or wrong target.
- Browser navigated unexpectedly: stop the old sequence, inspect current page, reconcile the plan.
- User takes control: release control lease and wait; on return, reinspect everything relevant.
- Browser disconnects: mark stream/session health accurately; recover session if possible; do not fabricate frames.

## 7. Specialist extension — website development (Dexter / current website-builder agent)

The website-development skill builds on this common skill. It should include inspected, verified workflows for the actual website builder:

- Open/select site and page.
- Inspect sections, components, navigation, layout tree, and responsive modes.
- Add, remove, reorder, and edit sections/components.
- Edit text, links, images, and styles.
- Configure desktop/tablet/mobile behavior.
- Save drafts and inspect save state.
- Preview actual rendered site.
- Publish only under required approval.
- Verify page and responsive output.

Use AX3 for quick semantic targeting of known builder controls. Use screenshots to understand canvas/layout and confirm the resulting design. Keep a research session separate from the editing session when needed. Record all meaningful builder operations and evidence in the canonical event ledger.

## 8. Shared skill distribution and enforcement

Implementation requirements:

- Register this skill once with an explicit version.
- Attach/reference it in every browser-capable agent profile.
- Load it when the agent receives a browser task, not only when the user explicitly says “use AX3.”
- Validate tool availability and skill version before first browser action.
- Instrument usage so tests can prove each browser-capable agent uses the observe/act/verify loop.
- New agents inherit this baseline automatically unless they have no browser capability.
- Specialist skill overrides may add knowledge but cannot weaken security, event logging, or verification rules.

## 9. Evaluation metrics

Measure on representative tasks:

- Correct semantic target selection rate.
- Action success and verified success rate.
- Stale reference detection rate.
- Visual fallback frequency and success rate.
- Time per successful browser action.
- AX snapshot size and latency.
- Screenshot size/latency and frame freshness.
- Model-token usage per task.
- CPU/RAM and browser session overhead.

Use measured results to improve the skill and adapter. Do not claim an agent is “trained” or faster without repeatable evaluation evidence.
