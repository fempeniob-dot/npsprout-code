# Screenshot-first browser handover

## Audit before implementation
The uploaded `NP_Sprout_Embedded_Browser_Handover_Prompt.md` supersedes the earlier continuous-stream/headed-desktop interpretation. A Chromium viewport plus NP Sprout toolbar is the selected first-release rendering boundary. Existing provider configuration is preserved; no customer keys are collected.

### Inventory and classification
Paths below are relative to `nextjs_space/`.

| Paths / dependency | Classification | Evidence and downstream impact |
|---|---|---|
| `lib/browser-vision/remote-browser.ts` | Refactor | Real isolated Chromium contexts and page lock already exist. `subscribeScreencast` repeatedly captures every 500ms. Replace timer capture with action/navigation/page-change snapshots and a versioned cache. |
| `lib/browser-vision/remote-network.ts`, `policy.ts` | Keep | Public HTTPS CONNECT proxy, private-network rejection, approved origins, masked/protected content boundaries. |
| `lib/browser-vision/remote-execution.ts` | Refactor | Existing provider/tool loop is DOM-first, with only two optional visual calls. Snapshot identity must accompany decisions and approval replay checks. |
| `lib/browser-vision/remote-launch.ts`, `lib/ai-team/engine.ts` | Reuse | Chat and explicit launch share persisted Copilot execution records; do not introduce another launch/session system. |
| `lib/browser-vision/provider.ts` | Keep | Existing backend provider, vision-capability checks, timeout. No provider/key change in this phase. |
| `app/api/agent/browser/route.ts` | Refactor | Authenticated launch/frame/control; frame currently always captures. Return cached current snapshot, capture only on explicit refresh/change. |
| `app/api/agent/browser-input/route.ts` | Refactor | Owner/origin/lease/page-lock guards exist. Add schema, screenshot version and action ID checks before dispatch. |
| `app/api/agent/browser-stream/route.ts` | Reuse compatibility endpoint | Authenticated SSE transport is useful, but must carry discrete screenshot updates, not timer-driven image frames. Keep URL for compatibility. |
| `app/api/agent/live-feed/route.ts`, `lib/browser-vision/live-feed-types.ts`, `skill.ts` | Reuse / extend | Session descriptors and actual event log already feed UI. Add screenshot/action correlation without images or values in logs. |
| `components/ai-team/embedded-live-feed.tsx` | Refactor | One current image, same-session CDP input and takeover already exist. Add working toolbar, version binding, shared coordinate transform, correct letterboxed overlays, screenshot terminology. |
| `components/ai-team/workspace-client.tsx`, `agent-monitor.tsx`, `agent-chat.tsx`, `remote-browser-launcher.tsx` | Reuse | Existing workspace/chat surfaces import viewer; retain separate in-app execution behavior and three-panel layout. |
| `lib/browser-vision/live-feed-publisher.ts`, `runtime.ts`, `interface-control.tsx` | Keep compatibility | Separate signed-in application runner, not isolated Chromium. BroadcastChannel periodic masked images are not video. Do not silently change its privacy/route policy while adapting cloud browser. |
| `tests/interactive-browser.test.ts`, `live-feed-security.test.ts`, `remote-browser.test.ts` | Extend | Existing route/Chromium tests isolate identity/database/model; not live UI acceptance. |
| `playwright-core@1.66.1`, `@sparticuz/chromium@158.0.1` | Keep | Real browser and lazy native launcher; production tracing in `next.config.user.json`. |
| `sharp`, `zod`, `modern-screenshot`, `page-agent` | Keep | Image processing/schema validation and separate in-app runner. No removals justified. |
| `package.json`, shared `yarn.lock`, `next.config.user.json` | Keep | No dedicated video player/encoder dependency in isolated-browser path. Native lazy imports/tracing required. |
| `prisma/schema.prisma`: CopilotConversation/Message/ActionLog | Reuse | Owner/task/status/event JSON already exists. No destructive schema migration needed for prototype. |
| `ApiSpend` | Insufficient for later billing | Provider/month aggregate, not a tenant credit ledger, pricing version or reservation system. Do not call it markup billing. |
| `reference/visible-browser-kit/upstream/streaming.mdx` and older specifications | Historical reference | Do not execute native streaming instructions; retain provenance with this superseding document. |
| `integrations/lead-generation/Dockerfile.*` | Unrelated / keep | These are lead-generation workers, not browser hosting infrastructure. |

Repository-wide content searches covered stream/video/screencast/viewer/input references. No browser Docker worker, durable browser-profile store or standalone agent-browser CLI integration exists. Browser contexts share one server process; this is not container-per-customer isolation.

### Before
```mermaid
flowchart LR
 Chat --> Launch[remote-launch / Copilot execution]
 Launch --> Chromium[isolated Chromium context]
 DOM[DOM inspection] --> Planner[existing provider]
 Planner --> Actions[approval + page lock]
 Actions --> Chromium
 Chromium --> Timer[500ms masked capture loop]
 Timer --> SSE --> Viewer
 Viewer --> Input[unversioned input] --> Chromium
```

### After (implementation target)
```mermaid
flowchart LR
 Chat --> Launch[existing launch]
 Launch --> Chromium[one context / task]
 Chromium --> Changes[action / navigation / mutation]
 Changes --> Snapshot[masked versioned still snapshot]
 Snapshot --> Planner[configured vision-capable provider]
 Snapshot --> Viewer[Browser Workspace current image]
 Planner --> Broker[lease / snapshot / approval validation]
 Viewer --> Broker
 Broker --> Lock[serialized same-page action]
 Lock --> Chromium
 Broker --> Events[existing execution audit log]
 Events --> Timeline
```

### Migration and breaking-change plan
Keep existing adapter identifier `headless`, stored execution kinds, event label aliases and authenticated SSE URL. Browser input now requires an action ID and current screenshot ID/sequence; old clients must reload and fail closed rather than issue unbound coordinates. No member data rewrites, dependency removals or automatic browser-action replay. Existing in-app runner remains separate. A server restart invalidates ephemeral sessions; do not restore cookies or replay actions implicitly.

## Current implementation and acceptance

### Protocol and execution modes
`computer-driver.ts` defines browser-library-independent actions, observations, session state and driver port. `computer-protocol.ts` validates tool schemas and correlations. The model loop in `computer-use-engine.ts` does not import Playwright or RemoteBrowser. `chromium-computer-driver.ts` is the actual runtime adapter used by execution/control/input routes, not a parallel demo. Both modes share the same context, tab, masked screenshot pipeline, approvals, locks and human-control lease.

- Mode A: screenshot-based visual mouse/keyboard/scroll/drag/zoom tool loop.
- Mode B: observed-element inspection/click/type/select plus navigation, with screenshots retained as feedback. Targets must be issued by the inspected current page, not arbitrary model JavaScript.
- The launcher exposes a mode selector; the default is Mode A. Existing chat/provider settings are unchanged.
- Tool results correlate to tool-call IDs; the bounded task keeps its complete call/result history. Snapshot identity prevents stale replay. Finish requires verification, not merely successful dispatch.
- Current screen updates are discrete, change/action-driven masked still images. SSE is transport, not a video feed. The previous timer capture implementation is historical.

### Claude workflow reference
Reviewed Anthropic's official client-executed computer-use loop: model tool requests are executed by the application, then correlated tool results and updated screenshots are returned for the next model decision.
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
Saved reference text: `claude-computer-use-source.txt`.
This implementation adopts that orchestration pattern, not Anthropic's hosted desktop or a newly integrated native Anthropic model API. Provider envelope normalization alone is not a native-provider integration.

### Evidence and unresolved acceptance
- `computer-driver-regression.log`: protocol separation, complete history, both modes on one real Chromium page, native fill/select/click, visual click/type/key, zoom and viewport checks passed with zero model calls and live database writes.
- `screenshot-final-regression.log` and driver regression log: 54 coordinate transforms, real Chromium/input route suite (32 assertions), security suite (26 assertions), idle/resume checks passed.
- `calibration/results.json`: existing real-model synthetic calibration evidence; guidance targets clipped visible centers and reports actual focus/hit feedback. This is inference calibration, not model-weight training.
- `ui-before-final.json`: earlier actual workspace takeover/click/handback/verified finish on Example Domain, HTTP 200, same execution and newer screenshot sequence. This predates the final driver separation.
- Earlier isolated real-model Python documentation proof is retained under `proof/` and root `computer-calibrated-live.log`; it is not proof of the final deployed UI.
- Final workspace Python docs launch failed twice with HTTP 503, before a screenshot or tool action. `ui-acceptance/result-attempt1.json` and `ui-acceptance/result.json` retain both failures. Browser retry budget exhausted; no further attempts and no deployment. Safe launch diagnostics were added, but the fetched server-log tail did not contain the launch cause; root cause remains unconfirmed.
- Final app typecheck, development startup and optimized build passed. Generic scan still flagged existing public Sign In/demo/FAQ interactions and repeated practice template images; this was not a completely clean generic scan and unrelated surfaces were not changed.
- Exact disposable test conversations were removed after guarded checks; query confirmed zero of the three test conversation IDs remain. No member history was deleted.

### Limits / remaining work
Final real-workspace acceptance and beta deployment remain blocked. Browser-native mode has real-driver regression coverage but not a completed real-model workspace acceptance run. Native Sonnet/Opus/DeepSeek adapters, intelligent routing, admin routing controls and model benchmarks remain separate pending work. Current Chromium sessions are ephemeral server-process contexts, NOT restart-persistent browser profiles; there is no desktop/OS input driver, browser-menu control, OS file dialog support or durable worker allocation. No customer billing changes were made.

## Phase gate
First implement and test the real single-session screenshot/action prototype. Durable worker allocation, encrypted authentication persistence, recovery and versioned markup/credit billing are later phases, not implied by this prototype. They must not be claimed complete from a build or isolated test.

## Existing limits to preserve
Five contexts, five tabs/context, 15-minute expiry, 25 planner steps, two consecutive action failures, public HTTPS and approved origins, permission checks, no credentials/patient-data flows or arbitrary model JavaScript. Screenshot evidence is masked in memory and never placed in action logs. No live customer price changes or charges in this work.
