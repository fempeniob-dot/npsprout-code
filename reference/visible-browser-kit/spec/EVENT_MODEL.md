# Browser Event Model — Single Source of Truth

## Purpose

Browser Monitor, AI Workspace, Activity Timeline and agent execution status must all consume one authoritative browser event service. Do not synthesize separate versions of activity in each UI component.

The event service must distinguish:

- agent narration / intent;
- requested browser action;
- action actually dispatched;
- action result confirmed by Agent Browser;
- browser observations (URL, tabs, snapshots, checkpoint screenshots);
- human input and ownership changes.

## Event envelope

Adapt to existing NP Sprout conventions, but preserve these fields:

```ts
interface BrowserEventEnvelope {
  eventId: string;            // unique, stable ID
  taskId: string;
  sessionId: string;
  sequence: number;           // monotonic within the session
  timestamp: number;          // epoch ms or repository's canonical timestamp
  actor: "agent" | "human" | "system";
  type: BrowserEventType;
  correlationId?: string;     // ties requested/started/result events together
  actionId?: string;
  status?: "requested" | "started" | "succeeded" | "failed" | "cancelled";
  url?: string;
  tabId?: string;
  summary?: string;
  data?: Record<string, unknown>;
  screenshotRef?: string;     // stored checkpoint reference, never an inline base64 blob
  error?: {
    code?: string;
    message: string;
    retryable?: boolean;
  };
}

type BrowserEventType =
  | "session.created"
  | "session.started"
  | "session.ready"
  | "session.closed"
  | "session.failed"
  | "stream.connected"
  | "stream.disconnected"
  | "stream.frame.received"
  | "browser.url_changed"
  | "browser.tabs_changed"
  | "browser.observation.created"
  | "action.requested"
  | "action.started"
  | "action.succeeded"
  | "action.failed"
  | "action.cancelled"
  | "human.takeover_requested"
  | "control.owner_changed"
  | "human.input_received"
  | "agent.pause_requested"
  | "agent.paused"
  | "agent.resume_requested"
  | "agent.reobserving"
  | "agent.resumed"
  | "task.completed"
  | "task.cancelled";
```

Do not persist every frame as a full event by default. Frames are high-volume ephemeral visual updates. Use them to render the monitor; record stream health and screenshot checkpoints separately. If a frame event is useful to downstream UI, publish a lightweight metadata event, not the whole base64 image.

## Event lifecycle example

```text
action.requested (agent, actionId=abc)
action.started   (agent, actionId=abc)
action.succeeded (agent, actionId=abc, observed result)
browser.observation.created (system, checkpoint)
```

For failure, emit `action.failed`, including a redacted error. Never emit a success event just because the WebSocket send returned.

## UI projections

- Browser Monitor subscribes to frames and session/stream/control events.
- AI Workspace subscribes to the same action events and agent state events; LLM narration remains a separate message type.
- Activity Timeline subscribes to persisted confirmed action and ownership events.
- All screens use identical event IDs, timestamps, actor labels and task/session identifiers.

## Idempotency and ordering

- Generate a correlation ID for every action request.
- Preserve monotonic sequence ordering per session.
- Deduplicate retries by event ID / action ID.
- Do not reorder human input relative to agent actions.
- On reconnect, reconcile from the persisted event store rather than trusting that transient stream messages were all received.

## Privacy

Never place raw passwords, tokens, session cookies or sensitive form inputs in event `data`, summaries, console messages or LLM context. Redact values at the input/event boundary. Store only what is required for product functionality and debugging under the existing retention rules.

