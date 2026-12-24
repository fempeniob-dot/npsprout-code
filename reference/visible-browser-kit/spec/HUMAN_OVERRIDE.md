# Human Override and Control Ownership

## Required state machine

```text
AGENT_WORKING
   │ user requests control / pointer-down in monitor
   ▼
PAUSING_FOR_HUMAN
   │ in-flight action reaches safe boundary; mutation queue is quiescent
   ▼
HUMAN_CONTROL
   │ user selects Resume Agent
   ▼
AGENT_RESUMING
   │ fresh screenshot + fresh accessibility snapshot + state reconciliation
   ▼
AGENT_WORKING
```

A separate `STOPPING` / `CANCELLED` path must exist. Stop is not the same as pause.

## State invariants

1. Only one owner can issue browser mutations in one session.
2. The browser process and stream remain alive during takeover.
3. While `PAUSING_FOR_HUMAN`, no new AI mutation is dispatched.
4. While `HUMAN_CONTROL`, all AI mutation requests are rejected or held in the task queue.
5. While `AGENT_RESUMING`, neither AI nor human mutation input is accepted until the fresh state snapshot is complete (except a separate emergency stop control).
6. A session cannot transition to `AGENT_WORKING` until current page state has been observed.
7. All ownership transitions are recorded as authoritative events.
8. Human input cannot be silently attributed to the agent; agent actions cannot be attributed to the human.

## Input-trigger behavior

Provide an explicit `Take control` button. Also support direct interaction with the monitor as an implicit takeover:

- On pointer-down or keyboard focus/input intent, request ownership transfer first.
- Prevent the first mutating input from racing a still-running AI action.
- Buffer the intended initial user input only if the implementation can preserve its order safely; otherwise ask the user to retry once the badge changes to `YOU HAVE CONTROL`.
- Hovering the monitor alone should not transfer ownership.
- Clicking non-control UI around the monitor should not take browser ownership.

## Safe pause boundary

Agent Browser commands are often short, but some can navigate, submit or wait. Use a per-session serialized command queue and a control token/lease:

- A command captures the current ownership token before dispatch.
- The coordinator does not grant human ownership while an action can still mutate the page, unless a safe cancellation is confirmed.
- After completion, verify the token is still valid before allowing the next queued AI action.
- A pause request invalidates future AI action dispatch immediately.
- Never rely on a UI-only boolean. The backend is authoritative.

## Resume reconciliation

At resume:

- obtain current URL/tab state;
- capture a fresh screenshot;
- take a fresh accessibility snapshot;
- re-read relevant page text or selected controls when needed;
- invalidate stale element refs;
- compare current state with the task's expected state;
- identify user-completed work and avoid duplicate submissions;
- give the agent a concise and factual state update.

Do not infer hidden values such as passwords or payment details from screenshots. Do not add them to the LLM context.

## User interface

At minimum, display:

- `AI IS WORKING`;
- `PAUSING FOR YOU`;
- `YOU HAVE CONTROL`;
- `AGENT IS RESUMING`;
- `BROWSER DISCONNECTED`;
- buttons `Take control`, `Resume agent`, `Stop task`.

Controls must be accessible and must reflect backend-confirmed state, not optimistic frontend state alone.

