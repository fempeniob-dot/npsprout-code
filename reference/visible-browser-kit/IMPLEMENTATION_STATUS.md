# Visible browser kit — partial implementation

> SUPERSEDED IMPLEMENTATION NOTES: The sections below record the earlier headed-kit assessment. The current requested scope is screenshot-based computer use plus complementary browser-native automation, NOT video. See `SCREENSHOT_HANDOVER.md`, especially Current implementation and acceptance, for current architecture and results. In particular, the old 500ms capture loop and unversioned CDP descriptions below are historical, not the current input/capture implementation. Final workspace launch acceptance is blocked by two HTTP 503 responses; no beta deployment was performed.

## Runtime assessment

NP Sprout is a hosted web application, not a desktop application. Its signed-in work areas run in per-agent same-origin execution frames owned by `components/ai-team/interface-control.tsx`. `lib/browser-vision/runtime.ts` executes approved in-app tasks. External browsing currently uses lazy-loaded Playwright and a headless Chromium distribution in `lib/browser-vision/remote-browser.ts`; `next.config.user.json` traces those dependencies. The existing monitor consumes the existing live-feed and execution activity system.

The uploaded Agent Browser source identifies itself as version 0.45.1. Its documented interface requires a native CLI, Chrome for Testing, persistent session daemons, and per-session loopback WebSocket streams. The application has no configured dedicated browser-worker endpoint. The current packaging does not provision a desktop display runtime. A development desktop is not a persistent production browser service. Headed browser launch has NOT been attempted, installed, verified, or replaced with a headless fallback for this kit.

## Implemented independent behavior

- Existing in-app member takeover now automatically requests `reassess` after 15 seconds without work-area interaction.
- A session-local timer is armed by the execution frame's member-pause activity. Further input resets it. Held pointer buttons/keys and an unfocused/hidden document suspend it.
- Explicit Pause/Keep paused, Stop, completion, questions, and provider cleanup cancel automatic resumption.
- The existing resume path performs a fresh DOM inspection and supplies the existing instruction to preserve member edits. A new takeover during inspection cannot be cleared by the older resume; the stale indexed action remains discarded.
- The monitor explains automatic resume and offers Keep paused alongside manual resume and Stop.
- Existing LLM provider, model configuration, backend permissions and consequential-action restrictions are unchanged. No new LLM integration was added.

These changes apply to the existing in-app work areas only. They are NOT an Agent Browser adapter, interactive WebSocket viewer, or headed-browser implementation.

### Interactive masked viewing (Abacus-hosted headless workaround)
- `/api/agent/browser-stream` sends captures through SSE, using the SAME privacy-masked `remoteFrame` path as vision/fallback. Raw CDP screencast bytes are not emitted. Frame rate is variable; a 500ms delay after each capture bounds load. No 8fps promise.
- `/api/agent/browser-input` forwards CDP mouse/keyboard/wheel only with server-confirmed human control, paused state, ownership, same-origin checks and a serialized page lock. Held mouse inputs support dragging and are released on handback. Invalid/stale requests are rejected without action replay.
- Take over / Hand back in both feed layouts. Taking over invalidates earlier agent planning; handback re-inspects before agent continuation. Pending approvals cannot be bypassed. A running task can auto-handback after 15 seconds without input; held keys/buttons and hidden/unfocused tabs suspend that timer. Keep paused and Stop cancel it. Questions are never automatically resumed.
- Privacy masks include inputs/editables, private elements, iframe/video/canvas and contact-like text. Protected pages fail closed. Stream permission is refreshed every 10 seconds, with expiry checks and bounded backpressure. Hidden viewers disconnect; screenshots and input values are not persisted in activity logs.
- Existing headless Chromium and LLM provider remain unchanged. No new service, paid resource, persistent browser worker or desktop runtime has been provisioned.
- `tests/interactive-browser.test.ts`: 30 checks passed against actual routes/controls and real Chromium, with synthetic page content and isolated identity/database/model boundaries. Covers click/type/scroll, held pointer release, server takeover/handback, masks in the actual SSE response, owner/origin/approval denials. Zero live database writes and model calls. This is NOT a production login or full UI acceptance test.
- Existing security route suite: 26 checks passed; in-app idle and execution-boundary tests passed. Current full app tests and beta deployment are tracked by their tool results, not inferred from these tests.

## Changed application files

- `nextjs_space/components/ai-team/interface-control.tsx`
- `nextjs_space/components/ai-team/agent-monitor.tsx`
- `nextjs_space/lib/browser-vision/execution-control.ts`
- `nextjs_space/lib/browser-vision/human-idle-resume.ts`

## Checks performed

| Check | Result | Evidence and limits |
|---|---|---|
| Idle timer, held mouse/key, hidden tab, cancellation, per-session isolation | Pass | `tests/human-idle-resume.test.ts`; deterministic timers |
| Re-takeover during inspection, fresh observation, stale action discard, Stop | Pass | `tests/resume-boundary.test.ts`; actual ExecutionControl class |
| Existing permitted-page boundaries | Pass | `tests/interface-control.test.ts` |
| In-app UI automatic reassess and Keep paused | Pass | `tests/human-idle-resume-browser.py`; real composer/provider/monitor, simulated execution frame; all writes intercepted |
| Type checking, production build, dev startup | Pass | app test/build tools |
| Generic public-page scan | Warnings remain | Sign In interaction and repeated template images, unrelated to this change |
| Headed Chromium and same-session stream | Blocked | No supported headed browser worker configured |
| Agent Browser mouse/keyboard/scroll/drag | Not implemented | Current UI test does not verify this |
| Agent Browser takeover and fresh screenshot reconciliation | Not implemented | Existing in-app DOM inspection only |
| Shared Agent Browser event integration and stream recovery | Not implemented | Existing event system retained, not extended to Agent Browser |
| Windows runtime/packaging | Not tested | No Windows target runtime available |
| Deployment | See deployment tool result for the current beta target | Partial integration must not be presented as the completed headed-browser kit |

## Run implemented checks

From `nextjs_space`:

```sh
yarn tsx tests/human-idle-resume.test.ts
yarn tsx tests/resume-boundary.test.ts
yarn tsx tests/interface-control.test.ts
```

`python3 tests/human-idle-resume-browser.py` requires the existing development browser's local debugging connection, an existing signed-in session, and the development app on port 3000. It simulates the execution frame, intercepts mutations, and must not be described as a real member-data save or real browser-engine test.

No Agent Browser install/start commands are reported as tested. A separate persistent browser-worker deployment with headed Chromium support and an authenticated bridge is the unresolved prerequisite for the full kit. Do not expose raw stream/CDP ports or add unverified headless fallbacks.
