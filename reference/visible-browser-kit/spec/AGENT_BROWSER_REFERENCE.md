# Agent Browser — Verified Integration Reference

This file records the upstream interface facts to guide implementation. Abacus must still verify the installed package/version and current upstream docs before coding.

## Upstream project

- Repository: https://github.com/vercel-labs/agent-browser
- README: https://github.com/vercel-labs/agent-browser/blob/main/README.md
- Streaming docs: https://github.com/vercel-labs/agent-browser/blob/main/docs/content/docs/streaming.mdx
- Command reference: https://github.com/vercel-labs/agent-browser/blob/main/skill-data/core/references/commands.md
- Quick start: https://github.com/vercel-labs/agent-browser/blob/main/docs/content/docs/quick-start.mdx

## Install and first launch

The upstream README documents:

```bash
npm install -g agent-browser
agent-browser install
```

For a project-local dependency, follow the current repository installation instructions and use the local package executable. Linux may require:

```bash
agent-browser install --with-deps
```

Basic command pattern:

```bash
agent-browser open https://example.com
agent-browser snapshot -i
agent-browser click @e1
agent-browser get url
```

For this NP Sprout integration, run interactive tasks in headed mode. The current upstream command reference documents the global option:

```bash
agent-browser --headed open https://example.com
```

The upstream reference also documents `headed` as a supported option in the auto-discovered `agent-browser.json` config. Confirm configuration loading/precedence for the installed version.

## Session isolation

The README documents that each `--session` gets its own daemon and browser. Use a unique session name per NP Sprout browser task, for example:

```bash
agent-browser --session npsprout-task-<unique-id> --headed open https://example.com
```

Do not use literal example IDs in production. Generate collision-resistant IDs and map them to authenticated NP Sprout task IDs.

## Stream startup and port discovery

The current streaming documentation says every session automatically starts a WebSocket stream server on an OS-assigned port. Query status rather than assuming a port:

```bash
agent-browser --session <session-id> stream status --json
```

If necessary, streaming can be managed with:

```bash
agent-browser --session <session-id> stream enable
agent-browser --session <session-id> stream disable
```

Example status response:

```json
{
  "enabled": true,
  "port": 9223,
  "connected": true,
  "screencasting": true
}
```

The port above is illustrative. Use the actual returned port. Stream quality/size can be configured per daemon using the documented environment variables:

- `AGENT_BROWSER_STREAM_QUALITY` (0–100)
- `AGENT_BROWSER_STREAM_MAX_WIDTH`
- `AGENT_BROWSER_STREAM_MAX_HEIGHT`
- `AGENT_BROWSER_STREAM_PORT` (optional pinned port; dynamic port is preferred for isolation)

## WebSocket protocol overview

Backend connects to `ws://127.0.0.1:<actual-port>`.

A frame resembles:

```json
{
  "type": "frame",
  "seq": 41,
  "data": "<base64-encoded-jpeg>",
  "metadata": {
    "deviceWidth": 1280,
    "deviceHeight": 720,
    "pageScaleFactor": 1,
    "offsetTop": 0,
    "scrollOffsetX": 0,
    "scrollOffsetY": 0,
    "timestamp": 1785038682238
  }
}
```

Relevant messages from the server include:

- `frame`: base64 image + frame metadata;
- `url`: active main-frame URL update;
- `status`: connection, screencast and viewport status;
- `tabs`: tab information;
- `console`: console output (treat as live diagnostic feed, not a durable audit log).

The current docs note that `metadata.deviceWidth` and `metadata.deviceHeight` are the correct page dimensions for pointer-coordinate mapping. Do not substitute `status.viewportWidth` / `status.viewportHeight`.

## Frame pacing

Client may send:

```json
{"type":"config","maxFps":12}
```

For acknowledgement pacing:

```json
{"type":"config","pacing":"ack"}
```

A frame has a `seq`. After the viewer has actually rendered/consumed it, acknowledge:

```json
{"type":"ack","seq":41}
```

The current docs also support setting pacing on connection URL so it applies to the first frame:

```text
ws://127.0.0.1:<port>/?pacing=ack&maxFps=12
```

Ack pacing keeps at most one frame in flight and prevents a slow client from accumulating stale frames. Consider latency trade-offs. If a proxy is used, forward renderer acknowledgements; acknowledgements sent merely on receipt can cause another hop to queue frames.

## Input messages

### Mouse click

```json
{
  "type": "input_mouse",
  "eventType": "mousePressed",
  "x": 100,
  "y": 200,
  "button": "left",
  "clickCount": 1
}
```

Release:

```json
{
  "type": "input_mouse",
  "eventType": "mouseReleased",
  "x": 100,
  "y": 200,
  "button": "left"
}
```

Move:

```json
{
  "type": "input_mouse",
  "eventType": "mouseMoved",
  "x": 150,
  "y": 250
}
```

Wheel:

```json
{
  "type": "input_mouse",
  "eventType": "mouseWheel",
  "x": 100,
  "y": 200,
  "deltaX": 0,
  "deltaY": 100
}
```

### Keyboard

```json
{"type":"input_keyboard","eventType":"keyDown","key":"Enter","code":"Enter"}
{"type":"input_keyboard","eventType":"keyUp","key":"Enter","code":"Enter"}
{"type":"input_keyboard","eventType":"char","text":"a"}
```

Modifiers use a bitmask documented upstream: 1=Alt, 2=Ctrl, 4=Meta, 8=Shift.

### Touch

```json
{
  "type": "input_touch",
  "eventType": "touchStart",
  "touchPoints": [{"x":100,"y":200}]
}
```

Verify all message types and input event semantics against the installed version. Keep event ordering correct (e.g. press/move/release).

## Origin restriction and bridge decision

The upstream streaming docs state that the stream checks the WebSocket upgrade `Origin` and `Host`; a browser renderer on a different origin/port can be rejected. The server itself listens on loopback. Server-side WebSocket clients that do not send an Origin header are not restricted in the same way.

Therefore the expected design is:

```text
NP Sprout UI <-> authenticated NP Sprout backend bridge <-> Agent Browser localhost stream
```

Do not expose the raw Agent Browser stream port to external clients.

## CLI command coverage

The current command reference includes navigation (`open`, `goto`, `navigate`, `back`, `forward`, `reload`), interactions (`click`, `dblclick`, `hover`, `focus`, `check`, `uncheck`, `drag`, `scroll`, `tap`), capture (`screenshot`), inspection (`snapshot`, `get`, `console`, `errors`) and state management (`state save`, `state load`, etc.). Use only commands documented by the exact installed version.

## Cautions

- The programmatic TypeScript API may evolve. Verify package exports and types before relying on it.
- The CLI and stream protocol are the documented stable integration baseline for this package.
- Upstream frame delivery is a live preview channel, not a permanent activity log. NP Sprout must persist its own verified execution events.
- Do not claim latency/FPS or speed numbers without measuring the integrated app on the target machine.

