# NP Sprout — Browser Screenshot Reliability, Visible Computer Actions & Agent Presence Addendum

**Priority:** Read this document before the existing NP Sprout browser handover and computer-use execution prompts.  
**Purpose:** Correct the currently broken screenshot refresh behavior and specify the visible, Claude-style computer-use experience in concrete implementation terms.  
**Authority:** Where this document conflicts with earlier screenshot timing, browser status, cursor, panel-layout, or activity-indicator instructions, this document takes precedence.

---

# 1. Product outcome

NP Sprout must provide a screenshot-driven browser workspace in which:

1. A real Chromium browser runs in the browser execution environment.
2. The AI agent operates that browser through structured computer-use actions.
3. The browser panel displays a still screenshot of the same browser after **every completed agent action**.
4. The user can see where the agent's pointer is moving and which action it is performing.
5. The user sees a clear, agent-named working indicator, such as **“Webster is working on this page.”**
6. The browser workspace changes its visual state when an agent starts operating it, using a subtle but noticeable color/theme transition.
7. Every browser action is recorded in an event history.
8. The user can take over the same browser session. Agent execution pauses while the user has control and resumes from the latest browser state.

This is **not a continuous video stream**. Do not build a video player or transmit a continuous video feed. The browser panel is updated with individual screenshots captured after discrete actions. The pointer and action animations are UI overlays driven by real execution events.

Use the observable interaction pattern documented by Claude Computer Use as a reference, but implement NP Sprout's own browser runtime, executor, provider adapters, and UI. Do not copy proprietary code.

Reference: https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool

---

# 2. Diagnose the current screenshot failure before redesigning the UI

## 2.1 What the supplied screenshots show

Inspect the three supplied reference screenshots as part of this task. They show:

- The browser panel displaying **“NO SCREENSHOT”** and **“Waiting for a screenshot.”**
- The agent activity history showing actions such as clicks, scrolling, and a visual check.
- The agent status area displaying **“PREPARING SNAPSHOT.”**
- A simultaneous **“Browser tool failed”** message.
- A message indicating that screenshots after steps are not being saved.
- The browser panel remaining blank even though the activity history indicates that actions have occurred.

These are inconsistent states. Do not assume the root cause from the UI alone. Trace the actual implementation end to end and identify the failing component.

## 2.2 Required technical investigation

Audit the complete screenshot lifecycle:

1. The agent requests a browser action.
2. The backend validates and dispatches the action.
3. The browser worker executes the action against the correct session and tab.
4. The worker waits for the action to finish and the page to reach an appropriate capture point.
5. The worker captures the screenshot.
6. The screenshot is encoded and persisted or uploaded.
7. The backend records screenshot metadata and associates it with the action.
8. The backend publishes a screenshot-updated event.
9. The frontend receives the event and retrieves the correct screenshot.
10. The browser panel renders the new screenshot.
11. The updated screenshot and action result are returned to the LLM for the next reasoning step.

Inspect every boundary, including:

- Browser worker errors and process lifecycle.
- Playwright page/context/session references.
- Whether a screenshot is actually returned as a buffer.
- Image encoding, payload size, MIME type, and upload failures.
- Object-storage or database persistence.
- Screenshot URL signing, authorization, and expiration.
- WebSocket or event-bus publication and subscription.
- Frontend event listeners and component state.
- Race conditions between action completion and screenshot retrieval.
- Stale screenshot IDs or out-of-order events.
- React state updates, query-cache invalidation, and image loading errors.
- Session ID, tab ID, task ID, action ID, and screenshot ID correlation.
- Browser worker timeouts, exceptions, and retries.

Do not solve this by merely changing the text in the empty-state component. Fix the underlying capture, persistence, delivery, and rendering path.

## 2.3 Screenshot state machine

Implement explicit, observable states. At minimum:

- `no_screenshot`: no screenshot has ever been captured for this session.
- `capture_queued`: screenshot capture is waiting to start.
- `capturing`: browser screenshot is being captured.
- `persisting`: screenshot is being saved.
- `available`: screenshot has been saved and can be retrieved.
- `delivering`: screenshot update is being sent to the frontend.
- `rendered`: frontend has loaded and displayed the screenshot.
- `capture_failed`: screenshot capture failed.
- `persistence_failed`: screenshot could not be saved.
- `delivery_failed`: frontend could not retrieve or receive the image.

Every transition must include the correlated `task_id`, `session_id`, `tab_id`, `action_id`, `screenshot_id` when available, sequence number, timestamp, and error information when applicable.

Do not display contradictory status combinations. For example, the same UI must not simultaneously say “Browser tool failed” and “Preparing snapshot” without distinguishing whether the browser action failed or only the screenshot step failed.

## 2.4 Never leave the user waiting indefinitely

- Use bounded timeouts for browser actions, screenshot capture, upload, and delivery.
- Retry transient screenshot failures a limited, configurable number of times.
- Record the actual error and expose a useful recovery action.
- If a prior screenshot exists, keep showing the last successful screenshot with a visible **“Screenshot may be stale — updating”** overlay. Do not blank the panel.
- If the first screenshot has never succeeded, show a compact first-load placeholder with the current error/status and a working retry control.
- If capture ultimately fails, pause visual agent execution rather than letting the model make further coordinate-based decisions using an unknown browser state.
- Do not label a screenshot “saved” until persistence succeeds. Do not label it “rendered” until the frontend has loaded it.
- The “Refresh screenshot” button is a manual recovery/control option, not a substitute for automatic capture after actions.

---

# 3. Mandatory screenshot-after-every-action loop

The user explicitly requires the browser screenshot to update after each agent action. This is the default execution mode.

## 3.1 Required loop

For each model-requested computer-use action:

1. Give the LLM the latest screenshot, screenshot metadata, task goal, and relevant execution history.
2. Receive a structured action/tool call from the LLM.
3. Validate the action, its parameters, permissions, session ownership, and coordinate space.
4. Publish an `action.started` event to the UI.
5. Animate the visible pointer or action indicator to the target, when relevant.
6. Execute the action in the actual Chromium session using the browser execution worker.
7. Wait for the action to finish and for the page to reach a bounded, appropriate post-action state.
8. Capture a fresh screenshot of the same browser viewport.
9. Persist the screenshot and its metadata.
10. Publish the screenshot update and associated action-completed event to the frontend.
11. Replace the main browser panel's screenshot with the new screenshot. Keep the older screenshot available in the action history.
12. Return the action result and new screenshot to the LLM.
13. Let the LLM inspect the result and decide the next action.
14. Repeat until the task is complete, paused, cancelled, or requires user approval.

**Do not execute a long batch of state-changing actions without showing intermediate results.** Prefer one state-changing action per model/execution cycle. If a provider returns multiple tool calls in one response, execute them sequentially, capture and record each action's resulting screenshot, and preserve the correct tool-call/result correlation. Do not run conflicting actions concurrently against the same tab.

A `type` action may type a full text value as one logical action; capture after that action completes. A drag is one logical action, with its pointer path animated during execution and a screenshot captured after release. Internal low-level pointer movement steps do not each need their own screenshot, but the entire requested action must be visible and recorded.

## 3.2 Wait for meaningful results, not arbitrary long delays

Use action-specific completion conditions:

- Navigation: wait for a navigation/URL change and an appropriate document-ready state.
- SPA navigation: wait for the relevant page state or element change; do not depend indefinitely on `networkidle`.
- Click: wait for the expected navigation, dialog, element state, or a bounded visual settle period.
- Type/paste/delete: wait for the input value or page state to update.
- Scroll: wait for the scroll position/viewport to settle.
- Drag/drop: wait for pointer release and the resulting target state.
- Wait action: honor its bounded timeout and then capture.

Avoid unbounded sleeps. If the expected condition is not met, return a structured timeout or uncertainty result and take a screenshot of the actual current state.

## 3.3 Screenshot delivery and render acknowledgement

Use a durable, ordered screenshot/event pipeline. A WebSocket may notify the frontend that a new still image is available; it must not carry a continuous video stream.

Recommended event sequence:

- `browser.action.started`
- `browser.action.completed` or `browser.action.failed`
- `browser.screenshot.capture_started`
- `browser.screenshot.captured`
- `browser.screenshot.persisted`
- `browser.screenshot.available`
- `browser.screenshot.rendered` (frontend acknowledgement when the browser panel is active)

Use monotonically increasing screenshot sequence numbers. The frontend must reject stale/out-of-order updates and must not replace a newer screenshot with an older one.

Persist every action screenshot as a historical artifact or event attachment, subject to privacy and storage-retention policy. The main browser panel shows the latest screenshot; the event history can open the screenshot associated with a past action.

When the browser panel is visible, make sure every action screenshot is actually painted to the UI before advancing too quickly to the next action. Use a render acknowledgement or a small configurable visible-step pacing mechanism. Do not deadlock the agent if the frontend disconnects; persist the screenshot and resume delivery when the client reconnects.

---

# 4. Visible mouse pointer, movement path, and action animation

The current browser screenshot does not reliably show the pointer, so a user cannot tell where the agent is moving or which control it is targeting. Correct this.

## 4.1 Pointer overlay

Render a visible pointer overlay above the screenshot in the browser panel.

The pointer must:

- Have a recognizable cursor shape and a high-contrast but restrained design.
- Be positioned using the actual browser action coordinates.
- Move from its last known position to the next target.
- Remain visible during an agent action and briefly after the action where useful.
- Use the selected agent's accent color for its ring or highlight.
- Never move randomly or independently of actual execution events.

The browser screenshot may not contain the OS/browser mouse cursor. Therefore, use a UI overlay driven by the executor's actual pointer events. Do not assume a Playwright screenshot includes the cursor.

## 4.2 Cursor movement animation

For `mouse_move`, `left_click`, `right_click`, `double_click`, `triple_click`, and drag actions:

- Publish the current pointer coordinate and target coordinate.
- Animate the visible cursor along a smooth path to the target.
- Use a short, natural easing curve; movement duration may scale with distance but must remain responsive.
- Where appropriate, move the actual Playwright pointer using steps so the visible pointer animation and real browser action stay synchronized.
- On a successful click, show a brief click pulse/ripple at the exact target.
- Use distinct visual click feedback for left-click, right-click, and drag/drop.
- For scrolling, show a subtle directional scroll indicator and update the screenshot after the scroll settles.
- For keyboard actions, show a brief key/action label near the browser panel (for example `Ctrl + V`, `Backspace`, or `Enter`) without exposing sensitive typed values.

The animation is a visualization of actual executor events, not a fabricated animation played before the browser action occurs. If the action fails, show failure feedback and do not display a successful click pulse.

## 4.3 Coordinate and pixel accuracy

The LLM must analyze the actual screenshot pixels and identify the target control's location. The executor must use the same screenshot dimensions and coordinate system that the LLM received.

For each screenshot, record:

- Screenshot width and height.
- Browser viewport width and height in CSS pixels.
- Device scale factor.
- Screenshot sequence and ID.
- Browser session and tab IDs.
- Any crop, resize, or zoom transform applied before sending the image to the LLM.

The frontend may scale the screenshot to fit the panel. Convert user clicks on the displayed screenshot back to browser viewport coordinates using one shared, tested transform that accounts for:

- Displayed image bounds.
- Object-fit mode.
- Letterboxing or cropping.
- Viewport origin and offsets.
- Screenshot width/height.
- CSS viewport dimensions.
- Device scale factor.

Do not mix panel-relative pixels, screenshot pixels, device pixels, and Playwright CSS pixels. Add unit tests for coordinate conversion at multiple panel sizes and scale factors.

Support a `zoom`/crop action so the LLM can inspect small buttons, icons, menus, or dense controls at higher resolution before clicking.

---

# 5. Show every browser action in an event history

Build a chronological action history in the agent panel. Every action performed by the agent or user must create an event.

## 5.1 Required action types

At minimum, support and record:

**Pointer/mouse**
- Screenshot.
- Zoom/crop screenshot.
- Mouse move/hover.
- Left click.
- Right click/context click.
- Middle click.
- Double click.
- Triple click where supported.
- Mouse down/up.
- Drag and drop.

**Keyboard and text**
- Type text.
- Key press.
- Key combination/shortcut.
- Hold/release key where supported.
- Enter/Return.
- Tab/Shift+Tab.
- Escape.
- Select all.
- Cut.
- Copy.
- Paste.
- Delete/Backspace.
- Undo/Redo.

**Page/browser**
- Navigate/open URL.
- Back/forward/reload.
- Open/switch/close tab.
- Scroll up/down/left/right.
- Select dropdown option.
- Focus an element.
- Wait for page/element/state.
- Form submission.
- Verification/check result.
- User intervention/takeover.
- Agent pause/resume/stop.

Only expose actions that are genuinely implemented. A visible action must not be a decorative placeholder.

## 5.2 Event history presentation

Each row should show:

- Agent or user who initiated it.
- Human-readable action name (for example, “Left-clicked Search”, “Right-clicked page”, “Scrolled down”, “Pasted text”, “Pressed Backspace”).
- Target element or coordinates when available.
- Time and duration.
- Status: queued, running, succeeded, failed, or cancelled.
- Screenshot associated with the action.

Allow the user to expand an event to inspect safe, non-sensitive details and open its corresponding screenshot. Show a clear difference between agent actions and human actions.

The latest events should appear as they occur; do not wait until the entire task has finished to write the history.

## 5.3 Privacy-safe logging

Record that typing, copying, pasting, or deleting occurred, but do not indiscriminately store passwords, API keys, payment details, authentication tokens, or sensitive clipboard contents. Redact or omit sensitive text while retaining the action type, duration, target, and success/failure status.

Clipboard access must be scoped and permission-aware. A `copy`/`paste` computer-use action must not silently read unrelated system clipboard content.

---

# 6. Agent working banner and “working on this page” presence

The reference UI already identifies an agent such as Webster and shows its role and working status. Make this much clearer and connect it to the actual browser session.

When an agent owns browser control, show a persistent, visible status near the top of the browser panel or in the agent panel:

- **“Webster is working on this page”**
- **“Sage is working on this page”**
- **“[Agent display name] is working on this page”**

The name must be dynamic and must match the agent currently holding the browser-control lease. Do not hardcode Webster.

Show the agent avatar, name, role/specialty, and current task/action. Example:

`[Webster avatar] Webster · Website & SEO · Working`

`Webster is working on this page`

`Checking the page structure · Action 4 of 12`

The banner must be driven by the real session state, not by a timer or an LLM-generated claim alone. It should update when control changes, the agent pauses, an action fails, the user takes over, or the task completes.

Required presence states:

- Agent queued.
- Agent preparing.
- Agent working on this page.
- Agent waiting for page.
- Agent verifying result.
- Agent waiting for user.
- User is controlling this page.
- Agent paused.
- Agent recovering from error.
- Agent completed.
- Agent stopped/failed.

Use accessible live-region updates so status changes are announced without repeatedly interrupting the user.

---

# 7. Subtle color/theme transition when an agent starts working

Implement the noticeable but restrained color transition the user requested.

When the agent begins controlling the browser:

1. The browser panel transitions from its neutral/idle appearance to an active working appearance.
2. Use the active agent's assigned accent color or a consistent NP Sprout working accent.
3. Apply a subtle tint to the browser panel background or outer frame, an accent border/ring, and a matching status indicator.
4. Animate the transition smoothly, approximately 180–300 ms, rather than flashing the entire page.
5. Keep the accent active while the agent owns the browser-control lease.
6. Briefly emphasize the panel during a click/action if useful, then return to the active working tint.
7. Return to the neutral theme when the agent completes or releases control.
8. Show a distinct, non-confusing state when the user takes control.
9. Use restrained amber/red feedback for recoverable errors or failures; do not leave the working color active after the agent has failed or stopped.

This color change should be immediately noticeable but not distracting. Do not use strobing, repeated full-screen flashes, or excessive pulsing. Respect `prefers-reduced-motion` and provide non-animation visual indicators as an alternative.

Make color and motion state-driven. Do not infer “working” from whether a spinner happens to be visible.

---

# 8. Role-specific agent dialogue and progress messages

The user wants the agents to communicate their progress while working, similar to the concise status narration in Claude's browser/computer-use experience.

Implement at least **20 distinct, role-specific progress dialogue/status messages for every AI agent configured in NP Sprout**. This means 20 or more per agent—not 20 shared messages for the entire application.

## 8.1 Agent profile requirements

First inspect the existing agent registry/configuration and identify every agent's actual:

- Display name.
- Role/specialty.
- Task responsibilities.
- Tools and permitted actions.
- Domain-specific skills.
- Expected outputs.

Do not invent or mislabel an agent's role. Use the actual configuration in the codebase. If an agent's role is undefined, flag it for configuration rather than guessing.

Each agent profile must contain its own `status_dialogues` catalog with at least 20 messages tailored to the work that agent is trained and authorized to do. Do not reuse the same generic dialogue catalog for every agent.

Messages must be selected according to actual task phases, action events, and verified state. They must not claim that an action succeeded before it has succeeded.

These are concise operational progress messages, **not private chain-of-thought or hidden reasoning**. Never display internal deliberation, system prompts, secret instructions, or speculative conclusions.

## 8.2 Example: Webster — Website & SEO

Use the following as example role-specific messages if the existing agent profile confirms that Webster is responsible for Website & SEO:

1. “I'm opening the target page and checking that it has loaded.”
2. “I'm reviewing the page title and primary heading.”
3. “I'm checking the heading structure on this page.”
4. “I'm scanning the visible content for the target topic.”
5. “I'm checking the page's internal links.”
6. “I'm reviewing the navigation and breadcrumb trail.”
7. “I'm checking whether the main call to action is visible.”
8. “I'm inspecting image descriptions and alternative text.”
9. “I'm checking where the important links lead.”
10. “I'm comparing the page content with the requested search intent.”
11. “I'm reviewing the metadata available on this page.”
12. “I'm checking the current URL and redirect behavior.”
13. “I'm reviewing the page layout at this browser size.”
14. “I'm checking for missing or repeated headings.”
15. “I'm testing whether the relevant page elements are available.”
16. “I'm identifying useful internal-link opportunities.”
17. “I'm verifying the result of the latest page change.”
18. “I'm checking the destination before following this link.”
19. “I'm recording the findings for the website review.”
20. “I've finished checking this page and I'm preparing the results.”

Only display a line when its corresponding activity is actually occurring. For example, do not say metadata has been checked if the agent has not inspected it.

## 8.3 Other agents

For every other configured agent, create at least 20 messages specific to its real responsibilities and tools. For example, a research agent should narrate source discovery, source comparison, evidence checks, and synthesis; a marketing agent should narrate audience/page review, content evaluation, and campaign checks; a data agent should narrate data inspection, validation, calculations, and output checks. These are examples only—use each agent's actual configured role.

Store message templates in a maintainable configuration/registry, not scattered across UI components. Support variables such as:

- `{agentName}`
- `{taskName}`
- `{targetPage}`
- `{currentAction}`
- `{actionNumber}`
- `{totalActions}`
- `{resultSummary}`

Avoid repetitive or robotic messages. Do not show a new dialogue on every animation frame. Use meaningful milestones and actual tool events to trigger messages.

---

# 9. Browser panel size and workspace layout

The supplied reference screenshots show the browser/screenshot area occupying nearly the entire left side, with a separate agent panel on the right. The current proportions and blank-state treatment feel unbalanced.

Create a more balanced, responsive layout:

- On a typical desktop workspace, start around **66% browser panel / 34% agent panel**.
- Allow the user to resize the divider. A practical desktop range is approximately 55–75% for the browser panel, with the agent panel taking the remaining space.
- Keep the browser screenshot comfortably readable without making it dominate the full application.
- Give the browser a sensible maximum height relative to the available workspace; avoid an unnecessarily huge blank rectangle.
- Use an aspect-ratio-preserving screenshot display; never stretch or distort the browser image.
- Preserve a usable minimum browser viewport and minimum agent-panel width.
- Allow the browser panel or agent panel to expand/collapse when the user needs more room.
- On smaller screens, switch to a stacked layout or a clear tabbed workspace rather than squeezing both panels to unusable widths.

Treat the 66/34 split as a starting default, not hard-coded dimensions. Measure the available application workspace, browser toolbar, panel padding, and viewport dimensions. Store the user's preferred divider position if the existing application supports workspace preferences.

The browser display must not be a blank oversized rectangle when a screenshot is missing. Use a compact, informative initial/error state within the balanced layout.

---

# 10. Browser executor: a persistent action runner, not one CLI command per click

Implement a persistent browser execution worker/service (Node.js/TypeScript with Playwright is the recommended initial approach) that receives validated computer-use actions from the orchestrator and executes them against the correct Chromium session.

Do not spawn a new shell/CLI process for every mouse click or keypress. Do not ask the LLM to write arbitrary scripts or shell commands to perform ordinary browser actions.

Use a controlled action registry with explicit schemas and handlers. At minimum:

- `screenshot`
- `zoom`
- `cursor_position`
- `mouse_move`
- `left_click`
- `right_click`
- `middle_click`
- `double_click`
- `triple_click` where supported
- `left_click_drag`
- `mouse_down` / `mouse_up`
- `type`
- `keypress`
- `hold_key` / `release_key` where supported
- `scroll`
- `copy`
- `cut`
- `paste`
- `delete` / `backspace`
- `undo` / `redo`
- `navigate`
- `back` / `forward` / `reload`
- `open_tab` / `switch_tab` / `close_tab`
- `select_option`
- `wait`
- `verify`

Map these actions onto the appropriate Playwright APIs and browser permissions. A right-click should use a real right-button input. Copy/paste should use a controlled keyboard/clipboard mechanism and must respect browser permission and privacy boundaries. A delete action should perform the requested key or editing action in the focused target—not delete arbitrary page or account data without authorization.

The executor must return a structured result for every action, including action ID, actual execution status, duration, target/coordinates, and error details when relevant. It must not report success simply because a command was queued.

---

# 11. Unified action event and screenshot data model

Use one canonical event stream for the browser panel, action history, agent status, screenshot manager, and task timeline.

Every event should include, where relevant:

- `event_id`
- `task_id`
- `agent_id`
- `agent_name`
- `browser_session_id`
- `tab_id`
- `action_id`
- `action_type`
- `actor` (`agent` or `user`)
- `status`
- `started_at`
- `completed_at`
- `duration_ms`
- `target` / coordinate data
- `viewport_width`
- `viewport_height`
- `screenshot_id`
- `screenshot_sequence`
- `result_summary`
- `error_code` / `error_message` when applicable

Store the screenshot artifact separately from event metadata where appropriate. Link the artifact to the exact action that produced it.

The browser panel should display only the newest successful screenshot by default. The action history should retain the per-action screenshot references for audit and review, subject to the privacy/retention policy.

Never log passwords, API keys, session tokens, sensitive personal data, or clipboard contents in plain text.

---

# 12. User takeover and agent resumption

The user and agent must operate the same browser session.

When the user clicks, types, scrolls, uses copy/paste, or otherwise takes control:

1. Detect the user-originated action.
2. Revoke or suspend the agent's browser-control lease.
3. Pause pending agent actions and prevent stale queued commands from executing.
4. Change the active indicator to **“You are controlling this page.”**
5. Execute the user's action in the same browser session.
6. Capture and display a fresh screenshot after the user action.
7. Record the user action in event history.
8. When the user returns control, capture the current browser state and send it to the LLM.
9. Let the LLM re-evaluate the state and create a new plan from what is actually visible.

Never blindly replay the agent's prior actions after user takeover.

---

# 13. Required acceptance tests

Do not declare this work complete until all of the following pass in the actual NP Sprout application.

## A. Screenshot refresh reliability

1. Start a real browser session and display the initial screenshot.
2. Ask the agent to navigate to a test page.
3. Confirm a new screenshot is captured, saved, delivered, and displayed.
4. Ask the agent to click a test button that changes a visible counter from 0 to 1.
5. Confirm the screenshot panel visibly changes to show 1 after that click.
6. Scroll the page and confirm a new screenshot appears after scrolling.
7. Type into a test input and confirm the new value is visible in the next screenshot.
8. Confirm every action has its own event and screenshot association.
9. Confirm no “Waiting for a screenshot” state remains stuck after a successful capture.

## B. Screenshot failure recovery

Simulate:
- Browser action failure.
- Screenshot capture failure.
- Image encoding failure.
- Persistence/upload failure.
- Event delivery failure.
- Frontend image load failure.
- Browser worker disconnect.

For each failure, confirm:
- The correct stage is identified.
- The last good screenshot remains visible.
- The status is not contradictory.
- A bounded retry/recovery path exists.
- The action history records the failure.
- The agent does not continue coordinate-based work against an unknown state.

## C. Pointer and action visibility

Verify visible and synchronized feedback for:
- Mouse movement.
- Left click.
- Right click.
- Double click.
- Drag and drop.
- Scroll.
- Type.
- Copy.
- Cut.
- Paste.
- Delete/Backspace.
- Key combinations.

The pointer must arrive at the same target coordinate used by the browser executor. Click feedback must appear only after the actual action is executed.

## D. Agent presence and color transition

- Start a task with Webster and confirm the header reads “Webster is working on this page.”
- Start a task with another agent and confirm its actual display name replaces Webster.
- Confirm the browser panel changes from neutral to that active agent's working appearance.
- Confirm the color returns to neutral when the agent stops or completes.
- Confirm user takeover changes the status and color appropriately.
- Confirm errors show an error state, not a false working state.

## E. Agent dialogue catalog

- Inspect all configured agents.
- Confirm each has at least 20 distinct role-specific progress dialogue templates.
- Confirm the correct agent-specific messages appear for the relevant actions.
- Confirm no message claims that an uncompleted action succeeded.
- Confirm no private chain-of-thought or sensitive content is exposed.

## F. Layout

- Test common desktop widths.
- Confirm the default browser/agent split is balanced and resizable.
- Confirm screenshots are not stretched.
- Confirm minimum panel sizes and responsive behavior.
- Confirm the browser panel does not become an excessively large empty placeholder.

## G. Computer-use reasoning loop

Run a real task:

“Open a website, locate the search field, search for a specified phrase, open the relevant result, and verify that the destination page loaded.”

For every action, verify this order:

`LLM decision → structured action → visible pointer/action → browser execution → wait for result → screenshot capture → persist → UI update → tool result returned to LLM → next reasoning step`.

Record the request, action, screenshot IDs, event IDs, result, and final completion status. The test must use the actual LLM tool-call loop and the real browser worker, not a mocked demonstration.

---

# 14. Required developer deliverables

Before modifying code, provide a short diagnosis of the current screenshot failure and a map of the affected frontend, backend, worker, storage, and event components.

Then implement the changes and deliver:

1. Root-cause analysis of the stuck “Waiting for a screenshot” state.
2. Screenshot lifecycle/state-machine diagram.
3. Corrected per-action screenshot loop.
4. Browser executor action registry and implementation.
5. Cursor movement and click-indicator overlay.
6. Full browser action event history.
7. Agent working banner with dynamic agent name and role.
8. Agent-specific active color/theme transition.
9. At least 20 role-specific progress messages per configured agent.
10. Balanced, resizable browser/agent panel layout.
11. User takeover and safe resumption.
12. Automated tests for screenshot updates, event synchronization, coordinate mapping, failures, and agent presence.
13. A demonstration using the existing NP Sprout UI and an actual browser session.

Do not stop after proposing the design. Implement the changes in the existing codebase, preserve existing behavior that is unrelated to this task, and report exactly what was changed and what remains incomplete.

---

# FINAL NON-NEGOTIABLE INSTRUCTION

The screenshot panel must never sit indefinitely on **“Waiting for a screenshot”** while the action history shows that the agent has been clicking or scrolling.

After every completed agent action, NP Sprout must capture a fresh screenshot of the actual browser, save and publish it, display it in the browser panel, and return it to the LLM for the next reasoning step.

The user must see the agent's real pointer movement, click/scroll/type/copy/paste/delete actions, an append-only action history, an agent-named **“[Agent] is working on this page”** indicator, and a subtle working-state color transition. The browser and agent panels must have balanced, resizable proportions.

The agent must wait for the actual browser result, inspect the new screenshot, reason about the current state, and only then choose the next action. This loop continues toward the user's intended goal, with human takeover always available.
