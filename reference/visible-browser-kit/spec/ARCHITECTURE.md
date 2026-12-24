# Architecture — NP Sprout Visible Browser Integration

## Goal

Make Agent Browser the execution engine for a live browser that both NP Sprout's AI agents and the user can operate. The browser is visible (headed) by default for interactive tasks and its same session is streamed into the existing Browser Monitor.

## High-level components

```text
NP Sprout UI
  ├─ Browser Monitor (live viewport + controls)
  ├─ AI Workspace (agent intent + confirmed action status)
  └─ Activity Timeline (verified event history)
            │
            │ authenticated IPC / application WebSocket
            ▼
NP Sprout backend
  ├─ Browser Session Manager
  ├─ Agent Browser Process Adapter
  ├─ Browser Stream Bridge ───────────┐
  ├─ Browser Input Controller        │ per-session localhost WS
  ├─ Browser Control Coordinator     │
  ├─ Browser Task Executor           │
  └─ Shared Browser Event Service    │
            │                        │
            ▼                        ▼
  Agent Browser daemon/session   Agent Browser stream server
            │                        │
            └────── headed Chromium ──┘
```

Names are logical responsibilities. Reuse existing NP Sprout services/components instead of duplicating them.

## Process/session lifecycle

1. A browser task is created with a unique task ID and session ID.
2. The backend starts Agent Browser with that session ID and headed mode.
3. Use documented CLI commands, preferably JSON output, and keep the daemon persistent across multiple browser operations.
4. Query `stream status --json` to retrieve that session's actual stream port. Do not guess or hard-code the port; Agent Browser uses an OS-assigned port unless explicitly configured.
5. The backend connects to the stream over loopback and relays only authorized frames/events to the correct NP Sprout task subscribers.
6. The frontend renders the latest frame and sends user input to the NP Sprout backend bridge.
7. The backend validates ownership, coordinates and message shape before relaying input to Agent Browser.
8. On task completion/cancel or policy-driven cleanup, close the session and release process/stream resources.

## Why a backend bridge is mandatory

Agent Browser's stream server checks browser `Origin` and `Host` values. A renderer hosted on a different origin/port can receive a 403 if it connects directly. The backend should act as a server-side WebSocket client (which does not send a browser Origin header by default), then forward frames and input through NP Sprout's authenticated transport. Keep the upstream port loopback-only.

## Visible/headed behavior

- Default interactive launch: headed Chromium (`--headed` or supported `headed: true` config).
- The real OS browser window and Browser Monitor must show/control the same session.
- Do not run a second browser for the monitor.
- The embedded preview works by streaming the viewport, not by screen-scraping another desktop window.
- On Windows, verify the actual interactive desktop behavior. Upstream documentation notes headed sessions use the interactive desktop; headless sessions on Windows use a private desktop.
- On a displayless Linux host, Agent Browser can use Xvfb for headed mode. In that environment, the user may only be able to see the in-app stream, not a physical display window. Communicate this limitation clearly.

## Browser automation vs visual control

Use semantic browser operations as the primary AI path:

- accessibility snapshot;
- element references/roles/labels;
- click/fill/type/press;
- explicit waits and post-action observation.

Use visual screenshots and coordinate input where the page interaction is inherently visual or the user is directly controlling it. Do not force all AI operations through coordinates.

## LLM boundary

Keep NP Sprout's existing LLM provider and task planner. Agent Browser supplies browser capabilities only. Do not add an Abacus LLM API integration or change model routing as part of this task.

## Concurrency model

- Separate browser session per task.
- Separate serialized browser mutation queue per session.
- Exactly one active input owner per session: agent or human.
- Multiple task planners may run in parallel; actions within one browser session may not.
- Frame fan-out may have multiple authorized read-only subscribers, but user input is routed through the coordinator and cannot bypass ownership.

