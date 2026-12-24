# Browser Workflows

## Workflow A — Start an interactive browser task

1. User requests a browser task in NP Sprout.
2. Existing agent orchestration creates/assigns a task ID.
3. Browser Session Manager allocates a unique Agent Browser session ID.
4. Agent Browser launches headed Chromium by default.
5. Browser opens the requested URL or `about:blank` if a setup step is required.
6. Backend runs `agent-browser stream status --json` for that session and reads its actual port/state.
7. Backend connects to that session's WebSocket stream and publishes `browser.session.ready` / `browser.stream.connected` events.
8. Browser Monitor renders the actual live viewport. UI labels the session as `AI IS WORKING` when the agent owns control.
9. AI agent receives browser tools for that session and begins its task.

## Workflow B — AI executes a browser task

1. Agent decides on a next action using NP Sprout's current LLM and the latest browser observation.
2. Agent submits a typed browser tool request to the existing orchestration layer.
3. Control Coordinator verifies session ID, active task, ownership=`agent`, permissions and queue state.
4. Task Executor serializes the action and sends it through Agent Browser.
5. Executor records `action.started` before dispatch.
6. Agent Browser returns its result. The executor checks success/error and, where appropriate, waits for a specified page condition.
7. A fresh accessibility snapshot and/or screenshot is taken when needed.
8. Event Service records `action.succeeded` or `action.failed` and the observed result.
9. Browser Monitor, AI Workspace and Activity Timeline update from the same event stream.
10. Agent plans the next action from the observed current state.

Avoid arbitrary sleeps. Prefer waits for a selector, text, URL, load milestone or app-specific condition.

## Workflow C — User takes over

1. User selects `Take control` or begins a qualifying interaction in the Browser Monitor.
2. Control Coordinator changes the session to `PAUSING_FOR_HUMAN` and stops accepting new agent mutations.
3. Any already-running browser command is allowed to reach a safe completion boundary, unless a supported cancellation mechanism can cancel it safely.
4. Once the queue is quiescent, ownership becomes `human` and the UI displays `YOU HAVE CONTROL`.
5. Browser stream remains connected. User can click, type, scroll, navigate, select text, change forms, open tabs and otherwise use the browser.
6. Every user input is attributed to the human in the shared event pipeline. Do not log sensitive typed values verbatim.
7. The AI may retain its plan, but all browser-changing calls are blocked/held until control returns.

## Workflow D — User resumes the agent

1. User selects `Resume Agent`.
2. Coordinator switches to `AGENT_RESUMING`; browser inputs from the UI are locked to prevent race conditions.
3. Capture a fresh screenshot and fresh accessibility snapshot from the actual current tab.
4. Refresh URL, tab and page state.
5. Invalidate all previous element refs/locators that are no longer guaranteed valid.
6. Add a concise structured summary of relevant human changes to the agent context, without exposing secrets.
7. Confirm the queue is ready, switch owner to `agent`, and publish `agent.resumed`.
8. Agent continues original task from current state. It must inspect whether intended work was already completed by the user before repeating an action.
9. Browser Monitor returns to `AI IS WORKING`.

## Workflow E — Stop task

1. User selects `Stop Task`, not `Take control`.
2. Coordinator blocks new actions and cancels queued task work.
3. Any in-flight action is handled according to the executor's safe cancellation rules.
4. Record `task.cancelled`; close the browser only if the user/task policy requests cleanup.
5. Do not confuse pause/takeover with task cancellation.

## Workflow F — Reconnect after stream failure

1. UI shows `RECONNECTING`; do not show stale frames as current.
2. Browser process and session manager remain alive if healthy.
3. Backend checks the session's stream status and reconnects to the existing port/server, or re-enables streaming if needed.
4. On reconnection, discard queued stale frames and render the newest frame.
5. If the browser daemon has died, mark session failed and offer a controlled recovery path. Do not silently create a new session and pretend it is the same browser state.

## Workflow G — Multiple agents / browser tasks

1. Every task gets its own session ID and stream endpoint.
2. Session-to-task mapping is explicit and enforced server-side.
3. Each session has one mutation queue and ownership lock.
4. UI subscribers only receive frames/events for authorized tasks.
5. Input messages must include task/session context and must be rejected if they do not match the active authorized session.

