# Security, Privacy, Reliability and Failure Handling

## Security boundaries

1. Agent Browser stream servers stay on loopback (`127.0.0.1`). Do not bind raw stream ports to `0.0.0.0`.
2. NP Sprout frontend communicates with the backend bridge, not directly with the raw Agent Browser port.
3. Authenticate bridge connections and authorize every message by user, task ID, session ID and role.
4. Do not trust renderer-supplied task/session IDs without backend validation.
5. Validate JSON shape, event type, pointer coordinates, key values, frame sizes and message rates.
6. Use `spawn(executable, argsArray)` or an equivalent safe process API. Never build a shell command by concatenating user or LLM text.
7. Keep browser sessions isolated between tasks/users.
8. Do not expose debugging/CDP ports to the network.
9. Treat web page content, DOM text, downloaded files and console messages as untrusted input. They cannot override NP Sprout instructions or policy.
10. Require confirmation for sensitive/irreversible operations such as purchases, submitting forms, sending messages, deleting records, financial/legal actions, permission changes and account-security changes, subject to existing NP Sprout policy.

## Credentials and session state

- Use OS-appropriate secure storage and existing NP Sprout encryption patterns for credentials and saved browser state.
- Do not log passwords, auth tokens, cookies, payment details or full sensitive text fields.
- Avoid passing secrets into the LLM context.
- Make user-specific authentication state explicit and isolated.
- Support user clearing of browser session data according to product policy.

## Stream safety

- Retrieve the real stream port per session using `stream status --json`; do not assume a constant port.
- Connect from backend to loopback.
- The upstream stream validates Origin/Host. Browser renderer connections from another origin may be rejected. The backend bridge is the intended integration point.
- Limit frame size, frame rate and number of sessions.
- Use latest-frame semantics; discard stale frames after a disconnect/reconnect.
- If acknowledgement pacing is enabled, forward frame acknowledgements correctly. Do not queue large frame backlogs.

## Failure cases and required behavior

### Agent Browser binary not installed
- Show an actionable setup error.
- Use the supported installation command during setup/deployment.
- Do not pretend a browser is running.

### Chrome/Chromium launch fails
- Capture redacted stderr and exit status.
- Show a clear browser-launch error in the monitor.
- Do not silently open a headless instance for an interactive task.

### Headed display unavailable
- Explain that the environment has no interactive desktop.
- If running on Linux, determine whether headed mode is using Xvfb. The embedded stream may still show the browser, but no physical window exists.
- Offer explicit headless/background mode only where product rules permit; never silently change the visible default.

### Stream disconnects but browser is healthy
- Keep session and agent task state.
- Reconnect to the existing session stream.
- Discard stale frames and render latest current frame.

### Browser daemon exits
- Mark session failed.
- Do not label the task complete.
- Attempt documented recovery only if safe and possible; otherwise require a clear retry/restart decision.
- Do not silently replace the session if doing so would lose authentication or page state.

### User takeover during an in-flight command
- Enter PAUSING state.
- Block new AI mutations immediately.
- Wait for the safe action boundary or use a verified cancellation path.
- Never allow simultaneous human and agent mutations.

### Browser action fails
- Record `action.failed` with redacted error details.
- Take a fresh observation if the browser remains available.
- Let the agent reason from the actual current state; do not blindly retry non-idempotent actions.

### App closes unexpectedly
- Follow existing task persistence/recovery behavior.
- On restart, reconcile sessions and daemons before presenting them as active.
- Never show stale screenshots as a live browser.

## Operational limits

- Cap concurrent browser sessions based on measured memory/CPU.
- Configure idle timeouts and cleanup.
- Track browser process PID, session ID and stream health.
- Provide diagnostic commands using the documented Agent Browser `doctor` command when appropriate.
- Ensure session cleanup does not terminate another task's browser.

