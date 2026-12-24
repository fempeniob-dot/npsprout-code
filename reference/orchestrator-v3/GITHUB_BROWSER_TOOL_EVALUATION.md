# GitHub Research and Integration Plan — Browser / AX / Visual Agent Tools

## 1. Goal

Find and evaluate open-source tools that can improve browser agents' accessibility-tree understanding, semantic targeting, screenshot grounding, action reliability, browser session control, and efficiency.

The objective is **not** to replace NP Sprout's current browser blindly. It is to improve the current browser/AX workflow while preserving one browser runtime and one execution-event source of truth.

## 2. Candidate shortlist to verify at implementation time

These are starting points for research, not mandatory dependencies. Recheck their current main branch, latest release, license, dependencies, maintenance, and APIs before adopting.

| Repository | Potential value | Main integration question |
|---|---|---|
| [vercel-labs/agent-browser](https://github.com/vercel-labs/agent-browser) | Browser automation CLI; compact accessibility snapshots and snapshot-scoped element references; screenshot and session workflows; Rust implementation | Can it safely attach to/reuse NP Sprout's existing browser, provide required event hooks, and fit the backend/runtime? Does its visual/screencast capability satisfy actual needs or should the existing stream remain the source? |
| [browserbase/stagehand](https://github.com/browserbase/stagehand) | TypeScript SDK with `observe()` / `act()` / `extract()` patterns, accessibility snapshots, visual screenshot inspection, and recovery/self-healing concepts | Is its current TypeScript API compatible with the existing browser and AX3 adapter? Can it use an existing browser without creating a parallel browser? What model calls/cost are added? |
| [browser-use/browser-use](https://github.com/browser-use/browser-use) | Python browser-agent automation and CDP-oriented browser interaction | Does the Python runtime make sense for this repository? Is it too heavy or duplicative? Can it use the current browser service? |

Repository links:

- https://github.com/vercel-labs/agent-browser
- https://github.com/browserbase/stagehand
- https://github.com/browser-use/browser-use

## 3. Current public repository observations (baseline only)

At the time this package was prepared (22 December 2026), the public GitHub repository metadata and current README content were inspected:

- **`vercel-labs/agent-browser`** — https://github.com/vercel-labs/agent-browser. Repository metadata reports Apache-2.0 and Rust. Its README describes a native CLI, compact accessibility-tree snapshots with snapshot-scoped element refs, a snapshot/act/check loop, persistent named sessions, screenshot commands, and the ability to attach to an existing Chrome through CDP/auto-connect modes. Its documented default model gives each named session its own daemon/browser, so the coding agent must benchmark session overhead and verify attach/reuse before adopting it. Do not assume the CLI alone supplies NP Sprout's full visual streaming UI; retain/extend the existing frame stream unless a tested capability proves otherwise.
- **`browserbase/stagehand`** — https://github.com/browserbase/stagehand. Repository metadata reports MIT and TypeScript. Its README demonstrates the `observe()` / `act()` / `extract()` workflow, selector discovery, action recovery/self-healing patterns, and screenshot support. Evaluate it as a semantic interaction layer behind the existing browser abstraction; verify current API, model-call cost, and whether it can use the existing session without creating another browser.
- **`browser-use/browser-use`** — https://github.com/browser-use/browser-use. Repository metadata reports MIT and its primary implementation is Python. Its README describes a persistent agent REPL and CDP-oriented browser helpers. Evaluate runtime and deployment overhead, existing-browser reuse, and whether the Python runtime is justified by a measured accuracy/reliability improvement.

These are **candidates, not pre-approved dependencies**. The coding agent must recheck the current default branch, release, commit, license file, dependency tree, security advisories, API compatibility, and integration behavior at implementation time. Do not use star counts or README claims as proof of superiority.

## 4. Repository-first research procedure

The coding agent must:

1. Inspect NP Sprout's existing browser and AX3/AXTree source code first.
2. Search GitHub for current accessibility-tree/browser-agent/screenshot-grounding libraries beyond this shortlist.
3. Read the candidate README, docs, license, package manifest, release notes, issue tracker, and security advisories.
4. Verify the last meaningful release/commit and whether the project is maintained.
5. Identify whether the library wraps Playwright, CDP, WebDriver, a dedicated browser daemon, or its own browser process.
6. Determine whether it can attach to or reuse the existing NP Sprout browser.
7. Determine whether it provides semantic AX snapshots, stable element references, screenshot capture, streaming, event hooks, user takeover, multi-session isolation, and honest action errors.
8. Evaluate whether it can be integrated behind NP Sprout's current browser abstraction.
9. Check license compatibility and dependency/supply-chain risk.
10. Build a proof of concept and compare it against the current implementation.

## 5. Required benchmark

Use the same representative tasks for the current browser stack and each candidate:

- Identify a button by accessible role/name and click it.
- Locate and fill a labelled form field.
- Detect and recover from a stale AX reference after navigation/rerender.
- Handle a custom/canvas or poorly labelled element using screenshot reasoning.
- Capture before/after screenshots and correlate them to the action event.
- Attach to/reuse the current browser session if supported.
- Run two isolated sessions without state or cookie leakage.
- Allow a human to take over and return control without action races.
- Record action errors and confirm that dispatch acknowledgement is not reported as verified success.

Measure:

- Semantic target accuracy.
- Executed and verified action success rates.
- Median and p95 action latency.
- Snapshot size/latency.
- Screenshot/frame capture overhead.
- Browser CPU/RAM and session overhead.
- Additional model calls and tokens.
- Install footprint and transitive dependencies.
- Integration complexity and maintenance burden.

## 6. Installation/selection decision

Install one candidate only if it clearly improves a measured capability and is compatible with NP Sprout's current architecture.

If selected:

- Pin exact version or commit.
- Add through the existing package manager/runtime.
- Add a small adapter behind the current browser/AX abstraction.
- Do not replace the current browser session manager or start a second browser when the existing session can be used.
- Record the dependency license and notices.
- Update lockfiles, installation docs, tests, and rollback instructions.
- Run unit/integration/build/security checks.

Do not install multiple overlapping frameworks just because they are available. Do not install a library solely because it has many stars. If no candidate is demonstrably better, keep the existing browser, document the comparison, and implement only the missing pieces.

## 7. Expected implementation report

The coding agent must finish with a table containing:

| Candidate | License | Stack fit | Existing browser reuse | AX quality | Screenshot/stream | Performance | Decision |
|---|---|---|---|---|---|---|---|

Include exact tested versions/commits, benchmark results, dependency changes, and reason for the decision. Clearly distinguish a tool installed from one merely evaluated.
