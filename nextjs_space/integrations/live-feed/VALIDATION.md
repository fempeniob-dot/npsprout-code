# Embedded live feed and isolated browsers — beta validation

## Implemented scope
Existing activity card now embeds the selected agent's actual browser frames, current action, timeline, approval requests and controls. Feed selection is independent of chat selection. Frames are periodic images, not streaming video. Pointer telemetry represents the actual last interaction position, not simulated motion.

Isolated Chromium sessions use Playwright Core and bundled Sparticuz Chromium. Eligible agents launch through Shared browser tools → Separate browser. Chat does not directly launch these sessions. Existing in-page Page Agent remains available. Current unavailable-agent gates remain enforced. Sessions are process-local, bounded and not automatically replayed after a restart.

## Evidence
- Existing browser-vision regression suite: 50 passing checks.
- New live-feed/security suite: 26 passing checks with isolated database/browser/model dependencies; these are not live end-to-end tests.
- Real Chromium suite: 57 passing checks across five agents and five isolated contexts. Public navigation, tabs, DOM typing/select/click, pointer coordinates, privacy masking and authentication-challenge pause tested. Editing tests used synthetic DOM, not third-party records. No model calls or database writes in this suite.
- CSS hover assertion failed twice despite matching pointer coordinates. It is explicitly blocked and excluded from the passing count. No claim of verified hover styling.
- App runtime acceptance: authorized Sage session opened example.com through the actual API; real model visual analysis and actual viewport frames appeared in the existing activity card. Preview/action order checked in DOM. Changing feed to Webster retained the Sage chat. Pause and stop returned successful responses. This test was deliberately stopped; autonomous task completion was not verified. The exact temporary conversation and its activity logs were removed afterward.
- Generic app tests: typecheck and production build passed. Generic checks reported unrelated marketing-page button/preview-image observations; those were not changed in this scope.

## Not completed or verified
Freedom-tier settings, persistent administrator navigation policies, Credential Vault/login, file transfers, workflow recording, scheduled execution, multi-agent orchestration and desktop control are not delivered by this increment. Authentication challenges pause rather than bypass controls. Mobile, full-screen, complete model-driven approval/action/resume completion and authenticated production browser sessions remain unverified. Screenshots use exclusions and heuristic redaction; this is not PHI detection or a compliance certification.

## Deployment scope
Requested target: beta.npsprout.com only. Deployment result must be reported separately; this file is not proof of a live deployment.
