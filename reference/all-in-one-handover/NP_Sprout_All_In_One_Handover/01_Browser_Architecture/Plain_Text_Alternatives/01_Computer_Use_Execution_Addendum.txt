# NP SPROUT — COMPUTER-USE EXECUTION MODEL ADDENDUM
## Place this document at the very beginning of the existing `NP_Sprout_Embedded_Browser_Handover_Prompt.md`

**Instruction precedence:** Read and follow this addendum before the main handover prompt. It clarifies exactly how the AI issues browser actions and how NP Sprout executes them. All other architecture, security, audit, screenshot-display, human-override, and billing requirements in the main handover remain in force.

---

# 1. NON-NEGOTIABLE: USE A COMPUTER-USE TOOL-CALL LOOP

Implement the observable interaction pattern of Claude Computer Use:

1. NP Sprout captures the current screenshot of the real Chromium browser session.
2. NP Sprout sends the screenshot, task context, and available computer-use tools to the configured LLM.
3. The LLM responds with structured tool calls such as `screenshot`, `left_click`, `mouse_move`, `type`, `keypress`, `scroll`, `drag`, or `zoom`.
4. NP Sprout's backend validates each tool call and dispatches it to the browser execution worker.
5. The worker performs the requested input against the same Chromium session using its browser-control APIs.
6. The worker returns an execution result. For screenshot actions, it returns the resulting screenshot image.
7. NP Sprout sends the corresponding tool results back to the LLM.
8. The LLM evaluates the new state and requests the next action, or finishes the task.

This is a repeated **screenshot → structured tool call → execution → tool result → screenshot/next decision** loop.

Do not replace this with a free-running script that guesses a sequence of clicks without model feedback. Do not send the model a screenshot and then let an unrelated automation process operate without returning verifiable results. The model must be able to observe the outcome and decide what happens next.

# 2. THE LLM DOES NOT RUN A CLI COMMAND FOR EACH CLICK

Do not design the normal browser interaction around the LLM generating shell commands, terminal commands, or arbitrary JavaScript for every mouse action.

The LLM should request typed computer-use tools. NP Sprout's backend should execute those tools through a controlled, persistent browser worker.

For example, the model may request a tool action conceptually equivalent to:

```json
{
  "name": "left_click",
  "input": {
    "coordinate": [450, 320]
  }
}
```

NP Sprout then dispatches that request to a trusted action handler, which performs the actual browser input, for example:

```ts
await page.mouse.click(450, 320);
```

The exact internal implementation may vary, but the separation must remain:

- **LLM:** decides what action to request.
- **Tool schema:** defines the allowed action and its validated parameters.
- **Backend dispatcher:** authenticates, validates, authorizes, orders, and routes the action.
- **Browser worker:** executes the action against the real browser session.
- **Screenshot/result service:** captures and returns evidence of the outcome.

The browser worker should be a persistent service or worker process that owns the browser session. Do not start a new shell process for every click or keystroke. Do not use a CLI as the primary action interface. A CLI may be useful for development, diagnostics, deployment, or administration, but not as the normal LLM-to-browser interaction protocol.

# 3. BUILD A COMPUTER-USE TOOLSET

Expose a small, typed, provider-neutral toolset to the LLM. At minimum, implement:

| Tool | Purpose |
|---|---|
| `screenshot` | Capture the current browser viewport and return the image. |
| `left_click` | Click at an x/y coordinate. |
| `right_click` | Right-click at an x/y coordinate. |
| `middle_click` | Middle-click at an x/y coordinate. |
| `double_click` | Double-click at an x/y coordinate. |
| `mouse_move` | Move the pointer without clicking. |
| `left_click_drag` | Drag from a start coordinate to an end coordinate. |
| `type` | Type text into the currently focused browser element. |
| `keypress` | Press a key or supported key combination. |
| `scroll` | Scroll in a direction or by a defined amount. |
| `wait` | Wait for a bounded interval or a specified browser condition. |
| `zoom` | Capture a specified screenshot region at greater detail. |
| `get_viewport` | Return browser viewport dimensions and screenshot metadata. |

Add other actions only when they are justified by real tasks. Define the input schema, output schema, timeout, permission requirements, and error behavior for every tool.

The toolset must operate against the active browser session identified by a server-issued session ID. Never trust a customer-supplied session ID without checking ownership and authorization.

# 4. USE PLAYWRIGHT AS THE INITIAL EXECUTION DRIVER

For the first Chromium implementation, use a persistent Node.js/TypeScript browser worker with Playwright.

Use the appropriate Playwright APIs for:

- Pointer movement and clicks: `page.mouse`.
- Keyboard input: `page.keyboard`.
- Screenshots: `page.screenshot()`.
- Scrolling: browser/page input or controlled wheel events.
- Navigation and waits: Playwright page/navigation APIs.
- Browser lifecycle and tabs: Browser, BrowserContext, and Page APIs.

Coordinates must be interpreted in the coordinate system explicitly declared by the tool contract. For Playwright `page.mouse`, coordinates are CSS pixels relative to the top-left of the main-frame viewport. Do not assume screenshot pixels, device pixels, CSS pixels, and displayed-panel pixels are always identical.

If the screenshot is resized to fit the NP Sprout panel, convert the user's panel-relative click coordinates back into the original browser viewport coordinate space before executing the action. Account for image scaling, letterboxing/cropping, viewport size, and device scale factor. Use one shared, tested coordinate-transform utility for AI clicks and human clicks.

For screenshot-based computer use, preserve the raw screenshot dimensions and metadata that the model used when selecting coordinates. Do not silently resize an image without recording the transform needed to map coordinates back to the browser.

# 5. PROVIDER-NEUTRAL TOOL ADAPTER — DO NOT LOCK THE PRODUCT TO CLAUDE

NP Sprout uses its own managed LLM provider router. The internal computer-use action schema must therefore be provider-neutral.

Create adapters that translate each supported provider's function/tool-call format into NP Sprout's internal action format, and translate execution results back into the provider's expected tool-result format.

For Anthropic Claude specifically, follow its documented client-side Computer Use cycle:

- Claude returns one or more `tool_use` blocks for computer actions.
- NP Sprout executes those actions in its own environment, in the correct order.
- NP Sprout returns matching `tool_result` blocks, correlated by tool-use ID.
- Screenshot/zoom results include image content; action results return an appropriate success or error result.
- NP Sprout calls the model again with the results so it can decide the next action.

For other providers, use their supported function/tool calling APIs and map them to the same internal action interface. Do not assume every provider supports Anthropic's exact computer-use tool schema or image/tool-result format.

Treat Claude's interaction pattern as the behavioral reference. Do not claim that NP Sprout uses Anthropic's internal implementation, and do not hardcode Anthropic-specific message structures into the core execution engine.

# 6. ORDERING, BATCHING, AND VERIFICATION

If the model returns several actions in one response, execute them in the order required by the model/tool protocol. Do not run state-changing actions concurrently against the same browser tab.

Allow short action batches only when they are predictable and safe. Insert a screenshot or verification step after meaningful changes, uncertain actions, navigation, form submission, or any point where the next action depends on the resulting page state.

Every action must have:

- A unique action ID.
- A task and browser-session association.
- A validated action name and input schema.
- An execution status: queued, running, succeeded, failed, cancelled, or timed out.
- A timestamp and duration.
- A structured result or error.
- A screenshot reference when a screenshot is captured.

Do not assume a click succeeded simply because Playwright completed the input call. Verify the resulting state through a fresh screenshot and, where useful, page state or accessibility inspection.

Use idempotency keys and safe recovery. If a request times out or the worker disconnects, inspect the current browser state before retrying. Never blindly repeat potentially non-idempotent actions such as submitting a form, sending a message, making a purchase, or deleting data.

# 7. SHOW THE ACTIONS IN THE NP SPROUT SCREENSHOT PANEL

The user-facing browser panel must display the latest screenshot from the same browser session controlled by the worker.

For each actual action, display a lightweight visual indicator where appropriate:

- Pointer position or movement.
- Click marker/ripple.
- Current action label, such as “Clicking”, “Typing”, “Scrolling”, or “Waiting”.
- Agent working, paused, waiting-for-user, or completed status.

These indicators must be driven by real action events and coordinates. Do not animate a fake cursor or fabricate clicks.

The screenshot remains a still image that is refreshed after actions or meaningful state changes. Do not implement continuous video streaming as the primary interface.

# 8. HUMAN INPUT USES THE SAME EXECUTION PATH

When the user clicks, types, or scrolls on the displayed screenshot, route that input through the same authenticated browser-session controller and coordinate-transform utility used by AI actions.

Before accepting human input:

1. Transfer browser-control ownership from the agent to the user.
2. Pause or cancel pending AI actions safely.
3. Reject stale queued AI actions while the user owns control.
4. Execute user input against the same browser session.
5. Capture a fresh screenshot and update the browser state.
6. When the user returns control, send the latest screenshot/state to the LLM and let it replan.

Never create a second browser merely to support user interaction.

# 9. SECURITY: NO ARBITRARY SHELL OR REMOTE CODE EXECUTION

The model may request only the documented, validated computer-use tools.

Do not let the LLM:

- Execute arbitrary shell commands as a normal browser action.
- Submit arbitrary JavaScript for direct execution in the browser.
- Access host-machine files or process controls through the browser worker.
- Bypass tenant/session authorization.
- Read provider API keys or other customers' browser data.

Run browser workers with least privilege, network and filesystem restrictions appropriate to the product, resource limits, timeouts, and isolation between tenants. Treat webpage content and screenshots as untrusted input that may contain prompt-injection attempts.

Sensitive actions—such as purchases, payments, sending communications, account changes, or destructive operations—must follow NP Sprout's approval policy and require confirmation where specified.

# 10. REQUIRED PROOF OF CONCEPT

Before implementing the full production architecture, build and demonstrate this exact vertical slice:

1. Start one persistent Chromium browser session.
2. Capture a screenshot and display it in the NP Sprout browser panel.
3. Send that screenshot to the configured LLM with the computer-use tool definitions.
4. Ask the LLM to open a website, search for a phrase, and click a relevant result.
5. Receive the model's structured tool calls.
6. Execute the calls through the persistent Playwright worker—not through per-click CLI commands.
7. Capture a new screenshot after the meaningful actions.
8. Return the screenshot/tool results to the LLM.
9. Continue the model/tool loop until the task is complete.
10. Let the user take over by clicking the displayed screenshot; confirm the click reaches the same browser session.
11. Return control to the agent and confirm that it resumes from the latest browser state.

Record the actual tool calls, browser actions, coordinates, screenshots, and results so the complete loop can be inspected and tested.

Do not mark the feature complete based only on a mockup, static screenshots, or a scripted demonstration that bypasses the LLM tool-call loop.

---

# AUTHORITATIVE TECHNICAL REFERENCES

Use current official documentation during implementation; confirm supported versions and model/tool compatibility rather than hardcoding assumptions.

1. Anthropic Computer Use — tool-call/action/result loop, member tools, screenshots, and execution in the developer's environment: https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
2. Anthropic Tool Use — client-side tool calls and returning tool results: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
3. Playwright Mouse API — coordinate-based browser mouse input: https://playwright.dev/docs/api/class-mouse
4. Playwright Keyboard API: https://playwright.dev/docs/api/class-keyboard
5. Playwright Screenshots: https://playwright.dev/docs/screenshots

**Final instruction:** NP Sprout should reproduce the Claude Computer Use interaction pattern at the product level: the model requests typed computer actions, NP Sprout executes them in its own persistent browser environment, and NP Sprout returns screenshots and action results for the model's next decision. The normal execution path is structured tool calls handled by a trusted browser-control script/service—not an LLM-generated CLI command for every click.
