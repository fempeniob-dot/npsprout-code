# v3 audit and reuse plan

## Existing architecture

Member chat → ai-team/engine.ts → copilot/step.ts → real server tools OR page_task OR remote-launch.ts. Delegation already invokes the actual specialist's teamTurn. Webster is the website specialist; Ava is standby-only and Desi remains unavailable.

In-app work → interface-control.tsx → browser-vision/runtime.ts → /api/agent/execution. External work → remote-launch.ts → remote-browser.ts → remote-execution.ts. Existing browser adapters, DOM/AX inspection, screenshots and live-feed controls are reused. Chromium and Playwright are dynamically loaded; preserve production bundling and SSRF safeguards.

## Reuse / gap / risk matrix

| Area | Reuse | Observed gap / risk | Migration approach |
|---|---|---|---|
| History | CopilotActionLog, CopilotMessage, /api/ai-team/feed, WorkspaceClient | Feed merges two independent sources, only latest 30, no cursor; assistant done text presented as proof | Extend action log with a versioned event envelope; transactionally append message references; query one store; label legacy provenance |
| Delegation | engine.routeDelegation, actual specialist conversations | Single handoff, no durable task DAG/review | Preserve existing invocation; capability registry and durable orchestration require integration, not a second worker |
| Browser | remote-browser, driver, runtime, existing Chromium | Process-local sessions; short TTL/step caps; remote AX references not uniformly semantic | Preserve runtime/security boundary; inspect and verify before changing execution |
| Screenshots | remoteFrame, EmbeddedLiveFeed, AgentMonitor | Live frames not durable evidence; session fallback can show another session | Reuse renderer; select exact owned session; label unavailable/stale honestly |
| Skills | browser-vision/skill, agent knowledge | Shared skill exists but needs version/freshness/mandatory verification contract | Extend existing skill |
| Checkpoints | execution message metadata, client jobs | No restart-safe scheduler or active-time resume; changing TTL alone is insufficient | Durable safe-boundary checkpoint work remains a separate dependency |
| UI | AgentWorkspace, ChatSidebar, widget | Selecting another agent clears maximize; desktop inset leaves old dashboard visible | Focus whole panel on selection; explicit split; horizontal drawer |
| Website preview | Existing builder/stage renderer | Need wire actual owned draft, not an invented preview | Reuse owned preview once source audited |
| Privacy | principal, permittedAgent, publicEgress, masked frames | Never log tokens/form contents/hidden reasoning; supplied conversation must be owner-checked | Shared safe event summary and scoped queries |

## Migration and rollback

Keep CopilotActionLog as the sole execution-event store. Do not create another event database. Existing rows remain untouched and carry legacy provenance when read. New events add a versioned JSON envelope, stable event key, run/session correlations and actor/status. Message transcript rows remain the conversation store; their history references are appended atomically to the existing action ledger. Historical transcript references are backfilled idempotently without rewriting messages or claiming unrecorded browser evidence. Polling reads only committed events (no publish-before-persist gap).

No destructive schema operations, no live test task sends, no deployment without authorization. Rollback code via the preview checkpoint; additive ledger rows remain readable as activity logs. Full acceptance is not implied by this audit; record each tested and outstanding requirement separately.
