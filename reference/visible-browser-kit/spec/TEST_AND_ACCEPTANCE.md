# Implementation Plan, Test Matrix and Acceptance Criteria

## Build phases

### Phase 1 — Repository discovery and visible browser launch

- [ ] Inspect actual project architecture and report the discovered frameworks/runtime.
- [ ] Identify existing browser monitor, agent tool layer, screenshots, events and timeline.
- [ ] Add Agent Browser using the repo's package manager and lockfile.
- [ ] Install Chrome for Testing using documented Agent Browser setup.
- [ ] Launch a persistent headed Chromium session on the actual target OS.
- [ ] Verify the visible browser window is visible on a supported desktop.
- [ ] Run `stream status --json` and obtain the actual per-session port.

### Phase 2 — Live preview

- [ ] Backend connects to the per-session WebSocket stream.
- [ ] Frames reach NP Sprout using authenticated app transport.
- [ ] Existing Browser Monitor displays frames from the same browser session.
- [ ] Current URL/status/tab messages are reflected in the UI.
- [ ] Stream reconnect does not create a second browser.
- [ ] No raw stream port is exposed to remote clients.

### Phase 3 — Interactive human control

- [ ] Mouse move, click, release and wheel events affect the actual browser.
- [ ] Keyboard events and text entry affect the actual browser.
- [ ] Dragging works through ordered pointer events.
- [ ] Coordinate mapping works at different monitor sizes and aspect ratios.
- [ ] Input is gated by backend ownership.
- [ ] User takeover pauses agent actions at a safe boundary.
- [ ] Browser stays open and visible during takeover.
- [ ] User can resume the same task and same browser session.

### Phase 4 — AI execution and resumption

- [ ] Existing AI agent can open/navigate and use semantic accessibility refs.
- [ ] AI tool results include real success/failure and observations.
- [ ] Agent does not mutate browser while human owns it.
- [ ] On resume, fresh screenshot/snapshot is taken.
- [ ] Old element refs are invalidated/revalidated.
- [ ] Original task continues without restarting the browser.
- [ ] Agent checks for user-completed work before repeating an action.

### Phase 5 — Common event pipeline and multiple sessions

- [ ] Browser Monitor, AI Workspace and Activity Timeline consume shared events.
- [ ] Event IDs, actor labels, timestamps and outcomes match across views.
- [ ] Failed or merely requested actions are not shown as completed.
- [ ] Separate tasks use separate browser sessions.
- [ ] Cross-session frame/input routing is blocked.
- [ ] Queue/lock prevents concurrent AI and human mutation in one session.

### Phase 6 — Security, packaging and docs

- [ ] Stream endpoints remain loopback-only.
- [ ] Bridge is authenticated and task/session-scoped.
- [ ] Sensitive inputs and cookies are not logged.
- [ ] Installation/startup instructions are added.
- [ ] Windows packaging/runtime is verified if Windows is a supported target.
- [ ] Linux displayless behavior is documented and tested where supported.
- [ ] Regression suite passes.

## Mandatory end-to-end acceptance scenarios

### A. Visible browser startup

1. Start NP Sprout on a desktop environment.
2. Ask the agent to open a public test site such as `https://example.com`.
3. Verify a real headed Chromium window opens visibly.
4. Verify Browser Monitor shows the exact same page/session.
5. Verify URL shown in NP Sprout is correct.

Pass condition: no headless-only browser and no separate fake preview browser.

### B. Human mouse and keyboard control

1. While the browser is shown in the monitor, take control.
2. Click a visible link or test button.
3. Type into a safe public/test input.
4. Scroll the page.
5. Confirm the actual headed browser window changes accordingly.

Pass condition: the embedded monitor controls the same live session.

### C. AI browser actions

1. Resume agent.
2. Ask it to navigate to a test page and click a labeled control using accessibility refs.
3. Confirm the action occurs in the same visible browser.
4. Confirm the monitor and event timeline update.

Pass condition: AI action is confirmed by the browser before success is shown.

### D. Mid-task takeover and resume

1. Start a multi-step task.
2. Take control between steps.
3. Navigate to another test page or change a field.
4. Resume the agent.
5. Verify it observes the new URL/page state and continues the original goal without reopening the browser.

Pass condition: browser PID/session remains the same (unless an explicitly documented browser crash occurred); no stale-ref action is executed.

### E. Concurrent session isolation

1. Start two independent browser tasks.
2. Confirm separate sessions/windows/streams.
3. Control task A and verify task B does not receive input or events.
4. Confirm each monitor renders only its own session.

Pass condition: zero cross-session input/frame leakage.

### F. Event truthfulness

1. Cause a successful click and a deliberate failed selector action.
2. Verify successful action is recorded as succeeded and failed action as failed.
3. Verify all UI areas show matching event IDs, actors and outcomes.
4. Verify LLM narration alone does not create a completed timeline item.

Pass condition: no fabricated action or completion state.

### G. Stream recovery

1. Disconnect the UI stream while keeping the browser alive.
2. Reconnect.
3. Verify latest frame is displayed, not a long stale queue.
4. Verify browser session and agent task remain intact.

Pass condition: reconnect without duplicate browser launch.

## Regression tests

- Existing NP Sprout agent tasks still run.
- Existing LLM provider/configuration is unchanged.
- Other app navigation and UI panels still work.
- Browser Monitor does not capture clicks intended for its own control buttons as webpage clicks.
- Stop Task cancels; Take Control pauses.
- Browser cleanup releases only the requested session's process/resources.

## Required test report format

For each test, report:

| Test | Result | Environment | Evidence / notes |
|---|---|---|---|
| Visible browser startup | Pass/Fail/Blocked | OS/runtime | Window + stream verification |
| Remote mouse/keyboard | Pass/Fail/Blocked | OS/runtime | Actual page interaction |
| AI semantic action | Pass/Fail/Blocked | OS/runtime | Agent Browser result |
| Human takeover/resume | Pass/Fail/Blocked | OS/runtime | Session continuity + new snapshot |
| Session isolation | Pass/Fail/Blocked | OS/runtime | Task/session routing |
| Event consistency | Pass/Fail/Blocked | OS/runtime | Shared event IDs |
| Stream recovery | Pass/Fail/Blocked | OS/runtime | Reconnect behavior |

Do not mark a test Pass if it was not run. Mark unavailable environments as Blocked and explain exactly why.

