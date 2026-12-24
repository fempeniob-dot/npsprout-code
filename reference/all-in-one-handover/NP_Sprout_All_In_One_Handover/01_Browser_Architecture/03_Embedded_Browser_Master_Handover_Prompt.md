# NP Sprout — Screenshot-Driven Browser Handover & Architecture Prompt

**Purpose:** Give this document to the engineering agent or developer responsible for auditing and implementing NP Sprout's browser automation experience.

**Primary outcome:** NP Sprout contains a real, isolated Chromium browser runtime. The user sees that browser in an in-app panel through **individual screenshots refreshed after actions**, with visible pointer/click indicators. The AI and user operate the **same browser session**. This is a screenshot-and-action interaction loop, not a live video stream.

---

# MASTER IMPLEMENTATION PROMPT

## 0. Role and working instructions

Act as a principal software architect, senior full-stack engineer, browser automation specialist, and AI-agent infrastructure engineer.

Your job is to inspect the existing NP Sprout codebase, correct any incorrect assumptions about the browser experience, propose a concrete architecture, and implement it incrementally without breaking existing functionality.

Do not start by replacing the existing system. First understand it. Identify existing code, dependencies, data flows, and integrations that can be reused. Where a requirement is ambiguous, state the assumption and validate it with a small working proof of concept rather than building a large speculative subsystem.

Do not claim that functionality works until it has been implemented and tested in the actual application.

## 1. Non-negotiable product definition

NP Sprout must provide an **AI-operated browser workspace inside the NP Sprout application**.

A real Chromium browser session runs in an isolated execution environment managed by NP Sprout. The application displays the latest captured screenshot of the browser inside a dedicated browser panel. That screenshot is refreshed after relevant browser actions, navigation, page changes, or user interactions.

The AI agent receives the screenshot and task context, chooses an action, executes that action against the real browser, and receives the resulting screenshot and execution result. This repeats until the task is complete, paused, cancelled, or handed to the user.

The user can see the agent's activity through the updated screenshots, current-action text, cursor/click indicators, and activity timeline. The user can also click, type, scroll, and take control of the same browser session.

### Explicitly do not build

- A continuous video stream.
- A video player.
- A screen-recording viewer.
- A 30/60 FPS remote desktop stream as the primary product experience.
- A passive screenshot gallery that cannot send user input back to the browser.
- A mock browser made from static images.
- A second browser session for the user that is different from the browser controlled by the AI.
- A Chrome extension as a prerequisite for the primary cloud-browser experience.

### Exact distinction

There are two separate things:

1. **The real browser runtime:** Chromium running in a managed, isolated worker/container. This is where the website actually loads and where clicks, typing, navigation, and scrolling occur.
2. **The in-app browser display:** A screenshot-based visual surface in NP Sprout. It shows the latest screenshot from that exact browser session. User input on the displayed screenshot is mapped back to the real browser.

The screenshot is a still image that is replaced or refreshed when the browser changes. WebSockets or other real-time messaging may notify the frontend that a new screenshot is available, but do not use them to deliver a continuous video stream.

The NP Sprout UI may provide its own address bar, navigation buttons, tab controls, and browser toolbar. Those controls must issue commands to the same real browser session.

## 2. Reference interaction model: Claude Computer Use

Use the **observable interaction pattern** of Claude Computer Use as the product reference, not Anthropic's proprietary implementation.

The pattern to reproduce is:

1. The agent receives a screenshot of the current computer/browser state.
2. The model returns one or more discrete tool actions, such as screenshot, click, type, key press, scroll, drag, or wait.
3. NP Sprout executes those actions in its own controlled browser environment.
4. NP Sprout returns tool results and a new screenshot to the model.
5. The model checks the result and chooses the next action.
6. The loop ends when the task is complete or a stop/pause condition is reached.

Follow the same principles:

- Screenshot-driven visual understanding.
- Discrete mouse and keyboard actions.
- Explicit tool results.
- Screenshot-based verification after actions or action batches.
- Coordinate-based interaction in screenshot pixel space.
- Optional zoom/crop for small or hard-to-read UI elements.
- Action batching only when the sequence is predictable and safe.
- A maximum action/iteration budget to avoid infinite loops and runaway costs.

Do not imply that NP Sprout is using Claude's internal code. NP Sprout must implement its own browser tools and agent loop and should be able to route to different LLM providers through its own provider adapter.

Official reference: https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool

## 3. Required user experience

Create a dedicated **Browser Workspace** inside NP Sprout.

### Browser panel

The browser panel should show:

- The latest screenshot of the actual browser page/viewport.
- The current URL and page title.
- Loading or waiting state.
- The agent's current action.
- A visible pointer/cursor marker for AI actions.
- A click indicator at the actual click location.
- A clear state when the user has taken control.

The latest screenshot must replace the previous image in the same browser panel. Do not append every screenshot as a scrolling feed. Historical screenshots may be accessible in task history or the activity timeline, but the primary browser panel should display the current state.

### Browser controls

Provide controls that act on the same browser session:

- Address/navigation input.
- Back.
- Forward.
- Reload.
- New tab and tab selection, if multi-tab is supported in the first release.
- Scroll/viewport interaction.
- Take Control.
- Pause Agent.
- Resume Agent.
- Stop Agent.

Do not build decorative controls that do not work.

### Screenshot refresh policy

Capture and publish a new still screenshot:

- At the start of a task.
- After navigation completes or fails.
- After a meaningful click or action batch.
- After typing or form changes when visual confirmation is useful.
- After scrolling when the viewport changes.
- After an explicit screenshot request from the agent.
- After user interaction.
- Before resuming an agent after user takeover.
- When an error or unexpected page state needs inspection.

Do not continuously capture at video frame rates. Use event-driven capture and sensible throttling/debouncing so that screenshots are useful, current, and cost-efficient.

A short wait may be required after an action for the page to settle. Use DOM readiness, navigation events, expected element state, or bounded waits where possible rather than arbitrary long sleeps.

## 4. Browser runtime and rendering recommendation

Start with a managed Chromium runtime and Playwright. Do not build a browser engine from scratch.

Recommended initial arrangement:

- Chromium: real website execution.
- Playwright: navigation, mouse, keyboard, scrolling, tabs, screenshots, waits, and session control.
- Isolated worker/container: execution boundary for each browser session or appropriately isolated customer workload.
- NP Sprout backend: session manager, action broker, queue, task state, and screenshot metadata.
- NP Sprout frontend: browser screenshot panel, browser controls, pointer overlays, and user-input capture.

For the first prototype, a Playwright page screenshot is sufficient if NP Sprout provides its own browser toolbar and the embedded panel is intended to show the webpage viewport. If the product requires the full browser chrome (browser tabs and native address bar) to be part of the captured image, evaluate a headed Chromium instance in a virtual display and capture the browser window/display instead. Do not assume these are the same implementation; document the choice and test it.

### Rendering transport

A screenshot may be delivered as an image response, an authenticated image URL, or an object-storage reference. A WebSocket may send a small `screenshot.updated` notification with the screenshot ID and metadata. The screenshot itself remains a discrete image, not a video stream.

Do not expose Chrome DevTools Protocol or browser debugging ports publicly. Browser control must pass through authenticated NP Sprout backend services.

## 5. Screenshot and coordinate contract

This is a critical requirement. The screenshot displayed to the user, the screenshot sent to the LLM, and the coordinates sent to the browser must refer to the same browser viewport and the same version of browser state.

For every screenshot, persist or return metadata such as:

```json
{
  "screenshot_id": "shot_123",
  "browser_session_id": "browser_123",
  "task_id": "task_123",
  "tab_id": "tab_1",
  "captured_at": "ISO-8601 timestamp",
  "viewport_width": 1440,
  "viewport_height": 900,
  "device_scale_factor": 1,
  "image_width": 1440,
  "image_height": 900,
  "url": "https://example.com",
  "page_title": "Example",
  "action_id": "action_123",
  "sequence_number": 42
}
```

The frontend may scale the screenshot to fit its panel. Therefore:

- Preserve the original screenshot dimensions and viewport metadata.
- Map user clicks from displayed-panel coordinates back to original screenshot/viewport coordinates.
- Account for image scaling, letterboxing, cropping, panel offsets, device pixel ratio, and browser viewport dimensions.
- Reject or safely clamp out-of-bounds coordinates.
- Do not send coordinates based on a stale screenshot after the browser has changed.
- Bind every visual action to the screenshot sequence/version on which it was based.

If the displayed screenshot is resized, transform coordinates before applying them to Chromium. Use a single well-tested coordinate transformation utility shared by AI actions and human clicks.

For an AI click, store both the model-provided screenshot-space coordinates and the final browser viewport coordinates. For a human click, store the panel-relative coordinates and the transformed browser coordinates.

### Pointer and click visualization

A browser screenshot may not include the operating-system cursor. Do not assume the pointer will appear automatically.

Render a UI overlay for:

- AI cursor position.
- Human cursor position, where available.
- Click marker/ripple.
- Drag path, when relevant.
- Current target/interaction state.

The overlay must be derived from actual action events and transformed using the same coordinate mapping as the screenshot. Do not fabricate mouse movements or animate a cursor independently of real actions.

Keep the original screenshot as an unmodified evidence image. Render pointer/click indicators as a separate UI overlay or create a separately annotated display derivative. This preserves a clean screenshot for the LLM and audit evidence.

## 6. Agent tool interface

Implement a typed, validated browser computer-use toolset. At minimum support:

- `screenshot()` — capture the current browser viewport.
- `zoom(region)` — capture a selected screenshot region at higher detail, returning coordinate metadata that still maps to the full original viewport.
- `click(x, y, button, modifiers)`.
- `double_click(x, y, modifiers)`.
- `right_click(x, y)`.
- `move_mouse(x, y)`.
- `drag(start_x, start_y, end_x, end_y, modifiers)`.
- `type_text(text)`.
- `press_key(key_or_combination)`.
- `scroll(x, y, delta_x, delta_y)`.
- `wait(duration_or_condition)`.
- `navigate(url)`.
- `back()` and `forward()`.
- `get_page_state()` — URL, title, loading state, and other safe state metadata.

You may add DOM/accessibility helpers such as `inspect_accessibility_tree`, `find_element`, or `get_visible_text` as complementary tools. However, the primary visible interaction model must remain screenshot-driven and must operate on the same browser session. Do not quietly replace the screenshot/action model with an invisible second browser or DOM-only simulation.

Validate every tool call server-side. Define allowed argument types, bounds, maximum text sizes, timeouts, and allowed navigation protocols. Do not accept arbitrary JavaScript from the model as a browser action.

### Action loop

Implement the following loop:

1. Capture a fresh screenshot and relevant browser metadata.
2. Send the user request, concise task history, current screenshot, and available tool definitions to the configured LLM.
3. Receive one or more tool calls.
4. Validate tool calls and permissions.
5. Execute actions in order against the assigned browser session.
6. Record an execution event for each action.
7. Capture a new screenshot after the action or logical action batch.
8. Return the action result and screenshot to the LLM.
9. Continue until the model returns a final response, the task completes, an iteration budget is reached, or the user pauses/stops/takes control.

Batch actions only when they are safe and logically dependent. End each batch with a screenshot and verify the observed result before continuing. Do not execute conflicting actions concurrently against the same tab/session.

Include maximum iterations, action timeouts, task deadlines, retry limits, provider token/cost budgets, and a clear stop condition.

## 7. Human takeover and shared control

The AI and user must control the exact same browser session, tab, page, and viewport.

Implement an explicit browser control state machine, for example:

- `idle`
- `agent_running`
- `agent_waiting_for_browser`
- `user_takeover_pending`
- `user_controlled`
- `agent_reconciling`
- `agent_paused`
- `completed`
- `failed`
- `cancelled`

### User takeover sequence

1. User clicks **Take Control**, or a supported user interaction is detected.
2. Backend stops dispatching new AI actions and revokes the agent's execution lease.
3. Any action already in progress is allowed to reach a safe boundary or is cancelled safely.
4. Browser state is captured and marked as user-controlled.
5. User clicks, types, scrolls, navigates, or changes the page through the screenshot panel.
6. Each user action is sent to the same browser runtime and recorded.
7. A fresh screenshot is captured after meaningful user actions.
8. User clicks **Return to Agent** or **Resume Agent**.
9. Backend captures a fresh screenshot and page metadata.
10. The LLM receives the latest state and a concise summary of user changes.
11. The agent replans from the current state. It must not replay its old action sequence blindly.

Do not let an AI action execute while the user owns the browser. Use backend-enforced leases/locks, not only frontend disabled buttons. The backend must be authoritative.

If automatic intervention detection is implemented, ensure it does not misclassify the extension/runtime's own actions as user actions. Explicit Take Control is the minimum reliable mechanism for the first release; automatic detection can follow.

## 8. Unified event and screenshot source of truth

The browser panel, AI Workspace, agent status, and activity timeline must derive from one authoritative execution event system.

Suggested event types:

- `browser.session.created`
- `browser.session.ready`
- `browser.navigation.started`
- `browser.navigation.completed`
- `browser.screenshot.captured`
- `browser.screenshot.updated`
- `browser.action.requested`
- `browser.action.started`
- `browser.action.completed`
- `browser.action.failed`
- `browser.pointer.moved`
- `browser.click.performed`
- `browser.user_takeover.started`
- `browser.user_takeover.ended`
- `agent.paused`
- `agent.resumed`
- `agent.verification.completed`
- `task.completed`
- `task.failed`
- `task.cancelled`

Each event should include suitable identifiers:

- Event ID.
- Organization/customer ID.
- User ID.
- Task ID.
- Agent ID.
- Browser session ID.
- Tab ID.
- Action ID, if applicable.
- Screenshot ID/sequence, if applicable.
- Timestamp.
- Actor (`agent`, `user`, or `system`).
- Status and result.

The newest screenshot is the current browser display. Older screenshots may be retained as task evidence according to retention policy, but do not make the primary browser container into an endless screenshot feed.

The activity timeline must show actual events, not inferred or fabricated activity. The displayed agent state must reflect backend state.

## 9. Existing codebase and dependency audit — mandatory before changes

The current codebase may contain incorrect terminology, dependencies, components, and architectural assumptions that treat the browser as a `live stream`, `video stream`, or `screen feed`. Audit these before implementation.

Search the complete repository, not just filenames. Inspect:

### Frontend

- Browser monitor/viewer components.
- Stream/video components.
- Screenshot components.
- Browser container/panel.
- Cursor and pointer overlays.
- Activity timeline.
- AI Workspace.
- Browser controls.
- WebSocket clients and event subscriptions.
- User-interaction handlers.
- State stores and hooks.

### Backend

- Browser session manager.
- Browser workers.
- Playwright/Chromium integrations.
- Screenshot capture/storage/delivery.
- Stream/recording services.
- WebSocket or event transport.
- Task queues and action broker.
- Agent orchestration loop.
- Session persistence and recovery.
- Authentication and tenant isolation.

### Dependencies and configuration

- `package.json` and lockfiles.
- Python/Node dependency manifests.
- Dockerfiles and compose files.
- Browser/Playwright packages.
- Screenshot/image processing packages.
- Video/streaming packages.
- WebSocket and event packages.
- Environment variables.
- API routes and schemas.
- Database models and migrations.
- Deployment configuration.
- Tests and documentation.

Search code and documentation for terms such as `live stream`, `livestream`, `video stream`, `stream viewer`, `browser feed`, `screen feed`, `remote display`, `recording`, `screenshot stream`, `browser monitor`, and related variables, types, endpoints, and event names.

### Classify each finding

For every related file, component, service, dependency, and data contract, classify it as:

1. **Keep** — required and already consistent with screenshot-driven interaction.
2. **Reuse** — useful existing functionality that can be connected to the intended design.
3. **Refactor** — currently shaped around streaming assumptions but can be adapted.
4. **Replace** — cannot satisfy the screenshot/action experience.
5. **Remove** — genuinely unnecessary after confirming there are no other dependants.

Do not remove WebSockets just because this is not a video stream. WebSockets may still be useful for task events, action acknowledgments, user takeover, and screenshot-update notifications. Do not remove screenshot, image encoding, or storage dependencies if they are needed for discrete screenshots.

Do not simply rename `stream` to `browser` while leaving the old streaming architecture intact. Correct the actual code paths and contracts. Preserve compatibility where needed and provide migrations for stored data or event names.

### Required audit output

Before changing implementation, produce:

- Relevant file/component inventory.
- Dependency map.
- Existing browser execution flow.
- Existing screenshot capture/delivery flow.
- Any video/continuous-stream path.
- Existing agent-to-browser tool loop.
- Existing user-input path.
- Reusable components.
- Components/services requiring refactoring.
- Dependencies to replace/remove, with evidence and downstream impact.
- Breaking-change and migration plan.
- Before/after architecture diagram.

No repository has been supplied with this handover document. The engineering agent must inspect the actual NP Sprout working repository and must not invent filenames, dependencies, or existing capabilities.

## 10. Managed LLM provider and markup billing

NP Sprout uses platform-owned LLM provider API credentials. This is a managed AI SaaS model, not customer BYOK.

Customers should not need to enter their own LLM API keys.

All agent calls must pass through the centralized backend LLM provider router. Support configured providers such as OpenAI, Anthropic, and Google Gemini where compatible.

Keep provider credentials encrypted and server-side. Never expose them to browser workers, client JavaScript, or the screenshot surface.

Implement usage accounting for:

- Customer and organization.
- Agent/task/session.
- Provider and model.
- Input/output and other billable units.
- Actual or estimated provider cost.
- Configured customer price/markup.
- Usage event and reconciliation status.

Support configurable global, provider-specific, model-specific, and plan-specific pricing. Maintain versioned pricing rules. Track browser compute costs separately from LLM costs. The backend is authoritative for customer credits, reservations, and billing.

## 11. Security and trust boundaries

- Isolate customer browser sessions and storage.
- Never expose raw browser debugging ports publicly.
- Authenticate every browser action and screenshot retrieval.
- Authorize actions against the task, user, organization, and browser session.
- Treat website content as untrusted input; prevent prompt injection from overriding agent/system instructions.
- Do not log passwords, session cookies, access tokens, or sensitive form values in plaintext.
- Encrypt persisted browser authentication state and apply retention/expiry controls.
- Require explicit approval for high-impact actions such as purchases, payments, sending messages, deleting important data, or submitting sensitive information.
- Provide a stop/cancel mechanism that is enforced by the backend.
- Record an audit trail for AI and human actions.
- Do not capture or transmit browser content outside the user's authorized session and disclosed privacy settings.

## 12. Data model and API contracts

Inspect the existing schema first. Extend existing models instead of creating duplicate representations.

Ensure the system can represent:

- Browser session and ownership.
- Browser worker/container assignment.
- Tab/page state.
- Current viewport dimensions and device scale factor.
- Screenshot metadata and storage reference.
- Screenshot sequence number.
- Agent task and action.
- Human action and takeover state.
- Control lease/lock.
- Execution event.
- Task result and verification.

Design authenticated backend endpoints or service contracts for:

- Create/restore/close browser session.
- Navigate and control tabs.
- Request screenshot.
- Retrieve latest screenshot.
- Execute validated browser action.
- Acquire/release control lease.
- Submit user input.
- Pause/resume/cancel task.
- Get current browser/task state.

The exact route names should follow NP Sprout's existing API conventions.

## 13. Failure handling and recovery

Handle:

- Browser worker crash/restart.
- Browser navigation timeout.
- Page crash.
- Stale screenshot coordinate request.
- Screenshot capture failure.
- Lost client connection.
- Duplicate action submission.
- Action timeout.
- LLM provider failure/rate limit.
- User takeover during an action.
- Task cancellation.
- Authentication/session expiry.

Persist authoritative task and action state in the backend. Use idempotency keys and action IDs. Never blindly repeat a click, form submission, payment, or other non-idempotent action after a timeout or reconnect. Inspect the current browser state first and verify whether the action already occurred.

## 14. Implementation phases

### Phase 1 — Repository audit

Complete the dependency and code-path audit in Section 9. Produce the architecture and migration plan. Do not make destructive changes before the impact assessment.

### Phase 2 — Single-session proof of concept

Build one real Chromium session and one browser panel in NP Sprout.

Demonstrate:

- Open a website.
- Capture a screenshot.
- Display the screenshot in the browser panel.
- Click a location on the displayed screenshot and map it to the real browser viewport.
- Type text and press keys.
- Scroll.
- Capture and display the updated screenshot.
- Show a real pointer/click overlay.

No video stream is permitted in this proof of concept.

### Phase 3 — Agent computer-use loop

Connect the configured LLM to the screenshot/action toolset. Complete the screenshot → action → execute → result → screenshot loop, including verification and iteration/cost limits.

### Phase 4 — Human takeover

Implement backend-enforced control leases, user interaction, pause/resume, state reconciliation, and safe return to agent control.

### Phase 5 — Unified UI/events

Connect the current screenshot, pointer overlays, task status, AI Workspace, and activity timeline to the same authoritative event source.

### Phase 6 — Multi-tenant and persistence

Add isolated browser worker allocation, session persistence, secure authentication storage, session recovery, resource limits, and cleanup.

### Phase 7 — Billing, security, and hardening

Integrate managed LLM usage and markup billing, browser compute metering, security controls, load tests, and operational monitoring.

### Phase 8 — Remove obsolete assumptions

After tests pass, remove or migrate genuinely obsolete live-stream-specific components and dependencies. Update documentation, names, environment variables, API contracts, tests, and deployment configuration.

## 15. Acceptance tests

The implementation is not complete until all of these pass in the actual NP Sprout application.

### Test A — Screenshot-based browser display

- Open an external website in the managed Chromium session.
- Capture a still screenshot.
- Display it in the NP Sprout browser panel.
- Confirm no continuous video stream or video player is used.
- Confirm the screenshot updates after navigation/actions.

### Test B — AI website task

Ask the agent: “Open Google, search for NP Sprout, open the appropriate result, and inspect the website.”

The agent must receive a screenshot, select actions, execute them against the real browser, receive updated screenshots/results, verify the page, and report completion. The user must see the corresponding screenshots and actual action indicators.

### Test C — Human click mapping

Display a screenshot scaled to fit the browser panel. Click a known target in the displayed image. Verify that the correct target is clicked in Chromium. Repeat with different panel sizes, aspect ratios, device scale factors, and viewport dimensions.

### Test D — Human takeover

While the agent is working, the user takes control, changes the page, and returns control. Confirm that the agent does not act while the user owns the session and replans from the newest screenshot after resuming.

### Test E — Same-session consistency

Confirm that the user-visible screenshot and the agent's screenshot are generated from the same browser session, tab, viewport, and screenshot sequence. No hidden second browser may be used.

### Test F — Pointer accuracy

Confirm that click markers and pointer overlays correspond exactly to the real executed coordinates after scaling transformations.

### Test G — Recovery and idempotency

Interrupt a browser worker or client connection during a task. Recover from backend state. Verify that completed actions are not repeated blindly.

### Test H — Tenant isolation

Confirm that one customer cannot retrieve or control another customer's browser session, screenshots, cookies, or history.

### Test I — Existing functionality

Run regression tests for existing NP Sprout workflows. Confirm that correcting the browser architecture has not silently broken unrelated features.

## 16. Required developer handover deliverables

Return these deliverables:

1. Existing-codebase audit report.
2. Dependency classification and migration map.
3. Before/after architecture diagram.
4. Screenshot/action-loop sequence diagram.
5. Browser session lifecycle design.
6. Screenshot metadata and coordinate-transform specification.
7. Tool/action schemas.
8. Human takeover state machine.
9. API and event contracts.
10. Data model changes and migrations.
11. Security and tenant-isolation design.
12. Phased implementation plan.
13. Working single-session proof of concept.
14. Automated acceptance and regression test results.
15. List of files changed, dependencies added/removed, and known limitations.

For every implemented feature, identify the relevant files and tests. Distinguish completed work from proposed work.

## 17. Final directive

Build NP Sprout's browser experience as a **screenshot-driven computer-use system modeled on the interaction pattern of Claude Computer Use**:

**Screenshot → AI decides → discrete mouse/keyboard action → browser executes → updated screenshot/tool result → AI verifies → next action.**

The actual Chromium browser runs in NP Sprout's managed environment. The NP Sprout application displays the latest screenshot from that real browser session. The user can operate the screenshot surface through correctly mapped input and can take control of the same session.

There is no continuous video feed. There is no passive video player. There is no separate browser for the AI and user.

First audit the actual NP Sprout codebase for the previous live-stream interpretation and its dependencies. Then prototype the screenshot/action loop. Only proceed to full implementation after that proof of concept passes the acceptance tests.

**The screenshot is the visual interface. The managed Chromium session is the real browser. The action loop connects them.**

---

# Reference documentation

Use these as behavioral and technical references. They are not instructions to copy proprietary code.

1. Anthropic — Computer use tool: https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
   - Describes screenshot, mouse, keyboard, zoom, and discrete tool actions; the application executes tool calls and returns tool results in an agent loop.
2. Anthropic — Computer use quickstart/reference implementation: https://github.com/anthropics/claude-quickstarts/tree/main/computer-use-demo
   - Reference material for a computer-use loop in a controlled environment. Review its safety warnings before adapting concepts.
3. Playwright — Screenshots: https://playwright.dev/docs/screenshots
4. Playwright — Browser contexts: https://playwright.dev/docs/browser-contexts
5. Playwright — Input actions: https://playwright.dev/docs/input

**Implementation note:** Confirm current API behavior and package versions against the official documentation when implementation begins. Do not hardcode a model-specific Anthropic tool schema into NP Sprout's general LLM router. Build a provider-neutral internal browser action schema and provider adapters where needed.
