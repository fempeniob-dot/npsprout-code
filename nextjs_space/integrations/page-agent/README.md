# NP Sprout shared browser vision

## Status and scope

Implemented for the existing browser-capable Copilot registry and active AVA AI-team personas, through one runtime and one shared skill. Available from AI Workspace → Shared browser tools, and through approved page-task cards in AVA's team chat. It is not a separate AVA-only engine. This is a preview implementation, not a claim of unrestricted automation across every application surface.

Non-browser content pipelines (including SiteBot's server-only content generation), anonymous support, the separately packaged Chrome extension, and gated Desi do not execute this runtime. The extension's original contract is preserved. Autonomous cross-page navigation and coordinate clicking are not enabled: a team task may choose an approved starting page before execution; once running it is bound to that page. Protected pages, submissions, sending, publishing, payments and destructive actions remain member-operated. These are limitations relative to the full requested platform-wide definition of done.

## 1. Official source and installation

Official source: https://github.com/alibaba/page-agent . Latest stable release returned by upstream at verification: **v1.12.4**, commit `9eb6b6646500264d9034dd466a4270cb9fc1ef1e`. The upstream archive checksum and comparison are in `upstream.json`. Compared with the supplied `page-agent-main.zip`: 235 identical files and 17 changed common files. The complete changed-file list is retained there; the uploaded snapshot was not blindly installed.

`upstream-source-1.12.4.zip` preserves the downloaded release's package source, manifests, developer guide and MIT license. `LICENSE` retains Alibaba's upstream attribution. No upstream code was modified; application adapters live separately. Runtime uses the pinned published `page-agent@1.12.4` and its `@page-agent/core`, `page-controller`, `llms` and UI dependencies. The demo API is never used. The adapter relies on the pinned controller's indexed element references; retest before upgrading.

## 2. Dependencies

Added `modern-screenshot@4.7.0` with yarn. Existing `page-agent@1.12.4` is reused. Existing `zod@3.25.76` supplies the `zod/v4` subpath needed by Page Agent; no broad validation-library migration was performed. No Python, MCP browser service or Express server is required at runtime. The optional external-site Python/MCP material inside the supplied add-on was not installed.

## 3. New files

- `lib/browser-vision/skill.ts`: single shared skill and fixed activity labels.
- `lib/browser-vision/policy.ts`: audited route policy, exclusions, budgets and redaction.
- `lib/browser-vision/server.ts`: real authentication, page/agent/feature checks, limited JSON reading, persisted execution budgets and existing activity logging.
- `lib/browser-vision/provider.ts`: common provider/model configuration, image-capability verification, cancellation and timeout handling.
- `lib/browser-vision/visionTool.ts`: modern-screenshot capture and reusable `look_at_screen` definition.
- `lib/browser-vision/visionRoute.ts`: authenticated image endpoint implementation.
- `lib/browser-vision/llmRoute.ts`: authenticated text-proxy implementation.
- `lib/browser-vision/runtime.ts`: shared Page Agent controller, action guards and DOM verification.
- `app/api/agent/execution/route.ts`: eligible-agent discovery, approval-bound execution creation and live event recording.
- `app/api/agent/vision/route.ts`: POST vision endpoint.
- `app/api/agent/llm/route.ts` and `app/api/agent/llm/chat/completions/route.ts`: normal Page Agent text requests and compatible alias.
- `components/ai-team/browser-tools-panel.tsx`: shared entry point using the existing agent registry.
- `tests/browser-vision.test.ts`: isolated real-handler security/integration tests.
- `tests/cleanup-browser-vision.ts`: exact-ID cleanup of the temporary validation conversations only; not a general data-cleanup command.
- This integration directory: license, source comparison, source archive, validation metadata and cleanup evidence.

## 4. Existing files modified

`lib/copilot/agents.ts` exposes the shared skill and browser-agent eligibility without changing extension actions. `lib/copilot/step.ts` teaches team personas to delegate approved visual tasks. `lib/ai-team/page-agent-client.ts` is now a compatibility re-export of the shared runtime rather than a second engine. `lib/ai-team/engine.ts` avoids duplicate/raw action logging. `lib/ai-team/server.ts` renders common-registry activity in the existing feed and excludes internal execution messages. `components/ai-team/agent-chat.tsx` supplies agent/task IDs, consent wording and approved-path checks. `components/ai-team/workspace-client.tsx` mounts the shared controls, refreshes live activity and masks private panels. `components/dashboard-shell.tsx` marks the account control sensitive. The old team LLM route delegates to the same secure handler. `proxy.ts` lets only the explicitly named self-authenticating endpoints return JSON 401s instead of login redirects. `package.json` records modern-screenshot. No schema migration or business-data rewrite.

## 5. Vision endpoint

POST `/api/agent/vision` requires `executionId`, exact `page`, `question`, `reason`, `scope` (`viewport`, `full_page`, `element`), optional `selector`, and a JPEG/PNG data URL. Element capture requires a selector. Payload, image signature, dimensions and size are validated before provider dispatch. Response: `answer`, `observations`, `uncertain`, model ID, image dimensions/byte count and remaining budget. Screenshots are transient request data, not saved files or log fields.

Capture scales the largest dimension to at most 1600 pixels, encodes JPEG at quality 0.76, limits capture area to 24 million pixels and image bytes to 900,000. Capture timeout is 15 seconds. Viewport capture crops the redacted full render; element capture validates the target. Page/scroll changes during capture fail closed. Very long pages should use element scope to keep text readable.

## 6. LLM proxy and models

POST `/api/agent/llm` accepts Page Agent's OpenAI-style text/tool request. Execution ID and page are supplied as headers. Responses preserve the expected choices/tool-call format. Streaming is not needed by the pinned client and is rejected rather than partially implemented. Body limits, model allowlisting, per-user throttling, a persisted call budget and a 90-second provider timeout apply. Secrets come only from server environment variables.

Text models reuse `lib/copilot/models.ts`. Vision uses `BROWSER_VISION_MODEL`, falling back to the existing default model. Before image dispatch, the gateway's model catalogue must explicitly advertise `image` in input modalities. The actual default `gemini-3.8-flash` advertised image support and returned real screenshot observations during testing. DeepSeek is not hardcoded or assumed to accept images.

## 7. Shared skill and action verification

`universal-browser-vision` is inherited through `browserAgentsFor` in the existing registry. The same `look_at_screen` factory and runtime are used for each eligible persona. DOM indexes remain the default. Screenshot analysis helps interpret charts/images/layout; it does not invent an index or prove success. `verify_action` observes actual visible/text/value/expanded state. Input values are also checked immediately. Mutating actions without a subsequent successful verification cannot yield a successful run. No raw-JavaScript or coordinate-execution tool is enabled.

## 8. Authentication and permission boundaries

Uses the application's real `auth()` session boundary and current database user role. No mock login, alternate identity provider or client API key. Requests require same origin and matching browser Referer path, owned conversation/execution, exact permitted agent, active task expiry, approved page, unlocked feature and journey access. Internal-only agents require the existing internal-admin rule. Account-preview mode is denied. Desi remains unavailable. A pending team message is atomically claimed once. Screenshot/call/event counts use persisted compare-and-swap updates; concurrent claims fail rather than exceed quotas.

## 9. Module 04 activity feed

The supplied backend's Module 04 comment requested replacement of its sample `activity.log`. It is implemented with the existing `CopilotActionLog`, not a new event database or parallel UI. Records carry authenticated user ID, actual registry agent ID, conversation/task ID, tool, timestamp, status, bounded duration and fixed error code. Meaningful capture/analysis/click/input/verification/failure/completion events appear through `/api/ai-team/feed`. The workspace refreshes on local events and every five seconds. No screenshot, raw tool input/output or field value is stored in those activity records.

## 10. Privacy policy

Both client and server deny unknown routes. The explicit protected route inventory includes actual inbox, referral, reviews, profile, settings, onboarding, billing, authentication, admin, handover and website-builder surfaces. Full allow/deny lists are in `policy.ts`; a developer must audit a new page before adding it. The website builder remains blocked because its current screen mixes private and public information.

`data-sensitive`, private chat/feed/account controls, assistant controls, credential/hidden/contact fields, iframes and protected dialogs/menus are excluded from screenshots and DOM interaction. Form values are cleared in cloned screenshots. Common email/phone/SSN/card patterns are redacted in text. Default screenshot budget is two, managed in the shared policy and enforced again by persisted server counters. No provider demo key or secret reaches browser code.

These safeguards are not a PHI detector or a compliance certification. A server cannot prove that arbitrary pixels uploaded by an authenticated, modified client came from its claimed page; origin, Referer, route binding and ownership are independent checks, not pixel attestation. Developers must keep sensitive markup and route audits current. Image rendering may omit unsupported cross-origin assets or clip text; observations report uncertainty. Request throttling uses the application's existing per-process limiter, while per-task budgets are persisted across instances.

## 11. Validation results

`yarn tsx tests/browser-vision.test.ts`: **50 checks passed**. Actual route handlers with isolated auth/database/provider boundaries cover unauthenticated/expired sessions, cross-origin/referrer mismatch, agent availability/internal roles, feature/journey gates, account ownership, protected/unknown routes, malformed/oversized images, scopes, third-screenshot rejection, atomic-budget collision, text proxy shape, streaming/image bypass rejection, throttling, fixed log metadata and stopped executions. These tests do not claim live expired-session or second-account browser testing.

Real preview browser + existing authenticated account + real model:

| Workflow | Observed result |
| --- | --- |
| Sage shared runtime | Element screenshot described blue/orange/green bars; indexed click; actual `#vision-result` became `Panel opened`; DOM verification succeeded. |
| Webster | Viewport and full-page screenshots returned useful observations; input became `browser-check` and was read back successfully. |
| Content Writer | Missing selector failed and appeared in feed; recovered with valid element; two visual inspections returned colors and ascending heights. A third backend request returned 429. |
| AVA team-chat handoff | Real team step returned `page_task`; its Run button executed the shared engine; chat displayed Finished with the verified result. Test task was loaded from its real saved response, not fabricated. |
| Screenshot exclusion | A magenta `data-sensitive` canary was absent: zero magenta pixels in captured element; canary string absent from outgoing DOM messages. |
| Image compression | Element 1085×271 / 12,187 bytes; viewport 867×525 / 28,054 bytes; full page 861×1600 / 36,093 bytes. |
| Live feed | Actual click, capture, analysis, typing, verification and failure/completion records appeared in the existing workspace UI, with correct agent names. |
| Runtime authorization | Unauthenticated POSTs to all three new endpoints returned JSON 401. Protected-page and unavailable-agent requests returned 403. |

`validation.json` retains only test metadata and non-sensitive observations, never screenshots. Temporary DOM fixtures, intercepted fetches, browser test cache changes and the exact test conversations/logs were removed. `cleanup-results.txt` verifies record ownership/agent consistency and cleanup counts. Existing user conversations were preserved.

The automated app test compiled and built successfully. Its unrelated generic crawl flagged the existing demo form button and intentional repeated template imagery; those findings are not evidence of a vision integration failure and were not used to justify unrelated page changes.

## 12. Remaining limits and untested cases

Not an unrestricted browser agent: no external sites, arbitrary coordinates, cross-origin frames, autonomous cross-page session continuation, protected-screen operation or destructive submissions. New/non-browser agent workflows must opt into this common runtime with a live authenticated browser; SiteBot content-generation jobs are not automatically screen-capable. Gated agents remain gated. Actual expired-session browser logout, multi-account live permission testing, provider timeout injection and a complete mobile-browser matrix were not run; relevant denial paths were exercised in isolated handler tests. Important actions are verified against DOM expectations, not screenshot narration. Deployment remains separate from preview validation.
